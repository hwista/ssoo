import { describe, expect, it } from '@jest/globals';
import { ScopedAccessService } from './scoped-access.service.js';

const now = new Date('2026-11-23T00:00:00Z');
const row = {
  id: 1n, roleId: 2n, principalKind: 'user', principalId: 3n,
  scopeKind: 'application', applicationCode: 'pms', organizationId: null, objectType: null, objectId: null,
  isActive: true, effectiveFrom: null, effectiveTo: null, lastSource: 'test',
  role: {
    roleCode: 'pms.operator', roleName: '담당자', applicationCode: 'pms', isActive: true,
    rolePermissions: [
      { permission: { permissionCode: 'pms.work.write', domainCode: 'pms' } },
      { permission: { permissionCode: 'bms.contract.write', domainCode: 'bms' } },
    ],
  },
};
const context = { userId: '3', organizationIds: ['10'], application: 'pms' as const, admitted: true, evaluatedAt: now.toISOString() };
function service(rows: unknown[]) {
  return new ScopedAccessService({ client: { accessRoleAssignment: { findMany: async () => rows } } } as never);
}
describe('stored assignments to common decisions', () => {
  it('uses permission ownership to prevent cross-app leakage from malformed role contents', async () => {
    const result = await service([row]).resolve(context);
    expect([...result.permissionCodes]).toEqual(['pms.work.write']);
    expect(result.decisions['pms.work.write'].evidence[0]).toMatchObject({ id: '1', roleId: '2', reason: 'applied' });
  });
  it('honors admission, role inactivity and expiration without trusting a loaded row', async () => {
    expect((await service([row]).resolve({ ...context, admitted: false })).permissionCodes.size).toBe(0);
    expect((await service([{ ...row, effectiveTo: now }]).resolve(context)).permissionCodes.size).toBe(0);
    expect((await service([{ ...row, role: { ...row.role, isActive: false } }]).resolve(context)).permissionCodes.size).toBe(0);
  });
  it('does not grant object-scoped assignments to an application-wide request', async () => {
    const item = { ...row, scopeKind: 'object', objectType: 'pms.project', objectId: '20' };
    expect((await service([item]).resolve(context)).permissionCodes.size).toBe(0);
    expect((await service([item]).resolve({ ...context, objectType: 'pms.project', objectId: '20' })).permissionCodes.has('pms.work.write')).toBe(true);
  });
  it('fails closed for unknown role applications and scope kinds', async () => {
    expect((await service([{ ...row, role: { ...row.role, applicationCode: 'unknown' } }]).resolve(context)).permissionCodes.size).toBe(0);
    expect((await service([{ ...row, scopeKind: 'unknown' }]).resolve(context)).permissionCodes.size).toBe(0);
  });
});
