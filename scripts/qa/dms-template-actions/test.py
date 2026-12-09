from pathlib import Path
import os,re,json,subprocess
SOURCE=Path(__file__).resolve().parent;ROOT=SOURCE.parents[2];run=os.environ.get('SSOO_QA_RUN_ID','')
if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]{0,47}',run):raise ValueError('Valid SSOO_QA_RUN_ID required')
SESSION='dms-template-actions-'+run;D=Path(os.environ.get('SSOO_QA_OUTPUT',ROOT/'output/checkpoints'/SESSION)).resolve();PRIVATE=ROOT/'output/private'/SESSION;ART=ROOT/'output/playwright'/SESSION
for p in [D,PRIVATE,ART]:p.mkdir(parents=True,exist_ok=True)
PRIVATE.chmod(0o700);CLI=os.environ['PLAYWRIGHT_CLI']
def call(*args,label):
 p=PRIVATE/(label+'.log')
 if p.exists():raise RuntimeError('Preserve prior evidence; choose new run ID')
 r=subprocess.run(['node',CLI,'-s='+SESSION,*args],text=True,capture_output=True);p.write_text(r.stdout+r.stderr);p.chmod(0o600)
 if r.returncode or '### Error'in r.stdout:raise RuntimeError('CLI failed '+label)
 if '### Result\n'in r.stdout:
  try:return json.loads(r.stdout.split('### Result\n')[1].split('\n###')[0])
  except ValueError:pass
 return r.stdout

def ref(s,name):
 m=re.findall(r'- button '+re.escape(json.dumps(name,ensure_ascii=False))+r'[^\n]*?\[ref=(e\d+)\]',s)
 if len(m)!=1:raise RuntimeError('Expected one '+name)
 return m[0]
rows=[];call('open','about:blank','--config='+os.environ['PLAYWRIGHT_CONFIG'],label='open')
try:
 install="""async(page)=>{const dir=__DIR__,base='http://dms-template-actions.invalid';page.__qa={runtime:[],requests:[]};page.on('pageerror',e=>page.__qa.runtime.push(e.message));await page.route('**/*',route=>{const u=new URL(route.request().url());page.__qa.requests.push(u.origin);if(u.origin!==base)return route.abort();if(u.pathname==='/fixture.js')return route.fulfill({path:dir+'/fixture.js',contentType:'application/javascript'});if(u.pathname==='/fixture.css')return route.fulfill({path:dir+'/fixture.css',contentType:'text/css'});return route.fulfill({contentType:'text/html; charset=utf-8',body:'<!doctype html><html lang="ko"><meta charset="UTF-8"><link rel="stylesheet" href="/fixture.css"><body data-ssoo-theme="dms"><div id="root"></div><script src="/fixture.js"></script></body></html>'});});await page.goto(base);await page.getByRole('heading',{name:'템플릿 작업명 격리 검증'}).waitFor();await page.evaluate(()=>document.fonts.ready);return true;}""".replace('__DIR__',json.dumps(str(D)))
 call('run-code',install,label='install')
 for name,w,h in [('1440',1440,1000),('390',390,844),('low',1440,600)]:
  call('run-code','async(page)=>{await page.setViewportSize('+json.dumps({'width':w,'height':h})+');return true;}',label=name+'-viewport')
  for mode,openLabel,action in [('editor','편집기 후보 열기','템플릿 적용'),('viewer','뷰어 후보 열기','미리보기')]:
   key=name+'-'+mode;s=call('snapshot',label=key+'-start');call('click',ref(s,openLabel),label=key+'-open');s=call('snapshot',label=key+'-dialog');assert '검수 템플릿 '+action in s
   call('screenshot','--filename='+str(ART/(key+'.png')),label=key+'-shot');call('click',ref(s,'검수 템플릿 '+action),label=key+'-select');result=call('run-code',"async(page)=>({state:await page.evaluate(()=>JSON.parse(document.querySelector('[data-result]').textContent)),runtime:page.__qa.runtime,requests:page.__qa.requests})",label=key+'-result');state=result['state'];assert state['last']=={'mode':mode,'id':'isolated-template','sameIdentity':True,'content':'# 원본 템플릿'};assert state['confirm']==0 and not state['open'];assert not result['runtime'];assert all(x=='http://dms-template-actions.invalid'for x in result['requests']);rows.append({'viewport':[w,h],'mode':mode,'label':action,'sameOriginalItemCallback':True,'noCreationCallback':True,'runtimeErrors':0,'businessNetwork':0,'screenshot':str(ART/(key+'.png'))});(D/'isolated-results.json').write_text(json.dumps({'rows':rows,'deployed':False,'actualEditorOwnerNotMounted':True},ensure_ascii=False,indent=2)+'\n')
finally:call('close',label='close')
