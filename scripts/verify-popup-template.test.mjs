import assert from 'node:assert/strict';
import {test} from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {inspectPopupTemplate, verifyPopupTemplates} from './verify-popup-template.mjs';
const check = body => inspectPopupTemplate(`import {SsooWorkspaceDialogContent as Content, SsooWorkspaceDialogHeader as Header, SsooWorkspaceDialogBody as Body, SsooWorkspaceDialogFooter as Footer, SsooWorkspaceDialogForm as Form} from '@ssoo/web-shell'; import * as Shell from '@ssoo/web-shell'; ${body}`);
test('a selected application build still checks both shared consumers', () => {
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'ssoo-popup-guard-'));
 try {
  for(const directory of ['apps/web/admin/src','packages/web-auth/src','packages/web-shell/src']) {
   fs.mkdirSync(path.join(root,directory),{recursive:true});
   fs.writeFileSync(path.join(root,directory,'fixture.tsx'),"import {DialogContent} from '@ssoo/web-ui'; const p=<DialogContent/>;");
  }
  const result=verifyPopupTemplates(root,['admin']);
  assert.equal(result.files,3);
  assert.equal(result.failures.length,3);
  assert.throws(()=>verifyPopupTemplates(root),/ENOENT/);
 } finally { fs.rmSync(root,{recursive:true,force:true}); }
});
test('unknown or empty application scopes cannot silently skip the guard',()=>{
 assert.throws(()=>verifyPopupTemplates('/unused',[]),/known popup application/);
 assert.throws(()=>verifyPopupTemplates('/unused',['typo']),/known popup application/);
});
for(const body of [
 "import {DialogContent as Raw} from '@ssoo/web-ui'; const p=<Raw/>;",
 "import * as UI from '@/components/ui/alert-dialog'; const p=<UI.AlertDialogContent/>;",
]) test('rejects primitive popup aliases '+body,()=>assert.ok(inspectPopupTemplate(body).length));
for(const [name,body] of [
 ['local viewport','<Content className="max-h-96"><Header/><Body/></Content>'],
 ['region style','<Body style={{height:120}}/>'],
 ['namespace spread','<Shell.SsooWorkspaceDialogFooter {...props}/>'],
 ['flat content','<Content><h2>title</h2><form/></Content>'],
 ['missing body','<Content><Header/><Footer/></Content>'],
]) test('rejects '+name,()=>assert.ok(check('const p='+body).length));
test('accepts shared form and feedback without owning handlers',()=>assert.deepEqual(check('const p=<Content size="detail"><Header/><Form onSubmit={submit}><Body>{fields}</Body><Footer feedback={error}><button type="submit">저장</button></Footer></Form></Content>'),[]));
test('accepts separately owned search and business forms',()=>assert.deepEqual(check('const p=<Content><Header/><Body><form onSubmit={search}/><form id={id} onSubmit={save}/></Body><Footer><button type="submit" form={id}>저장</button></Footer></Content>'),[]));
test('accepts readonly body without fake actions',()=>assert.deepEqual(check('const p=<Content size="workspace"><Header/><Body>{rows}</Body></Content>'),[]));
test('does not replace anchored menus with modal rules',()=>assert.deepEqual(inspectPopupTemplate("import {PopoverContent} from '@ssoo/web-ui'; const p=<PopoverContent/>"),[]));
test('rejects native confirmation but preserves browser unload and shared callback',()=>{
 assert.ok(inspectPopupTemplate('window.confirm("삭제?")').length);
 assert.ok(inspectPopupTemplate('globalThis.confirm("삭제?")').length);
 assert.deepEqual(inspectPopupTemplate('await confirm({title:"삭제"}); window.addEventListener("beforeunload", guard);'),[]);
});
test('source-document markers cannot bypass popup geometry ownership',()=>{
 for(const marker of ['/* design/source-fidelity-override:start ref=doc evidence=browser */','const fake="design/source-fidelity-override:start";']) {
   assert.ok(inspectPopupTemplate("import {DialogContent} from '@ssoo/web-ui'; "+marker+" const p=<DialogContent/>;").length);
 }
});
test('rejects self-closing content and primitive surface aliases',()=>{
 assert.ok(check('const p=<Content/>').length);
 assert.ok(inspectPopupTemplate("import {DialogSurface as Surface} from '@ssoo/web-ui'; const p=<Surface/>;").length);
});
test('nested popup regions do not satisfy the outer owner',()=>{
 const failures=check('const p=<Content><Content><Header/><Body/></Content></Content>');
 assert.equal(failures.length,2);
 assert.deepEqual(check('const p=<Content><Header/><Body><Content><Header/><Body/></Content></Body></Content>'),[]);
});
test('rejects nesting chrome inside a scroll body',()=>{
 assert.ok(check('const p=<Content><Body><Header/><Footer/></Body></Content>').length);
 assert.ok(check('const p=<Content><Header/><Body><Form><Footer/></Form></Body></Content>').length);
});
