import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
assert.ok(['localhost','127.0.0.1'].includes(new URL(process.env.DATABASE_URL).hostname));
assert.equal(process.argv[2], '--owned-fixtures-only');
process.env.NODE_ENV = 'test';
const { DatabaseService } = await import('../../apps/server/dist/database/database.service.js');
const db = new DatabaseService(); await db.onModuleInit();
const codes = ['admin','pms','bms'].flatMap(app => ['', '.r2', '.r3'].map(suffix => `${app}.qa.navigation.20261124${suffix}`));
const loginId = 'qa.platform.navigation.20261124';
try {
  const roles = await db.client.role.findMany({ where: { roleCode: { in: codes } } });
  const menus = await db.client.menu.findMany({ where: { menuCode: { in: codes } } });
  const account = await db.client.userAuth.findUnique({ where: { loginId }, select: { userId:true } });
  const roleIds = roles.map(row=>row.roleId),menuIds=menus.map(row=>row.id);
  const assignments = await db.client.accessRoleAssignment.findMany({ where: { roleId: { in:roleIds } } });
  // Export only this task's test metadata. No passwords, tokens or session payloads.
  await writeFile('/tmp/platform-access-owned-fixture-evidence.json', JSON.stringify({roles,menus,assignments,userId:account?.userId},(_k,v)=>typeof v==='bigint'?v.toString():v,2), {mode:0o600});
  await db.client.$transaction(async tx=>{
    const menuWhere={ menuId:{in:menuIds} }, roleWhere={roleId:{in:roleIds}};
    await tx.roleMenu.deleteMany({where:{OR:[menuWhere,{roleCode:{in:codes}}]}});
    await tx.userMenu.deleteMany({where:menuWhere});await tx.userFavorite.deleteMany({where:menuWhere});
    await tx.menu.deleteMany({where:{id:{in:menuIds}}});
    await tx.roleMenuHistory.deleteMany({where:{OR:[menuWhere,{roleCode:{in:codes}}]}});
    await tx.userMenuHistory.deleteMany({where:menuWhere});await tx.menuHistory.deleteMany({where:menuWhere});
    await tx.accessRoleAssignment.deleteMany({where:roleWhere});await tx.rolePermission.deleteMany({where:roleWhere});
    await tx.role.deleteMany({where:roleWhere});
    await tx.accessRoleAssignmentHistory.deleteMany({where:roleWhere});await tx.rolePermissionHistory.deleteMany({where:roleWhere});await tx.roleHistory.deleteMany({where:roleWhere});
    if(account){
      const user=await tx.user.findUniqueOrThrow({where:{id:account.userId}});
      assert.equal(user.lastSource,'platform-navigation-qa');assert.equal(user.email,`${loginId}@example.invalid`);
      const where={userId:account.userId};
      // These relations are exclusively owned by the isolated test account.
      for(const model of ['userFavorite','userMenu','pmsUserSettings','userSession','serviceGrant','platformEnrollment','userAuth'])await tx[model].deleteMany({where});
      await tx.user.delete({where:{id:account.userId}});
      for(const model of ['userMenuHistory','pmsUserSettingsHistory','userSessionHistory','serviceGrantHistory','platformEnrollmentHistory','userAuthHistory'])await tx[model].deleteMany({where});
      await tx.userHistory.deleteMany({where});
    }
  },{timeout:30000});
  const residue={roles:await db.client.role.count({where:{roleCode:{in:codes}}}),menus:await db.client.menu.count({where:{menuCode:{in:codes}}}),account:await db.client.userAuth.count({where:{loginId}})};
  assert.deepEqual(residue,{roles:0,menus:0,account:0});
  console.log(JSON.stringify({status:'PASS',removed:{roles:roles.length,menus:menus.length,assignments:assignments.length,account:!!account},residue}));
} finally {await db.onModuleDestroy();}
