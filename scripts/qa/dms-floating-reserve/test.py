from cli import *
import re
rows=[]
def snap(label):return call('snapshot',label=label)
def ref(s,name,role='button'):
 matches=re.findall(r'- '+role+' '+re.escape(json.dumps(name,ensure_ascii=False))+r'[^\n]*?\[ref=(e\d+)\]',s)
 if len(matches)!=1:raise RuntimeError('expected one '+name+':'+str(len(matches)))
 return matches[0]
def click(name,label):call('click',ref(snap(label+'-snapshot'),name),label=label)
def observe(label):return call('observe',label=label)
for v in ['1440','390','low']:
 p='test-'+v;call('viewport',v,label=p+'-viewport');click('계정 화면',p+'-account')
 call('mousemove','200','300',label=p+'-mouse');call('mousewheel','0','4000',label=p+'-scroll')
 m=observe(p+'-password');d=m['dom'];assert d['space']['height']==80 and d['spaceHidden']=='true';assert d['main']['bottom']<=d['ai']['y'];assert d['password']['center'] and d['password']['right'];assert d['main']['height']>0 and not d['horizontalOverflow'];call('screenshot',p+'-password',label=p+'-password-shot')
 click('댓글 화면',p+'-comments');s=snap(p+'-draft-ready');call('fill',ref(s,'댓글','textbox'),'격리 미전송 초안',label=p+'-draft');call('press','Tab',label=p+'-tab');c=observe(p+'-comment');assert c['dom']['focus']=='댓글 등록';assert c['dom']['comment']['center'] and c['dom']['comment']['right'];call('screenshot',p+'-comment',label=p+'-comment-shot')
 call('mousemove','180','300',label=p+'-body-mouse');call('mousewheel','0','2000',label=p+'-body-scroll');scroll=observe(p+'-body-scrolled');assert any(r['clientHeight']>0 and r['scrollTop']>0 for r in scroll['dom']['scroll'])
 click('전용 AI 화면',p+'-chat');chat=observe(p+'-chat-state');assert chat['dom']['space'] is None and chat['dom']['ai'] is None
 click('앱 설정 화면',p+'-settings');settings=observe(p+'-settings-state');assert settings['dom']['space'] is None and settings['dom']['ai'] is None
 click('계정 화면',p+'-account-return');click('AI 권한 전환',p+'-deny');denied=observe(p+'-denied');assert denied['dom']['space'] is None and denied['dom']['ai'] is None
 click('AI 권한 전환',p+'-allow');allowed=observe(p+'-allowed');assert allowed['dom']['space']['height']==80 and allowed['dom']['ai']
 click('예약 기본값 전환',p+'-default');default=observe(p+'-default-state');assert default['dom']['space'] is None and default['dom']['main']['height']==allowed['dom']['main']['height']+80
 click('예약 기본값 전환',p+'-reserve-return');home=observe(p+'-home');a=home['dom']['ai'];x,y=a['x']+28,a['y']+28
 call('mousemove',str(x),str(y),label=p+'-drag-start');call('mousedown',label=p+'-down');call('mousemove',str(x-160),str(y-130),label=p+'-drag-move');call('mouseup',label=p+'-up');drag=observe(p+'-dragged');assert not drag['dom']['state']['isAtHome'] and drag['dom']['state']['clicks']==home['dom']['state']['clicks'];a=drag['dom']['ai']
 call('mousemove',str(a['x']+28),str(a['y']+28),label=p+'-snap-start');call('mousedown',label=p+'-snap-down');call('mousemove',str(x),str(y),label=p+'-snap-move');call('mouseup',label=p+'-snap-up');back=observe(p+'-snapped');assert back['dom']['state']['isAtHome'] and back['dom']['state']['clicks']==home['dom']['state']['clicks'];assert not back['runtime'];assert all(r['origin']=='http://dms-reserve-qa.invalid' for r in back['requests'])
 click('AI 대화 열기',p+'-ai-open');opened=observe(p+'-ai-opened');assert opened['dom']['state']['open'];click('AI 대화 닫기',p+'-ai-close')
 rows.append({'viewport':v,'checks':{'reservation80':True,'ariaHidden':True,'bodyOutsideDefaultFAB':True,'passwordCenterAndRightHit':True,'commentCenterAndRightHit':True,'commentTab':True,'positiveBodyScroll':True,'chatHidden':True,'settingsHidden':True,'deniedHidden':True,'restoredVisible':True,'defaultOff':True,'dragAndClickSuppression':True,'snapHome':True,'openCloseClick':True,'noRuntimeError':True},'screenshots':[p+'-password.png',p+'-comment.png'],'isolatedOriginalComponents':True,'deployed':False,'businessRequests':0});(D/'test-results.json').write_text(json.dumps({'rows':rows,'status':'in_progress'},ensure_ascii=False,indent=2)+'\n');print(p+' done',flush=True)
(D/'test-results.json').write_text(json.dumps({'rows':rows,'status':'passed','checks':sum(len(r['checks'])for r in rows)},ensure_ascii=False,indent=2)+'\n')
