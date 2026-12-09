import { inheritOrganizationScope, resolveOrganizationScope } from './organization-hierarchy.js';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { ExtendedPrismaClient } from '@ssoo/database';
import { DatabaseService } from '../../../database/database.service.js';
import type { CreateOrganizationDto, FindParentOrganizationsDto, UpdateOrganizationDto } from './dto/organization-operations.dto.js';
import { participationId } from '../onboarding/participation-write.service.js';

type OrganizationTransaction = Parameters<Parameters<ExtendedPrismaClient['$transaction']>[0]>[0];

@Injectable()
export class OrganizationOperationsService {
  constructor(private readonly db: DatabaseService) {}

  async parentCandidates(query: FindParentOrganizationsDto) {
    if (query.scope !== 'internal' && query.scope !== 'external') {
      throw new BadRequestException('먼저 조직의 내부·외부 범위를 선택해 주세요.');
    }
    const excludeId = query.excludeId ? participationId(query.excludeId) : null;
    const page = query.page ?? 1;
    const pageSize = 20;
    const text = (query.query ?? '').trim();
    const pattern = `%${text.replace(/[\\%_]/g, '\\$&')}%`;
    const rows = await this.db.client.$queryRawUnsafe<Array<{
      total: number;
      items: Array<{ id: string; code: string; name: string; type: string; scope: 'internal' | 'external'; path: string[] }>;
    }>>(`WITH RECURSIVE excluded AS (
      SELECT org_id FROM common.cm_organization_m WHERE org_id = $1::bigint
      UNION SELECT child.org_id FROM common.cm_organization_m child JOIN excluded parent ON child.parent_org_id = parent.org_id
    ), candidates AS (
      SELECT o.org_id, o.org_code, o.org_name, o.org_type, o.scope, o.parent_org_id
      FROM common.cm_organization_m o
      WHERE o.is_active AND o.org_class = 'permanent'
        AND o.scope = $5
        AND NOT EXISTS (SELECT 1 FROM excluded e WHERE e.org_id = o.org_id)
        AND (o.org_name ILIKE $2 OR o.org_code ILIKE $2)
    ), selected_page AS (
      SELECT * FROM candidates ORDER BY org_name, org_id LIMIT $3 OFFSET $4
    ), ancestors AS (
      SELECT org_id AS target_id, parent_org_id, ARRAY[org_id] AS visited, ARRAY[org_name] AS names FROM selected_page
      UNION ALL
      SELECT a.target_id, p.parent_org_id, a.visited || p.org_id, p.org_name || a.names
      FROM ancestors a JOIN common.cm_organization_m p ON p.org_id = a.parent_org_id
      WHERE NOT p.org_id = ANY(a.visited)
    )
    SELECT (SELECT count(*)::int FROM candidates) AS total,
      coalesce(jsonb_agg(jsonb_build_object('id',p.org_id::text,'code',p.org_code,'name',p.org_name,
        'type',p.org_type,'scope',p.scope,'path',(SELECT a.names FROM ancestors a WHERE a.target_id=p.org_id ORDER BY cardinality(a.visited) DESC LIMIT 1))
        ORDER BY p.org_name,p.org_id),'[]'::jsonb) AS items
    FROM selected_page p`, excludeId, pattern, pageSize, (page - 1) * pageSize, query.scope);
    return { ...rows[0], page, pageSize };
  }

  private async write<T>(operation: (tx: OrganizationTransaction) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try { return await this.db.client.$transaction(operation, { isolationLevel: 'Serializable' }); }
      catch (error) {
        if (error instanceof Error && 'code' in error) {
          if (error.code === 'P2034' && attempt < 2) continue;
          if (error.code === 'P2034') throw new ConflictException('조직 또는 연결 정보가 변경됐습니다. 새로고침 후 다시 처리해 주세요.');
          if (error.code === 'P2002') throw new ConflictException('이미 사용 중인 조직 코드입니다.');
        }
        throw error;
      }
    }
  }

  async list(includeInactive = false) {
    const organizations = await this.db.client.organization.findMany({
      where: includeInactive ? {} : { isActive: true },
      orderBy: [{ parentOrgId: 'asc' }, { orgName: 'asc' }],
      select: {
        orgId: true,
        orgCode: true,
        orgName: true,
        orgType: true,
        orgClass: true,
        scope: true,
        levelType: true,
        parentOrgId: true,
        isActive: true,
        memo: true,
        createdAt: true,
        updatedAt: true,
        parent: { select: { orgId: true, orgCode: true, orgName: true } },
        children: { where: { isActive: true }, select: { orgId: true } },
        userRelations: { where: { isActive: true }, select: { userOrgRelationId: true } },
      },
    });
    return organizations.map((organization) => this.toSnapshot(organization));
  }

  async impact(orgId: bigint) {
    await this.assertExists(orgId, this.db.client);
    const [children, memberships, grants, authorities, permissions, requests] = await Promise.all([
      this.db.client.organization.findMany({ where: { parentOrgId: orgId, isActive: true }, select: { orgId: true, orgName: true } }),
      this.db.client.userOrganizationRelation.count({ where: { orgId, isActive: true } }),
      this.db.client.serviceGrant.count({ where: { orgId, isActive: true } }),
      this.db.client.approvalAuthority.count({ where: { orgId, isActive: true } }),
      this.db.client.organizationPermission.count({ where: { orgId, isActive: true } }),
      this.db.client.onboardingRequest.count({ where: { statusCode: 'pending', OR: [{ orgId }, { parentOrgId: orgId }] } }),
    ]);
    return { organizationId: orgId.toString(), children: children.map(item => ({ id: item.orgId.toString(), name: item.orgName })), memberships, grants, authorities, permissions, requests, canDeactivate: children.length === 0 && memberships === 0 };
  }

  async create(dto: CreateOrganizationDto, operatorUserId: bigint) {
    const parentOrgId = this.toOptionalId(dto.parentOrgId);
    if (!dto.orgName.trim()) throw new BadRequestException('조직명을 입력해 주세요.');
    const created = await this.write(async (tx) => {
      const scope = await resolveOrganizationScope(tx, parentOrgId, dto.scope);
      this.assertRequestedScope(dto.scope, scope);
      return tx.organization.create({
        data: {
          orgName: dto.orgName.trim(),
          orgType: dto.orgType,
          orgClass: 'permanent',
          scope,
          parentOrgId,
          memo: this.normalizeOptionalText(dto.memo),
          createdBy: operatorUserId,
          updatedBy: operatorUserId,
          lastSource: 'admin-organization-operations',
          lastActivity: 'organization.admin.create',
        },
      });
    });
    return this.getById(created.orgId);
  }

  async update(orgId: bigint, dto: UpdateOrganizationDto, operatorUserId: bigint) {
    if (dto.orgName !== undefined && !dto.orgName.trim()) throw new BadRequestException('조직명을 입력해 주세요.');
    await this.write(async (tx) => {
      const current = await this.assertExists(orgId, tx);
      let parentOrgId: bigint | null | undefined;
      if (dto.parentOrgId !== undefined) {
        parentOrgId = this.toOptionalId(dto.parentOrgId);
        await this.assertParentIsUsable(parentOrgId, tx);
        await this.assertNoHierarchyCycle(orgId, parentOrgId, tx);
      }
      if (dto.isActive === true) await this.assertParentIsUsable(parentOrgId === undefined ? current.parentOrgId : parentOrgId, tx);
      if (dto.isActive === false) await this.assertCanDeactivate(orgId, tx);

      const hierarchyChanged = dto.parentOrgId !== undefined || dto.scope !== undefined;
      const inheritedScope = hierarchyChanged
        ? await resolveOrganizationScope(tx, parentOrgId === undefined ? current.parentOrgId : parentOrgId, dto.scope ?? current.scope)
        : undefined;
      if (inheritedScope !== undefined) this.assertRequestedScope(dto.scope, inheritedScope);

      await tx.organization.update({
        where: { orgId },
        data: {
          ...(dto.orgName !== undefined ? { orgName: dto.orgName.trim() } : {}),
          ...(dto.orgType !== undefined ? { orgType: dto.orgType } : {}),
          ...(inheritedScope !== undefined ? { scope: inheritedScope } : {}),
          ...(parentOrgId !== undefined ? { parentOrgId } : {}),
          ...(dto.memo !== undefined ? { memo: this.normalizeOptionalText(dto.memo) } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
          updatedBy: operatorUserId,
          lastSource: 'admin-organization-operations',
          lastActivity: dto.isActive === false ? 'organization.admin.deactivate' : dto.isActive === true ? 'organization.admin.reactivate' : 'organization.admin.update',
        },
      });
      if (inheritedScope !== undefined) await inheritOrganizationScope(tx, orgId, inheritedScope, operatorUserId);
      if (dto.isActive === false) await this.revokeOrganizationRelations(orgId, operatorUserId, tx);
    });
    return this.getById(orgId);
  }

  private assertRequestedScope(requestedScope: string | undefined, resolvedScope: string): void {
    if (requestedScope !== undefined && requestedScope !== resolvedScope) {
      throw new BadRequestException('선택한 범위와 상위 조직의 범위가 다릅니다. 같은 범위의 상위 조직을 선택해 주세요.');
    }
  }

  async deactivate(orgId: bigint, operatorUserId: bigint) {
    await this.write(async (tx) => {
      await this.assertExists(orgId, tx);
      await this.assertCanDeactivate(orgId, tx);
      await tx.organization.update({ where: { orgId }, data: {
        isActive: false, updatedBy: operatorUserId, lastSource: 'admin-organization-operations', lastActivity: 'organization.admin.deactivate',
      } });
      await this.revokeOrganizationRelations(orgId, operatorUserId, tx);
    });
    return this.getById(orgId);
  }

  private async assertCanDeactivate(orgId: bigint, tx: OrganizationTransaction) {
    const [activeChildren, activeMemberships] = await Promise.all([
      tx.organization.count({ where: { parentOrgId: orgId, isActive: true } }),
      tx.userOrganizationRelation.count({ where: { orgId, isActive: true } }),
    ]);
    if (activeChildren > 0 || activeMemberships > 0) {
      throw new ConflictException(
        `활성 하위 조직 ${activeChildren}건과 활성 소속 ${activeMemberships}건을 먼저 이동하거나 비활성화해야 합니다.`,
      );
    }

  }

  private async revokeOrganizationRelations(orgId: bigint, operatorUserId: bigint, tx: OrganizationTransaction) {
    const metadata = { updatedBy: operatorUserId, lastSource: 'admin-organization-operations', lastActivity: 'organization.admin.deactivate-relations' };
    await tx.organizationPermission.updateMany({
      where: { orgId, isActive: true },
      data: {
        isActive: false,
        ...metadata,
      },
    });
    await tx.serviceGrant.updateMany({ where: { orgId, isActive: true }, data: { isActive: false, ...metadata } });
    await tx.approvalAuthority.updateMany({ where: { orgId, isActive: true }, data: { isActive: false, ...metadata } });
  }

  private async getById(orgId: bigint) {
    const organization = await this.db.client.organization.findUnique({
      where: { orgId },
      select: {
        orgId: true,
        orgCode: true,
        orgName: true,
        orgType: true,
        orgClass: true,
        scope: true,
        levelType: true,
        parentOrgId: true,
        isActive: true,
        memo: true,
        createdAt: true,
        updatedAt: true,
        parent: { select: { orgId: true, orgCode: true, orgName: true } },
        children: { where: { isActive: true }, select: { orgId: true } },
        userRelations: { where: { isActive: true }, select: { userOrgRelationId: true } },
      },
    });
    if (!organization) {
      throw new NotFoundException('조직을 찾을 수 없습니다.');
    }
    return this.toSnapshot(organization);
  }

  private toSnapshot(organization: {
    orgId: bigint;
    orgCode: string;
    orgName: string;
    orgType: string;
    orgClass: string;
    scope: string;
    levelType: string | null;
    parentOrgId: bigint | null;
    isActive: boolean;
    memo: string | null;
    createdAt: Date;
    updatedAt: Date;
    parent: { orgId: bigint; orgCode: string; orgName: string } | null;
    children: Array<{ orgId: bigint }>;
    userRelations: Array<{ userOrgRelationId: bigint }>;
  }) {
    return {
      ...organization,
      orgId: organization.orgId.toString(),
      parentOrgId: organization.parentOrgId?.toString() ?? null,
      parent: organization.parent
        ? { ...organization.parent, orgId: organization.parent.orgId.toString() }
        : null,
      activeChildCount: organization.children.length,
      activeMemberCount: organization.userRelations.length,
      children: undefined,
      userRelations: undefined,
    };
  }

  private async assertExists(orgId: bigint, tx: OrganizationTransaction) {
    const organization = await tx.organization.findUnique({
      where: { orgId },
      select: { orgId: true, parentOrgId: true, scope: true },
    });
    if (!organization) {
      throw new NotFoundException('조직을 찾을 수 없습니다.');
    }
    return organization;
  }

  private async assertParentIsUsable(parentOrgId: bigint | null, tx: OrganizationTransaction): Promise<void> {
    if (parentOrgId === null) return;
    const parent = await tx.organization.findUnique({
      where: { orgId: parentOrgId },
      select: { isActive: true, orgClass: true },
    });
    if (!parent || !parent.isActive || parent.orgClass !== 'permanent') {
      throw new BadRequestException('활성 permanent 상위 조직을 선택해야 합니다.');
    }
  }

  private async assertNoHierarchyCycle(orgId: bigint, parentOrgId: bigint | null, tx: OrganizationTransaction): Promise<void> {
    let cursor = parentOrgId;
    const visited = new Set<string>();
    while (cursor !== null) {
      if (cursor === orgId) {
        throw new BadRequestException('조직 계층에 순환 관계를 만들 수 없습니다.');
      }
      const key = cursor.toString();
      if (visited.has(key)) {
        throw new BadRequestException('기존 조직 계층에 순환 관계가 있습니다.');
      }
      visited.add(key);
      const parent = await tx.organization.findUnique({
        where: { orgId: cursor },
        select: { parentOrgId: true },
      });
      cursor = parent?.parentOrgId ?? null;
    }
  }

  private toOptionalId(value: string | null | undefined): bigint | null {
    if (value === null || value === undefined || value.trim() === '') return null;
    try {
      const id = BigInt(value);
      if (id < 1n || id > 9223372036854775807n) throw new Error('Invalid organization ID');
      return id;
    } catch {
      throw new BadRequestException('조직 ID 형식이 올바르지 않습니다.');
    }
  }

  private normalizeOptionalText(value: string | null | undefined): string | null {
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }
}
