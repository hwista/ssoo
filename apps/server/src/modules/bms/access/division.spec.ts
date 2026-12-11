import type { DatabaseService } from '../../../database/database.service.js';
import type { AccessFoundationService } from '../../common/access/access-foundation.service.js';
import type { PlatformAdmissionService } from '../../common/onboarding/platform-admission.service.js';
import { BmsAccessService } from './access.service.js';

const actor = { userId: '7', loginId: 'division-test' };
/** 2 본부 > 3 사업부 > 4 팀; 9 is an organization without BMS mapping. Teams resolve to the division they are mapped to. */
const NODES = [{ orgId: 2n, parentOrgId: null }, { orgId: 3n, parentOrgId: 2n }, { orgId: 4n, parentOrgId: 3n }, { orgId: 9n, parentOrgId: 2n }];
const UNITS = [{ orgId: 3n, divisionOrgId: 3n }, { orgId: 4n, divisionOrgId: 3n }];
const NAMES = new Map([[3n, '전선/기계ITO사업부']]);

function setup(memberships: Array<{ orgId: bigint; isPrimary: boolean; isLeader?: boolean }>, options: { approvedOrgIds?: bigint[]; unrestricted?: boolean } = {}) {
  const calls: unknown[] = [];
  const db = { client: {
    userOrganizationRelation: { findMany: async (args: unknown) => { calls.push(args); return memberships.map((membership) => ({ isLeader: false, positionCode: null, ...membership })); } },
    organization: {
      findMany: async ({ where }: { where: { orgId?: { in: bigint[] } } }) => where.orgId
        ? where.orgId.in.flatMap((orgId) => NAMES.has(orgId) ? [{ orgId, orgName: NAMES.get(orgId) }] : [])
        : NODES,
      findFirst: async ({ where }: { where: { orgId: bigint } }) => NAMES.has(where.orgId) ? { orgId: where.orgId, orgName: NAMES.get(where.orgId) } : null,
    },
    bmsOrgUnit: { findMany: async () => UNITS },
  } };
  const approved = options.approvedOrgIds ?? memberships.map((membership) => membership.orgId);
  const foundation = { getBusinessOrganizationScope: async () => options.unrestricted ? null : [] };
  const admission = { grants: async () => approved.map((orgId) => ({ serviceCode: 'bms', sourceCode: 'approval', orgId, roleCode: 'user' })) };
  return {
    service: new BmsAccessService(db as unknown as DatabaseService, foundation as unknown as AccessFoundationService, admission as unknown as PlatformAdmissionService),
    calls,
  };
}

describe('BMS account division', () => {
  it('uses the division mapped to the primary membership, also for administrators', async () => {
    const { service, calls } = setup([{ orgId: 9n, isPrimary: false }, { orgId: 4n, isPrimary: true }], { unrestricted: true, approvedOrgIds: [] });
    expect(await service.myDivision(actor)).toEqual([{ id: '3', name: '전선/기계ITO사업부' }]);
    expect(calls[0]).toMatchObject({ where: { userId: 7n, isActive: true, organization: { isActive: true, orgClass: 'permanent' }, AND: [
      { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: expect.any(Date) } }] },
      { OR: [{ effectiveTo: null }, { effectiveTo: { gt: expect.any(Date) } }] },
    ] } });
  });
  it('maps a team member to the division, not the team', async () => {
    expect(await setup([{ orgId: 4n, isPrimary: false }]).service.myDivision(actor)).toEqual([{ id: '3', name: '전선/기계ITO사업부' }]);
  });
  it('returns no default for absent, ambiguous, unmapped or unapproved primary membership', async () => {
    for (const memberships of [[], [{ orgId: 3n, isPrimary: false }, { orgId: 4n, isPrimary: false }], [{ orgId: 9n, isPrimary: true }]]) {
      expect(await setup(memberships).service.myDivision(actor)).toEqual([]);
    }
    expect(await setup([{ orgId: 4n, isPrimary: true }], { approvedOrgIds: [] }).service.myDivision(actor)).toEqual([]);
  });
  it('offers the divisions an upper leader reads, without write', async () => {
    const leader = setup([{ orgId: 2n, isPrimary: true, isLeader: true }]);
    expect(await leader.service.divisionOptions(actor)).toEqual([{ id: '3', name: '전선/기계ITO사업부', canWrite: false }]);
    // The upper leader has no default division; they choose one.
    expect(await leader.service.myDivision(actor)).toEqual([]);
    // A plain member of the HQ (no BMS mapping, not a leader) reads nothing.
    expect(await setup([{ orgId: 2n, isPrimary: true }]).service.divisionOptions(actor)).toEqual([]);
  });
});
