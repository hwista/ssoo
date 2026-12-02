import { jest } from '@jest/globals';
import { AccessOperationsService } from '../../src/modules/common/access/access-operations.service.js';
import { AccessObjectRegistry } from '../../src/modules/common/access/access-object-registry.js';
import { BmsAccessObjectProvider } from '../../src/modules/bms/access/access-object.provider.js';

describe('Registered object inspection context', () => {
  function setup() {
    const exceptions = jest.fn<(...args: unknown[]) => Promise<unknown[]>>().mockResolvedValue([]);
    const object = jest.fn<(...args: unknown[]) => Promise<unknown>>().mockResolvedValue({ grantedPermissionCodes: new Set(['bms.opportunity.read']), policy: {} });
    const db = { client: {
      user: { findFirst: async () => ({ id: 7n, userName: '검수 사용자', isActive: true, roleCode: 'user', authAccount: { loginId: 'qa' } }) },
      userPermissionException: { findMany: exceptions },
      bmsOpportunity: { findFirst: async () => ({ id: 42n, opportunityCode: 'bms-op-original-42', opportunityName: '검수 기회', ownerOrganizationId: 9n }) },
      bmsCustomer: { findFirst: async () => ({ id: 23n, customerCode: 'bms-cu-original-23', customerName: '검수 고객', ownerOrganizationId: null }) },
    } };
    const registry = new AccessObjectRegistry();
    new BmsAccessObjectProvider(db as never, registry).onModuleInit();
    const foundation = {
      getUserOrganizationIds: async () => [9n],
      resolveActionPermissionContext: async () => ({ grantedPermissionCodes: new Set(), policy: {} }),
      resolveObjectPermissionContext: object,
    };
    return { service: new AccessOperationsService(db as never, foundation as never, {} as never, registry), object, exceptions };
  }

  it('resolves a searched opportunity to the exception code, scope ID and authoritative organization', async () => {
    const { service, object, exceptions } = setup();
    const result = await service.inspectAccess({ userId: '7', targetObjectType: 'bms.opportunity', targetObjectId: '42', objectIdKind: 'registry' });
    expect(object).toHaveBeenCalledWith(expect.objectContaining({ targetObjectId: 'bms-op-original-42', scopedObjectId: '42', targetOrganizationId: 9n }));
    expect(exceptions).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ exceptionAxis: 'object', targetObjectId: 'bms-op-original-42' }) }));
    expect(result.object?.targetObjectId).toBe('bms-op-original-42');
  });

  it('preserves a missing owner organization as null for a searched customer', async () => {
    const { service, object } = setup();
    await service.inspectAccess({ userId: '7', targetObjectType: 'bms.customer', targetObjectId: '23', objectIdKind: 'registry' });
    expect(object).toHaveBeenCalledWith(expect.objectContaining({ targetObjectId: 'bms-cu-original-23', scopedObjectId: '23', targetOrganizationId: null }));
  });

  it('keeps the existing manually supplied exception identifier contract', async () => {
    const { service, object } = setup();
    await service.inspectAccess({ userId: '7', targetObjectType: 'bms.opportunity', targetObjectId: 'bms-op-original-42' });
    const options = object.mock.calls[0][0] as Record<string, unknown>;
    expect(options.targetObjectId).toBe('bms-op-original-42');
    expect(options).not.toHaveProperty('scopedObjectId');
    expect(options).not.toHaveProperty('targetOrganizationId');
  });

  it('rejects incomplete or unregistered search targets instead of silently inspecting another scope', async () => {
    const { service, object } = setup();
    await expect(service.inspectAccess({ userId: '7', objectIdKind: 'registry' })).rejects.toThrow();
    await expect(service.inspectAccess({ userId: '7', targetObjectType: 'bms.unknown', targetObjectId: '42', objectIdKind: 'registry' })).rejects.toThrow();
    expect(object).not.toHaveBeenCalled();
  });
});
