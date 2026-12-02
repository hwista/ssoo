import { BadRequestException, Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service.js';
import type {
  CreateProjectMemberDto,
  FindProjectMemberUserLookupDto,
  ProjectMemberUserLookup,
  UpdateProjectMemberDto,
} from '@ssoo/types';

const USER_SELECT = {
  id: true,
  userName: true,
  displayName: true,
  departmentCode: true,
  positionCode: true,
  email: true,
} as const;

@Injectable()
export class MemberService {
  constructor(private readonly db: DatabaseService) {}

  async findByProject(projectId: bigint, includeInactive = false) {
    return this.db.client.projectMember.findMany({
      // Explicit both-state predicate overrides the shared client's active-only default.
      where: { projectId, ...(includeInactive ? { isActive: {} } : { isActive: true, assignedAt: { lte: new Date() }, OR: [{ releasedAt: null }, { releasedAt: { gte: new Date() } }] }) },
      include: {
        user: { select: USER_SELECT },
      },
      orderBy: [{ isPhaseOwner: 'desc' }, { roleCode: 'asc' }, { sortOrder: 'asc' }],
    });
  }

  async findUserLookup(params: FindProjectMemberUserLookupDto = {}): Promise<ProjectMemberUserLookup[]> {
    const search = params.search?.trim();
    const limit = this.normalizeLookupLimit(params.limit);

    const users = await this.db.client.user.findMany({
      where: {
        isActive: true,
        ...(search
          ? {
              OR: [
                { userName: { contains: search, mode: 'insensitive' } },
                { displayName: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { authAccount: { is: { loginId: { contains: search, mode: 'insensitive' } } } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        userName: true,
        displayName: true,
        email: true,
        departmentCode: true,
        positionCode: true,
        authAccount: {
          select: {
            loginId: true,
          },
        },
        organizationRelations: {
          where: {
            isActive: true,
            organization: {
              isActive: true,
              orgClass: 'permanent',
            },
          },
          select: {
            isPrimary: true,
            organization: {
              select: {
                orgId: true,
                orgCode: true,
                orgName: true,
                scope: true,
              },
            },
          },
          orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
          take: 1,
        },
      },
      orderBy: [{ userName: 'asc' }, { id: 'asc' }],
      take: limit,
    });

    return users.map((user) => {
      const primaryOrganization = user.organizationRelations[0]?.organization;
      return {
        userId: user.id.toString(),
        userName: user.userName,
        displayName: user.displayName,
        loginId: user.authAccount?.loginId ?? null,
        email: user.email,
        departmentCode: user.departmentCode,
        positionCode: user.positionCode,
        primaryOrganizationId: primaryOrganization?.orgId.toString() ?? null,
        primaryOrganizationCode: primaryOrganization?.orgCode ?? null,
        primaryOrganizationName: primaryOrganization?.orgName ?? null,
        primaryOrganizationScope: primaryOrganization?.scope ?? null,
      };
    });
  }

  async create(projectId: bigint, dto: CreateProjectMemberDto) {
    const userId = BigInt(dto.userId);
    const organizationId = await this.resolveOrganizationId(userId, dto.organizationId);

    const existing = await this.db.client.projectMember.findUnique({
      where: {
        pk_pr_project_member_r_m: {
          projectId,
          userId,
          roleCode: dto.roleCode,
        },
      },
    });

    if (existing) {
      throw new ConflictException(`Member already has role '${dto.roleCode}' on this project`);
    }

    return this.db.client.projectMember.create({
      data: {
        projectId,
        userId,
        roleCode: dto.roleCode,
        organizationId,
        accessLevel: dto.accessLevel ?? 'participant',
        isPhaseOwner: dto.isPhaseOwner ?? false,
        assignedAt: dto.assignedAt ? new Date(dto.assignedAt) : new Date(),
        allocationRate: dto.allocationRate ?? 100,
        memo: dto.memo,
      },
      include: {
        user: { select: USER_SELECT },
      },
    });
  }

  async update(projectId: bigint, userId: bigint, roleCode: string, dto: UpdateProjectMemberDto) {
    const existing = await this.db.client.projectMember.findUnique({
      where: {
        pk_pr_project_member_r_m: { projectId, userId, roleCode },
      },
    });

    if (!existing) {
      throw new NotFoundException('Project member not found');
    }

    if (dto.releasedAt) {
      const releasedAt = new Date(dto.releasedAt);
      if (!Number.isFinite(releasedAt.getTime()) || releasedAt < existing.assignedAt) {
        throw new BadRequestException('참여 종료일은 배정일 이후로 입력해 주세요.');
      }
    }

    return this.db.client.projectMember.update({
      where: {
        pk_pr_project_member_r_m: { projectId, userId, roleCode },
      },
      data: {
        ...(dto.organizationId !== undefined && {
          organizationId: this.parseOrganizationId(dto.organizationId),
        }),
        ...(dto.accessLevel !== undefined && { accessLevel: dto.accessLevel }),
        ...(dto.isPhaseOwner !== undefined && { isPhaseOwner: dto.isPhaseOwner }),
        ...(dto.releasedAt !== undefined && { releasedAt: dto.releasedAt ? new Date(dto.releasedAt) : null }),
        ...(dto.allocationRate !== undefined && { allocationRate: dto.allocationRate }),
        ...(dto.isActive !== undefined && { isActive: dto.isActive }),
        ...(dto.memo !== undefined && { memo: dto.memo }),
      },
      include: {
        user: { select: USER_SELECT },
      },
    });
  }

  async remove(projectId: bigint, userId: bigint, roleCode: string): Promise<boolean> {
    const existing = await this.db.client.projectMember.findUnique({
      where: {
        pk_pr_project_member_r_m: { projectId, userId, roleCode },
      },
    });

    if (!existing) {
      throw new NotFoundException('Project member not found');
    }

    await this.db.client.projectMember.delete({
      where: {
        pk_pr_project_member_r_m: { projectId, userId, roleCode },
      },
    });

    return true;
  }

  private parseOrganizationId(organizationId?: string | null): bigint | null {
    if (organizationId === undefined || organizationId === null || organizationId.trim() === '') {
      return null;
    }

    try {
      return BigInt(organizationId);
    } catch {
      throw new BadRequestException('프로젝트 참여 조직 ID 형식이 올바르지 않습니다.');
    }
  }

  private normalizeLookupLimit(limit?: number): number {
    const numericLimit = Number(limit);
    if (!Number.isFinite(numericLimit) || numericLimit <= 0) {
      return 20;
    }

    return Math.min(Math.trunc(numericLimit), 50);
  }

  private async resolveOrganizationId(userId: bigint, organizationId?: string | null): Promise<bigint | null> {
    const explicitOrganizationId = this.parseOrganizationId(organizationId);
    if (explicitOrganizationId) {
      return explicitOrganizationId;
    }

    const now = new Date();
    const relation = await this.db.client.userOrganizationRelation.findFirst({
      where: {
        userId,
        isActive: true,
        organization: {
          isActive: true,
          orgClass: 'permanent',
        },
        AND: [
          {
            OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: now } }],
          },
          {
            OR: [{ effectiveTo: null }, { effectiveTo: { gte: now } }],
          },
        ],
      },
      select: {
        orgId: true,
      },
      orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }],
    });

    return relation?.orgId ?? null;
  }
}
