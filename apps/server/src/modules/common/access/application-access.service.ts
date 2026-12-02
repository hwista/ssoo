import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { AccessScope, SsooAppKey, ApplicationAccessAssignment } from '@ssoo/types/common';
import { DatabaseService } from '../../../database/database.service.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';
import { AccessFoundationService } from './access-foundation.service.js';
import { accessApplication, assignmentScope } from './scoped-access.service.js';
import { assertParticipationReason, assertMembershipPeriod, participationId } from '../onboarding/participation-write.service.js';
import type { CreateAccessRoleDto, SaveAccessAssignmentDto, SaveAccessRoleDto } from './dto/scoped-access.dto.js';
import { AccessObjectRegistry } from './access-object-registry.js';

const revision = (value: unknown) => createHash('sha256').update(JSON.stringify(value, (_key, item: unknown) => typeof item === 'bigint' ? item.toString() : item)).digest('hex');

export function accessScopeColumns(application: SsooAppKey, scope: AccessScope) {
  if (!scope || typeof scope !== 'object' || Array.isArray(scope)) throw new BadRequestException('권한 적용 범위를 선택해 주세요.');
  if (scope.kind === 'platform' || scope.application !== application) throw new BadRequestException('선택한 앱 안의 권한 범위를 지정해 주세요.');
  const base = { applicationCode: application, organizationId: null as bigint | null, objectType: null as string | null, objectId: null as string | null };
  const allowed = new Set(['kind', 'application']);
  if (scope.kind === 'organization') allowed.add('organizationId');
  if (scope.kind === 'object') { allowed.add('objectType'); allowed.add('objectId'); }
  if (Object.keys(scope).some(key => !allowed.has(key))) throw new BadRequestException('권한 범위에 다른 범위의 필드를 함께 지정할 수 없습니다.');
  if (scope.kind === 'application') return { ...base, scopeKind: scope.kind, scopeKey: `application:${application}` };
  if (scope.kind === 'organization') {
    const organizationId = participationId(scope.organizationId);
    return { ...base, organizationId, scopeKind: scope.kind, scopeKey: `organization:${application}:${organizationId}` };
  }
  if (scope.kind === 'object' && typeof scope.objectType === 'string' && typeof scope.objectId === 'string'
    && scope.objectType.startsWith(`${application}.`) && /^[a-z][a-z0-9.\-]{1,100}$/.test(scope.objectType)
    && /^[A-Za-z0-9_\-.]{1,200}$/.test(scope.objectId)) {
    return { ...base, objectType: scope.objectType, objectId: scope.objectId, scopeKind: scope.kind, scopeKey: `object:${application}:${scope.objectType}:${scope.objectId}` };
  }
  throw new BadRequestException('권한 대상의 유형과 식별자를 확인해 주세요.');
}

@Injectable()
export class ApplicationAccessService {
  constructor(private readonly db: DatabaseService, private readonly foundation: AccessFoundationService, private readonly objects: AccessObjectRegistry) {}

  async authorize(applicationCode: string, actor: TokenPayload) {
    const application = accessApplication(applicationCode);
    if (!application) throw new BadRequestException('등록된 앱을 선택해 주세요.');
    const context = await this.foundation.resolveActionPermissionContext(actor);
    if (!context.policy.hasSystemOverride && !context.grantedPermissionCodes.has(`${application}.access.manage`)) {
      throw new ForbiddenException('선택한 앱의 메뉴·역할을 관리할 권한이 없습니다.');
    }
    return application;
  }

  async isPlatformAdministrator(actor: TokenPayload) {
    return (await this.foundation.resolveActionPermissionContext(actor)).policy.hasSystemOverride;
  }

  async catalog(applicationCode: string, actor: TokenPayload) {
    const application = await this.authorize(applicationCode, actor);
    const permissions = await this.db.client.permission.findMany({
      where: { isActive: true, domainCode: application }, orderBy: [{ sortOrder: 'asc' }, { permissionCode: 'asc' }],
      select: { permissionCode: true, permissionName: true, description: true },
    });
    return { application, permissions, objectTypes: this.objects.types(application) };
  }

  async roles(applicationCode: string, actor: TokenPayload) {
    const application = await this.authorize(applicationCode, actor);
    const rows = await this.db.client.role.findMany({
      where: { applicationCode: application }, orderBy: [{ sortOrder: 'asc' }, { roleCode: 'asc' }],
      include: { rolePermissions: { where: { isActive: true, permission: { isActive: true } }, include: { permission: true } }, _count: { select: { accessAssignments: true } } },
    });
    return rows.map(row => ({
      id: row.roleId.toString(), code: row.roleCode, name: row.roleName, application,
      description: row.description, active: row.isActive, scopeType: row.roleScopeCode,
      permissionCodes: row.rolePermissions.map(entry => entry.permission.permissionCode).sort(),
      assignmentCount: row._count.accessAssignments,
      revision: this.roleRevision(row),
    }));
  }

  private roleRevision(row: { updatedAt: Date; isActive: boolean; rolePermissions: { permission: { permissionCode: string } }[] }) {
    return revision([row.updatedAt, row.isActive, row.rolePermissions.map(entry => entry.permission.permissionCode).sort()]);
  }

  async createRole(applicationCode: string, actor: TokenPayload, dto: CreateAccessRoleDto) {
    const application = await this.authorize(applicationCode, actor);
    assertParticipationReason(dto.reason);
    if (!/^[a-z][a-z0-9._-]{0,80}$/.test(dto.code) || !dto.name.trim()) throw new BadRequestException('역할 코드와 이름을 확인해 주세요.');
    const code = `${application}.${dto.code}`;
    try {
      await this.db.client.role.create({ data: {
        roleCode: code, roleName: dto.name.trim(), applicationCode: application, roleScopeCode: 'application',
        description: dto.description?.trim() || null, createdBy: BigInt(actor.userId), updatedBy: BigInt(actor.userId),
        lastSource: 'platform-access', lastActivity: 'role.create', memo: dto.reason.trim(),
      } });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') throw new ConflictException('같은 코드의 역할이 있습니다.');
      throw error;
    }
    return (await this.roles(application, actor)).find(role => role.code === code)!;
  }

  async saveRole(applicationCode: string, id: string, actor: TokenPayload, dto: SaveAccessRoleDto) {
    const application = await this.authorize(applicationCode, actor);
    const roleId = participationId(id);
    assertParticipationReason(dto.reason);
    await this.db.client.$transaction(async tx => {
      await tx.$queryRaw`SELECT role_id FROM common.cm_role_m WHERE role_id=${roleId} FOR UPDATE`;
      const role = await tx.role.findFirst({ where: { roleId, applicationCode: application, isActive: true },
        include: { rolePermissions: { where: { isActive: true, permission: { isActive: true } }, include: { permission: true } } } });
      if (!role) throw new NotFoundException('이 앱의 활성 역할을 찾을 수 없습니다.');
      if (this.roleRevision(role) !== dto.expectedRevision) throw new ConflictException('역할이 변경됐습니다. 최신 내용을 조회한 뒤 다시 저장해 주세요.');
      const codes = [...new Set(dto.permissionCodes)];
      const permissions = await tx.permission.findMany({ where: { permissionCode: { in: codes }, domainCode: application, isActive: true } });
      if (permissions.length !== codes.length) throw new BadRequestException('선택한 앱의 활성 기능 권한만 연결할 수 있습니다.');
      const audit = { updatedBy: BigInt(actor.userId), lastSource: 'platform-access', lastActivity: 'role.permissions.update', memo: dto.reason.trim() };
      await tx.rolePermission.updateMany({ where: { roleId, isActive: true, permissionId: { notIn: permissions.map(permission => permission.permissionId) } }, data: { isActive: false, ...audit } });
      for (const permission of permissions) {
        await tx.rolePermission.upsert({ where: { ux_cm_role_permission_r_role_permission: { roleId, permissionId: permission.permissionId } },
          create: { roleId, permissionId: permission.permissionId, createdBy: BigInt(actor.userId), ...audit }, update: { isActive: true, ...audit } });
      }
      await tx.role.update({ where: { roleId }, data: audit });
    });
    return (await this.roles(application, actor)).find(role => role.id === id)!;
  }

  async assignments(applicationCode: string, actor: TokenPayload) {
    const application = await this.authorize(applicationCode, actor);
    const rows = await this.db.client.accessRoleAssignment.findMany({ where: { applicationCode: application }, include: { role: true }, orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }] });
    const users = await this.db.user.findMany({ where: { id: { in: rows.filter(row => row.principalKind === 'user').map(row => row.principalId) } }, select: { id: true, userName: true, displayName: true } });
    const organizations = await this.db.client.organization.findMany({ where: { orgId: { in: rows.flatMap(row => [...(row.principalKind === 'organization' ? [row.principalId] : []), ...(row.organizationId ? [row.organizationId] : [])]) } }, select: { orgId: true, orgName: true } });
    const names = new Map<string, string>([...users.map(user => [`user:${user.id}`, user.displayName || user.userName] as const), ...organizations.map(org => [`organization:${org.orgId}`, org.orgName] as const)]);
    return Promise.all(rows.map(async (row): Promise<ApplicationAccessAssignment> => {
      const scope = assignmentScope(row);
      if (!scope || (row.principalKind !== 'user' && row.principalKind !== 'organization')) throw new BadRequestException('저장된 권한 범위가 올바르지 않습니다.');
      let scopeName = '앱 전체';
      if (scope.kind === 'organization') scopeName = names.get(`organization:${scope.organizationId}`) ?? '삭제된 조직';
      if (scope.kind === 'object') {
        try { scopeName = (await this.objects.resolve(application, scope.objectType, scope.objectId)).label; }
        catch (error) { if (error instanceof NotFoundException) scopeName = '삭제되거나 종료된 대상'; else throw error; }
      }
      return {
      id: row.id.toString(), principal: { kind: row.principalKind, id: row.principalId.toString() },
      principalName: names.get(`${row.principalKind}:${row.principalId}`) ?? '삭제된 대상',
      roleId: row.roleId.toString(), roleName: row.role.roleName, scope, scopeName,
      effectiveFrom: row.effectiveFrom?.toISOString() ?? null, effectiveTo: row.effectiveTo?.toISOString() ?? null,
      active: row.isActive, reason: row.memo ?? '', revision: revision(row),
    }; }));
  }

  async subjects(applicationCode: string, actor: TokenPayload, kind: string, query: string) {
    const application = await this.authorize(applicationCode, actor);
    const filter = query.slice(0, 100);
    if (kind === 'organization') {
      const rows = await this.db.client.organization.findMany({ where: { isActive: true, orgClass: 'permanent', orgName: { contains: filter, mode: 'insensitive' } }, select: { orgId: true, orgName: true }, take: 30, orderBy: { orgName: 'asc' } });
      return rows.map(row => ({ id: row.orgId.toString(), label: row.orgName }));
    }
    if (kind !== 'user') throw new BadRequestException('사용자 또는 조직을 선택해 주세요.');
    const context = await this.foundation.resolveActionPermissionContext(actor);
    // Admin's personal workspace is admitted through platform participation, not a service grant.
    const serviceUsers = context.policy.hasSystemOverride || application === 'admin' ? null : await this.db.client.serviceGrant.findMany({ where: { serviceCode: application, isActive: true, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, select: { userId: true } });
    const rows = await this.db.user.findMany({ where: { isActive: true, ...(serviceUsers ? { id: { in: serviceUsers.map(row => row.userId) } } : {}), OR: [{ userName: { contains: filter, mode: 'insensitive' } }, { displayName: { contains: filter, mode: 'insensitive' } }, { authAccount: { loginId: { contains: filter, mode: 'insensitive' } } }] }, select: { id: true, userName: true, displayName: true, authAccount: { select: { loginId: true } } }, take: 30, orderBy: { userName: 'asc' } });
    return rows.map(row => ({ id: row.id.toString(), label: `${row.displayName || row.userName} (${row.authAccount?.loginId ?? row.id})` }));
  }

  async objectOptions(applicationCode: string, actor: TokenPayload, type: string, query: string) {
    return this.objects.search(await this.authorize(applicationCode, actor), type, query);
  }

  async saveAssignment(applicationCode: string, id: string | null, actor: TokenPayload, dto: SaveAccessAssignmentDto) {
    const application = await this.authorize(applicationCode, actor);
    assertParticipationReason(dto.reason);
    const principalId = participationId(dto.principalId);
    const roleId = participationId(dto.roleId);
    const scope = accessScopeColumns(application, dto.scope);
    if (dto.active && scope.objectType && scope.objectId) await this.objects.resolve(application, scope.objectType, scope.objectId);
    const effectiveFrom = dto.effectiveFrom ? new Date(dto.effectiveFrom) : null;
    const effectiveTo = dto.effectiveTo ? new Date(dto.effectiveTo) : null;
    assertMembershipPeriod(effectiveFrom, effectiveTo);
    const assignmentId = id ? participationId(id) : null;
    try {
      await this.db.client.$transaction(async tx => {
        const role = await tx.role.findFirst({ where: { roleId, applicationCode: application, ...(dto.active ? { isActive: true } : {}) } });
        if (!role) throw new BadRequestException('이 앱의 역할을 선택해 주세요.');
        if (dto.active) assertRoleScope(role.roleScopeCode, dto.scope);
        const principalExists = dto.principalKind === 'user'
          ? await tx.user.count({ where: { id: principalId, isActive: true } })
          : await tx.organization.count({ where: { orgId: principalId, isActive: true, orgClass: 'permanent' } });
        if (dto.active && !principalExists) throw new BadRequestException('활성 사용자 또는 조직을 선택해 주세요.');
        if (dto.active && scope.organizationId && !await tx.organization.count({ where: { orgId: scope.organizationId, isActive: true, orgClass: 'permanent' } })) throw new BadRequestException('활성 대상 조직을 선택해 주세요.');
        const audit = { updatedBy: BigInt(actor.userId), memo: dto.reason.trim(), lastSource: 'platform-access', lastActivity: dto.active ? 'role.assignment.save' : 'role.assignment.revoke' };
        const data = { principalKind: dto.principalKind, principalId, roleId, ...scope, effectiveFrom, effectiveTo, isActive: dto.active, ...audit };
        if (assignmentId) {
          await tx.$queryRaw`SELECT assignment_id FROM common.cm_access_role_assignment_r WHERE assignment_id=${assignmentId} FOR UPDATE`;
          const existing = await tx.accessRoleAssignment.findFirst({ where: { id: assignmentId, applicationCode: application }, include: { role: true } });
          if (!existing) throw new NotFoundException('이 앱의 역할 할당을 찾을 수 없습니다.');
          if (revision(existing) !== dto.expectedRevision) throw new ConflictException('할당이 변경됐습니다. 새로고침 후 다시 처리해 주세요.');
          if (existing.roleId !== roleId || existing.principalKind !== dto.principalKind || existing.principalId !== principalId || existing.scopeKey !== scope.scopeKey) throw new BadRequestException('대상·역할·범위는 변경할 수 없습니다. 기존 할당을 회수하고 새로 부여해 주세요.');
          await tx.accessRoleAssignment.update({ where: { id: assignmentId }, data });
        } else {
          await tx.accessRoleAssignment.create({ data: { ...data, createdBy: BigInt(actor.userId) } });
        }
      });
    } catch (error) {
      if (typeof error === 'object' && error && 'code' in error && error.code === 'P2002') throw new ConflictException('동일한 역할 할당이 있습니다. 기존 할당을 변경하거나 재부여해 주세요.');
      throw error;
    }
    return this.assignments(application, actor);
  }
}

/** Domain relationship roles cannot be widened into organization/application grants. */
export function assertRoleScope(roleScope: string, scope: AccessScope) {
  if (roleScope.startsWith('object:') && (scope.kind !== 'object' || scope.objectType !== roleScope.slice('object:'.length))) {
    throw new BadRequestException('이 역할은 지정된 업무 대상에만 부여할 수 있습니다.');
  }
}
