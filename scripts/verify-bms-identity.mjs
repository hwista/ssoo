import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import ts from 'typescript';
import { fileURLToPath } from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
function loadPure(relative){const exports={};const source=fs.readFileSync(path.join(root,relative),'utf8');const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}});vm.runInNewContext(outputText,{exports,URL,URLSearchParams,Map,Set,Object,Array,JSON,decodeURIComponent,encodeURIComponent});return exports;}
function storage(entries=[]){const data=new Map(entries);return {get length(){return data.size},key:index=>[...data.keys()][index]??null,getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key),clear:()=>data.clear()};}
const {migrateBmsBrowserIdentity}=loadPure('apps/web/bms/src/lib/legacy-identity-storage.ts');
const legacy={version:1,state:{tabs:[{id:'crm-opportunity-workspace',title:'영업기회 작업공간',path:'/opportunities?id=17',pinned:true},{id:'customer-9',title:'CRM 고객사',path:'/customers?id=9'}],activeTabId:'crm-opportunity-workspace',recentlyClosedTabs:[{id:'crm-settings',title:'CRM 시스템 설정',path:'/operations/settings'}],recentTabsOwnerId:'user-11'}};
const session=storage([['crm-mdi-tabs',JSON.stringify(legacy)]]);
const preferences=storage([['ssoo:grid:v1:user-11:crm-contracts%3Adesktop','{"active":"내 보기","views":{"내 보기":{"columns":[]}}}'],['ssoo:grid:v1:user-22:pms-projects%3Adesktop','unchanged']]);
migrateBmsBrowserIdentity(session,preferences);
const migrated=JSON.parse(session.getItem('bms-mdi-tabs'));
assert.equal(migrated.state.activeTabId,'bms-opportunity-workspace');assert.equal(migrated.state.tabs[0].path,legacy.state.tabs[0].path);assert.equal(migrated.state.tabs[0].pinned,true);assert.equal(migrated.state.tabs[1].title,'CRM 고객사');assert.equal(migrated.state.recentTabsOwnerId,'user-11');assert.equal(migrated.state.recentlyClosedTabs[0].title,'BMS 시스템 설정');assert.equal(session.getItem('crm-mdi-tabs'),JSON.stringify(legacy));
assert.equal(preferences.getItem('ssoo:grid:v1:user-11:bms-contracts%3Adesktop'),preferences.getItem('ssoo:grid:v1:user-11:crm-contracts%3Adesktop'));assert.equal(preferences.getItem('ssoo:grid:v1:user-22:pms-projects%3Adesktop'),'unchanged');
session.setItem('bms-mdi-tabs','new-state');migrateBmsBrowserIdentity(session,preferences);assert.equal(session.getItem('bms-mdi-tabs'),'new-state');
const {readProgramContext}=loadPure('apps/web/admin/src/components/pages/access/program-context.ts');
for(const service of ['crm','bms']){const context=readProgramContext(`/service-grants?serviceCode=${service}&userId=42&organizationId=17`);assert.equal(context.serviceCode,'bms');assert.equal(context.userId,'42');assert.equal(context.organizationId,'17');}
assert.equal(readProgramContext('/service-grants?serviceCode=pms').serviceCode,'pms');
assert.equal(readProgramContext('/service-grants?serviceCode=unknown').serviceCode,undefined);
const schema=fs.readFileSync(path.join(root,'packages/database/prisma/schema.prisma'),'utf8');assert.match(schema,/@@schema\("bms"\)/);assert.doesNotMatch(schema,/@@schema\("crm"\)/);assert.match(schema,/model BmsOpportunity\b/);assert.match(schema,/opportunityName\s+String/);
const identity=fs.readFileSync(path.join(root,'packages/web-shell/src/app-identity.ts'),'utf8');assert.match(identity,/browserTitle: 'SSOOT Business'/);assert.match(identity,/appName: 'Business'/);
assert.match(fs.readFileSync(path.join(root,'packages/database/prisma/seeds/00_user_code.sql'),'utf8'),/'SALES'.*'영업부'.*'Sales'/);
assert.equal(fs.existsSync(path.join(root,'apps/web/crm')),false);assert.equal(fs.existsSync(path.join(root,'apps/web/bms/package.json')),true);
console.log('[bms-identity] product identity, sales domain preservation, user-scoped tabs/preferences, legacy rollback entries passed');
