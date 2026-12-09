"""Actual viewer hook + picker + preview regression; all network isolated."""
from pathlib import Path
import os,re,json,subprocess
SOURCE=Path(__file__).resolve().parent;ROOT=SOURCE.parents[2];run=os.environ.get('SSOO_QA_RUN_ID','')
if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]{0,47}',run):raise ValueError('Valid SSOO_QA_RUN_ID required')
SESSION='dms-template-return-'+run;D=Path(os.environ.get('SSOO_QA_OUTPUT',ROOT/'output/checkpoints'/SESSION)).resolve();PRIVATE=ROOT/'output/private'/SESSION;ART=ROOT/'output/playwright'/SESSION
for p in [D,PRIVATE,ART]:p.mkdir(parents=True,exist_ok=True)
PRIVATE.chmod(0o700);CLI=os.environ['PLAYWRIGHT_CLI']
def call(*args,label):
 p=PRIVATE/(label+'.log')
 if p.exists():raise RuntimeError('Preserve prior evidence; choose a new run ID')
 r=subprocess.run(['node',CLI,'-s='+SESSION,*args],text=True,capture_output=True);p.write_text(r.stdout+r.stderr);p.chmod(0o600)
 if r.returncode or '### Error'in r.stdout:raise RuntimeError('CLI failed '+label)
 if args[0]=='run-code' and '### Result\n'in r.stdout:return json.loads(r.stdout.split('### Result\n')[1].split('\n###')[0])
 return r.stdout
call('open','about:blank','--config='+os.environ['PLAYWRIGHT_CONFIG'],label='open')
try:
 install="""async(page)=>{const dir=__DIR__,base='https://dms-template-return.invalid';page.__qa={runtime:[],requests:[]};page.on('pageerror',e=>page.__qa.runtime.push(e.message));await page.route('**/*',route=>{const u=new URL(route.request().url());page.__qa.requests.push({origin:u.origin,path:u.pathname});if(u.origin!==base)return route.abort();if(u.pathname==='/fixture.js')return route.fulfill({path:dir+'/fixture.js',contentType:'application/javascript'});if(u.pathname==='/fixture.css')return route.fulfill({path:dir+'/fixture.css',contentType:'text/css'});return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ko"><meta charset="UTF-8"><link rel="stylesheet" href="/fixture.css"><body data-ssoo-theme="dms"><div id="root"></div><script src="/fixture.js"></script></body></html>'});});await page.goto(base);await page.getByRole('heading',{name:'템플릿 미리보기 복귀 격리 검증',exact:true}).waitFor();await page.evaluate(()=>document.fonts.ready);return true;}""".replace('__DIR__',json.dumps(str(D)))
 call('run-code',install,label='install')
 code="""async(page)=>{
 const cases=[['1440',1440,1000,'escape'],['390',390,844,'escape'],['low',1440,600,'escape'],['390low',390,568,'escape'],['390low-close',390,568,'close'],['390low-outside',390,568,'outside']];const rows=[];page.__returnRows=rows;
 const state=async()=>JSON.parse(await page.locator('[data-return-state]').textContent());
 for(const [name,width,height,closing]of cases){
  await page.setViewportSize({width,height});await page.getByRole('button',{name:'뷰어 연결 템플릿 열기',exact:true}).click();const picker=page.getByRole('dialog',{name:'이 문서로 만들어진 템플릿',exact:true});await picker.waitFor();const query=picker.getByRole('searchbox',{name:'연결된 템플릿 검색',exact:true});await query.fill('검수 템플릿');const target=picker.getByRole('button',{name:'검수 템플릿 B 미리보기',exact:true});await target.scrollIntoViewIfNeeded();await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].every(e=>getComputedStyle(e).opacity==='1'));
  const before=await target.evaluate(e=>{const sc=e.closest('[role=grid]');return{scrollTop:sc?.scrollTop,label:e.getAttribute('aria-label')};});const original=await target.elementHandle();const queryOriginal=await query.elementHandle();await target.click();const preview=page.getByRole('dialog',{name:'검수 템플릿 B',exact:true});await preview.waitFor();await page.waitForFunction(()=>[...document.querySelectorAll('[role=dialog]')].every(e=>getComputedStyle(e).opacity==='1'));
  const stacked=await page.evaluate(([button,input])=>({originalConnected:button.isConnected,query:input.value,backgroundHidden:!!button.closest('[aria-hidden=true],[inert]'),activeInPreview:document.activeElement?.closest('[role=dialog]')?.getAttribute('aria-labelledby')!==button.closest('[role=dialog]')?.getAttribute('aria-labelledby')}),[original,queryOriginal]);
  if(!stacked.originalConnected||!stacked.backgroundHidden||stacked.query!=='검수 템플릿')throw Error('Underlying picker preservation/inert failed '+name);if(await page.getByRole('dialog').count()!==1)throw Error('Multiple accessible modals '+name);
  for(let i=0;i<5;i++){await page.keyboard.press('Tab');if(!await preview.evaluate(e=>e.contains(document.activeElement)))throw Error('Preview focus escaped '+name);}
  await page.screenshot({path:__ART__+'/preview-'+name+'.png'});
  if(closing==='escape')await page.keyboard.press('Escape');else if(closing==='close')await preview.getByRole('button',{name:'Close',exact:true}).click();else await page.mouse.click(2,2);
  await preview.waitFor({state:'hidden'});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  const after=await page.evaluate(([button,input])=>({originalConnected:button.isConnected,focusSame:document.activeElement===button,scrollTop:button.closest('[role=grid]')?.scrollTop,query:input.value}),[original,queryOriginal]);const current=await state();
  if(!after.originalConnected||!after.focusSame||after.query!=='검수 템플릿'||Math.abs((before.scrollTop??0)-(after.scrollTop??0))>1||!current.open||current.preview!==null||current.effects.length)throw Error('Preview return lost context '+name+' '+JSON.stringify({before,after,current}));
  await page.screenshot({path:__ART__+'/returned-'+name+'.png'});await picker.getByRole('button',{name:'취소',exact:true}).click();await picker.waitFor({state:'hidden'});const origin=page.getByRole('button',{name:'뷰어 연결 템플릿 열기',exact:true});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));if(!await origin.evaluate(e=>document.activeElement===e))throw Error('Picker cancel origin focus lost '+name);
  rows.push({name,viewport:[width,height],closing,stacked,before,after,pickerCancelOriginFocus:true,effects:current.effects});
 }
 await page.getByRole('button',{name:'뷰어 연결 템플릿 열기',exact:true}).click();await page.getByRole('button',{name:'새 템플릿 생성',exact:true}).click();await page.getByRole('dialog',{name:'이 문서로 만들어진 템플릿',exact:true}).waitFor({state:'hidden'});const creation=await state();if(creation.open||creation.preview!==null||JSON.stringify(creation.effects)!==JSON.stringify(['pending:# 원문 보존','tab:/doc/new-template']))throw Error('Creation callback contract changed');
 if(page.__qa.runtime.length||page.__qa.requests.some(x=>x.origin!=='https://dms-template-return.invalid'))throw Error('Runtime/external network');return{rows,creation,actualHookAndComponents:true,realPersistence:false,runtime:page.__qa.runtime,requests:page.__qa.requests};
 }""".replace('__ART__',json.dumps(str(ART)))
 result=call('run-code',code,label='return-regression');(D/'return-isolated-results.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
except Exception:
 diagnostic=call('run-code',"async(page)=>({state:await page.locator('[data-return-state]').textContent(),dialogs:await page.locator('[role=dialog]').evaluateAll(es=>es.map(e=>({title:e.querySelector('h2')?.textContent,ariaHidden:e.getAttribute('aria-hidden'),parentHidden:e.parentElement?.closest('[aria-hidden=true]')?.outerHTML.slice(0,200),visible:!!e.getBoundingClientRect().width,html:e.outerHTML.slice(0,400)}))),accessible:await page.getByRole('dialog').count(),runtime:page.__qa.runtime,rows:page.__returnRows})",label='failure-diagnostic')
 (D/'return-failure.json').write_text(json.dumps(diagnostic,ensure_ascii=False,indent=2)+'\n')
 call('screenshot','--filename='+str(ART/'failure.png'),label='failure-shot')
 raise
finally:call('close',label='close')
