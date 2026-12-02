import { describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AccessScope } from '@ssoo/types/common';
import { ApplicationAccessService, accessScopeColumns, assertRoleScope } from './application-access.service.js';
import { AccessObjectRegistry } from './access-object-registry.js';

describe('common application management boundaries', () => {
  it('lets delegated Admin managers find platform users without an Admin service grant', async () => {
    const findMany = jest.fn<() => Promise<unknown[]>>().mockResolvedValue([{ id: 3n, userName: '대상 사용자', displayName: null, authAccount: { loginId: 'subject' } }]);
    const grants = jest.fn<() => Promise<unknown[]>>().mockResolvedValue([]);
    const foundation = { resolveActionPermissionContext: async () => ({ policy: { hasSystemOverride: false }, grantedPermissionCodes: new Set(['admin.access.manage']) }) };
    const service = new ApplicationAccessService({ user: { findMany }, client: { serviceGrant: { findMany: grants } } } as never, foundation as never, new AccessObjectRegistry());
    await expect(service.subjects('admin', { userId: '1', loginId: 'delegate' }, 'user', 'subject')).resolves.toEqual([{ id: '3', label: '대상 사용자 (subject)' }]);
    expect(grants).not.toHaveBeenCalled();
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.not.objectContaining({ id: expect.anything() }) }));
  });
  it.each(['admin', 'pms', 'bms'] as const)('keeps %s scope keys consistent with their columns', application => {
    expect(accessScopeColumns(application, { kind: 'application', application }).scopeKey).toBe(`application:${application}`);
    expect(accessScopeColumns(application, { kind: 'organization', application, organizationId: '9007199254740993' })).toMatchObject({ organizationId: 9007199254740993n, scopeKey: `organization:${application}:9007199254740993` });
    expect(accessScopeColumns(application, { kind: 'object', application, objectType: `${application}.record`, objectId: 'record-1' }).scopeKey).toBe(`object:${application}:${application}.record:record-1`);
  });
  it.each([
    { kind: 'platform' },
    { kind: 'application', application: 'bms' },
    { kind: 'organization', application: 'pms', organizationId: '1.5' },
    { kind: 'application', application: 'pms', organizationId: '10' },
    { kind: 'object', application: 'pms', objectType: 'bms.customer', objectId: '1' },
    { kind: 'object', application: 'pms', objectType: 'pms.project', objectId: '' },
  ])('rejects cross-app, mixed or malformed scopes %j', scope => {
    expect(() => accessScopeColumns('pms', scope as AccessScope)).toThrow(BadRequestException);
  });
  it('does not widen a domain relationship role into app or organization scope', () => {
    expect(() => assertRoleScope('object:pms.project', { kind: 'application', application: 'pms' })).toThrow(BadRequestException);
    expect(() => assertRoleScope('object:pms.project', { kind: 'organization', application: 'pms', organizationId: '1' })).toThrow(BadRequestException);
    expect(() => assertRoleScope('object:pms.project', { kind: 'object', application: 'bms', objectType: 'bms.customer', objectId: '1' })).toThrow(BadRequestException);
    expect(() => assertRoleScope('object:pms.project', { kind: 'object', application: 'pms', objectType: 'pms.project', objectId: '1' })).not.toThrow();
  });
  it('allows an app administrator only for the assigned app', async () => {
    const foundation = { resolveActionPermissionContext: async () => ({ policy: { hasSystemOverride: false }, grantedPermissionCodes: new Set(['pms.access.manage']) }) };
    const service = new ApplicationAccessService({} as never, foundation as never, new AccessObjectRegistry());
    await expect(service.authorize('pms', { userId: '1', loginId: 'test' })).resolves.toBe('pms');
    await expect(service.authorize('bms', { userId: '1', loginId: 'test' })).rejects.toThrow(ForbiddenException);
    await expect(service.authorize('admin', { userId: '1', loginId: 'test' })).rejects.toThrow(ForbiddenException);
    await expect(service.authorize('unknown', { userId: '1', loginId: 'test' })).rejects.toThrow(BadRequestException);
  });
  it('rejects a changed role belonging to another app before writing', async () => {
    const update = jest.fn();
    const tx = { $queryRaw: async () => [], role: { findFirst: async () => null, update } };
    const db = { client: { $transaction: async (callback: (value: typeof tx) => Promise<void>) => callback(tx) } };
    const foundation = { resolveActionPermissionContext: async () => ({ policy: { hasSystemOverride: true } }) };
    const service = new ApplicationAccessService(db as never, foundation as never, new AccessObjectRegistry());
    await expect(service.saveRole('pms', '1', { userId: '2', loginId: 'test' }, { permissionCodes: [], expectedRevision: 'stale', reason: 'test' })).rejects.toThrow(NotFoundException);
    expect(update).not.toHaveBeenCalled();
  });
  it('requires authoritative registered objects and rejects duplicate registrations', async () => {
    const registry = new AccessObjectRegistry();
    registry.register({ application: 'pms', type: 'pms.project', label: '프로젝트', search: async () => [], resolve: async id => id === '1' ? { id, label: '프로젝트 1', organizationId: '10' } : null });
    await expect(registry.resolve('bms', 'pms.project', '1')).rejects.toThrow(BadRequestException);
    await expect(registry.resolve('pms', 'pms.project', '2')).rejects.toThrow(NotFoundException);
    await expect(registry.resolve('pms', 'pms.project', '1')).resolves.toMatchObject({ organizationId: '10' });
    expect(() => registry.register({ application: 'pms', type: 'pms.project', label: '중복', search: async () => [], resolve: async () => null })).toThrow('Duplicate');
  });
});
