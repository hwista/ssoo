import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { inspectAdminTemplate, inspectSharedFramePolicy } from './verify-admin-template-boundary.mjs';

const check = body => inspectAdminTemplate(`import { SsooWorkspacePage as Page, SsooWorkspaceSection as Section, SsooWorkspaceCollection as Collection, SsooDataGridPagination as Pager } from '@ssoo/web-shell'; import * as Shell from '@ssoo/web-shell'; function Screen(){ return (${body}); }`);
for (const [name, body] of [
  ['aliased frame width', '<Page contentWidth="fluid">body</Page>'],
  ['namespace padding override', '<Shell.SsooSettingsPage className="p-8">body</Shell.SsooSettingsPage>'],
  ['spread escape', '<Page {...localProps}>body</Page>'],
  ['outer centered width', '<div className="mx-auto max-w-[975px]"><Page>body</Page></div>'],
  ['panel recreation', '<section className="rounded-lg border p-4">body</section>'],
  ['root div recreation', '<div className="rounded-lg border p-4">body</div>'],
  ['page-local card', '<Page>{ready ? <div className="rounded-lg border p-4">body</div> : null}</Page>'],
  ['standalone pager', '<Pager page={1} />'],
  ['collection restyling', '<Collection style={{ maxWidth: 975 }} />'],
  ['filter field width escape', '<Shell.SsooWorkspaceFilterField style={{width: 1000}} label="대상" />'],
  ['picker local height', '<Shell.SsooWorkspacePicker className="max-h-48" />'],
  ['settings field width escape', '<Shell.SsooSettingsFields style={{gridTemplateColumns: "1fr 1fr"}} />'],
  ['popup region local width', '<Shell.SsooWorkspaceDialogBody style={{width: 900}} />'],
  ['popup footer local spacing', '<Shell.SsooWorkspaceDialogFooter className="p-9" />'],
  ['popup alert local size', '<Shell.SsooWorkspaceAlertDialogContent className="w-96" />'],
  ['popup form spread', '<Shell.SsooWorkspaceDialogForm {...localProps} />'],
  ['popup local scroll', '<Shell.SsooWorkspaceDialogContent className="overflow-hidden" />'],
  ['legacy filter layout', '<section className="grid grid-cols-2"><Shell.SsooSearchInput intent="data-filter" /></section>'],
  ['local query sizing', '<Shell.SsooSearchInput intent="data-filter" className="col-span-2 max-w-xs" />'],
]) test(`rejects ${name}`, () => assert.ok(check(body).length));

test('rejects stretching columns in standalone settings forms', () => {
  for (const file of ['AuthPolicyPage.tsx', 'MailSettingsPanel.tsx', 'EmbeddingSettingsPanel.tsx', 'ApprovalAuthoritiesTab.tsx']) {
    assert.ok(inspectAdminTemplate('<div className="grid gap-3 md:grid-cols-2"><Input /></div>', file).length);
    assert.deepEqual(inspectAdminTemplate('import { SsooSettingsFields } from "@ssoo/web-shell"; const fields = <SsooSettingsFields size="short"><Input /></SsooSettingsFields>;', file), []);
  }
});

test('rejects local filter wrappers through a variable', () => {
  assert.ok(inspectAdminTemplate('const filters = <div className="flex-1"><select /></div>; const toolbar = { filterSlot: filters };').length);
});
test('rejects aliased primitive popup use', () => {
  assert.ok(inspectAdminTemplate("import { DialogContent as Popup } from '@ssoo/web-ui'; const popup = <Popup />;").length);
});
test('rejects page-specific declarative filter width', () => {
  assert.ok(inspectAdminTemplate("const toolbar = {filters: [{key: 'target', type: 'text', width: '900px'}]};").length);
});
test('permits shared filter and popup intents', () => {
  assert.deepEqual(check('<Page><Shell.SsooWorkspaceFilters><Shell.SsooWorkspaceFilterField label="대상" size="wide"><select /></Shell.SsooWorkspaceFilterField></Shell.SsooWorkspaceFilters><Shell.SsooWorkspaceDialogContent size="detail">업무 양식</Shell.SsooWorkspaceDialogContent></Page>'), []);
});

test('permits owner fields, actions and structured collection slots', () => {
  assert.deepEqual(check('<Page><Section surface="panel" title="설정"><div className="grid gap-3 md:grid-cols-2"><label className="rounded border p-3">업무 입력</label></div></Section><Collection viewport="workspace" label="내역" items={items} filters={<Filter />} renderItem={item => <Actions item={item} />} /></Page>'), []);
});

const read = name => fs.readFileSync(new URL(`../packages/web-shell/src/${name}.tsx`, import.meta.url), 'utf8');
const policy = { template: read('content-page-template'), workspace: read('workspace-page'), settings: read('settings-surface'), dataWorkspace: read('data-workspace-page'), sharedSurface: read('shared-surface-content-page') };
test('shared frame baseline passes', () => assert.deepEqual(inspectSharedFramePolicy(policy), []));
test('rejects the narrower settings regression', () => assert.ok(inspectSharedFramePolicy({ ...policy, template: policy.template.replace('isMainConstrained && !isFormFrame', 'isMainConstrained') }).length));
test('rejects platform width drift', () => assert.ok(inspectSharedFramePolicy({ ...policy, template: policy.template.replace('platformContentWidthPx: 1325', 'platformContentWidthPx: 975') }).length));
test('rejects duplicate settings padding', () => assert.ok(inspectSharedFramePolicy({ ...policy, settings: policy.settings.replace('gap-3 overflow-y-auto', 'gap-3 overflow-y-auto p-3') }).length));
test('rejects duplicate settings border', () => assert.ok(inspectSharedFramePolicy({ ...policy, settings: policy.settings.replace('min-h-0 flex-1 overflow-hidden', 'min-h-0 flex-1 overflow-hidden border rounded-lg') }).length));

for (const attribute of ['fitContent', 'scrollBody']) test(`rejects compact coupling to ${attribute}`, () => {
  assert.ok(inspectSharedFramePolicy({ ...policy, dataWorkspace: `<Content ${attribute}={compact} />` }).length);
});

test('rejects content-sized standalone tables through variables', () => {
  assert.ok(inspectAdminTemplate("import { SsooDataWorkspacePage as Page } from '@ssoo/web-shell'; const table = { heightMode: 'bounded' as const }; const page = <Page table={table} />;").length);
});
test('allows a shared embedded table with an explicit standalone fill override', () => {
  assert.deepEqual(inspectAdminTemplate("import { SsooDataWorkspacePage as Page } from '@ssoo/web-shell'; const table = { heightMode: 'bounded' as const }; const page = <Page table={{...table, heightMode: 'fill'}} />;"), []);
});
test('rejects direct content grid and fitContent escape in standalone workspaces', () => {
  assert.ok(check('<Shell.SsooDataWorkspacePage><Shell.SsooDataGrid heightMode="content" /></Shell.SsooDataWorkspacePage>').length);
  assert.ok(check('<Shell.SsooDataWorkspacePage content={{fitContent: true}} />').length);
});

test('rejects inherited bounded mode in a direct grid spread', () => {
  assert.ok(inspectAdminTemplate("import { SsooDataWorkspacePage as Page, SsooDataGrid as Grid } from '@ssoo/web-shell'; const table = {heightMode:'bounded'}; const page = <Page><Grid {...table} /></Page>;").length);
});

test('rejects content-sized grid inside the common result viewport', () => {
  assert.ok(check('<Shell.SsooWorkspaceResults><Shell.SsooDataGrid heightMode="content" /></Shell.SsooWorkspaceResults>').length);
});


test('rejects implicit collection height, including aliases', () => {
  assert.ok(check('<Page><Collection label="신청 내역" /></Page>').length);
  assert.ok(check('<Page><Shell.SsooWorkspaceCollection label="신청 내역" /></Page>').length);
  assert.deepEqual(check('<Page><Collection viewport="content" label="현재 상태" /><Collection viewport="workspace" label="신청 내역" /></Page>'), []);
});

test('rejects settings that stop passing remaining height', () => {
  assert.ok(inspectSharedFramePolicy({ ...policy, settings: policy.settings.replace('flex-col gap-3', 'space-y-3') }).length);
});

test('rejects shared user surfaces that stop passing remaining height', () => {
  assert.ok(inspectSharedFramePolicy({ ...policy, sharedSurface: policy.sharedSurface.replace('flex-col gap-3', 'space-y-3') }).length);
});


test('every Admin menu route has an explicit browser body contract', () => {
  const contracts = JSON.parse(fs.readFileSync(new URL('./qa/admin-body-contracts.json', import.meta.url), 'utf8'));
  const navigation = fs.readFileSync(new URL('../apps/web/admin/src/components/layout/navigation.ts', import.meta.url), 'utf8');
  const routes = [...navigation.matchAll(/href: '(\/[^']*)'/g)].map(match => match[1]);
  assert.ok(routes.length > 0, 'Admin navigation routes must be discovered');
  for (const route of new Set(routes)) assert.ok(contracts.some(entry => route.includes('?') ? entry.route === route : entry.route.split('?')[0] === route), `Missing body contract: ${route}`);
  assert.equal(new Set(contracts.map(entry => entry.id)).size, contracts.length);
  for (const entry of contracts) {
    assert.ok(['grid', 'collection', 'form', 'overview', 'search'].includes(entry.bodyKind), entry.id);
    if (['grid', 'collection', 'form'].includes(entry.bodyKind)) assert.ok(entry.primary, entry.id);
    else assert.ok(entry.reason, entry.id);
  }
  for (const id of ['admin-my-org', 'admin-my-services']) assert.equal(contracts.find(entry => entry.id === id)?.bodyKind, 'collection');
  for (const id of ['admin-auth-policy', 'admin-mail-connection', 'admin-ai-readiness', 'admin-roles', 'admin-settings']) assert.equal(contracts.find(entry => entry.id === id)?.bodyKind, 'form');
});


test('rejects raw tab wrappers that break the primary height chain', () => {
  assert.ok(check('<Page><div hidden={!active}><SettingsPanel /></div></Page>').length);
  assert.deepEqual(check('<Page><Section layout="workspace" hidden={!active}><SettingsPanel /></Section></Page>'), []);
});
