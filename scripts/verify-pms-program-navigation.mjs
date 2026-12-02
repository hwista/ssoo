import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';

async function load(relativePath, dependencies = {}, globals = {}) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } });
  const exports = {};
  vm.runInNewContext(compiled.outputText, { ...globals, exports, URLSearchParams, require: name => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  } });
  return exports;
}

const navigation = await load('../apps/web/pms/src/lib/project-navigation.ts');
const routePolicy = await load('../packages/web-shell/src/route-policy.ts');
const routeConstants = await load('../apps/web/pms/src/lib/constants/routes.ts');
const userSurfaceRouting = await load('../packages/web-auth/src/user-surface-routing.ts');
const middleware = await load('../apps/web/pms/src/middleware.ts', {
  'next/server': { NextResponse: { next: () => ({ action: 'next' }), rewrite: url => ({ action: 'rewrite', url }), redirect: url => ({ action: 'redirect', url }) } },
  '@ssoo/web-shell/route-policy': routePolicy, '@/lib/constants/routes': routeConstants,
}, { URL });
for (const path of ['/home', '/my-projects', '/action-required', '/closeout', '/operations', '/request', '/request/create', '/proposal', '/execution', '/transition', '/project/detail', '/profile/me', '/profile/29']) {
  const url = new URL(`http://localhost:3002${path}?projectId=123&work=tasks&itemId=42`);
  const result = middleware.middleware({ url: url.href, nextUrl: url });
  assert.equal(result.action, 'redirect');
  assert.equal(result.url.searchParams.get('entry'), path, 'legacy route must retain its destination');
  assert.equal(result.url.searchParams.get('projectId'), '123');
  assert.equal(result.url.searchParams.get('itemId'), '42');
  if (path.startsWith('/profile/')) {
    const surface = userSurfaceRouting.parseSsooUserSurfaceRouteEntry(result.url.searchParams.get('entry'));
    assert.equal(surface.path, `/__user${path}`, 'legacy profile must resolve to its shared owner after redirect');
  }
}
const appLayout = await readFile(new URL('../apps/web/pms/src/components/layout/AppLayout.tsx', import.meta.url), 'utf8');
assert.match(appLayout, /parseSsooUserSurfaceRouteEntry\(entry \?\? currentPath\)/, 'root entry must reach the user surface resolver');
const recordEdit = await load('../apps/web/pms/src/lib/project-record-edit.ts');
const originalTimestamp = '2026-11-20T00:12:34.567Z';
assert.equal(recordEdit.savedDate(recordEdit.editDate(originalTimestamp), originalTimestamp), originalTimestamp, 'editing other fields must preserve timestamp seconds and milliseconds');
assert.equal(recordEdit.savedDate('', originalTimestamp), null, 'clearing a date remains supported');
assert.notEqual(recordEdit.savedDate('2026-11-21T09:30', originalTimestamp), originalTimestamp, 'an explicitly changed date is saved');
assert.equal(recordEdit.editCalendarDate(originalTimestamp), recordEdit.editDate(originalTimestamp).slice(0, 10));
assert.equal(recordEdit.savedCalendarDate(recordEdit.editCalendarDate(originalTimestamp), originalTimestamp), originalTimestamp);
assert.equal(recordEdit.savedCalendarDate('', originalTimestamp), '');
assert.equal(recordEdit.savedCalendarDate('2026-12-01', originalTimestamp), '2026-12-01');
const previousTimezone = process.env.TZ;
try {
  process.env.TZ = 'Asia/Seoul';
  assert.equal(recordEdit.savedDate('2026-11-22T14:00'), '2026-11-22T05:00:00.000Z', 'new review dates retain the operator local time');
  assert.equal(recordEdit.editDate('2026-11-22T05:00:34.567Z'), '2026-11-22T14:00');
  assert.equal(recordEdit.savedDate('2026-11-22T14:00', '2026-11-22T05:00:34.567Z'), '2026-11-22T05:00:34.567Z');
} finally {
  if (previousTimezone === undefined) delete process.env.TZ;
  else process.env.TZ = previousTimezone;
}
const display = await load('../apps/web/pms/src/lib/project-display.ts');
const linkedCustomer = { customerName: '고객', customerCode: 'C01', organizationId: '8', organizationName: '고객', organizationCode: 'C01' };
assert.equal(display.formatCustomerLookupLabel(linkedCustomer), '고객 · C01 · 공용 조직 연결');
assert.equal(display.formatCustomerLookupCaption(linkedCustomer), 'C01 · 공용 조직 연결');
assert.equal(display.formatCustomerLookupLabel({ ...linkedCustomer, organizationCode: 'O01' }), '고객 · C01 · 고객 · O01');
assert.equal(display.formatCustomerLookupLabel({ ...linkedCustomer, organizationName: '별도 조직' }), '고객 · C01 · 별도 조직 · C01');
assert.equal(display.formatCustomerLookupLabel({ ...linkedCustomer, organizationName: null, organizationCode: null }), '고객 · C01 · 공용 조직 정보 조회 필요');
assert.equal(display.formatCustomerLookupLabel({ customerName: '고객', customerCode: 'C01' }), '고객 · C01');
assert.equal(display.formatProjectCustomerLabel({ customerName: '고객', customerCode: 'C01', customerOrganizationId: '8', customerOrganizationName: '고객', customerOrganizationCode: 'C01' }), '고객 · C01 · 공용 조직 연결');
const programs = await load('../apps/web/pms/src/lib/project-programs.ts', { './project-navigation': navigation });
const home = await load('../apps/web/pms/src/lib/home-navigation.ts', { './project-programs': programs });
for (const [kind, targetTab, expected] of [
  ['view-project', 'overview', 'information'], ['edit-project', 'overview', 'information'],
  ['manage-members', 'members', 'members'], ['manage-tasks', 'tasks', 'tasks'],
  ['manage-milestones', 'milestones', 'milestones'], ['manage-issues', 'controls', 'issues'],
  ['review-feedback', 'review', 'feedback'], ['review-closeout', 'deliverables', 'deliverables'],
  ['review-closeout', 'closeConditions', 'conditions'],
  ['manage-deliverables', 'deliverables', 'deliverables'], ['manage-close-conditions', 'closeConditions', 'conditions'],
  ['advance-stage', 'stage', 'stage'],
]) {
  const entry = home.homeProjectEntry({ projectId: '123', projectName: '대상 프로젝트', primaryAction: { kind, targetTab } });
  assert.equal(programs.getProjectProgram(entry.path)?.key, expected, `home ${kind} must open its named owner`);
  assert.equal(entry.params.id, '123');
}
for (const [kind, targetTab, expected] of [
  ['project-risk-open', 'controls', 'risks'], ['recent-change', 'controls', 'changes'],
  ['my-review-request', 'review', 'reports'], ['my-report-publication', 'review', 'reports'],
]) {
  const entry = home.homeProjectEntry({ projectId: '123', projectName: '대상', kind,
    primaryAction: { targetTab }, targetItemCode: '42', targetStatusCode: 'execution' });
  assert.equal(programs.getProjectProgram(entry.path)?.key, expected);
  assert.equal(entry.params.targetItemCode, '42');
  assert.equal(entry.params.targetStatusCode, 'execution');
}
assert.equal(programs.PROJECT_PROGRAMS.length, 19);
assert.equal(new Set(programs.PROJECT_PROGRAMS.map(program => program.key)).size, 19);
for (const program of programs.PROJECT_PROGRAMS) {
  const entry = programs.projectProgramEntry(program, '123');
  assert.equal(programs.getProjectProgram(entry.path).key, program.key);
  assert.equal(entry.params.id, '123');
  assert.equal(entry.params.managementTab, program.work);
  const owner = navigation.PROJECT_WORK.find(work => work.value === program.work);
  if (program.section) assert.equal(JSON.parse(entry.params[owner.sectionKey]), program.section);
  assert.equal(programs.projectProgramEntry(program).params.id, undefined, 'a fresh function entry requires explicit project selection');
  const direct = programs.parseProjectProgramEntry(program, new URLSearchParams('projectId=123&itemId=42&stage=execution'));
  assert.equal(direct.params.targetItemCode, '42', 'minimal named link preserves the selected record');
  assert.equal(direct.params.targetStatusCode, 'execution');
  assert.equal(direct.params.managementTab, program.work);
  assert.equal(programs.parseProjectProgramEntry(program, new URLSearchParams()).params.id, undefined);
  for (const query of ['projectId=-1', 'projectId=9007199254740993', 'projectId=123&itemId=%00', 'itemId=42', 'projectId=123&stage=unknown', 'projectId=123&work=unknown', 'projectId=123&section=unknown']) {
    assert.equal(typeof programs.parseProjectProgramEntry(program, new URLSearchParams(query)), 'string', `invalid named link must not select another target: ${query}`);
  }
}
const stageProgram = programs.findProjectProgram('overview', 'history');
assert.equal(stageProgram.key, 'stage', 'history belongs to the stage program, not a new program');
const historyEntry = programs.projectProgramEntry(stageProgram, '123', 'history');
assert.equal(historyEntry.params.overviewSection, JSON.stringify('history'));
assert.equal(new URLSearchParams(historyEntry.path.split('?')[1]).get('section'), 'history');
const historyDirect = programs.parseProjectProgramEntry(stageProgram, new URLSearchParams('projectId=123&section=history'));
assert.equal(historyDirect.params.overviewSection, JSON.stringify('history'), 'reload must keep the selected history view');
assert.equal(typeof programs.parseProjectProgramEntry(stageProgram, new URLSearchParams('projectId=123&section=information')), 'string', 'information remains a different program');
assert.equal(programs.getProjectProgram('/work?program=unknown'), undefined);
assert.equal(programs.getProjectProgram('/other?program=wbs'), undefined);
assert.equal(programs.legacyNotificationEntry('/?projectId=123&tab=review').path, '/work?program=reports');
assert.equal(programs.legacyNotificationEntry('/?projectId=123&tab=tasks&workNotification=true&itemId=42').params.targetItemCode, '42');
assert.equal(programs.legacyNotificationEntry('/?projectId=-1&tab=review'), undefined);
assert.equal(programs.legacyNotificationEntry('/?projectId=123&tab=unknown'), undefined);
const review = await load('../apps/web/pms/src/lib/project-review.ts');
const reportContent = await load('../apps/web/pms/src/lib/project-review-content.ts', {
  '@/lib/project-review': review, '@/lib/pms-format': { formatPmsDateTime: value => String(value) },
}, { Date });
for (const [base, offset, expected] of [
  ['2027-01-31T14:00:00', 1, '2027-02-28T14:00:00'],
  ['2028-01-31T14:00:00', 1, '2028-02-29T14:00:00'],
  ['2027-01-31T14:00:00', 2, '2027-03-31T14:00:00'],
  ['2027-12-31T14:00:00', 1, '2028-01-31T14:00:00'],
]) {
  assert.equal(reportContent.addPublicationCycleDate(new Date(base), 'monthly', offset).getTime(), new Date(expected).getTime(), 'monthly reservations stay in their intended month and retain local time');
}
const parse = query => navigation.parseProjectEntry(new URLSearchParams(query));
assert.equal(parse('workNotification=true&projectId=123&tab=tasks'), null, 'legacy notification remains with its existing adapter');
for (const work of navigation.PROJECT_WORK) {
  const entry = parse(`projectId=123&work=${work.value}`);
  assert.equal(entry.params.id, '123');
  assert.equal(entry.params.managementTab, work.value);
  if (work.sectionKey) assert.equal(JSON.parse(entry.params[work.sectionKey]), work.sections[0]);
}
const selected = parse('projectId=123&work=review&section=reports&itemId=21&stage=execution');
assert.equal(selected.params.reviewSection, '"reports"');
assert.equal(selected.params.targetItemCode, '21');
assert.equal(selected.params.targetStatusCode, 'execution');
assert.equal(parse('projectId=123&work=tasks').params.targetItemCode, '', 'unselected entry clears a previous target');
for (const query of ['work=review', 'projectId=-1&work=review', 'projectId=1.5&work=review', 'projectId=9007199254740993&work=review', 'projectId=1&work=unknown', 'projectId=1&work=review&section=issue', 'projectId=1&work=members&section=feedback', 'projectId=1&work=tasks&stage=unknown', 'projectId=1&work=review&itemId=%00']) {
  assert.equal(typeof parse(query), 'string', `invalid destination must not open a different record: ${query}`);
}
const source = { id: 'source', menuCode: 'request.list', title: '요청 목록', path: '/request', params: { page: '6', keyword: '설비' } };
const returned = navigation.withProjectReturn(selected, source);
assert.equal(returned.params.returnTabId, 'source');
assert.deepEqual(JSON.parse(returned.params.returnParams), source.params);
let previous = { ...source, params: { id: '123', page: '6', projectSearch: '설비' } };
for (let index = 0; index < 100; index++) {
  const next = navigation.withProjectReturn(programs.projectProgramEntry(programs.PROJECT_PROGRAMS[index % 19], '123'), previous);
  assert.ok(JSON.stringify(next).length < 2000, 'repeated function navigation must not recursively store return history');
  previous = { ...next, id: `work-${index}` };
}
const restoredParams = navigation.normalizeProjectReturn({ id: '123', returnParams: JSON.stringify({ page: '6', projectSearch: '설비', returnParams: JSON.stringify(source.params) }) });
assert.deepEqual(JSON.parse(restoredParams.returnParams), { page: '6', projectSearch: '설비' }, 'old saved tabs retain target filters without nested history');
assert.equal(returned.params.targetItemCode, '21');
assert.equal(navigation.withProjectReturn(selected, { ...source, menuCode: 'project.detail' }), selected, 'in-project links do not replace the original list context');
assert.equal(review.reviewEventSection({ memo: 'pmr-prr-workflow', eventTypeCode: 'meeting' }), 'reports', 'workflow ownership precedes general review classification');
assert.equal(review.reviewEventSection({ memo: 'pmr-prr-ledger', eventTypeCode: 'report' }), 'reports');
for (const eventTypeCode of ['report', 'review', 'meeting', 'handoff']) assert.equal(review.reviewEventSection({ eventTypeCode }), 'events');
assert.equal(review.reviewEventSection({ eventTypeCode: 'general' }), undefined);
assert.equal(review.isLaunchFeedbackIssue({ memo: 'review-feedback' }), true);
assert.equal(review.isLaunchFeedbackIssue({ memo: null }), false);
console.log('[pms-program-navigation] passed: destination validation, 9 work entries, list restoration, single edit ownership');

const requirePms = createRequire(new URL('../apps/web/pms/package.json', import.meta.url));
const sessionValues = new Map();
const homeNavigation = await load('../packages/web-shell/src/home-navigation.ts');
const mdiLifecycle = await load('../packages/web-shell/src/mdi-lifecycle.ts', { './home-navigation': homeNavigation });
const tabModule = await load('../apps/web/pms/src/stores/tab.store.ts', {
  zustand: requirePms('zustand'), 'zustand/middleware': requirePms('zustand/middleware'),
  '@/lib/project-navigation': navigation,
  '@ssoo/web-auth': { shouldResetPersistedUserState: () => false },
  '@ssoo/web-shell': { ...homeNavigation, ...mdiLifecycle },
}, { sessionStorage: { getItem: key => sessionValues.get(key) ?? null, setItem: (key, value) => sessionValues.set(key, value), removeItem: key => sessionValues.delete(key) } });
assert.equal(programs.projectProgramForParams({ managementTab: 'review', reviewSection: JSON.stringify('reports') }).key, 'reports');
assert.equal(programs.projectProgramForParams({ managementTab: 'stage' }).key, 'stage');
const tabStore = tabModule.useTabStore;
const settingsTab = tabStore.getState().openTab({ menuCode: 'PMS-SETTINGS', menuId: 'legacy-settings', title: '프로젝트 사용 설정', path: '/project-settings' });
const settingsCount = tabStore.getState().tabs.length;
assert.equal(tabStore.getState().openTab({ menuCode: 'project.settings', menuId: 'menu-settings', title: '프로젝트 사용 설정', path: '/project-settings' }), settingsTab);
assert.equal(tabStore.getState().openTab({ menuCode: 'project-settings', menuId: 'task-settings', title: '프로젝트 사용 설정', path: '/project-settings' }), settingsTab);
assert.equal(tabStore.getState().tabs.length, settingsCount, 'menu, task and legacy settings entries share one owner tab');
const taskProgram = programs.PROJECT_PROGRAMS.find(program => program.key === 'tasks');
const formerTabId = tabStore.getState().openTab(programs.projectProgramEntry(taskProgram, '123'));
tabStore.getState().updateTabParams(formerTabId, { id: '456' });
const returnedTabId = tabStore.getState().openTab(programs.projectProgramEntry(taskProgram, '123'));
assert.notEqual(returnedTabId, formerTabId, 'returning to a former project cannot reuse a tab now showing another project');
assert.equal(tabStore.getState().tabs.find(tab => tab.id === formerTabId).params.id, '456');
assert.equal(tabStore.getState().tabs.find(tab => tab.id === returnedTabId).params.id, '123');
assert.equal(new Set(tabStore.getState().tabs.map(tab => tab.id)).size, tabStore.getState().tabs.length, 'all tab identities remain unique');
assert.equal(tabStore.getState().getTabByMenuCode('work.tasks', { id: '123' }).id, returnedTabId);
const countBeforeMenuReopen = tabStore.getState().tabs.length;
tabStore.getState().openTab(programs.projectProgramEntry(taskProgram));
assert.equal(tabStore.getState().tabs.length, countBeforeMenuReopen, 'the ordinary function menu reopens an existing function without duplicating a project picker');
const workspace = await load('../apps/web/pms/src/lib/workspace-navigation.ts', { './project-navigation': navigation });
for (const [targetTab, expected] of [['deliverables', 'deliverables'], ['closeConditions', 'conditions']]) {
  const entry = home.homeProjectEntry({ projectId: '123', projectName: '승인 대상', kind: 'my-review-request',
    primaryAction: { kind: 'review-closeout', targetTab }, targetItemCode: 'UX-CLOSE', targetStatusCode: 'execution' });
  const href = workspace.workspaceHref(entry);
  const program = programs.getProjectProgram(href);
  const direct = programs.parseProjectProgramEntry(program, new URLSearchParams(href.split('?')[1]));
  assert.equal(program.key, expected);
  assert.equal(direct.params.id, '123');
  assert.equal(direct.params.targetItemCode, 'UX-CLOSE');
  assert.equal(direct.params.targetStatusCode, 'execution');
}

const taskTab = tabStore.getState().tabs.find(tab => tab.id === returnedTabId);
const taskAddress = workspace.workspaceHref(taskTab);
assert.equal(workspace.findWorkspaceTab([taskTab], new URLSearchParams(taskAddress.split('?')[1])).id, returnedTabId);
assert.equal(navigation.parseProjectEntry(new URLSearchParams(taskAddress.split('?')[1])).params.id, '123', 'a shared target address can reopen without a saved tab');
const changedAddress = new URLSearchParams(taskAddress.split('?')[1]); changedAddress.set('itemId', 'different-task');
assert.equal(workspace.findWorkspaceTab([taskTab], changedAddress), undefined, 'a changed URL target must not be swallowed by an old saved tab');
changedAddress.delete('work');
assert.equal(workspace.findWorkspaceTab([taskTab], changedAddress), undefined, 'minimal named links also replace the previous selected record');
assert.equal(navigation.parseProjectEntry(new URLSearchParams(workspace.workspaceHref({ ...taskTab, params: { ...taskTab.params, id: '' } }).split('?')[1])), null, 'project picker reload does not become an invalid project URL');
const draftTab = { ...taskTab, menuCode: 'template-draft.deliverables.123.request', path: '/admin/templates', params: { sourceProjectId: '123', sourceStage: 'request', templateDraft: 'private draft data', templateDraftMetadata: 'unsaved input' } };
const draftAddress = workspace.workspaceHref(draftTab);
assert.ok(!draftAddress.includes('private') && !draftAddress.includes('unsaved'), 'draft contents never enter reload/share addresses');
assert.equal(workspace.findWorkspaceTab([draftTab], new URLSearchParams(draftAddress.split('?')[1])).menuCode, draftTab.menuCode, 'reload restores the template owner rather than its catalogue');
const searchTabs = ['first', 'second'].map(q => ({ id: `search-${q}`, menuCode: 'PMS-GLOBAL-SEARCH', path: `/ssoo/search?q=${q}`, params: { q } }));
assert.equal(workspace.findWorkspaceTab(searchTabs, new URLSearchParams('workspace=PMS-GLOBAL-SEARCH&q=second')).id, 'search-second', 'search reload restores the matching query rather than the first tab');
assert.equal(workspace.findWorkspaceTab(searchTabs, new URLSearchParams('workspace=PMS-GLOBAL-SEARCH&q=second&sourceApp=pms')), undefined, 'an explicitly changed source filter must not be swallowed by a saved search');
assert.equal(workspace.findWorkspaceTab(searchTabs, new URLSearchParams('workspace=PMS-GLOBAL-SEARCH')), undefined, 'an empty query must not restore unrelated saved results');
const masterTab = { id: 'master', menuCode: 'admin.master', path: '/admin/master?view=catalogs', params: {} };
assert.equal(new URLSearchParams(workspace.workspaceHref(masterTab).split('?')[1]).get('view'), 'catalogs', 'management reload addresses preserve the owning view');
assert.equal(workspace.findWorkspaceTab([masterTab], new URLSearchParams('workspace=admin.master&view=catalogs'))?.id, 'master');
assert.equal(workspace.findWorkspaceTab([masterTab], new URLSearchParams('workspace=admin.master&view=integrations')), undefined, 'an explicit management view must not be swallowed by a saved pane');
assert.equal(workspace.findWorkspaceTab([masterTab], new URLSearchParams('workspace=admin.master'))?.id, 'master', 'an ordinary menu return may resume the saved view');
const generic = tabStore.getState().openTab({ menuCode: 'project.detail', menuId: 'detail', title: 'old task title', path: '/project/detail', params: { id: '987' } });
tabStore.getState().openTab({ menuCode: 'project.detail', menuId: 'detail', title: 'PRJ-987 프로젝트', path: '/project/detail', params: { id: '987', managementTab: 'handoffs' } });
assert.equal(tabStore.getState().tabs.find(tab => tab.id === generic).title, 'PRJ-987 프로젝트', 'reused project tabs update their visible title');
console.log('[pms-workspace-address] passed: reload target, missing-session fallback inputs, changed item, project picker and draft privacy');
const { QueryClient } = requirePms('@tanstack/react-query');
const cache = await load('../apps/web/pms/src/hooks/queries/pms-template-cache.ts');
const client = new QueryClient();
const refreshed = [
  ['pms-template-groups', 'deliverables'], ['pms-template-groups', 'deliverables', 'history', 'fixture'],
  ['projects', 'detail', 1, 'deliverables', 'templates'], ['projects', 'detail', 2, 'deliverables', 'templates'],
];
const unchanged = [['projects', 'detail', 1, 'deliverables', 'execution'], ['projects', 'detail', 1, 'close-conditions', 'templates']];
for (const key of [...refreshed, ...unchanged]) client.setQueryData(key, { fixtures: true });
await cache.invalidatePmsTemplateViews(client, 'deliverables');
for (const key of refreshed) assert.equal(client.getQueryState(key).isInvalidated, true, `shared template change refreshes ${key}`);
for (const key of unchanged) assert.equal(client.getQueryState(key).isInvalidated, false, `unrelated work remains valid: ${key}`);
client.clear();
console.log('[pms-template-cache] passed: management/history and all project consumers refresh together');
