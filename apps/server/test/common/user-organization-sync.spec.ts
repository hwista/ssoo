import { jest } from '@jest/globals';
import { UserService } from '../../src/modules/common/user/user.service.js';

describe('Legacy user organization sync', () => {
  function setup(options: { departmentCode?: string | null; companyName?: string | null; existingOrg?: { orgId: bigint } | null }) {
    const organization = {
      findFirst: jest.fn<() => Promise<{ orgId: bigint } | null>>().mockResolvedValue(options.existingOrg ?? null),
      upsert: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    };
    const relation = {
      findFirst: jest.fn<() => Promise<null>>().mockResolvedValue(null),
      create: jest.fn<() => Promise<object>>().mockResolvedValue({}),
      update: jest.fn(),
      updateMany: jest.fn<() => Promise<{ count: number }>>().mockResolvedValue({ count: 0 }),
    };
    const user = {
      findUnique: jest.fn<() => Promise<object>>().mockResolvedValue({
        id: 5n,
        departmentCode: options.departmentCode ?? null,
        positionCode: null,
        employeeNumber: null,
        companyName: options.companyName ?? null,
        customerId: null,
        isActive: true,
        memo: null,
        organizationRelations: [],
      }),
    };
    const db = {
      user,
      client: {
        platformEnrollment: { findUnique: async () => ({ sourceCode: 'migration' }) },
        organization,
        userOrganizationRelation: relation,
        customer: { findUnique: jest.fn() },
      },
    };
    return { service: new UserService(db as never, {} as never), organization, relation };
  }

  it('links the legacy department only to an existing active organization with the same source code', async () => {
    const { service, organization, relation } = setup({ departmentCode: 'SALES', existingOrg: { orgId: 30n } });
    await service.syncOrganizationFoundation(5n);
    expect(organization.findFirst).toHaveBeenCalledWith({ where: { sourceCode: 'SALES', isActive: true }, select: { orgId: true } });
    expect(relation.create).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: 5n, orgId: 30n, isPrimary: true, isActive: true }) });
    expect(organization.upsert).not.toHaveBeenCalled();
    expect(organization.create).not.toHaveBeenCalled();
    expect(organization.update).not.toHaveBeenCalled();
  });

  it('creates no organization and ends previous bridge relations when no matching active organization exists', async () => {
    const { service, organization, relation } = setup({ departmentCode: 'D001', companyName: 'Acme', existingOrg: null });
    await service.syncOrganizationFoundation(5n);
    expect(organization.findFirst).toHaveBeenCalledTimes(2);
    expect(organization.upsert).not.toHaveBeenCalled();
    expect(organization.create).not.toHaveBeenCalled();
    expect(relation.create).not.toHaveBeenCalled();
    expect(relation.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: 5n, isActive: true, memo: { startsWith: 'Backfilled from legacy' } }),
      data: expect.objectContaining({ isActive: false }),
    }));
  });
});
