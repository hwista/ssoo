import { ForbiddenException } from '@nestjs/common';
import type { PermissionResolutionTrace } from '@ssoo/types/common';
import type { DatabaseService } from '../../../database/database.service.js';
import type { AccessFoundationService } from '../../common/access/access-foundation.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import type { PlatformAdmissionService } from '../../common/onboarding/platform-admission.service.js';
import { BmsAccessService } from './access.service.js';

const basePolicy = (patch: Partial<PermissionResolutionTrace> = {}): PermissionResolutionTrace => ({
  hasSystemOverride: false,
  grantedPermissionCodes: [],
  rolePermissionCodes: [],
  organizationPermissionCodes: [],
  userGrantedPermissionCodes: [],
  userRevokedPermissionCodes: [],
  domainGrantedPermissionCodes: [],
  objectGrantedPermissionCodes: [],
  objectRevokedPermissionCodes: [],
  ...patch,
});

const testUser: TokenPayload = {
  userId: '4',
  loginId: 'am.park',
  userName: '박영업',
};

function createService(options?: {
  actionPermissionCodes?: string[];
  objectRevokedPermissionCodes?: string[];
  systemOverride?: boolean;
  row?: Partial<{
    ownerName: string;
    ownerUserId: bigint | null;
  }>;
  customerRow?: Partial<{
    ownerName: string;
    ownerUserId: bigint | null;
  }>;
}) {
  const row = {
    id: 1n,
    opportunityCode: 'bms-opp-001',
    opportunityGroupCode: 'bms-opp-001',
    ownerName: options?.row?.ownerName ?? '김민준',
    ownerUserId: options?.row?.ownerUserId === undefined ? 4n : options.row.ownerUserId,
  };
  const customerRow = {
    id: 201n,
    customerCode: 'bms-cust-001',
    ownerName: options?.customerRow?.ownerName ?? '김민준',
    ownerUserId: options?.customerRow?.ownerUserId === undefined ? 4n : options.customerRow.ownerUserId,
  };
  const calls = {
    findFirst: [] as unknown[],
    findCustomerFirst: [] as unknown[],
    resolveObject: [] as unknown[],
  };
  const db = {
    client: {
      bmsOpportunity: {
        findFirst: async (args: unknown) => {
          calls.findFirst.push(args);
          return row;
        },
      },
      bmsCustomer: {
        findFirst: async (args: unknown) => {
          calls.findCustomerFirst.push(args);
          return customerRow;
        },
      },
      userOrganizationRelation: { findMany: async () => [] },
      organization: { findMany: async () => [] },
      bmsOrgUnit: { findMany: async () => [] },
    },
  } as unknown as DatabaseService;
  const actionPermissionCodes = new Set(options?.actionPermissionCodes ?? []);
  const objectRevokedPermissionCodes = new Set(options?.objectRevokedPermissionCodes ?? []);
  const accessFoundation = {
    getBusinessOrganizationScope: async () => null,
    getScopedRolePermissionCodes: async (_app: string, roleCodes: string[]) => new Set(roleCodes.includes('bms.opportunity-owner') ? ['bms.opportunity.read', 'bms.opportunity.write'] : roleCodes.includes('bms.customer-owner') ? ['bms.customer.read', 'bms.customer.write', 'bms.customer.activity.read', 'bms.customer.activity.write'] : []),
    resolveActionPermissionContext: async () => ({
      grantedPermissionCodes: new Set(actionPermissionCodes),
      roleCode: 'user',
      policy: basePolicy({
        hasSystemOverride: options?.systemOverride === true,
        grantedPermissionCodes: Array.from(actionPermissionCodes).sort(),
        rolePermissionCodes: Array.from(actionPermissionCodes).sort(),
      }),
    }),
    resolveObjectPermissionContext: async (args: {
      actionContext: { grantedPermissionCodes: Set<string>; policy: PermissionResolutionTrace; roleCode: string | null };
      domainGrantedPermissionCodes?: Iterable<string>;
    }) => {
      calls.resolveObject.push(args);
      const domainPermissionCodes = Array.from(args.domainGrantedPermissionCodes ?? []);
      const grantedPermissionCodes = new Set([
        ...args.actionContext.grantedPermissionCodes,
        ...domainPermissionCodes,
      ]);
      for (const permissionCode of objectRevokedPermissionCodes) {
        grantedPermissionCodes.delete(permissionCode);
      }

      return {
        grantedPermissionCodes,
        roleCode: args.actionContext.roleCode,
        policy: {
          ...args.actionContext.policy,
          grantedPermissionCodes: Array.from(grantedPermissionCodes).sort(),
          domainGrantedPermissionCodes: domainPermissionCodes.sort(),
          objectRevokedPermissionCodes: Array.from(objectRevokedPermissionCodes).sort(),
        },
      };
    },
  } as unknown as AccessFoundationService;

  return {
    service: new BmsAccessService(db, accessFoundation, { grants: async () => [] } as unknown as PlatformAdmissionService),
    calls,
  };
}

describe('BmsAccessService', () => {
  it('uses database IDs for scoped assignments while preserving legacy exception codes', async () => {
    const { service, calls } = createService();
    await service.getOpportunityAccess('bms-opp-001', testUser);
    await service.getCustomerAccess('bms-cust-001', testUser);
    expect(calls.resolveObject).toEqual([
      expect.objectContaining({ targetObjectType: 'bms.opportunity', targetObjectId: 'bms-opp-001', scopedObjectId: '1' }),
      expect.objectContaining({ targetObjectType: 'bms.customer', targetObjectId: 'bms-cust-001', scopedObjectId: '201' }),
    ]);
  });
  it('returns global BMS opportunity access from role permissions', async () => {
    const { service } = createService({
      actionPermissionCodes: ['bms.opportunity.read', 'bms.opportunity.write'],
    });

    const result = await service.getGlobalOpportunityAccess(testUser);

    expect(result.features).toEqual({
      canViewOpportunity: true,
      canCreateOpportunity: true,
      canEditOpportunity: true,
      canConfirmOpportunity: false,
      canAddVersion: false,
    });
    expect(result.policy.grantedPermissionCodes).toEqual(['bms.opportunity.read', 'bms.opportunity.write']);
  });

  it('adds owner-user baseline permissions before object exception resolution', async () => {
    const { service } = createService({ actionPermissionCodes: ['bms.opportunity.read'] });

    const result = await service.getOpportunityAccess('bms-opp-001', testUser);

    expect(result.roles).toEqual({
      isOpportunityOwnerUserMatch: true,
      isOpportunityOwnerNameMatch: false,
      ownerUserId: '4',
      ownerName: '김민준',
    });
    expect(result.features.canEditOpportunity).toBe(true);
    expect(result.policy.domainGrantedPermissionCodes).toEqual([
      'bms.opportunity.read',
      'bms.opportunity.write',
    ]);
  });

  it('adds owner-name baseline permissions before object exception resolution', async () => {
    const { service } = createService({
      actionPermissionCodes: ['bms.opportunity.read'],
      row: {
        ownerName: '박영업',
        ownerUserId: null,
      },
    });

    const result = await service.getOpportunityAccess('bms-opp-001', testUser);

    expect(result.roles).toEqual({
      isOpportunityOwnerUserMatch: false,
      isOpportunityOwnerNameMatch: true,
      ownerUserId: null,
      ownerName: '박영업',
    });
    expect(result.features.canEditOpportunity).toBe(true);
    expect(result.policy.domainGrantedPermissionCodes).toEqual([
      'bms.opportunity.read',
      'bms.opportunity.write',
    ]);
  });

  it('lets object-level revokes remove owner-name write access', async () => {
    const { service } = createService({
      actionPermissionCodes: ['bms.opportunity.read'],
      objectRevokedPermissionCodes: ['bms.opportunity.write'],
      row: {
        ownerName: '박영업',
        ownerUserId: null,
      },
    });

    const result = await service.getOpportunityAccess('bms-opp-001', testUser);

    expect(result.features.canViewOpportunity).toBe(true);
    expect(result.features.canEditOpportunity).toBe(false);
    expect(result.policy.objectRevokedPermissionCodes).toEqual(['bms.opportunity.write']);
  });

  it('denies missing BMS opportunity capabilities', async () => {
    const { service } = createService({ actionPermissionCodes: ['bms.opportunity.read'] });

    await expect(service.assertOpportunityCapability(
      testUser,
      'canAddVersion',
      'bms-opp-001',
    )).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows every BMS opportunity capability with system override', async () => {
    const { service } = createService({ systemOverride: true });

    const result = await service.getOpportunityAccess('bms-opp-001', testUser);

    expect(result.features).toEqual({
      canViewOpportunity: true,
      canCreateOpportunity: true,
      canEditOpportunity: true,
      canConfirmOpportunity: true,
      canAddVersion: true,
    });
  });

  it('returns global BMS customer access from customer permissions', async () => {
    const { service } = createService({
      actionPermissionCodes: ['bms.customer.read', 'bms.customer.activity.read'],
    });

    const result = await service.getGlobalCustomerAccess(testUser);

    expect(result.features).toEqual({
      canViewCustomer: true,
      canCreateCustomer: false,
      canEditCustomer: false,
      canViewCustomerActivity: true,
      canCreateCustomerActivity: false,
    });
    expect(result.policy.grantedPermissionCodes).toEqual([
      'bms.customer.activity.read',
      'bms.customer.read',
    ]);
  });

  it('keeps BMS customer access compatible with legacy opportunity permissions', async () => {
    const { service } = createService({
      actionPermissionCodes: ['bms.opportunity.read', 'bms.opportunity.write'],
    });

    const result = await service.getGlobalCustomerAccess(testUser);

    expect(result.features).toEqual({
      canViewCustomer: true,
      canCreateCustomer: true,
      canEditCustomer: true,
      canViewCustomerActivity: true,
      canCreateCustomerActivity: true,
    });
  });

  it('adds customer owner baseline permissions before customer object exception resolution', async () => {
    const { service } = createService({ actionPermissionCodes: ['bms.customer.read'] });

    const result = await service.getCustomerAccess('bms-cust-001', testUser);

    expect(result.roles).toEqual({
      isCustomerOwnerUserMatch: true,
      isCustomerOwnerNameMatch: false,
      ownerUserId: '4',
      ownerName: '김민준',
    });
    expect(result.features.canEditCustomer).toBe(true);
    expect(result.features.canCreateCustomerActivity).toBe(true);
    expect(result.policy.domainGrantedPermissionCodes).toEqual([
      'bms.customer.activity.read',
      'bms.customer.activity.write',
      'bms.customer.read',
      'bms.customer.write',
    ]);
  });

  it('lets customer object-level revokes remove owner activity write access', async () => {
    const { service } = createService({
      actionPermissionCodes: ['bms.customer.read'],
      objectRevokedPermissionCodes: ['bms.customer.activity.write', 'bms.customer.write'],
      customerRow: {
        ownerName: '박영업',
        ownerUserId: null,
      },
    });

    const result = await service.getCustomerAccess('bms-cust-001', testUser);

    expect(result.roles.isCustomerOwnerNameMatch).toBe(true);
    expect(result.features.canViewCustomer).toBe(true);
    expect(result.features.canEditCustomer).toBe(false);
    expect(result.features.canCreateCustomerActivity).toBe(false);
    expect(result.policy.objectRevokedPermissionCodes).toEqual([
      'bms.customer.activity.write',
      'bms.customer.write',
    ]);
  });

  it('denies missing BMS customer capabilities', async () => {
    const { service } = createService({
      actionPermissionCodes: ['bms.customer.read'],
      customerRow: {
        ownerName: '김민준',
        ownerUserId: 77n,
      },
    });

    await expect(service.assertCustomerCapability(
      testUser,
      'canCreateCustomerActivity',
      'bms-cust-001',
    )).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows every BMS customer capability with system override', async () => {
    const { service } = createService({ systemOverride: true });

    const result = await service.getCustomerAccess('bms-cust-001', testUser);

    expect(result.features).toEqual({
      canViewCustomer: true,
      canCreateCustomer: true,
      canEditCustomer: true,
      canViewCustomerActivity: true,
      canCreateCustomerActivity: true,
    });
  });

  it('separates BMS operations read, execute, and settings permissions', async () => {
    const manager = createService({ actionPermissionCodes: ['bms.operations.read'] }).service;
    const admin = createService({
      actionPermissionCodes: [
        'bms.operations.read',
        'bms.operations.execute',
        'bms.settings.manage',
      ],
    }).service;

    await expect(manager.assertOperationsCapability(testUser, 'canReadOperations')).resolves.toBeDefined();
    await expect(manager.assertOperationsCapability(testUser, 'canExecuteOperations')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(manager.assertOperationsCapability(testUser, 'canManageSettings')).rejects.toBeInstanceOf(ForbiddenException);
    expect((await admin.getOperationsAccess(testUser)).features).toEqual({
      canReadOperations: true,
      canExecuteOperations: true,
      canManageSettings: true,
    });
  });

  it('separates BMS domain read, write, confirm, and settings capabilities', async () => {
    const viewer = createService({
      actionPermissionCodes: [
        'bms.contract.read',
        'bms.business-plan.read',
        'bms.cost-plan.read',
        'bms.report.read',
        'bms.quote-settings.read',
      ],
    }).service;
    const manager = createService({
      actionPermissionCodes: [
        'bms.contract.write',
        'bms.contract.confirm',
        'bms.business-plan.write',
        'bms.business-plan.confirm',
        'bms.cost-plan.write',
        'bms.cost-plan.confirm',
        'bms.report.confirm',
        'bms.quote-settings.read',
      ],
    }).service;

    expect((await viewer.getDomainAccess(testUser)).features).toEqual({
      canReadContract: true,
      canWriteContract: false,
      canConfirmContract: false,
      canReadBusinessPlan: true,
      canWriteBusinessPlan: false,
      canConfirmBusinessPlan: false,
      canDeleteBusinessPlan: false,
      canReadCostPlan: true,
      canWriteCostPlan: false,
      canConfirmCostPlan: false,
      canReadReport: true,
      canConfirmReport: false,
      canReadQuoteSettings: true,
      canManageQuoteSettings: false,
      canReadBusinessYear: false,
      canManageBusinessYear: false,
      canReadLaborUnitPrice: false,
      canManageLaborUnitPrice: false,
    });
    expect((await manager.getDomainAccess(testUser)).features).toEqual({
      canReadContract: true,
      canWriteContract: true,
      canConfirmContract: true,
      canReadBusinessPlan: true,
      canWriteBusinessPlan: true,
      canConfirmBusinessPlan: true,
      canDeleteBusinessPlan: false,
      canReadCostPlan: true,
      canWriteCostPlan: true,
      canConfirmCostPlan: true,
      canReadReport: true,
      canConfirmReport: true,
      canReadQuoteSettings: true,
      canManageQuoteSettings: false,
      canReadBusinessYear: false,
      canManageBusinessYear: false,
      canReadLaborUnitPrice: false,
      canManageLaborUnitPrice: false,
    });
    await expect(viewer.assertDomainCapability(testUser, 'canWriteContract'))
      .rejects.toBeInstanceOf(ForbiddenException);
    await expect(manager.assertDomainCapability(testUser, 'canConfirmCostPlan'))
      .resolves.toBeDefined();
  });

  it('separates business-year read/manage permissions and allows management to read', async () => {
    const reader = createService({ actionPermissionCodes: ['bms.business-year.read'] }).service;
    const manager = createService({ actionPermissionCodes: ['bms.business-year.manage'] }).service;
    expect((await reader.getDomainAccess(testUser)).features).toMatchObject({ canReadBusinessYear: true, canManageBusinessYear: false });
    await expect(reader.assertDomainCapability(testUser, 'canManageBusinessYear')).rejects.toBeInstanceOf(ForbiddenException);
    expect((await manager.getDomainAccess(testUser)).features).toMatchObject({ canReadBusinessYear: true, canManageBusinessYear: true });
  });

  it('allows every BMS domain capability with system override', async () => {
    const { service } = createService({ systemOverride: true });
    expect(Object.values((await service.getDomainAccess(testUser)).features).every(Boolean)).toBe(true);
  });

  it('allows every BMS operations capability with system override', async () => {
    const { service } = createService({ systemOverride: true });

    expect((await service.getOperationsAccess(testUser)).features).toEqual({
      canReadOperations: true,
      canExecuteOperations: true,
      canManageSettings: true,
    });
  });
});

describe('BmsAccessService current actor identity', () => {
  it('keeps both login and display identity for the existing name-only owner policy', async () => {
    const db = { client: { user: { findUnique: async () => ({ authAccount: { loginId: 'owner.login' }, userName: '담당자 이름', isActive: true }) } } } as unknown as DatabaseService;
    const service = new BmsAccessService(db, {} as AccessFoundationService);
    expect(await service.actorForUser(7n)).toEqual({ userId: '7', loginId: 'owner.login', userName: '담당자 이름' });
  });
});
