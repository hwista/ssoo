import { jest } from '@jest/globals';
import type { DatabaseService } from '../../../database/database.service.js';
import { BmsOwnerLookupService } from './owner-lookup.service.js';

const user = {
  id: 77n, userName: '이담당', displayName: '담당', email: 'owner@example.test',
  departmentCode: 'sales', positionCode: 'staff', authAccount: { loginId: 'owner77' },
  organizationRelations: [{ organization: { orgId: 4n, orgCode: 'SALES', orgName: '영업팀', scope: 'internal' } }],
};

function fixture() {
  const findMany = jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([user]);
  const db = { client: { user: { findMany } } } as unknown as DatabaseService;
  return { service: new BmsOwnerLookupService(db), findMany };
}

describe('BMS owner candidate read compatibility', () => {
  it('keeps the existing active-user/search/primary-organization projection without secrets', async () => {
    const { service, findMany } = fixture();
    const result = await service.findCandidates({ search: '  영업  ', limit: 100 });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ isActive: true, OR: expect.arrayContaining([
        { userName: { contains: '영업', mode: 'insensitive' } },
        { authAccount: { is: { loginId: { contains: '영업', mode: 'insensitive' } } } },
      ]) }),
      orderBy: [{ userName: 'asc' }, { id: 'asc' }], take: 50,
      select: expect.objectContaining({ organizationRelations: expect.objectContaining({
        where: { isActive: true, organization: { isActive: true, orgClass: 'permanent' } },
        orderBy: [{ isPrimary: 'desc' }, { createdAt: 'asc' }], take: 1,
      }) }),
    }));
    expect(result).toEqual([{
      userId: '77', userName: '이담당', displayName: '담당', email: 'owner@example.test',
      departmentCode: 'sales', positionCode: 'staff', loginId: 'owner77',
      primaryOrganizationId: '4', primaryOrganizationCode: 'SALES', primaryOrganizationName: '영업팀', primaryOrganizationScope: 'internal',
    }]);
  });

  it.each([[undefined, 20], [0, 20], [-2, 20], [Number.NaN, 20], [2.9, 2], [100, 50]])('preserves limit %s as %s', async (limit, expected) => {
    const { service, findMany } = fixture();
    await service.findCandidates({ limit });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ take: expected, where: { isActive: true } }));
  });
});
