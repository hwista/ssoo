import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
function exportsOf(path) {
  const module = { exports: {} };
  const code = ts.transpileModule(read(path), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  vm.runInNewContext(`(function(module,exports){${code}\n})`)(module, module.exports);
  return module.exports;
}

const { ROOT_ENTRY_PATHS } = exportsOf('apps/web/bms/src/lib/constants/routes.ts');
const { resolveSsooRoutePolicyDecision } = exportsOf('packages/web-shell/src/route-policy.ts');
const bmsPrograms = [...read('apps/web/bms/src/lib/bmsWorkspaceRoutes.ts').matchAll(/pathname: '(\/[^']*)'/g)].map(match => match[1]);
for (const pathname of bmsPrograms) {
  assert.equal(resolveSsooRoutePolicyDecision(pathname, { allowedPaths: ROOT_ENTRY_PATHS, fallbackPath: '/not-found' }).action, 'next', `BMS middleware blocks registered workspace ${pathname}`);
}

for (const path of [
  'apps/web/admin/src/components/layout/Sidebar.tsx',
  'apps/web/bms/src/components/layout/AppLayout.tsx',
  'apps/web/pms/src/components/layout/sidebar/MenuTree.tsx',
  'apps/web/pms/src/components/layout/sidebar/AdminMenu.tsx',
]) assert.match(read(path), /SharedApplicationMenuTree/, `${path}: use the common tree`);

for (const [path, component] of [
  ['apps/web/admin/src/components/pages/roles/AccessManagementPage.tsx', 'SharedApplicationAccess'],
  ['apps/web/bms/src/components/layout/ContentArea.tsx', 'SharedApplicationAccess'],
  ['apps/web/pms/src/components/pages/admin/RoleManagementPage.tsx', 'SharedApplicationAccess'],
  ['apps/web/pms/src/components/pages/admin/MenuManagementPage.tsx', 'SharedApplicationNavigationManagement'],
]) assert.ok(read(path).includes(component), `${path}: use ${component}`);

for (const path of [
  'apps/server/src/modules/pms/menu/menu.service.ts',
  'apps/server/src/modules/pms/menu/role-permission.service.ts',
]) {
  const source = read(path);
  assert.doesNotMatch(source, /\.(menu|roleMenu|userMenu)\.(create|update|delete|upsert)/, `${path}: common services own menu mutations`);
  assert.doesNotMatch(source, /menu-access-baseline|pr_project_role_permission_r/, `${path}: no legacy permission source`);
}
assert.match(read('apps/server/src/modules/common/access/access-operations.service.ts'), /applicationCode: null/, 'Global role editor must not consume app roles');
assert.match(read('apps/server/src/modules/common/auth/auth-registration.service.ts'), /applicationCode: null/, 'Registration must not grant app roles globally');
console.log(JSON.stringify({ status: 'PASS', bmsProgramRoutes: bmsPrograms.length, commonTreeConsumers: 4, commonManagementConsumers: 4, ownership: 'common navigation/access' }));
