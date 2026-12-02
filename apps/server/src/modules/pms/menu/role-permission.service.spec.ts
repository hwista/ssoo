import type { DatabaseService } from '../../../database/database.service.js';
import { NavigationRoleService } from '../../common/navigation/navigation-role.service.js';

describe('PMS menu permission concurrency', () => {
  it('rejects a stale edited permission after acquiring the role lock', async () => {
    let wrote = false;
    let locked = false;
    const client = {
      $transaction: async (run: (tx: DatabaseService['client']) => Promise<unknown>) => run(client as unknown as DatabaseService['client']),
      $executeRaw: async () => { locked = true; return []; },
      role: { count: async () => 1 },
      menu: { findFirst: async () => ({ id: 1n, applicationCode: 'pms', menuCode: 'my-projects', defaultAccessType: 'read', requiredPermissionCode: null }) },
      roleMenu: {
        findUnique: async () => { expect(locked).toBe(true); return { id: 1n, isActive: true, accessType: 'none' }; },
        update: async () => { wrote = true; }, updateMany: async () => { wrote = true; }, create: async () => { wrote = true; },
      },
    };
    const service = new NavigationRoleService({ client } as unknown as DatabaseService, { authorize: async () => 'pms' } as never);
    await expect(service.save('pms', 'user', { userId: '1', loginId: 'test' }, [{ menuId: '1', accessType: 'full', expectedAccessType: 'read' }])).rejects.toThrow('다른 작업');
    expect(wrote).toBe(false);
  });
});
