from pathlib import Path
import subprocess,json,os,sys,hashlib
SOURCE=Path(__file__).resolve().parent
ROOT=next(p for p in SOURCE.parents if (p/'pnpm-workspace.yaml').exists())
RUN_ID=os.environ.get('SSOO_QA_RUN_ID','')
import re
if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]{0,47}',RUN_ID):
 raise ValueError('SSOO_QA_RUN_ID must be 1-48 safe letters/digits/_/- and start with a letter or digit')
SESSION='dms-floating-reserve-'+RUN_ID
D=Path(os.environ.get('SSOO_QA_OUTPUT',ROOT/'output/checkpoints'/SESSION)).resolve()
PRIVATE=ROOT/'output/private'/SESSION
ART=ROOT/'output/playwright'/SESSION
for folder in [D,PRIVATE,ART]:folder.mkdir(parents=True,exist_ok=True)
PRIVATE.chmod(0o700)
CLI=os.environ['PLAYWRIGHT_CLI']

def call(action,*values,label):
 if action=='open':args=['open','about:blank','--config='+os.environ['PLAYWRIGHT_CONFIG']]
 elif action in ['install','observe']:args=['run-code',(SOURCE/('open.js' if action=='install' else 'observe.js')).read_text().replace('__FIXTURE_DIR__',str(D))]
 elif action=='viewport':
  w,h={'1440':(1440,1000),'390':(390,844),'low':(1440,600)}[values[0]];args=['run-code','async(page)=>{await page.setViewportSize('+json.dumps({'width':w,'height':h})+');return true;}']
 elif action=='screenshot':args=['screenshot','--filename='+str(ART/(values[0]+'.png'))]
 else:args=[action,*values]
 p=PRIVATE/(label+'.log')
 if p.exists():raise RuntimeError('preserve unique evidence')
 r=subprocess.run(['node',CLI,'-s='+SESSION,*args],capture_output=True,text=True);p.write_text(r.stdout+r.stderr);p.chmod(0o600)
 if r.returncode or '### Error' in r.stdout:raise RuntimeError('CLI failure '+label)
 if '### Result\n' in r.stdout:
  try:result=json.loads(r.stdout.split('### Result\n')[1].split('\n###')[0]);(D/(label+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');return result
  except ValueError:pass
 return r.stdout
if __name__=='__main__':print(call(sys.argv[1],*sys.argv[2:-1],label=sys.argv[-1]))
