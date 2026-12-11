import type { DatabaseService } from '../../../database/database.service.js';
import type { AccessFoundationService } from '../../common/access/access-foundation.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import type { PlatformAdmissionService } from '../../common/onboarding/platform-admission.service.js';
import { BmsAccessService } from './access.service.js';

/*
 * 1 회사 > 2 본부 > 3 사업부A > {4 팀A1, 5 팀A2}
 *                 > 6 사업부B > {7 팀B1}
 * BMS mapping: 3,4,5 → 3 / 6,7 → 6. The company and HQ use no BMS.
 */
const NODES = [
  { orgId: 1n, parentOrgId: null }, { orgId: 2n, parentOrgId: 1n }, { orgId: 3n, parentOrgId: 2n },
  { orgId: 4n, parentOrgId: 3n }, { orgId: 5n, parentOrgId: 3n }, { orgId: 6n, parentOrgId: 2n }, { orgId: 7n, parentOrgId: 6n },
];
const UNITS = [
  { orgId: 3n, divisionOrgId: 3n }, { orgId: 4n, divisionOrgId: 3n }, { orgId: 5n, divisionOrgId: 3n },
  { orgId: 6n, divisionOrgId: 6n }, { orgId: 7n, divisionOrgId: 6n },
];
const ALL_CODES = [
  'bms.opportunity.read', 'bms.opportunity.write', 'bms.opportunity.confirm', 'bms.opportunity.version.manage',
  'bms.contract.read', 'bms.contract.write', 'bms.contract.confirm',
  'bms.business-plan.read', 'bms.business-plan.write', 'bms.business-plan.confirm', 'bms.business-plan.delete',
  'bms.cost-plan.read', 'bms.cost-plan.write', 'bms.cost-plan.confirm', 'bms.report.read', 'bms.report.confirm',
];

interface Share { targetType: string; targetKey: string; accessKind: string; orgId: bigint | null; userId: bigint | null; accessLevel: string; isActive: boolean }

/** Minimal Prisma-style `where` matcher: equality, `{ in }` and `OR`. */
function matches(row: Record<string, unknown>, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([key, value]) => {
    if (key === 'OR') return (value as Array<Record<string, unknown>>).some((condition) => matches(row, condition));
    if (value !== null && typeof value === 'object' && 'in' in value) return (value as { in: unknown[] }).in.includes(row[key]);
    return row[key] === value;
  });
}

function setup(memberships: Array<{ orgId: bigint; isLeader?: boolean; positionCode?: string | null }>, shares: Share[] = []) {
  const actionOrganizations: Array<bigint | null | undefined> = [];
  const opportunities = [
    { id: 11n, opportunityCode: 'opp-a1', opportunityGroupCode: 'opp-a1', ownerOrganizationId: 3n, ownerName: '다른 사람', ownerUserId: 99n },
    { id: 12n, opportunityCode: 'opp-a2', opportunityGroupCode: 'opp-a2', ownerOrganizationId: 3n, ownerName: '다른 사람', ownerUserId: 99n },
  ];
  const db = { client: {
    userOrganizationRelation: { findMany: async () => memberships.map((membership) => ({ isPrimary: true, isLeader: false, positionCode: null, ...membership })) },
    organization: {
      findMany: async ({ where }: { where: { orgId?: { in: bigint[] } } }) => where.orgId
        ? where.orgId.in.map((orgId) => ({ orgId, orgName: `조직${orgId}` }))
        : NODES,
      findFirst: async ({ where }: { where: { orgId: bigint } }) => ({ orgId: where.orgId, orgName: `조직${where.orgId}` }),
    },
    bmsOrgUnit: { findMany: async () => UNITS },
    user: { findUnique: async () => ({ authAccount: { loginId: 'scope-test' }, userName: '검수', isActive: true }) },
    bmsRecordAccess: { findMany: async ({ where }: { where: Record<string, unknown> }) => shares.filter((share) => matches(share as unknown as Record<string, unknown>, where)) },
    bmsOpportunity: { findFirst: async ({ where }: { where: Record<string, unknown> }) => opportunities.find((row) => matches({ ...row, isActive: true }, where)) ?? null },
  } } as unknown as DatabaseService;
  const foundation = {
    getBusinessOrganizationScope: async () => [],
    getScopedRolePermissionCodes: async () => new Set<string>(),
    resolveActionPermissionContext: async (_user: TokenPayload, context?: { organizationId: bigint | null }) => {
      actionOrganizations.push(context?.organizationId);
      // Without an organization the context is the person's global role; with one, the membership that reaches it.
      const codes = new Set(context === undefined || context.organizationId ? ALL_CODES : []);
      return { grantedPermissionCodes: codes, roleCode: 'user', policy: { hasSystemOverride: false, grantedPermissionCodes: [...codes] } };
    },
    // As the real resolver: only BMS grants approved in the target organization survive.
    resolveObjectPermissionContext: async ({ actionContext, targetOrganizationId }: { actionContext: { grantedPermissionCodes: Set<string> }; targetOrganizationId: bigint | null }) => {
      const granted = memberships.some((membership) => membership.orgId === targetOrganizationId);
      const codes = new Set(granted ? actionContext.grantedPermissionCodes : []);
      return { ...actionContext, grantedPermissionCodes: codes, policy: { hasSystemOverride: false, grantedPermissionCodes: [...codes] } };
    },
  } as unknown as AccessFoundationService;
  const admission = {
    grants: async () => memberships.map((membership) => ({ serviceCode: 'bms', sourceCode: 'approval', orgId: membership.orgId, roleCode: 'user' })),
  } as unknown as PlatformAdmissionService;
  return { service: new BmsAccessService(db, foundation, admission), actionOrganizations };
}

const share = (patch: Partial<Share>): Share => ({ targetType: 'opportunity', targetKey: 'opp-a1', accessKind: 'execution_team', orgId: null, userId: null, accessLevel: 'read', isActive: true, ...patch });
const user: TokenPayload = { userId: '50', loginId: 'scope-test' };

describe('BMS organization scope on records', () => {
  it('lets a plain team member work on the team’s records only and read division plans', async () => {
    const { service, actionOrganizations } = setup([{ orgId: 4n }], [share({ orgId: 4n }), share({ targetKey: 'opp-a2', orgId: 5n })]);
    const own = await service.getOpportunityAccess('opp-a1', user);
    expect(own.features).toMatchObject({ canViewOpportunity: true, canEditOpportunity: true });
    expect(actionOrganizations.at(-1)).toBe(4n);
    expect((await service.getOpportunityAccess('opp-a2', user)).features).toMatchObject({ canViewOpportunity: false, canEditOpportunity: false });
    expect((await service.getDomainAccess(user, 3n)).features).toMatchObject({ canReadBusinessPlan: true, canWriteBusinessPlan: false, canWriteCostPlan: false });
    expect(await service.recordVisibility(user, 'opportunity')).toEqual({ divisionIds: [], keys: ['opp-a1'] });
    expect(await service.businessOrganizationScope(user)).toEqual([3n]);
  });

  it('gives a team leader division-wide writes, including division plans', async () => {
    const { service } = setup([{ orgId: 4n, isLeader: true }]);
    expect((await service.getOpportunityAccess('opp-a2', user)).features).toMatchObject({ canViewOpportunity: true, canEditOpportunity: true });
    expect((await service.getDomainAccess(user, 3n)).features).toMatchObject({ canWriteBusinessPlan: true, canConfirmCostPlan: true });
    expect((await service.recordVisibility(user, 'opportunity'))?.divisionIds).toEqual([3n]);
  });

  it('shows a participant organization’s share to its AM only, at the chosen level', async () => {
    const shares = [share({ accessKind: 'participant_org', orgId: 7n, accessLevel: 'read' })];
    const am = setup([{ orgId: 7n, positionCode: 'AM' }], shares).service;
    expect((await am.getOpportunityAccess('opp-a1', user)).features).toMatchObject({ canViewOpportunity: true, canEditOpportunity: false });
    const member = setup([{ orgId: 7n }], shares).service;
    expect((await member.getOpportunityAccess('opp-a1', user)).features).toMatchObject({ canViewOpportunity: false });
    expect((await member.getDomainAccess(user, 3n)).features).toMatchObject({ canReadBusinessPlan: false });
  });

  it('gives an assigned user the shared level without the division', async () => {
    const { service } = setup([{ orgId: 7n }], [share({ accessKind: 'assigned_user', userId: 50n, accessLevel: 'write' })]);
    expect((await service.getOpportunityAccess('opp-a1', user)).features).toMatchObject({ canViewOpportunity: true, canEditOpportunity: true });
    expect((await service.getOpportunityAccess('opp-a2', user)).features).toMatchObject({ canViewOpportunity: false });
  });

  it('offers creating opportunities to team members and creating customers to division-wide writers only', async () => {
    const member = setup([{ orgId: 4n }]).service;
    expect((await member.getGlobalOpportunityAccess(user)).features.canCreateOpportunity).toBe(true);
    expect((await member.getGlobalCustomerAccess(user)).features.canCreateCustomer).toBe(false);
    await expect(member.resolveRecordDivision(50n, undefined)).resolves.toBe(3n);
    await expect(member.resolveRecordDivision(50n, '3', undefined, false)).rejects.toThrow('이 사업부에 자료를 등록할 권한이 없습니다.');
    const am = setup([{ orgId: 4n, positionCode: 'AM' }]).service;
    expect((await am.getGlobalCustomerAccess(user)).features.canCreateCustomer).toBe(true);
    const leader = setup([{ orgId: 2n, isLeader: true }]).service;
    expect((await leader.getGlobalOpportunityAccess(user)).features.canCreateOpportunity).toBe(false);
  });

  it('limits execution team choices to the member’s own team, and opens the division to its writers', async () => {
    expect(await setup([{ orgId: 4n }]).service.executionTeamOptions(user, 3n)).toEqual({ required: true, items: [{ id: '4', name: '조직4' }] });
    const am = setup([{ orgId: 4n, positionCode: 'AM' }]).service;
    expect(await am.executionTeamOptions(user, 3n)).toEqual({ required: false, items: ['4', '5'].map((id) => ({ id, name: `조직${id}` })) });
    await expect(am.resolveExecutionTeam(50n, 3n, '5')).resolves.toBe(5n);
    await expect(am.resolveExecutionTeam(50n, 3n, '3')).rejects.toThrow('실행 팀은 같은 사업부에 연결된 BMS 조직이어야 합니다.');
    await expect(am.resolveExecutionTeam(50n, 3n, '7')).rejects.toThrow('실행 팀은 같은 사업부에 연결된 BMS 조직이어야 합니다.');
    expect(await setup([{ orgId: 2n, isLeader: true }]).service.executionTeamOptions(user, 3n)).toEqual({ required: true, items: [] });
  });

  it('lets an upper leader read every division below without writing', async () => {
    const { service } = setup([{ orgId: 2n, isLeader: true }]);
    expect((await service.getOpportunityAccess('opp-a1', user)).features).toMatchObject({ canViewOpportunity: true, canEditOpportunity: false });
    expect((await service.getDomainAccess(user, 6n)).features).toMatchObject({ canReadBusinessPlan: true, canWriteBusinessPlan: false });
    expect((await service.businessOrganizationScope(user))?.sort()).toEqual([3n, 6n]);
    await expect(service.resolveRecordDivision(50n, '3')).rejects.toThrow('이 사업부에 자료를 등록할 권한이 없습니다.');
  });
});
