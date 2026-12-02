import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { inspectWorkspaceTemplate } from './workspace-template-contract.mjs';

const bms = text => inspectWorkspaceTemplate(text,'bms.tsx',{panelSurfacePolicy:'owner-content'});
test('specialized owner content does not permit shared frame or result overrides',()=>{
  assert.ok(bms(`import { SsooWorkspacePage as Page, SsooWorkspaceResults, SsooDataGrid } from '@ssoo/web-shell';
    const C=()=> <Page contentWidth="fluid"><SsooWorkspaceResults><SsooDataGrid heightMode="content" /></SsooWorkspaceResults></Page>;`).length>=2);
});
test('BMS preserves specialized input tables inside a shared frame',()=>{
  assert.deepEqual(bms(`import { SsooWorkspacePage, SsooWorkspaceSection } from '@ssoo/web-shell';
    const C=()=> <SsooWorkspacePage><SsooWorkspaceSection layout="scroll"><section className="border"><MonthlyInputTable /></section></SsooWorkspaceSection></SsooWorkspacePage>;`),[]);
});
test('selected billing detail is never counted as an empty list visit',()=>{
  const cases=JSON.parse(fs.readFileSync(new URL('./qa/bms-body-contracts.json',import.meta.url),'utf8'));
  const detail=cases.find(c=>c.id==='bms-billing-detail');
  assert.equal(detail.requiresRecord,'contractId');
  assert.match(detail.route,/selected=\{contractId\}/);
  assert.ok(cases.every(c=>c.primary && c.owner && c.bodyKind));
});
