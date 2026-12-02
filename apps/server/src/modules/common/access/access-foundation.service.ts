import type { AccessDecision, OnboardingServiceCode, SsooAppKey } from '@ssoo/types/common';
import { ScopedAccessService, accessApplication } from './scoped-access.service.js';
import { PlatformAdmissionService } from '../onboarding/platform-admission.service.js';
import { Injectable } from '@nestjs/common';
import type {
  PermissionExceptionAxis,
  PermissionResolutionTrace,
} from '@ssoo/types/common';
import { DatabaseService } from '../../../database/database.service.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';

const SYSTEM_OVERRIDE_PERMISSION_CODE = 'system.override';

interface PermissionExceptionBuckets {
  grantedPermissionCodes: Set<string>;
  revokedPermissionCodes: Set<string>;
}

interface PermissionResolutionContext {
  grantedPermissionCodes: Set<string>;
  policy: PermissionResolutionTrace;
  roleCode: string | null;
}

interface ResolveObjectPermissionContextOptions {
  user: TokenPayload;
  targetObjectType: string;
  targetObjectId: string;
  /** Stable database ID for common bindings; legacy exception keys remain unchanged. */
  scopedObjectId?: string;
  targetOrganizationId?: bigint | null;
  actionContext?: PermissionResolutionContext;
  domainGrantedPermissionCodes?: Iterable<string>;
}

@Injectable()
export class AccessFoundationService {
  constructor(
    private readonly db: DatabaseService,
    private readonly admission: PlatformAdmissionService = new PlatformAdmissionService(db),
    private readonly scopedAccess: ScopedAccessService = new ScopedAccessService(db),
  ) {}

  async getBusinessOrganizationScope(userId: bigint, service: 'pms' | 'bms'): Promise<bigint[] | null> {
    if (await this.admission.isPlatformAdmin(userId)) return null;
    const grants = (await this.admission.grants(userId)).filter((grant) => grant.serviceCode === service);
    // Explicit migration evidence preserves the pre-onboarding object policy.
    if (grants.some((grant) => grant.sourceCode === 'migration' || grant.sourceCode === 'bootstrap')) return null;
    return [...new Set(grants.flatMap((grant) => grant.orgId === null ? [] : [grant.orgId]))];
  }

  async getServiceRoleCodes(userId: bigint, service: OnboardingServiceCode): Promise<string[]> {
    if (await this.admission.isPlatformAdmin(userId)) return ['admin'];
    const grants = (await this.admission.grants(userId)).filter((grant) => grant.serviceCode === service);
    const currentRole = await this.getCurrentRoleCode(userId);
    return [...new Set(grants.map((grant) => grant.sourceCode === 'migration' || grant.sourceCode === 'bootstrap'
      ? currentRole ?? 'viewer' : grant.roleCode))];
  }

  /** Domains supply authoritative relationships; common storage owns the role's capabilities. */
  async getScopedRolePermissionCodes(application: SsooAppKey, roleCodes: string[], scope: string): Promise<Set<string>> {
    const rows = await this.db.client.rolePermission.findMany({
      where: {
        isActive: true, role: { roleCode: { in: roleCodes }, applicationCode: application, roleScopeCode: scope, isActive: true },
        permission: { isActive: true, domainCode: application },
      }, select: { permission: { select: { permissionCode: true } } },
    });
    return new Set(rows.map(row => row.permission.permissionCode));
  }

  async getUserOrganizationIds(userId: bigint, now: Date = new Date()): Promise<bigint[]> {
    const relations = await this.db.client.userOrganizationRelation.findMany({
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
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
          },
        ],
      },
      select: {
        orgId: true,
      },
    });

    return relations.map((relation) => relation.orgId);
  }

  async resolveActionPermissionContext(user: TokenPayload, organizationScope?: { serviceCode: 'pms' | 'bms'; organizationId: bigint | null }): Promise<PermissionResolutionContext> {
    const now = new Date();
    const userId = BigInt(user.userId);
    const [roleCode, userOrgIds, userPermissionExceptions] = await Promise.all([
      this.getCurrentRoleCode(userId),
      this.getUserOrganizationIds(userId, now),
      this.getUserPermissionExceptions({
        userId,
        now,
        exceptionAxis: 'action',
      }),
    ]);
    const [rolePermissionCodes, organizationPermissionCodes] = await Promise.all([
      roleCode ? this.getRolePermissionCodes(roleCode) : Promise.resolve(new Set<string>()),
      userOrgIds.length > 0
        ? this.getOrganizationPermissionCodes(userOrgIds, now)
        : Promise.resolve(new Set<string>()),
    ]);
    const grantedPermissionCodes = new Set<string>([
      ...rolePermissionCodes,
      ...organizationPermissionCodes,
    ]);

    for (const permissionCode of userPermissionExceptions.grantedPermissionCodes) {
      grantedPermissionCodes.add(permissionCode);
    }

    for (const permissionCode of userPermissionExceptions.revokedPermissionCodes) {
      grantedPermissionCodes.delete(permissionCode);
    }

    const admissionState = await this.admission.state(userId);
    if (!await this.admission.isPlatformAdmin(userId)) grantedPermissionCodes.delete(SYSTEM_OVERRIDE_PERMISSION_CODE);
    if (admissionState.status !== 'active') {
      grantedPermissionCodes.clear();
    } else if (!grantedPermissionCodes.has(SYSTEM_OVERRIDE_PERMISSION_CODE)) {
      const serviceGrants = await this.admission.grants(userId);
      // Migrated accounts retain their original action policy. New app roles are
      // resolved independently so a BMS manager is not a DMS/SNS manager.
      const scopedPermissions = new Set<string>();
      for (const grant of serviceGrants) {
        if (organizationScope && grant.sourceCode === 'approval' && grant.serviceCode === organizationScope.serviceCode && grant.orgId !== organizationScope.organizationId) continue;
        const prefix = `${grant.serviceCode}.`;
        if (grant.sourceCode === 'migration' || grant.sourceCode === 'bootstrap') {
          for (const code of grantedPermissionCodes) if (code.startsWith(prefix)) scopedPermissions.add(code);
        } else {
          const permissions = await this.getRolePermissionCodes(grant.roleCode);
          for (const code of permissions) if (code.startsWith(prefix)) scopedPermissions.add(code);
        }
      }
      for (const code of [...grantedPermissionCodes]) {
        if (/^(bms|pms|dms|sns)\./.test(code)) grantedPermissionCodes.delete(code);
      }
      for (const code of scopedPermissions) if (!userPermissionExceptions.revokedPermissionCodes.has(code)) grantedPermissionCodes.add(code);
    }
    const scopedDecisions: Record<string, AccessDecision> = {};
    if (admissionState.status === 'active') {
      const serviceGrants = await this.admission.grants(userId);
      const applications: SsooAppKey[] = organizationScope ? [organizationScope.serviceCode] : ['admin', 'bms', 'pms', 'dms', 'sns'];
      for (const application of applications) {
        const resolved = await this.scopedAccess.resolve({
          userId: user.userId, organizationIds: userOrgIds.map(id => id.toString()), application,
          organizationId: organizationScope?.organizationId?.toString(), evaluatedAt: now.toISOString(),
          admitted: application === 'admin' || grantedPermissionCodes.has(SYSTEM_OVERRIDE_PERMISSION_CODE)
            || serviceGrants.some(grant => grant.serviceCode === application),
        });
        Object.assign(scopedDecisions, resolved.decisions);
        for (const code of resolved.permissionCodes) {
          // Platform administrator admission remains owned by its protected existing assignment path.
          if (code !== SYSTEM_OVERRIDE_PERMISSION_CODE && !userPermissionExceptions.revokedPermissionCodes.has(code)) grantedPermissionCodes.add(code);
        }
      }
    }
    const hasSystemOverride = grantedPermissionCodes.has(SYSTEM_OVERRIDE_PERMISSION_CODE);
    this.reconcileScopedDecisions(scopedDecisions, grantedPermissionCodes, userPermissionExceptions.revokedPermissionCodes);

    return {
      grantedPermissionCodes,
      roleCode,
      policy: { ...this.createPolicyTrace({
        hasSystemOverride,
        grantedPermissionCodes,
        rolePermissionCodes,
        organizationPermissionCodes,
        userGrantedPermissionCodes: userPermissionExceptions.grantedPermissionCodes,
        userRevokedPermissionCodes: userPermissionExceptions.revokedPermissionCodes,
      }), scopedDecisions },
    };
  }

  async resolveObjectPermissionContext(
    options: ResolveObjectPermissionContextOptions,
  ): Promise<PermissionResolutionContext> {
    const now = new Date();
    const userId = BigInt(options.user.userId);
    const actionContext =
      options.actionContext ?? await this.resolveActionPermissionContext(options.user);
    const grantedPermissionCodes = new Set(actionContext.grantedPermissionCodes);
    const domainGrantedPermissionCodes = new Set(options.domainGrantedPermissionCodes ?? []);

    for (const permissionCode of domainGrantedPermissionCodes) {
      grantedPermissionCodes.add(permissionCode);
    }

    const scopedDecisions = { ...actionContext.policy.scopedDecisions };
    const application = accessApplication(options.targetObjectType.split('.')[0]);
    if (application) {
      const resolved = await this.scopedAccess.resolve({
        userId: options.user.userId,
        organizationIds: (await this.getUserOrganizationIds(userId, now)).map(id => id.toString()),
        application, organizationId: options.targetOrganizationId?.toString(),
        objectType: options.targetObjectType, objectId: options.scopedObjectId ?? options.targetObjectId,
        evaluatedAt: now.toISOString(), admitted: (await this.admission.state(userId)).status === 'active',
      });
      Object.assign(scopedDecisions, resolved.decisions);
      for (const code of resolved.permissionCodes) {
        if (code !== SYSTEM_OVERRIDE_PERMISSION_CODE && !actionContext.policy.userRevokedPermissionCodes.includes(code)) grantedPermissionCodes.add(code);
      }
    }

    const objectPermissionExceptions = await this.getUserPermissionExceptions({
      userId,
      now,
      exceptionAxis: 'object',
      targetObjectType: options.targetObjectType,
      targetObjectId: options.targetObjectId,
    });

    for (const permissionCode of objectPermissionExceptions.grantedPermissionCodes) {
      grantedPermissionCodes.add(permissionCode);
    }

    for (const permissionCode of objectPermissionExceptions.revokedPermissionCodes) {
      grantedPermissionCodes.delete(permissionCode);
    }

    const userIdForAdmission = BigInt(options.user.userId);
    if ((await this.admission.state(userIdForAdmission)).status !== 'active') grantedPermissionCodes.clear();
    else if (!actionContext.policy.hasSystemOverride) {
      const grants = await this.admission.grants(userIdForAdmission);
      for (const code of [...grantedPermissionCodes]) {
        const prefix = code.split('.')[0];
        if (!['bms', 'pms', 'dms', 'sns'].includes(prefix)) continue;
        const serviceGrants = grants.filter((grant) => grant.serviceCode === prefix && (options.targetOrganizationId === undefined || grant.sourceCode !== 'approval' || grant.orgId === options.targetOrganizationId));
        if (!serviceGrants.length || (serviceGrants.every((grant) => grant.sourceCode === 'approval' && grant.roleCode === 'viewer') && !code.endsWith('.read'))) grantedPermissionCodes.delete(code);
      }
    }
    this.reconcileScopedDecisions(scopedDecisions, grantedPermissionCodes, objectPermissionExceptions.revokedPermissionCodes);
    return {
      grantedPermissionCodes,
      roleCode: actionContext.roleCode,
      policy: {
        ...actionContext.policy,
        scopedDecisions,
        grantedPermissionCodes: this.toSortedCodes(grantedPermissionCodes),
        domainGrantedPermissionCodes: this.toSortedCodes(domainGrantedPermissionCodes),
        objectGrantedPermissionCodes: this.toSortedCodes(
          objectPermissionExceptions.grantedPermissionCodes,
        ),
        objectRevokedPermissionCodes: this.toSortedCodes(
          objectPermissionExceptions.revokedPermissionCodes,
        ),
      },
    };
  }

  private reconcileScopedDecisions(decisions: Record<string, AccessDecision>, granted: Set<string>, revoked: Set<string>) {
    for (const [code, decision] of Object.entries(decisions)) {
      if (decision.allowed && !granted.has(code)) decisions[code] = { ...decision, allowed: false,
        reason: revoked.has(code) ? 'explicit-revoke' : code === SYSTEM_OVERRIDE_PERMISSION_CODE ? 'protected-platform-role' : 'admission-restriction' };
    }
  }

  private createPolicyTrace(options: {
    hasSystemOverride: boolean;
    grantedPermissionCodes: Iterable<string>;
    rolePermissionCodes?: Iterable<string>;
    organizationPermissionCodes?: Iterable<string>;
    userGrantedPermissionCodes?: Iterable<string>;
    userRevokedPermissionCodes?: Iterable<string>;
    domainGrantedPermissionCodes?: Iterable<string>;
    objectGrantedPermissionCodes?: Iterable<string>;
    objectRevokedPermissionCodes?: Iterable<string>;
  }): PermissionResolutionTrace {
    return {
      hasSystemOverride: options.hasSystemOverride,
      grantedPermissionCodes: this.toSortedCodes(options.grantedPermissionCodes),
      rolePermissionCodes: this.toSortedCodes(options.rolePermissionCodes),
      organizationPermissionCodes: this.toSortedCodes(options.organizationPermissionCodes),
      userGrantedPermissionCodes: this.toSortedCodes(options.userGrantedPermissionCodes),
      userRevokedPermissionCodes: this.toSortedCodes(options.userRevokedPermissionCodes),
      domainGrantedPermissionCodes: this.toSortedCodes(options.domainGrantedPermissionCodes),
      objectGrantedPermissionCodes: this.toSortedCodes(options.objectGrantedPermissionCodes),
      objectRevokedPermissionCodes: this.toSortedCodes(options.objectRevokedPermissionCodes),
    };
  }

  private toSortedCodes(codes?: Iterable<string>): string[] {
    return Array.from(new Set(codes ?? [])).sort((left, right) => left.localeCompare(right));
  }

  async getCurrentRoleCode(userId: bigint): Promise<string | null> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: {
        roleCode: true,
      },
    });

    return user?.roleCode ?? null;
  }

  private async getRolePermissionCodes(roleCode: string): Promise<Set<string>> {
    const rolePermissions = await this.db.client.rolePermission.findMany({
      where: {
        isActive: true,
        permission: { isActive: true },
        role: {
          roleCode,
          applicationCode: null,
          isActive: true,
        },
      },
      select: {
        permission: {
          select: {
            permissionCode: true,
          },
        },
      },
    });

    return new Set(
      rolePermissions.map((relation) => relation.permission.permissionCode),
    );
  }

  private async getOrganizationPermissionCodes(
    orgIds: bigint[],
    now: Date,
  ): Promise<Set<string>> {
    const organizationPermissions = await this.db.client.organizationPermission.findMany({
      where: {
        orgId: { in: orgIds },
        isActive: true,
        permission: { isActive: true },
        organization: {
          isActive: true,
          orgClass: 'permanent',
        },
        AND: [
          {
            OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: now } }],
          },
          {
            OR: [{ effectiveTo: null }, { effectiveTo: { gt: now } }],
          },
        ],
      },
      select: {
        permission: {
          select: {
            permissionCode: true,
          },
        },
      },
    });

    return new Set(
      organizationPermissions.map((relation) => relation.permission.permissionCode),
    );
  }

  private async getUserPermissionExceptions(options: {
    userId: bigint;
    now: Date;
    exceptionAxis: PermissionExceptionAxis;
    targetObjectType?: string;
    targetObjectId?: string;
  }): Promise<PermissionExceptionBuckets> {
    const permissionExceptions = await this.db.client.userPermissionException.findMany({
      where: {
        userId: options.userId,
        isActive: true,
        permission: { isActive: true },
        exceptionAxis: options.exceptionAxis,
        targetOrgId: options.exceptionAxis === 'action' ? null : undefined,
        targetObjectType:
          options.exceptionAxis === 'action' ? null : options.targetObjectType,
        targetObjectId:
          options.exceptionAxis === 'action' ? null : options.targetObjectId,
        OR: [{ expiresAt: null }, { expiresAt: { gt: options.now } }],
      },
      select: {
        effectType: true,
        permission: {
          select: {
            permissionCode: true,
          },
        },
      },
    });

    const grantedPermissionCodes = new Set<string>();
    const revokedPermissionCodes = new Set<string>();

    for (const exception of permissionExceptions) {
      if (exception.effectType === 'revoke') {
        revokedPermissionCodes.add(exception.permission.permissionCode);
        continue;
      }

      grantedPermissionCodes.add(exception.permission.permissionCode);
    }

    return {
      grantedPermissionCodes,
      revokedPermissionCodes,
    };
  }
}
