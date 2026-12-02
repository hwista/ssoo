import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(new URL('../apps/web/pms/package.json', import.meta.url));
const root = new URL('../', import.meta.url);
const memory = new Map();
const sessionStorage = { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value), removeItem: key => memory.delete(key) };
function load(file, imports = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(new URL(file, root), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { console, Date, URLSearchParams, sessionStorage })(name => imports[name] ?? require(name), module, module.exports);
  return module.exports;
}
const routes = load('apps/web/pms/src/lib/constants/routes.ts');
const navigation = load('apps/web/pms/src/lib/navigation/code-management.ts', { '@/lib/constants/routes': routes });
const policy = load('packages/web-shell/src/route-policy.ts');
const options = { allowedPaths: routes.ROOT_ENTRY_PATHS, fallbackPath: '/not-found', mode: 'rewrite', legacyPaths: ['/admin/code','/request'], legacyRedirectPath: '/' };
assert.equal(policy.resolveSsooRoutePolicyDecision('/admin/code', options).action, 'next');
assert.equal(policy.resolveSsooRoutePolicyDecision('/request', options).action, 'redirect');
assert.equal(policy.resolveSsooRoutePolicyDecision('/admin/code/unknown', options).action, 'rewrite');
assert.equal(navigation.getPmsCodeRouteEntry('/admin/codes'), null);
assert.equal(navigation.getPmsCodeManagementPath('A&B'), '/admin/code?codeGroup=A%26B');
assert.equal(navigation.getPmsCodeGroup('/admin/code?codeGroup=A%26B'), 'A&B');
assert.match(fs.readFileSync(new URL('apps/web/pms/src/app/(main)/admin/code/page.tsx',root),'utf8'), /export \{ default \} from '\.\.\/\.\.\/page'/);
const home = load('packages/web-shell/src/home-navigation.ts');
Object.assign(home, load('packages/web-shell/src/mdi-lifecycle.ts', { './home-navigation': home }));
const { useTabStore: store } = load('apps/web/pms/src/stores/tab.store.ts', {
  '@ssoo/web-shell': home,
    '@/lib/project-navigation': load('apps/web/pms/src/lib/project-navigation.ts'),
  '@ssoo/web-auth': { shouldResetPersistedUserState: () => false },
});
for (const group of ['PROJECT_STATUS','TASK_STATUS','PROJECT_STATUS']) {
  const entry = navigation.getPmsCodeRouteEntry(`/admin/code?codeGroup=${group}`);
  const id = store.getState().openTab(entry);
  store.getState().updateTabPath(id, entry.path);
  assert.equal(id, 'admin.code');
  assert.equal(store.getState().tabs.filter(tab => tab.menuCode === 'admin.code').length,1);
  assert.equal(navigation.getPmsCodeGroup(store.getState().tabs.find(tab=>tab.id===id).path),group);
}
const path=navigation.getPmsCodeManagementPath('TASK_STATUS');
store.getState().updateTabPath('admin.code',path);
const stored=JSON.parse(memory.get('ssoo-tabs'));
assert.equal(navigation.getPmsCodeGroup(stored.state.tabs.find(tab=>tab.id==='admin.code').path),'TASK_STATUS','group selection survives persisted tab reload');
const groups=[{codeGroup:'PROJECT_STATUS',owner:'pms'},{codeGroup:'biz_type',owner:'bms'},{codeGroup:'USER_ROLE',owner:'platform'},{codeGroup:'UNKNOWN',owner:'unclassified'}];
for (const group of groups)assert.equal(navigation.canManagePmsCodeGroup(groups,group.codeGroup),group.owner==='pms');
assert.equal(navigation.canManagePmsCodeGroup(groups,'INVENTED'),false);
assert.equal(navigation.canManagePmsCodeGroup([], 'PROJECT_STATUS'),false,'unknown ownership fails closed');
assert.equal(navigation.getCodeOwnerDestination('PROJECT_STATUS','pms'),null);
assert.equal(navigation.getCodeOwnerDestination('biz_type','bms').path,'/operations/settings?view=codes&codeGroup=biz_type');
assert.equal(navigation.getCodeOwnerDestination('USER_ROLE','platform').path,'/codes?codeGroup=USER_ROLE');
assert.equal(navigation.getCodeOwnerDestination('UNKNOWN',undefined).label,'Admin 코드 소유 확인');
const source=fs.readFileSync(new URL('apps/web/pms/src/components/pages/admin/CodeManagementPage.tsx',root),'utf8');
assert.match(source,/useCurrentTab\(\)/);
assert.match(source,/router\.replace\(path\)/);
assert.match(source,/formData\.codeGroup !== selectedGroup/);
assert.match(source,/filter\(code => code\.codeGroup === selectedGroup\)/);
assert.match(source,/!codesLoading && !codesFetching && !codesError/);
assert.match(source,/mutationContext\.current\.selectedGroup !== code\.codeGroup/);
assert.match(source,/codes\.some\(code => code\.id === editingId && code\.codeGroup === selectedGroup\)/);
assert.match(source,/onRetry=\{\(\) => void refetchCodes\(\)\}/);
for (const handler of ['handleOpenEdit', 'handleDeactivate', 'handleReactivate']) {
  const start = source.indexOf(`const ${handler} =`);
  const next = source.indexOf('\n  const ', start + 1);
  assert.ok(start >= 0, `${handler} exists`);
  assert.match(source.slice(start, next < 0 ? undefined : next), /!editable \|\| code\.codeGroup !== selectedGroup \|\| !canManagePmsCodeGroup\(groups, code\.codeGroup\)/, `${handler} guards current owner`);
}
console.log('[pms-code-entry] direct route, stable MDI tab, query persistence, owner-only mutation and owner destinations passed');
