// Local, explicitly owned browser fixture. Never copies business records or administrator roles.
import assert from 'node:assert/strict';
const url = new URL(process.env.DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname), 'Local database only');
process.env.NODE_ENV = 'test';
const { DatabaseService } = await import('../../apps/server/dist/database/database.service.js');
const db = new DatabaseService();
await db.onModuleInit();
const loginId = 'qa.platform.navigation.20261124';
const audit = { lastSource: 'platform-navigation-qa', lastActivity: 'browser-fixture', memo: 'Temporary common navigation verification' };
try {
  const existing = await db.client.userAuth.findUnique({ where: { loginId } });
  let userId = existing?.userId;
  if (!userId) {
    const admin = await db.client.userAuth.findUniqueOrThrow({ where: { loginId: 'admin' } });
    const user = await db.client.$transaction(async tx => {
      const row = await tx.user.create({ data: { userName: '공통 메뉴 위임 검수', email: `${loginId}@example.invalid`, roleCode: 'viewer', ...audit } });
      await tx.userAuth.create({ data: { userId: row.id, loginId, passwordHash: admin.passwordHash, accountStatusCode: 'active', lastSource: audit.lastSource } });
      await tx.platformEnrollment.create({ data: { userId: row.id, statusCode: 'active', sourceCode: 'bootstrap', ...audit } });
      for (const serviceCode of ['pms', 'bms']) await tx.serviceGrant.create({ data: { userId: row.id, serviceCode, roleCode: 'viewer', scopeKey: 'platform', sourceCode: 'bootstrap', ...audit } });
      return row;
    });
    userId = user.id;
  }
  const application = process.argv[2];
  assert.ok(['admin', 'pms', 'bms', 'none'].includes(application));
  await db.client.accessRoleAssignment.updateMany({ where: { principalKind: 'user', principalId: userId, lastSource: audit.lastSource }, data: { isActive: false } });
  if (application !== 'none') {
    const role = await db.client.role.findUniqueOrThrow({ where: { roleCode: `${application}.qa.navigation.20261124.r3` } });
    const permission = await db.client.permission.findUniqueOrThrow({ where: { permissionCode: `${application}.access.manage` } });
    await db.client.rolePermission.updateMany({ where: { roleId: role.roleId, permissionId: { not: permission.permissionId } }, data: { isActive: false, ...audit } });
    await db.client.rolePermission.upsert({ where: { ux_cm_role_permission_r_role_permission: { roleId: role.roleId, permissionId: permission.permissionId } }, create: { roleId: role.roleId, permissionId: permission.permissionId, ...audit }, update: { isActive: true, ...audit } });
    const key = { principalKind: 'user', principalId: userId, roleId: role.roleId, scopeKey: `application:${application}` };
    await db.client.accessRoleAssignment.upsert({
      where: { ux_cm_access_role_assignment: key },
      create: { ...key, applicationCode: application, scopeKind: 'application', ...audit },
      update: { isActive: true, ...audit },
    });
  }
  console.log(JSON.stringify({ fixture: loginId, userId: userId.toString(), delegatedApplication: application }));
} finally { await db.onModuleDestroy(); }
