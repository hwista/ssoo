import { BMS_AM_DUTY, resolveBmsOrganizationScope, type BmsScopeMembership } from './organization-scope.js';

// LS ITC(1) > 운영본부(2) > 전선/기계ITO사업부(3) > 전선사업팀(4), 엠트론사업팀(5); 운영본부 > 다른사업부(6) > 다른팀(7); 센터(8) > 센터팀(9)
const nodes = [
  { orgId: 1n, parentOrgId: null }, { orgId: 2n, parentOrgId: 1n }, { orgId: 3n, parentOrgId: 2n }, { orgId: 4n, parentOrgId: 3n },
  { orgId: 5n, parentOrgId: 3n }, { orgId: 6n, parentOrgId: 2n }, { orgId: 7n, parentOrgId: 6n }, { orgId: 8n, parentOrgId: 1n }, { orgId: 9n, parentOrgId: 8n },
];
// The center itself acts as the division of its team: the mapping is explicit, not derived from the organization type.
const units = [
  { orgId: 3n, divisionOrgId: 3n }, { orgId: 4n, divisionOrgId: 3n }, { orgId: 5n, divisionOrgId: 3n },
  { orgId: 6n, divisionOrgId: 6n }, { orgId: 7n, divisionOrgId: 6n }, { orgId: 8n, divisionOrgId: 8n }, { orgId: 9n, divisionOrgId: 8n },
];
const member = (orgId: bigint, extra: Partial<BmsScopeMembership> = {}): BmsScopeMembership => ({ orgId, isLeader: false, duty: null, ...extra });
const scopeOf = (...memberships: BmsScopeMembership[]) => resolveBmsOrganizationScope(memberships, units, nodes);
const plain = (scope: ReturnType<typeof scopeOf>) => ({
  divisions: Object.fromEntries([...scope.divisions].map(([id, access]) => [id.toString(), `${access.write ? 'write' : 'read'}@${access.via}`])),
  teams: [...scope.teams.keys()].map(String),
  divisionData: [...scope.divisionData.keys()].map(String).sort(),
  am: [...scope.amOrgIds].map(String),
});

describe('BMS organization scope', () => {
  it('limits a plain team member to the team, with read access to the division goals', () => {
    expect(plain(scopeOf(member(4n)))).toEqual({ divisions: {}, teams: ['4'], divisionData: ['3'], am: [] });
  });

  it('gives an AM or a team leader the whole division', () => {
    expect(plain(scopeOf(member(4n, { duty: BMS_AM_DUTY })))).toEqual({ divisions: { 3: 'write@4' }, teams: [], divisionData: ['3'], am: ['4'] });
    expect(plain(scopeOf(member(5n, { isLeader: true })))).toEqual({ divisions: { 3: 'write@5' }, teams: [], divisionData: ['3'], am: [] });
  });

  it('lets the division leader write and a plain division member only read', () => {
    expect(plain(scopeOf(member(3n, { isLeader: true }))).divisions).toEqual({ 3: 'write@3' });
    expect(plain(scopeOf(member(3n))).divisions).toEqual({ 3: 'read@3' });
  });

  it('lets leaders above divisions read every division below them and nothing else', () => {
    expect(plain(scopeOf(member(2n, { isLeader: true }))).divisions).toEqual({ 3: 'read@2', 6: 'read@2' });
    expect(plain(scopeOf(member(1n, { isLeader: true }))).divisions).toEqual({ 3: 'read@1', 6: 'read@1', 8: 'read@1' });
    expect(plain(scopeOf(member(2n)))).toEqual({ divisions: {}, teams: [], divisionData: [], am: [] });
  });

  it('keeps write when a person also has a read-only route to the same division', () => {
    expect(plain(scopeOf(member(2n, { isLeader: true }), member(4n, { duty: BMS_AM_DUTY }))).divisions).toEqual({ 3: 'write@4', 6: 'read@2' });
  });

  it('follows the explicit mapping for organizations that are not business units', () => {
    expect(plain(scopeOf(member(9n)))).toEqual({ divisions: {}, teams: ['9'], divisionData: ['8'], am: [] });
  });

  it('ignores a mapping whose division is not itself mapped', () => {
    const scope = resolveBmsOrganizationScope([member(4n, { isLeader: true })], [{ orgId: 4n, divisionOrgId: 3n }], nodes);
    expect(plain(scope)).toEqual({ divisions: {}, teams: [], divisionData: [], am: [] });
  });
});
