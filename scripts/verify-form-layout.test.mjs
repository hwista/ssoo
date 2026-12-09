import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { inspectFormLayout, verifyFormLayouts, verifyFormCoverage } from './verify-form-layout.mjs';

const imports = `import { SsooFormGrid as Form, SsooSettingsFields as Settings, SsooField as Field, SsooFormRegion as Region, SsooDataGrid as Grid } from '@ssoo/web-shell'; import * as Shell from '@ssoo/web-shell'; import { Input } from '@ssoo/web-ui';`;
const check = body => inspectFormLayout(`${imports}\n${body}`);
const has = (body, code) => assert.ok(check(body).some(message => message.includes(`[${code}]`)), body);

test('direct fields, transparent fragments, conditional fields and explicit spans preserve lanes', () => {
  assert.deepEqual(check('const p=<Form columns={3}><Field label="A"/><>{ok && <Field label="B" span={2}/>}</><Region><p>영향 요약</p></Region><Shell.SsooReadonlyField label="값" value="A" span="full"/></Form>;'), []);
});
test('a plain wrapper breaks subgrid even without grid classes', () => {
  for (const tag of ['div', 'label', 'fieldset']) has(`const p=<Form><${tag}><Field label="A"/></${tag}></Form>;`, 'form-wrapper');
});
test('conditional and mapped wrappers cannot hide the direct DOM boundary', () => {
  has('const p=<Form>{ok ? <div><Field/></div> : null}{rows.map(row => <label><Field/></label>)}</Form>;', 'form-wrapper');
});
test('namespace imports and file-local aliases resolve ownership', () => {
  has('const Alias=Shell.SsooFormGrid; const F=Shell.SsooField; const p=<Alias><div><F/></div></Alias>;', 'form-wrapper');
  has('const {SsooSettingsFields: Alias}=Shell; const p=<Alias><div className="md:grid-cols-2"><Field/></div></Alias>;', 'form-columns');
  has('const NS=Shell; const Alias=NS.SsooFormGrid; const F=NS["SsooField"]; const p=<Alias><div><F/></div></Alias>;', 'form-wrapper');
});
test('shadowed imports and similarly named third-party components are not platform owners', () => {
  assert.deepEqual(check('function Demo(Form, Field) { return <Form><div className="grid-cols-2"><Field/></div></Form>; }'), []);
  assert.deepEqual(inspectFormLayout("import {SsooFormGrid as Form, SsooField as Field} from 'other-library'; const p=<Form><div><Field/></div></Form>;"), []);
});
test('local class variables, conditional classes and props spreads cannot restore local field grids', () => {
  has('const c="grid gap-2 md:grid-cols-2";const p=<Settings><div className={c}><Field/></div></Settings>;', 'form-columns');
  has('const props={className: okay ? "grid-cols-2" : "grid-cols-1"};const p=<Form><div {...props}><label><Input/></label></div></Form>;', 'form-columns');
  has('const p=<Form><Region><div className={cn("grid", {"lg:grid-cols-2": ready})}><Field/></div></Region></Form>;', 'form-columns');
});
test('a JSX variable preserves the same direct wrapper check', () => {
  has('const body=<div><Field/></div>;const p=<Form>{body}</Form>;', 'form-wrapper');
});
test('only the selected object property contributes a class or style recipe', () => {
  has('const recipes={safe:"gap-2", fields:"grid-cols-2"};const p=<Form><Region><div className={recipes["fields"]}><Input/></div></Region></Form>;', 'form-columns');
  assert.deepEqual(check('const recipes={safe:"gap-2", unrelated:"grid-cols-2"};const p=<Form><Region><div className={recipes.safe}><Input/></div></Region></Form>;'), []);
});
test('cyclic aliases and unresolved runtime properties terminate without attributing sibling recipes', () => {
  assert.deepEqual(check('const recipes={loop:recipes.loop, unrelated:"grid-cols-2"};const p=<Form><Region><div className={recipes.loop}><Input/></div></Region></Form>;'), []);
  assert.deepEqual(check('const recipes={unrelated:"grid-cols-2"};const p=<Form><Region><div className={recipes[key]}><Input/></div></Region></Form>;'), []);
});
test('inline grid column styles and field col-span recipes use the same ownership rule', () => {
  has('const style={gridTemplateColumns:"1fr 1fr"};const p=<Form><div style={style}><Field/></div></Form>;', 'form-columns');
  has('const p=<Form><Field className="md:col-span-2"/></Form>;', 'form-columns');
});
test('an explicit region permits a nested shared form but not an ordinary local input grid', () => {
  assert.deepEqual(check('const p=<Form><Region><Form columns={1}><Field/></Form></Region></Form>;'), []);
  has('const p=<Form><Region><div className="grid-cols-2"><label>이름<Input/></label><label>유형<select/></label></div></Region></Form>;', 'form-columns');
});
test('domain tables, grid renderers and specialist content remain independent', () => {
  assert.deepEqual(check('const p=<Form><Region><div className="grid-cols-2"><Grid columns={[{cell:()=> <Field><Input/></Field>}]}/><table><tbody><tr><td><Input/></td></tr></tbody></table></div><pre className="grid-cols-2">원문</pre></Region></Form>;'), []);
});
test('one field can own a specialized control; summary grids are not ordinary form grids', () => {
  assert.deepEqual(check('const p=<Form><Field label="요일"><div className="grid-cols-7"><input type="checkbox"/></div></Field><Region><dl className="grid-cols-2"><dt>현재</dt><dd>정상</dd></dl></Region></Form>;'), []);
});
test('unmigrated layouts outside shared form scope are not silently prohibited', () => {
  assert.deepEqual(check('const p=<section><div className="grid-cols-2"><Field/></div><table><tbody><tr><td><Input/></td></tr></tbody></table></section>;'), []);
});
test('named React fragments do not create a DOM wrapper', () => {
  assert.deepEqual(check('import {Fragment as Group} from "react";const p=<Form><Group><Field/><Field/></Group></Form>;'), []);
});
test('package-local shared imports are covered without treating arbitrary local names as owners', () => {
  assert.ok(inspectFormLayout("import {SsooFormGrid as Form} from './form-grid';import {SsooField as Field} from './settings-fields';const p=<Form><div><Field/></div></Form>;", 'packages/web-shell/src/example.tsx').some(x => x.includes('[form-wrapper]')));
});
test('malformed TSX cannot pass the source guard', () => assert.ok(check('const p=<Form><Field></Form>;').some(x => x.includes('[form-parse]'))));
test('scoped app verification also scans shared consumers, with no empty-scope bypass', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ssoo-form-layout-'));
  try {
    for (const dir of ['apps/web/dms/src', 'packages/web-auth/src', 'packages/web-shell/src']) {
      fs.mkdirSync(path.join(root, dir), { recursive: true });
      fs.writeFileSync(path.join(root, dir, 'fixture.tsx'), `${imports} const p=<Form><div><Field/></div></Form>;`);
    }
    const result = verifyFormLayouts(root, ['dms']);
    assert.equal(result.files, 3);
    assert.equal(result.failures.length, 3);
    assert.deepEqual(result.sourceSites['apps/web/dms/src/fixture.tsx'], { SsooFormGrid: 1 });
    assert.throws(() => verifyFormLayouts(root, []), /known form application/);
    assert.throws(() => verifyFormLayouts(root, ['unknown']), /known form application/);
    assert.throws(() => verifyFormLayouts(root), /ENOENT/);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('coverage counts actual JSX sites with aliases, excluding shadowed symbols', () => {
  const counts = {};
  inspectFormLayout(`${imports} const Alias=Shell.SsooFormGrid;const p=<Alias><Settings/></Alias>;function f(Form){return <Form/>}`, 'fixture.tsx', counts);
  assert.deepEqual(counts, { SsooFormGrid: 1, SsooSettingsFields: 1 });
});
test('coverage detects consumer removal, additions and changed counts', () => {
  const manifest = { expectedSourceSites: { 'a.tsx': { SsooFormGrid: 1 } } };
  assert.equal(verifyFormCoverage(manifest, { 'a.tsx': { SsooFormGrid: 1 } }), manifest);
  for (const actual of [{}, { 'a.tsx': { SsooFormGrid: 2 } }, { 'a.tsx': { SsooFormGrid: 1 }, 'b.tsx': { SsooSettingsFields: 1 } }]) {
    assert.throws(() => verifyFormCoverage(manifest, actual), /inventory changed/);
  }
});
test('record requires explicit reviewed counts for new and removed consumer files', () => {
  const actual = { 'new.tsx': { SsooSettingsFields: 1 } };
  const manifest = { expectedSourceSites: { 'old.tsx': { SsooFormGrid: 1 } }, entries: [{ file: 'new.tsx', classification: 'shared-form', reason: 'Reviewed ordinary input layout', reviewedCounts: actual['new.tsx'] }] };
  assert.throws(() => verifyFormCoverage(manifest, actual, { record: true }), /old.tsx/);
  manifest.entries.push({ file: 'old.tsx', classification: 'moved', reason: 'Owner and destination reviewed', reviewedCounts: {} });
  const result = verifyFormCoverage(manifest, actual, { record: true });
  assert.deepEqual(result.expectedSourceSites, actual);
  assert.notDeepEqual(manifest.expectedSourceSites, actual); // caller alone commits the reviewed result
  manifest.entries[0].reviewedCounts = { SsooSettingsFields: 2 };
  assert.throws(() => verifyFormCoverage(manifest, actual, { record: true }), /new.tsx/);
});
test('record rejects empty classifications, duplicate entries and absent inventory', () => {
  assert.throws(() => verifyFormCoverage({}, {}), /expectedSourceSites/);
  const entry = { file: 'a.tsx', classification: ' ', reason: 'review', reviewedCounts: { SsooFormGrid: 1 } };
  const manifest = { expectedSourceSites: {}, entries: [entry] };
  assert.throws(() => verifyFormCoverage(manifest, { 'a.tsx': { SsooFormGrid: 1 } }, { record: true }), /classification/);
  manifest.entries.push(entry);
  assert.throws(() => verifyFormCoverage(manifest, {}, { record: true }), /unique/);
});
test('app projection keeps selected app plus both shared packages and still detects their removal', () => {
  const all = { 'apps/web/dms/src/a.tsx': { SsooFormGrid: 1 }, 'apps/web/admin/src/b.tsx': { SsooFormGrid: 2 }, 'packages/web-auth/src/c.tsx': { SsooSettingsFields: 1 }, 'packages/web-shell/src/d.tsx': { SsooFormGrid: 1 } };
  const selected = Object.fromEntries(Object.entries(all).filter(([file]) => !file.includes('/admin/')));
  const manifest = { expectedSourceSites: all };
  assert.equal(verifyFormCoverage(manifest, selected, { apps: ['dms'] }), manifest);
  delete selected['packages/web-shell/src/d.tsx'];
  assert.throws(() => verifyFormCoverage(manifest, selected, { apps: ['dms'] }), /inventory changed/);
  assert.throws(() => verifyFormCoverage(manifest, {}, { apps: ['unknown'] }), /known form/);
});
test('a scoped build cannot record a partial ledger even with reviewed entries', () => {
  const manifest = { expectedSourceSites: {}, entries: [] };
  assert.throws(() => verifyFormCoverage(manifest, {}, { apps: ['dms'], record: true }), /Partial form inventory recording is forbidden/);
  assert.deepEqual(manifest.expectedSourceSites, {});
  assert.deepEqual(verifyFormCoverage(manifest, {}, { record: true }).expectedSourceSites, {});
});
