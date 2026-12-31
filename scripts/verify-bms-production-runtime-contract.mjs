#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

function readText(relativePath) {
  const absolutePath = path.join(rootDir, relativePath);
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`missing runtime-contract file: ${relativePath}`);
  }
  return fs.readFileSync(absolutePath, 'utf8');
}

function assertIncludes(source, marker, message) {
  if (!source.includes(marker)) throw new Error(message);
}

function assertBefore(source, first, second, message) {
  const firstIndex = source.indexOf(first);
  const secondIndex = source.indexOf(second);
  if (firstIndex < 0 || secondIndex < 0 || firstIndex >= secondIndex) {
    throw new Error(message);
  }
}

const routeContract = readText('apps/web/bms/src/lib/bmsWorkspaceRoutes.ts');
for (const route of ['/operations', '/operations/settings', '/settings', '/reports']) {
  assertIncludes(routeContract, `pathname: '${route}'`, `BMS URL-first tab contract must define ${route}`);
}
assertIncludes(routeContract, "params.get('create') === 'opportunity'", 'BMS route contract must preserve the new-opportunity query tab');

const appLayout = readText('apps/web/bms/src/components/layout/AppLayout.tsx');
assertBefore(
  appLayout,
  'getBmsWorkspaceTabOptions(currentPath)',
  'parseSsooUserSurfaceRouteEntry(currentPath)',
  'BMS domain /settings must resolve before the shared legacy account-settings alias',
);
// Sidebar menus open tabs through the shared MDI lifecycle. The lifecycle calls the navigation the tab bar
// registers after every open/close, and that navigation pushes the tab path into the browser URL.
assertIncludes(appLayout, 'item.menuPath && openTab(', 'BMS sidebar navigation must open the menu tab through the MDI store');
assertIncludes(appLayout, 'router.push(tab.path)', 'BMS open-tab navigation must synchronize the browser URL');
const mdiLifecycle = readText('packages/web-shell/src/mdi-lifecycle.ts');
assertIncludes(mdiLifecycle, 'if (active) navigate?.(active);', 'shared MDI lifecycle must navigate to the active tab after it changes');
assertIncludes(readText('packages/web-shell/src/tabbar.tsx'), 'lifecycle.registerTabNavigation(', 'shared MDI tab bar must register the app navigation with the lifecycle');

const tabBar = readText('apps/web/bms/src/components/layout/TabBar.tsx');
assertIncludes(tabBar, 'router.push(tab.path)', 'BMS MDI tab activation must synchronize the browser URL');
assertIncludes(mdiLifecycle, 'remove(targets.map(tab => tab.id));\n    notify();', 'closing the active BMS tab must restore the next URL through the shared lifecycle navigation');

const contentArea = readText('apps/web/bms/src/components/layout/ContentArea.tsx');
assertIncludes(
  contentArea,
  "pathname === '/operations/settings' || pathname === '/settings'",
  'both BMS settings owner URLs must render the BMS settings content',
);

const reportsWorkspace = readText('apps/web/bms/src/components/pages/reports/ReportsPreviewWorkspace.tsx');
assertIncludes(reportsWorkspace, "from './reportsPreviewQuery'", 'BMS reports server component must import query normalization from a pure module');
if (/import\s*\{[^}]*normalizeReportsPreviewQueryRecord[^}]*\}\s*from '\.\/ReportsPreviewWorkspaceClient'/su.test(reportsWorkspace)) {
  throw new Error('BMS reports server component must not import callable query helpers from the client module');
}

const tabStore = readText('apps/web/bms/src/stores/tab.store.ts');
assertIncludes(tabStore, 'restoreSsooMdiState(state, BMS_HOME_TAB, createHomeTab)', 'persisted BMS home tabs must not retain a stale domain path');
assertIncludes(readText('packages/web-shell/src/home-navigation.ts'), 'id: home.id, title: home.title, path: home.path, closable: false', 'shared home-tab restore must reset the stored home path');
assertIncludes(tabStore, "tab.id === '/settings' ? { id: '/operations/settings' }", 'persisted BMS settings aliases must converge on one MDI tab');

const attemptService = readText('apps/server/src/modules/bms/operations/operation-attempt.service.ts');
assertIncludes(attemptService, 'return `/?selected=${selected}`', 'BMS operation recovery must link to the supported opportunity deep link');
if (attemptService.includes('return `/opportunities?selected=')) {
  throw new Error('BMS operation recovery must not emit the unsupported /opportunities route');
}

const bmsProxy = readText('apps/web/bms/src/app/api/_shared/serverApiProxy.ts');
assertBefore(bmsProxy, 'process.env.BMS_SERVER_API_URL', 'process.env.NEXT_PUBLIC_API_URL', 'BMS server-side proxy must prefer its internal runtime URL');

const adminBrowserClient = readText('apps/web/admin/src/lib/api/client.ts');
assertIncludes(adminBrowserClient, 'process.env.NEXT_PUBLIC_API_URL', 'Admin browser API client must consume its compiled public API URL');
const ralphBuild = readText('scripts/build-bms-ralph-runtime.mjs');
assertIncludes(ralphBuild, 'NEXT_PUBLIC_API_URL: publicApiUrl', 'BMS Ralph production builds must compile the isolated public API URL before runtime launch');
const ralphBuildProvenance = readText('scripts/bms-ralph-build-provenance.mjs');
assertIncludes(ralphBuildProvenance, 'compiledPublicRuntime', 'BMS Ralph build provenance must prove public URLs from compiled chunks');

const dmsProxy = readText('apps/web/dms/src/app/api/_shared/serverApiProxy.ts');
assertBefore(dmsProxy, 'process.env.DMS_SERVER_API_URL', 'process.env.NEXT_PUBLIC_API_URL', 'DMS server-side proxy must prefer its internal runtime URL');

const dmsSocket = readText('apps/web/dms/src/hooks/useDmsSocket.ts');
assertBefore(dmsSocket, 'explicitWebSocketUrl?.trim()', 'apiBaseUrl?.trim()', 'DMS WebSocket resolution must prefer the explicit public socket URL');
assertIncludes(dmsSocket, 'return new URL(normalizedApiBaseUrl, locationOrigin).origin', 'DMS WebSocket must derive an absolute public API origin before using a local-development fallback');
assertIncludes(dmsSocket, 'explicitWebSocketUrl: process.env.NEXT_PUBLIC_WS_URL', 'DMS WebSocket must consume its compiled public socket URL');
assertIncludes(dmsSocket, 'apiBaseUrl: process.env.NEXT_PUBLIC_API_URL', 'DMS WebSocket must consume its compiled public API URL');

const dmsLayout = readText('apps/web/dms/src/components/layout/AppLayout.tsx');
assertIncludes(dmsLayout, "if (pathname === '/')", 'DMS root navigation must restore the home tab before settings route parsing');
assertIncludes(dmsLayout, 'activateTab(HOME_TAB.id)', 'DMS root navigation must make root content URL-first');

const dmsTabBar = readText('apps/web/dms/src/components/layout/TabBar.tsx');
assertIncludes(dmsTabBar, 'router.push(tab.path)', 'DMS settings tab activation must synchronize its public deep-link URL');
assertIncludes(dmsTabBar, 'router.replace(APP_HOME_PATH)', 'DMS home tab activation must restore the root URL');

const productionCompose = readText('compose.production.yaml');
for (const variable of [
  'ADMIN_NEXT_PUBLIC_API_URL',
  'BMS_NEXT_PUBLIC_API_URL',
  'PMS_NEXT_PUBLIC_API_URL',
  'DMS_NEXT_PUBLIC_API_URL',
  'SNS_NEXT_PUBLIC_API_URL',
]) {
  assertIncludes(productionCompose, `${variable}:?Set ${variable}`, `production Compose must require ${variable}`);
}
assertIncludes(productionCompose, 'DMS_NEXT_PUBLIC_WS_URL:-', 'production Compose must compile the approved DMS WebSocket URL');
assertIncludes(productionCompose, 'CORS_ORIGIN:?Set CORS_ORIGIN', 'production Compose must require the server CORS matrix');

const productionEnvVerifier = readText('scripts/verify-production-compose-env.mjs');
assertIncludes(productionEnvVerifier, "'NEXT_PUBLIC_BMS_APP_URL'", 'production verifier must include the BMS browser origin in CORS validation');
assertIncludes(productionEnvVerifier, "validatePublicUrl(env, issues, 'DMS_NEXT_PUBLIC_WS_URL', ['wss:', 'https:'])", 'production verifier must reject insecure DMS socket origins');
assertIncludes(productionEnvVerifier, 'must include the origin configured by ${key}', 'production verifier must require all app origins in CORS_ORIGIN');

console.log('[bms-production-runtime-contract] PASS — URL-first BMS routes, recovery links, proxies, CORS and DMS WebSocket configuration are aligned');
