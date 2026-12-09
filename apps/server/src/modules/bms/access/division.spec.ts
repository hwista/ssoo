import type { DatabaseService } from '../../../database/database.service.js';
import type { AccessFoundationService } from '../../common/access/access-foundation.service.js';
import type { PlatformAdmissionService } from '../../common/onboarding/platform-admission.service.js';
import { BmsAccessService } from './access.service.js';

const actor = { userId: '7', loginId: 'division-test' };
const organizations = [
  { orgId: 1n, orgName: '다른 사업부' },
  { orgId: 4n, orgName: '소속 사업부' },
];

function setup(memberships: Array<{ orgId: bigint; isPrimary: boolean }>, allowed = organizations) {
  const calls: unknown[] = [];
  const db = { client: { userOrganizationRelation: { findMany: async (args: unknown) => { calls.push(args); return memberships; } } } };
  const admission = { businessOrganizations: async () => allowed };
  return { service: new BmsAccessService(db as unknown as DatabaseService, {} as AccessFoundationService, admission as unknown as PlatformAdmissionService), calls };
}

describe('BMS account division', () => {
  it('uses primary membership even when administrators can read every organization', async () => {
    const { service, calls } = setup([{ orgId: 1n, isPrimary: false }, { orgId: 4n, isPrimary: true }]);
    expect(await service.myDivision(actor)).toEqual([{ id: '4', name: '소속 사업부' }]);
    expect(calls[0]).toMatchObject({ where: { userId: 7n, isActive: true, organization: { isActive: true, orgClass: 'permanent' }, AND: [
      { OR: [{ effectiveFrom: null }, { effectiveFrom: { lte: expect.any(Date) } }] },
      { OR: [{ effectiveTo: null }, { effectiveTo: { gt: expect.any(Date) } }] },
    ] } });
  });
  it('uses a sole effective membership without inventing a primary relationship', async () => {
    expect(await setup([{ orgId: 4n, isPrimary: false }]).service.myDivision(actor)).toEqual([{ id: '4', name: '소속 사업부' }]);
  });
  it('returns no default for absent, ambiguous, or unapproved primary membership', async () => {
    for (const memberships of [[], [{ orgId: 1n, isPrimary: false }, { orgId: 4n, isPrimary: false }], [{ orgId: 1n, isPrimary: true }, { orgId: 4n, isPrimary: true }]]) {
      expect(await setup(memberships).service.myDivision(actor)).toEqual([]);
    }
    expect(await setup([{ orgId: 4n, isPrimary: true }], [organizations[0]]).service.myDivision(actor)).toEqual([]);
  });
});
