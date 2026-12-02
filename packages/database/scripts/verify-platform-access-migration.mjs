import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required; only a disposable database is modified.');
const name = `ssoo_test_platform_access_${process.pid}_${Date.now()}`;
const adminUrl = new URL(process.env.DATABASE_URL);
adminUrl.pathname = '/postgres'; adminUrl.searchParams.delete('schema');
const targetUrl = new URL(adminUrl); targetUrl.pathname = `/${name}`;
const admin = new Client({ connectionString: adminUrl.toString() });
const db = new Client({ connectionString: targetUrl.toString() });
const migrations = path.join(root, 'prisma/launch-migrations');
const target = '20261123150000_platform_scoped_access';
let created = false;
try {
  await admin.connect(); await admin.query(`CREATE DATABASE "${name}"`); created = true; await db.connect();
  for (const entry of fs.readdirSync(migrations).sort()) {
    if (entry >= target || !fs.statSync(path.join(migrations, entry)).isDirectory()) continue;
    await db.query(fs.readFileSync(path.join(migrations, entry, 'migration.sql'), 'utf8'));
  }
  await db.query(`INSERT INTO common.cm_permission_m(permission_code,permission_name,domain_code,permission_axis,updated_at)
    VALUES ('pms.project.work.manage','작업 관리','pms','action',CURRENT_TIMESTAMP),('pms.project.manage','정보 관리','pms','action',CURRENT_TIMESTAMP)
    ON CONFLICT(permission_code) DO NOTHING`);
  await db.query(`INSERT INTO pms.pr_project_role_permission_r(role_code,permission_id,is_active,memo,updated_at)
    SELECT 'qa_legacy_role',permission_id,permission_code='pms.project.work.manage','keep original',CURRENT_TIMESTAMP
    FROM common.cm_permission_m WHERE permission_code IN ('pms.project.work.manage','pms.project.manage')`);
  const original = (await db.query('SELECT * FROM pms.pr_project_role_permission_r ORDER BY project_role_permission_id')).rows;
  await db.query(fs.readFileSync(path.join(migrations, target, 'migration.sql'), 'utf8'));
  assert.deepEqual((await db.query('SELECT * FROM pms.pr_project_role_permission_r ORDER BY project_role_permission_id')).rows, original);
  const migrated = (await db.query(`SELECT p.permission_code,rp.is_active FROM common.cm_role_permission_r rp
    JOIN common.cm_role_m r USING(role_id) JOIN common.cm_permission_m p USING(permission_id)
    WHERE r.role_code='pms.project-role.qa_legacy_role' ORDER BY p.permission_code`)).rows;
  assert.deepEqual(migrated, [
    { permission_code: 'pms.project.manage', is_active: false },
    { permission_code: 'pms.project.work.manage', is_active: true },
  ]);
  const roleId = (await db.query("SELECT role_id FROM common.cm_role_m WHERE role_code='pms.project-role.qa_legacy_role'")).rows[0].role_id;
  await db.query("INSERT INTO common.cm_access_role_assignment_r(principal_kind,principal_id,role_id,scope_kind,application_code,object_type,object_id,scope_key,created_by,updated_by) VALUES ('user',9007199254740993,$1,'object','pms','pms.project','9007199254740994','object:pms:pms.project:9007199254740994',42,42)", [roleId]);
  await assert.rejects(db.query("INSERT INTO common.cm_access_role_assignment_r(principal_kind,principal_id,role_id,scope_kind,application_code,scope_key) VALUES ('user',42,$1,'organization','pms','organization:pms:10')", [roleId]), { code: '23514' });
  await assert.rejects(db.query("INSERT INTO common.cm_access_role_assignment_r(principal_kind,principal_id,role_id,scope_kind,application_code,scope_key,effective_from,effective_to) VALUES ('user',42,$1,'application','pms','application:pms','2026-12-01','2026-11-01')", [roleId]), { code: '23514' });
  await assert.rejects(db.query("INSERT INTO common.cm_access_role_assignment_r(principal_kind,principal_id,role_id,scope_kind,application_code,scope_key) VALUES ('user',42,$1,'platform','pms','platform')", [roleId]), { code: '23514' });
  await db.query('UPDATE common.cm_access_role_assignment_r SET is_active=false,updated_by=43');
  await db.query('DELETE FROM common.cm_access_role_assignment_r');
  const history = (await db.query('SELECT event_type,principal_id,object_id,updated_by FROM common.cm_access_role_assignment_h ORDER BY history_seq')).rows;
  assert.deepEqual(history, ['C', 'U', 'D'].map((event_type, i) => ({ event_type, principal_id: '9007199254740993', object_id: '9007199254740994', updated_by: i === 0 ? '42' : '43' })));
  // Source reinstall must not remove or duplicate the migration-owned registration.
  const source = fs.readFileSync(path.join(root, 'prisma/triggers/90_cm_access_role_assignment_h_function.sql'), 'utf8');
  await db.query(source); await db.query(source);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM pg_trigger WHERE tgrelid='common.cm_access_role_assignment_r'::regclass AND NOT tgisinternal")).rows[0].n, 1);
  // Install pre-move history functions on populated legacy tables, including an ahead-of-sequence import.
  for (const filename of ['12_cm_menu_h_trigger.sql','13_cm_role_menu_h_trigger.sql','14_cm_user_menu_h_trigger.sql']) {
    let source = fs.readFileSync(path.join(root, 'prisma/triggers', filename), 'utf8').replaceAll('common.cm_', 'pms.cm_');
    source = source.replace('application_code, default_access_type, required_permission_code,', '').replace('v_record.application_code, v_record.default_access_type, v_record.required_permission_code,', '').replace(', baseline_access_type', '').replace(', v_record.baseline_access_type', '');
    await db.query(source);
  }
  await db.query("INSERT INTO common.cm_user_m(user_id,user_name,email,updated_at) VALUES (9007199254740993,'Navigation fixture','nav-fixture@example.invalid',CURRENT_TIMESTAMP)");
  const menuId = (await db.query("INSERT INTO pms.cm_menu_m(menu_code,menu_name,menu_path,updated_at) VALUES ('qa.keep-menu','Keep menu','/qa-keep',CURRENT_TIMESTAMP) RETURNING menu_id")).rows[0].menu_id;
  await db.query("INSERT INTO pms.cm_role_menu_r(role_code,menu_id,access_type,is_active,updated_at) VALUES ('user',$1,'none',true,CURRENT_TIMESTAMP),('manager',$1,'read',false,CURRENT_TIMESTAMP)", [menuId]);
  await db.query("INSERT INTO pms.cm_user_menu_r(user_id,menu_id,access_type,override_type,updated_at) VALUES (9007199254740993,$1,'none','revoke',CURRENT_TIMESTAMP)", [menuId]);
  await db.query("INSERT INTO pms.cm_user_favorite_r(user_id,menu_id,sort_order) VALUES (9007199254740993,$1,7)", [menuId]);
  const relations = (await db.query('SELECT * FROM pms.cm_user_menu_r ORDER BY user_menu_id')).rows;
  const favorites = (await db.query('SELECT * FROM pms.cm_user_favorite_r ORDER BY user_favorite_id')).rows;
  const oldHistory = (await db.query('SELECT menu_id,history_seq,menu_code,menu_name FROM pms.cm_menu_h ORDER BY menu_id,history_seq')).rows;
  await db.query("UPDATE pms.cm_menu_h SET history_seq=100000 WHERE menu_id=$1", [menuId]);
  await db.query(fs.readFileSync(path.join(migrations, '20261123160000_platform_navigation', 'migration.sql'), 'utf8'));
  assert.deepEqual((await db.query('SELECT * FROM common.cm_user_menu_r ORDER BY user_menu_id')).rows, relations);
  assert.deepEqual((await db.query('SELECT * FROM common.cm_user_favorite_r ORDER BY user_favorite_id')).rows, favorites);
  assert.equal((await db.query('SELECT menu_name FROM common.cm_menu_m WHERE menu_id=$1', [menuId])).rows[0].menu_name, 'Keep menu');
  assert.equal((await db.query('SELECT menu_name FROM common.cm_menu_h WHERE menu_id=$1 AND history_seq=100000', [menuId])).rows[0].menu_name, 'Keep menu');
  assert.equal((await db.query("SELECT access_type FROM common.cm_role_menu_r WHERE menu_id=$1 AND role_code='user'", [menuId])).rows[0].access_type, 'none');
  assert.equal((await db.query("SELECT baseline_access_type FROM common.cm_role_menu_r WHERE menu_id=$1 AND role_code='manager'", [menuId])).rows[0].baseline_access_type, 'full');
  await db.query('UPDATE common.cm_menu_m SET menu_name=menu_name WHERE menu_id=$1', [menuId]);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM common.cm_menu_h WHERE menu_id=$1', [menuId])).rows[0].n, 2);
  for (const file of ['12_cm_menu_h_trigger.sql','13_cm_role_menu_h_trigger.sql','14_cm_user_menu_h_trigger.sql']) await db.query(fs.readFileSync(path.join(root,'prisma/triggers',file),'utf8'));
  console.log('[platform-navigation-migration] PASS: menu identity, imported history, active/inactive overrides, individual denial and favorite ordering preserved across schema relocation');
  console.log('[platform-access-migration] PASS: legacy rows preserved; active/inactive role mappings equivalent; scope/period constraints; BigInt IDs; CRUD history; idempotent function install');
} finally {
  await db.end().catch(() => {});
  if (created) await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
  await admin.end();
}
