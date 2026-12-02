import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Client } from 'pg';
const url = new URL(process.env.DATABASE_URL);
url.pathname = '/ssoo_test_platform_access_restore'; url.searchParams.delete('schema');
const db = new Client({connectionString:url.toString()});
const tables = ['cm_menu_m','cm_menu_h','cm_role_menu_r','cm_role_menu_h','cm_user_menu_r','cm_user_menu_h','cm_user_favorite_r'];
try {
 await db.connect();
 const original = new Map();
 for(const table of tables) original.set(table,(await db.query(`SELECT * FROM pms.${table}`)).rows);
 for(const name of ['20261123150000_platform_scoped_access','20261123160000_platform_navigation']) await db.query(fs.readFileSync(new URL(`../prisma/launch-migrations/${name}/migration.sql`,import.meta.url),'utf8'));
 let preserved=0;
 for(const table of tables) {
  const after=(await db.query(`SELECT * FROM common.${table}`)).rows;
  const key=table==='cm_menu_m'?'menu_id':table==='cm_menu_h'?'menu_id':table.startsWith('cm_role_menu')?'role_menu_id':table.startsWith('cm_user_menu')?'user_menu_id':'user_favorite_id';
  const byKey=new Map(after.map(row=>[`${row[key]}:${row.history_seq??''}`,row]));
  for(const row of original.get(table)) {
   const moved=byKey.get(`${row[key]}:${row.history_seq??''}`);assert(moved,`Missing ${table} identity`);
   for(const column of Object.keys(row)) assert.deepEqual(moved[column],row[column],`${table}.${column} changed`);
   preserved++;
  }
 }
 const relations=(await db.query('SELECT * FROM common.cm_role_menu_r')).rows;
 const menus=(await db.query("SELECT * FROM common.cm_menu_m WHERE application_code='pms'")).rows;
 let decisions=0;
 for(const role of ['admin','manager','user','viewer']) for(const override of [false,true]) for(const menu of menus) {
  const previous=original.get('cm_role_menu_r').find(row=>row.role_code===role&&row.menu_id===menu.menu_id);
  const baseline=menu.is_admin_menu?(override?'full':'none'):['admin','manager'].includes(role)?'full':role==='user'||(role==='viewer'&&menu.menu_code==='dashboard')?'read':'none';
  const old=menu.is_admin_menu?baseline:previous?.is_active?previous.access_type:baseline;
  const next=relations.find(row=>row.role_code===role&&row.menu_id===menu.menu_id);
  const current=menu.required_permission_code?(override?'full':'none'):next?.is_active?next.access_type:next?.baseline_access_type??menu.default_access_type;
  assert.equal(current,old,`Legacy ${role}/${override}/${menu.menu_code} access changed`);decisions++;
 }
 const bms=(await db.query("SELECT role_code, count(rp.permission_id)::int AS count FROM common.cm_role_m r JOIN common.cm_role_permission_r rp USING(role_id) WHERE r.role_code IN ('bms.opportunity-owner','bms.customer-owner') AND rp.is_active GROUP BY role_code ORDER BY role_code")).rows;
 assert.deepEqual(bms,[{role_code:'bms.customer-owner',count:4},{role_code:'bms.opportunity-owner',count:2}]);
 console.log(JSON.stringify({status:'PASS',preservedRows:preserved,legacyNavigationDecisions:decisions,bmsOwnerRoles:bms.length}));
} finally {await db.end();}
