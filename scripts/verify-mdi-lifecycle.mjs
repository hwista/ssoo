import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
function load(file, dependencies = {}, storage = new Map()) {
  const exports = {};
  const source = ts.transpileModule(readFileSync(new URL(file, root), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(source, { exports, Date, URLSearchParams, console,
    sessionStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    require: name => { if (name in dependencies) return dependencies[name]; throw Error(`${file}: unexpected import ${name}`); },
  });
  return exports;
}
const home = load('packages/web-shell/src/home-navigation.ts');
const lifecycle = load('packages/web-shell/src/mdi-lifecycle.ts', { './home-navigation': home });
const shell = { ...home, ...lifecycle };
const navigation = load('apps/web/pms/src/lib/project-navigation.ts');
const { shouldResetPersistedUserState } = load('packages/web-auth/src/user-scope.ts', { react: { useEffect() {} } });
for (const app of ['admin', 'bms', 'pms', 'dms', 'sns']) {
  const scopeListeners = [];
  const storage = new Map();
  const requireApp = createRequire(new URL(`apps/web/${app}/package.json`, root));
  const dependencies = { '@ssoo/web-shell': shell, zustand: requireApp('zustand'), 'zustand/middleware': requireApp('zustand/middleware'),
    '@ssoo/web-auth': { shouldResetPersistedUserState }, '@/lib/project-navigation': navigation,
    '@/lib/user-scope': { registerUserScopedReset: listener => { scopeListeners.push(listener); return () => {}; }, shouldResetPersistedUserState }, '@/lib/constants/routes': { APP_HOME_PATH: '/' },
  };
  if (app === 'bms') dependencies['@/lib/bmsNavigation'] = load('apps/web/bms/src/lib/bmsNavigation.ts', { '@ssoo/web-shell': shell });
  if (app === 'bms') dependencies['@/lib/legacy-identity-storage'] = load('apps/web/bms/src/lib/legacy-identity-storage.ts', {}, storage);
  const { useTabStore: store } = load(`apps/web/${app}/src/stores/tab.store.ts`, dependencies, storage);
  const state = () => store.getState();
  const options = i => ({ id: `qa-${i}`, menuCode: `qa-${i}`, menuId: `qa-${i}`, title: `화면 ${i}`, path: `/qa/${i}` });
  const homeId = state().activeTabId;
  const ids = Array.from({ length: 15 }, (_, i) => state().openTab(options(i)));
  assert.equal(state().tabs.length, 16, app);
  const before = JSON.stringify(state().tabs);
  const pending = state().requestOpenTab(options(15));
  assert.equal(state().tabPrompt.kind, 'capacity');
  assert.equal(JSON.stringify(state().tabs), before, 'no automatic eviction or mutation');
  assert.equal(state().openTab(options(16)), '', 'pending intent cannot be overwritten');
  state().cancelTabPrompt();
  assert.equal(await pending, '');
  assert.equal(JSON.stringify(state().tabs), before, 'cancel preserves metadata and order');
  assert.equal(state().activeTabId, ids[14]);
  assert.equal(state().openTab(options(0)), ids[0], 'existing tab opens while full');
  assert.equal(state().tabPrompt, null);
  if (['admin', 'bms', 'pms', 'sns'].includes(app)) {
    assert.equal(state().openTab({ ...options(0), id: 'route-entry-alias', title: 'Generic route title' }), ids[0], 'route entry/reload reuses the same path despite a different adapter ID');
    assert.equal(state().tabs.length, 16);
    assert.equal(state().tabs.find(tab => tab.id === ids[0]).title, options(0).title, 'a generic route alias cannot erase the existing target label');
    assert.equal(state().tabPrompt, null);
  }
  const navigated = [];
  const cleanupNavigation = state().registerTabNavigation(tab => navigated.push(tab.id));
  const cleanupModified = state().registerModifiedTabs(id => id === ids[7]);
  const cleanupSecondDraft = state().registerModifiedTabs(id => id === ids[6]);
  assert.equal(state().isTabModified(ids[7]), true, 'registering a second form cannot replace the first dirty reader');
  assert.equal(state().isTabModified(ids[6]), true);
  cleanupSecondDraft();
  assert.equal(state().isTabModified(ids[7]), true, 'unmounting one form must retain another form protection');
  assert.equal(state().isTabModified(ids[6]), false);
  const next = state().requestOpenTab(options(15));
  state().confirmTabPrompt(homeId);
  assert.equal(state().tabPrompt.kind, 'capacity', 'home can never be selected for replacement');
  assert.equal(state().isTabModified(ids[7]), true);
  const lengths = [];
  const unsubscribe = store.subscribe(s => lengths.push(s.tabs.length));
  state().confirmTabPrompt(ids[7]);
  const nextId = await next;
  unsubscribe();
  assert.ok(nextId);
  assert.ok(lengths.every(length => length === 16), 'replacement is atomic to subscribers');
  assert.ok(!state().tabs.some(tab => tab.id === ids[7]));
  assert.ok(state().tabs.some(tab => tab.id === ids[0]), 'oldest tab is preserved unless selected');
  assert.equal(state().activeTabId, nextId);
  assert.equal(navigated.at(-1), nextId, 'delayed confirmation navigates to the new screen');
  cleanupModified();
  const cleanupDirty = state().registerModifiedTabs(id => id === nextId);
  const close = state().requestCloseTab(nextId);
  assert.equal(state().tabPrompt.kind, 'close');
  state().cancelTabPrompt();
  assert.equal(await close, false);
  assert.ok(state().tabs.some(tab => tab.id === nextId));
  const acceptedClose = state().requestCloseTab(nextId);
  state().confirmTabPrompt();
  assert.equal(await acceptedClose, true);
  assert.ok(!state().tabs.some(tab => tab.id === nextId));
  assert.ok(state().tabs.some(tab => tab.id === state().activeTabId));
  assert.equal(state().closeTab(homeId), false);
  const order = state().tabs.map(tab => tab.id).join();
  state().reorderTabs(0, 1);
  assert.equal(state().tabs.map(tab => tab.id).join(), order, 'home cannot move');
  state().reorderTabs(1, 2);
  assert.notEqual(state().tabs.map(tab => tab.id).join(), order);
  state().openTab(options(17));
  const resetPending = state().requestOpenTab(options(18));
  state().resetTabs();
  assert.equal(await resetPending, '', 'account reset resolves pending intent without reopening it');
  assert.equal(state().tabs.length, 1);
  assert.equal(state().tabPrompt, null);
  cleanupDirty(); cleanupNavigation();
  const a = state().openTab(options(30));
  const b = state().openTab(options(31));
  const c = state().openTab(options(32));
  state().setTabPinned(a, true);
  state().requestCloseTabs([homeId, a, b, c]);
  assert.deepEqual([...state().tabPrompt.targetIds], [b, c], 'bulk close excludes home and pinned');
  state().cancelTabPrompt();
  assert.equal(state().tabs.length, 4, 'bulk cancel keeps every screen');
  state().requestCloseTabs([a, b]);
  state().confirmTabPrompt();
  assert.ok(state().tabs.some(tab => tab.id === a && tab.pinned));
  assert.ok(!state().tabs.some(tab => tab.id === b));
  assert.equal(state().recentlyClosedTabs[0].id, b);
  state().reopenTab(b);
  assert.ok(state().tabs.some(tab => tab.id === b));
  assert.ok(!state().recentlyClosedTabs.some(tab => tab.id === b));
  assert.equal(state().activeTabId, b);
  for (let i = 40; state().tabs.length < 16; i++) state().openTab(options(i));
  const fullAgain = state().tabs.map(tab => tab.id).join();
  state().openTab(options(80));
  state().confirmTabPrompt(a);
  assert.ok(state().tabPrompt, 'pinned screen cannot be replaced at capacity');
  assert.equal(state().tabs.map(tab => tab.id).join(), fullAgain);
  state().cancelTabPrompt();
  let refreshed = '';
  const unregisterRefresh = state().registerTabRefresh(async tab => { refreshed = tab.id; });
  const beforeRefresh = state().tabs.map(tab => ({ id: tab.id, version: tab.refreshVersion }));
  state().requestRefreshTab(b);
  state().cancelTabPrompt();
  assert.equal(refreshed, '', 'cancel never refreshes data');
  state().requestRefreshTab(b);
  state().confirmTabPrompt();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(refreshed, b);
  for (const previous of beforeRefresh) {
    assert.equal(state().tabs.find(tab => tab.id === previous.id).refreshVersion,
      previous.id === b ? (previous.version ?? 0) + 1 : previous.version, 'only target pane remounts');
  }
  unregisterRefresh();
  const unregisterFailure = state().registerTabRefresh(async () => { throw Error('offline'); });
  const preservedVersion = state().tabs.find(tab => tab.id === b).refreshVersion;
  state().requestRefreshTab(b); state().confirmTabPrompt();
  await new Promise(resolve => setImmediate(resolve));
  assert.ok(state().tabError);
  assert.equal(state().tabs.find(tab => tab.id === b).refreshVersion, preservedVersion, 'failed refresh preserves pane');
  assert.equal(state().refreshingTabId, null);
  unregisterFailure();
  state().closeTab(b);
  assert.ok(state().recentlyClosedTabs.length);
  state().resetTabs();
  assert.equal(state().recentlyClosedTabs.length, 0, 'account reset clears closed screen history');
  assert.equal(state().tabError, null);
  const restored = state().openTab(options(90));
  state().setTabPinned(restored, true);
  const saved = shell.persistSsooMdiState(state());
  assert.equal(shell.restoreSsooMdiState(saved, state().tabs[0], () => state().tabs[0]).tabs.find(tab => tab.id === restored).pinned, true);
  state().closeTab(restored);
  const recentSaved = shell.persistSsooMdiState(state());
  assert.equal(shell.restoreSsooMdiState(recentSaved, state().tabs[0], () => state().tabs[0]).recentlyClosedTabs[0].id, restored);
  if (['admin', 'bms', 'pms', 'sns'].includes(app)) {
    const alias = state().openTab({ ...options(90), id: 'new-route-alias' });
    assert.equal(state().recentlyClosedTabs.length, 0, 'opening a route by another ID removes stale closed entry');
    store.setState({ recentlyClosedTabs: recentSaved.recentlyClosedTabs });
    state().reopenTab(restored);
    assert.equal(state().tabs.length, 2, 'restored aliases reuse the live route');
    assert.equal(state().activeTabId, alias);
  }
  let finishRefresh;
  const unregisterPending = state().registerTabRefresh(() => new Promise(resolve => { finishRefresh = resolve; }));
  state().requestRefreshTab(state().activeTabId); state().confirmTabPrompt();
  state().resetTabs(); finishRefresh();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(state().tabs.length, 1, 'late refresh cannot revive an account-reset tab');
  assert.equal(state().refreshingTabId, null);
  unregisterPending();
  state().resetTabs();
  const scope = next => app === 'pms' ? state().syncUserScope(next) : scopeListeners.forEach(listener => listener(next, null));
  scope('history-user-a');
  const historyTab = state().openTab(options(95)); state().closeTab(historyTab);
  const historyBeforeRoute = JSON.stringify(state().recentlyClosedTabs);
  const detachRoute = state().registerTabNavigation(() => {}); detachRoute();
  state().registerTabNavigation(() => {});
  assert.equal(JSON.stringify(state().recentlyClosedTabs), historyBeforeRoute, 'route shell replacement retains recent screens');
  scope('history-user-a');
  assert.equal(JSON.stringify(state().recentlyClosedTabs), historyBeforeRoute, 'same user hydration retains recent screens');
  const serializedHistory = JSON.parse(JSON.stringify(lifecycle.persistSsooMdiState(state())));
  assert.equal(serializedHistory.recentTabsOwnerId, 'history-user-a', 'history owner persists with history');
  const restoredHistory = lifecycle.restoreSsooMdiState(serializedHistory, state().tabs[0], () => state().tabs[0]);
  assert.equal(restoredHistory.recentTabsOwnerId, 'history-user-a');
  assert.equal(restoredHistory.recentlyClosedTabs.length, 1);
  scope('history-user-b');
  assert.equal(state().recentlyClosedTabs.length, 0, 'real auth scope binding clears another account history');
  const logoutTab = state().openTab(options(96)); state().closeTab(logoutTab);
  scope(null);
  assert.equal(state().recentlyClosedTabs.length, 0, 'real logout binding clears history');
  if (app === 'pms') {
    scope('owner-a');
    const owned = state().openTab(options(97));
    state().setTabPinned(owned, true);
    const releaseBusyScope = state().registerBusyTabs(id => id === owned);
    scope('owner-a');
    assert.ok(state().tabs.some(tab => tab.id === owned), 'same owner retains pinned and busy open tabs');
    scope('owner-b');
    assert.equal(state().tabs.length, 1, 'account change resets pinned/busy tabs without a close prompt');
    assert.equal(state().ownerUserId, 'owner-b');
    releaseBusyScope();
    const loggingOut = state().openTab(options(98));
    state().setTabPinned(loggingOut, true);
    scope(null);
    assert.equal(state().tabs.length, 1, 'logout resets pinned open tabs');
    state().openTab(options(99));
    scope('owner-a');
    assert.equal(state().tabs.length, 1, 'unowned persisted open tabs are not assigned to a new login');
  }
  if (['admin', 'bms', 'pms', 'sns'].includes(app)) {
    state().resetTabs();
    const routeId = state().openTab({ ...options(100), path: '/roles?roleId=a' });
    const otherRouteId = state().openTab(options(99));
    const otherRoute = state().tabs.find(tab => tab.id === otherRouteId);
    const routeVersion = () => state().tabs.find(tab => tab.id === routeId).refreshVersion ?? 0;
    const releaseDraft = state().registerModifiedTabs(id => id === routeId);
    const pendingRoute = state().requestOpenTab({ ...options(100), path: '/roles?roleId=b' });
    assert.equal(state().tabPrompt.kind, 'navigate', 'existing-ID target change needs dirty confirmation');
    assert.equal(state().tabs.find(tab => tab.id === routeId).path, '/roles?roleId=a');
    state().cancelTabPrompt();
    assert.equal(await pendingRoute, '');
    assert.equal(state().tabs.find(tab => tab.id === routeId).path, '/roles?roleId=a', 'cancel preserves edited target');
    assert.equal(routeVersion(), 0, 'cancel preserves the mounted editor');
    const acceptedRoute = state().requestOpenTab({ ...options(100), path: '/roles?roleId=b' });
    state().confirmTabPrompt();
    assert.equal(await acceptedRoute, routeId);
    assert.equal(state().tabs.find(tab => tab.id === routeId).path, '/roles?roleId=b');
    assert.equal(routeVersion(), 1, 'confirmed dirty navigation discards the old pane draft');
    assert.equal(state().tabs.find(tab => tab.id === otherRouteId), otherRoute, 'discard does not recreate another pane');
    state().openTab({ ...options(100), path: '/roles?roleId=b' });
    assert.equal(state().tabPrompt, null, 'same target activation needs no discard');
    assert.equal(routeVersion(), 1, 'same target activation preserves the pane');
    releaseDraft();
    if (app === 'pms') {
      state().openTab({ ...options(100), path: '/roles' });
      assert.equal(state().tabs.find(tab => tab.id === routeId).path, '/roles?roleId=b', 'ordinary PMS menu resumes the saved view');
    }
    state().openTab({ ...options(100), path: '/roles?roleId=c' });
    assert.equal(routeVersion(), 1, 'clean navigation does not discard a pane');
    let finishOldRefresh;
    const stopOldRefresh = state().registerTabRefresh(() => new Promise(resolve => { finishOldRefresh = resolve; }));
    state().requestRefreshTab(routeId); state().confirmTabPrompt();
    const releaseNewDraft = state().registerModifiedTabs(id => id === routeId);
    const moveDuringRefresh = state().requestOpenTab({ ...options(100), path: '/roles?roleId=d' });
    state().confirmTabPrompt();
    assert.equal(await moveDuringRefresh, routeId);
    assert.equal(routeVersion(), 2);
    finishOldRefresh();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(routeVersion(), 2, 'old refresh cannot reset the new destination draft');
    assert.equal(state().refreshingTabId, null);
    state().requestRefreshTab(otherRouteId); state().confirmTabPrompt();
    const moveBesideRefresh = state().requestOpenTab({ ...options(100), path: '/roles?roleId=e' });
    state().confirmTabPrompt();
    assert.equal(await moveBesideRefresh, routeId);
    assert.equal(state().refreshingTabId, otherRouteId, 'navigation preserves another pane refresh');
    finishOldRefresh();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(state().tabs.find(tab => tab.id === otherRouteId).refreshVersion, 1);
    stopOldRefresh(); releaseNewDraft();
  }
  state().resetTabs();
  const group = [101, 102, 103, 104, 105].map(i => state().openTab(options(i)));
  const sequence = () => state().tabs.filter(tab => tab.closable).map(tab => tab.id);
  state().setTabPinned(group[2], true);
  state().setTabPinned(group[4], true);
  assert.deepEqual([...sequence()], [group[2], group[4], group[0], group[1], group[3]], 'pin appends to leading pinned group');
  const pinOrder = [...sequence()];
  state().reorderTabs(2, 3);
  assert.deepEqual([...sequence()], pinOrder, 'drag cannot cross pin boundary');
  state().setTabPinned(group[2], false);
  assert.deepEqual([...sequence()], [group[4], group[2], group[0], group[1], group[3]], 'unpin enters start of regular group');
  state().activateTab(group[3]);
  state().requestCloseTabs({ kind: 'right', anchorId: group[0] });
  assert.equal(state().activeTabId, group[3], 'opening inactive owner menu never activates owner');
  assert.equal(state().tabPrompt.closeKind, 'right');
  assert.deepEqual([...state().tabPrompt.targetIds], [group[1], group[3]]);
  const beforeSelect = JSON.stringify(state().tabs);
  state().confirmTabPrompt(undefined, []);
  assert.equal(JSON.stringify(state().tabs), beforeSelect, 'empty selection cannot close or dismiss');
  state().confirmTabPrompt(undefined, [group[2], group[3], 'not-a-tab']);
  assert.ok(state().tabs.some(tab => tab.id === group[2]), 'injected outside ID cannot close');
  assert.ok(!state().tabs.some(tab => tab.id === group[3]));
  assert.equal(state().activeTabId, group[0], 'closed active falls back to surviving menu owner');
  state().requestCloseTabs({ kind: 'others', anchorId: group[0], availableIds: [group[0], group[1]] });
  assert.deepEqual([...state().tabPrompt.targetIds], [group[1]], 'permission-filtered candidates never expose hidden titles');
  state().cancelTabPrompt();
  state().requestCloseTabs({ kind: 'all' });
  assert.ok(state().tabPrompt.targetIds.includes(group[4]), 'explicit all includes pins');
  state().confirmTabPrompt(undefined, [group[1]]);
  assert.ok(state().tabs.some(tab => tab.id === group[4] && tab.pinned), 'unchecked pin survives explicit all');
  state().requestCloseTabs({ kind: 'unpinned' });
  const stale = state().tabPrompt.targetIds[0];
  store.setState({ tabs: state().tabs.map(tab => tab.id === stale ? { ...tab, pinned: true } : tab) });
  state().confirmTabPrompt(undefined, [stale]);
  assert.ok(state().tabs.some(tab => tab.id === stale), 'newly pinned candidate is revalidated at commit');
  state().requestCloseTabs({ kind: 'all' });
  state().resetTabs();
  const afterScope = state().openTab(options(106));
  state().confirmTabPrompt(undefined, [afterScope]);
  assert.ok(state().tabs.some(tab => tab.id === afterScope), 'old confirmation cannot act after scope reset');
  const migrationTabs = [state().tabs[0], ...group.slice(0, 3).map((id, i) => ({ ...state().tabs[1], id, path: `/legacy/${i}`, pinned: i === 1 }))];
  const migrated = shell.restoreSsooMdiState({ tabs: migrationTabs, activeTabId: group[0] }, state().tabs[0], () => state().tabs[0]);
  assert.deepEqual([...migrated.tabs.map(tab => tab.id)], [state().tabs[0].id, group[1], group[0], group[2]], 'legacy persisted mixed order normalizes stably');
  state().requestCloseTabs({ kind: 'all' }); state().confirmTabPrompt();
  assert.equal(state().tabs.length, 1, 'explicit all returns home');
  state().resetTabs();
  const savingId = state().openTab(options(120)), idleId = state().openTab(options(121));
  let saving = true;
  const releaseBusy = state().registerBusyTabs(id => id === savingId && saving);
  assert.equal(state().isTabBusy(savingId), true);
  const pendingClose = state().requestCloseTab(savingId);
  state().confirmTabPrompt();
  assert.ok(state().tabs.some(tab => tab.id === savingId), 'pending save blocks single close even without dirty');
  assert.equal(state().tabPrompt.kind, 'close');
  state().cancelTabPrompt(); assert.equal(await pendingClose, false);
  state().requestCloseTabs({kind:'all'});state().confirmTabPrompt();
  assert.equal(state().tabs.length, 3, 'busy selection blocks the whole close commit');
  state().confirmTabPrompt(undefined,[idleId]);
  assert.ok(state().tabs.some(tab => tab.id === savingId), 'unselected busy tab survives partial close');
  assert.ok(!state().tabs.some(tab => tab.id === idleId), 'idle selected tab can close');
  state().requestRefreshTab(savingId);state().confirmTabPrompt();
  assert.equal(state().tabPrompt.kind, 'refresh', 'save in progress blocks refresh');
  assert.equal(state().refreshingTabId, null);
  state().cancelTabPrompt();
  if (['admin','bms','pms','sns'].includes(app)) {
    const pathBefore=state().tabs.find(tab=>tab.id===savingId).path;
    const pendingMove=state().requestOpenTab({...options(120),path:'/roles?roleId=busy-target'});
    assert.equal(state().tabPrompt.kind,'navigate');state().confirmTabPrompt();
    assert.equal(state().tabs.find(tab=>tab.id===savingId).path,pathBefore,'pending save blocks target replacement');
    state().cancelTabPrompt();assert.equal(await pendingMove,'');
  }
  for(let i=122;state().tabs.length<16;i++)state().openTab(options(i));
  state().openTab(options(150));state().confirmTabPrompt(savingId);
  assert.equal(state().tabPrompt.kind,'capacity','capacity replacement cannot evict busy tab');
  assert.ok(state().tabs.some(tab=>tab.id===savingId));state().cancelTabPrompt();
  state().requestCloseTabs({kind:'all'});
  saving=false;
  state().confirmTabPrompt();
  assert.equal(state().tabs.length,1,'finished save permits an explicit later close');
  releaseBusy();
  const lateBusyId=state().openTab(options(151));state().requestCloseTabs({kind:'all'});
  const releaseLateBusy=state().registerBusyTabs(id=>id===lateBusyId);
  state().confirmTabPrompt();assert.ok(state().tabs.some(tab=>tab.id===lateBusyId),'busy is rechecked at confirmation');
  state().cancelTabPrompt();releaseLateBusy();state().closeTab(lateBusyId);
  console.log(`[mdi-busy] ${app}: close/partial/refresh/target/capacity/completion/revalidation passed`);
  console.log(`[mdi-refinement] ${app}: owner/selection/pins/permission/stale/scope/migration passed`);
  console.log(`[mdi-tools] ${app}: bulk/pin/cancel/restore/capacity/refresh/failure/reset/route-history/auth-scope passed`);
  const source = readFileSync(new URL(`apps/web/${app}/src/stores/tab.store.ts`, root), 'utf8');
  assert.match(source, /createSsooMdiActions/);
  assert.match(source, /persistSsooMdiState/, 'shared persistence owns pinned and recent state');
  assert.doesNotMatch(source, /maxTabs\s*:|closeOldestTab|tabLimitReached|tabs\.length\s*>=/, `${app} must not duplicate shared admission policy`);
  const bar = readFileSync(new URL(`apps/web/${app}/src/components/layout/TabBar.tsx`, root), 'utf8');
  assert.match(bar, /lifecycle=\{lifecycle\}/);
  assert.match(bar, /onRefreshTab=/, 'all apps connect their data owner to the common refresh policy');
  assert.doesNotMatch(bar, /SsooSearchInput|DialogContent|recentlyClosedTabs|requestCloseTabs/, 'apps cannot duplicate tab tools UI or bulk policies');
  assert.doesNotMatch(bar, /scrollIntoView|ResizeObserver|useConfirmStore/);
  console.log(`[mdi-lifecycle] ${app}: capacity, cancel, exact replacement, dirty close, navigation, reorder, account reset passed`);
}

// Execute the real Admin adapter with permission-filtered tabs: rendered indexes
// must map to stored identities for both bar and list consumers of onReorderTabs.
const hiddenTabs = [
  { id: 'home', path: '/', closable: false },
  { id: 'a', path: '/my-organizations', closable: true },
  { id: 'hidden', path: '/roles', closable: true },
  { id: 'b', path: '/my-services', closable: true },
];
const reordered = [];
const adminAdapter = load('apps/web/admin/src/components/layout/TabBar.tsx', {
  'react/jsx-runtime': { jsx: (type, props) => ({ type, props }) },
  '@ssoo/web-shell': { SsooMdiTabBar: 'SharedBar', refreshSsooMdiCache: () => {} },
  '@tanstack/react-query': { useQueryClient: () => ({}) },
  '@/stores/tab.store': { ADMIN_HOME_TAB: hiddenTabs[0], useTabStore: () => ({ tabs: hiddenTabs, activeTabId: 'a', reorderTabs: (from, to) => reordered.push([from, to]) }) },
  './navigation': { getAdminTabIcon: () => 'Icon' },
  '@ssoo/web-auth': { parseSsooUserSurfaceRoute: () => null, useApplicationNavigation: () => ({ snapshot: { manageableApplications: [] } }), usePlatformAccess: () => ({ snapshot: { isPlatformAdmin: false, status: 'active' } }) },
});
const rendered = adminAdapter.AdminTabBar();
assert.deepEqual([...rendered.props.tabs.map(tab => tab.id)], ['home', 'a', 'b']);
rendered.props.onReorderTabs(1, 2);
assert.deepEqual(reordered, [[1, 3]], 'Admin maps visible indexes to stored IDs');
assert.match(readFileSync(new URL('packages/web-shell/src/tabbar.tsx', root), 'utf8'), /<SsooMdiTools[^>]*onReorder=\{onReorderTabs \?\? lifecycle.reorderTabs\}/, 'list receives the same permission adapter as the bar');
console.log('[mdi-refinement] Admin permission-filtered bar/list adapter passed');
