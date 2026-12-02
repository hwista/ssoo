import { Injectable } from '@nestjs/common';
import type {
  AccessDecision, AccessEvaluationContext, AccessRoleAssignment, AccessRoleDefinition,
  AccessScope, SsooAppKey,
} from '@ssoo/types/common';
import { DatabaseService } from '../../../database/database.service.js';
import { evaluateScopedAccess, effectiveAccessRoles } from './scoped-access.js';

const APPLICATIONS: readonly SsooAppKey[] = ['admin', 'bms', 'pms', 'dms', 'sns'];
export function accessApplication(value: string | null | undefined): SsooAppKey | null {
  return APPLICATIONS.find(application => application === value) ?? null;
}

export function assignmentScope(row: {
  scopeKind: string; applicationCode: string | null; organizationId: bigint | null;
  objectType: string | null; objectId: string | null;
}): AccessScope | null {
  if (row.scopeKind === 'platform') return { kind: 'platform' };
  const application = accessApplication(row.applicationCode);
  if (!application) return null;
  if (row.scopeKind === 'application') return { kind: 'application', application };
  if (row.scopeKind === 'organization' && row.organizationId) {
    return { kind: 'organization', application, organizationId: row.organizationId.toString() };
  }
  if (row.scopeKind === 'object' && row.objectType && row.objectId) {
    return { kind: 'object', application, objectType: row.objectType, objectId: row.objectId };
  }
  return null;
}

@Injectable()
export class ScopedAccessService {
  constructor(private readonly db: DatabaseService) {}

  async resolve(context: Omit<AccessEvaluationContext, 'permissionCode'>): Promise<{
    permissionCodes: Set<string>; decisions: Record<string, AccessDecision>; roleCodes: string[];
  }> {
    const rows = await this.db.client.accessRoleAssignment.findMany({
      where: {
        OR: [
          { principalKind: 'user', principalId: BigInt(context.userId) },
          { principalKind: 'organization', principalId: { in: context.organizationIds.map(id => BigInt(id)) } },
        ],
        AND: [{ OR: [{ applicationCode: null }, { applicationCode: context.application }] }],
      },
      include: { role: { include: { rolePermissions: {
        where: { isActive: true, permission: { isActive: true } }, include: { permission: true },
      } } } },
      orderBy: { id: 'asc' },
    });
    const roles = new Map<string, AccessRoleDefinition>();
    const assignments: AccessRoleAssignment[] = [];
    for (const row of rows) {
      const scope = assignmentScope(row);
      if (!scope || (row.principalKind !== 'user' && row.principalKind !== 'organization')) continue;
      // Unknown app values fail closed; null explicitly denotes a platform role.
      const application = accessApplication(row.role.applicationCode);
      if (row.role.applicationCode !== null && application === null) continue;
      roles.set(row.roleId.toString(), {
        id: row.roleId.toString(), code: row.role.roleCode, name: row.role.roleName,
        application, active: row.role.isActive,
        permissionCodes: row.role.rolePermissions
          .filter(entry => entry.permission.domainCode === context.application
            || (context.application === 'admin' && ['common', 'system'].includes(entry.permission.domainCode)))
          .map(entry => entry.permission.permissionCode),
      });
      assignments.push({
        id: row.id.toString(), roleId: row.roleId.toString(), scope,
        principal: { kind: row.principalKind, id: row.principalId.toString() },
        active: row.isActive, effectiveFrom: row.effectiveFrom?.toISOString() ?? null,
        effectiveTo: row.effectiveTo?.toISOString() ?? null, source: row.lastSource ?? 'platform',
      });
    }
    const definitions = [...roles.values()];
    const decisions: Record<string, AccessDecision> = {};
    const permissionCodes = new Set<string>();
    for (const permissionCode of new Set(definitions.flatMap(role => role.permissionCodes))) {
      const decision = evaluateScopedAccess({ ...context, permissionCode }, definitions, assignments, []);
      decisions[permissionCode] = decision;
      if (decision.allowed) permissionCodes.add(permissionCode);
    }
    return { permissionCodes, decisions, roleCodes: effectiveAccessRoles(context, definitions, assignments).map(role => role.code) };
  }
}
