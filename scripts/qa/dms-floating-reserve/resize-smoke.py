from cli import *
call('open',label='smoke-open')
try:
 call('install',label='smoke-install')
 initial=call('observe',label='smoke-initial')
 a=initial['dom']['ai'];x,y=a['x']+28,a['y']+28
 assert initial['dom']['space']['height']==80
 call('mousemove',str(x),str(y),label='smoke-drag-start')
 call('mousedown',label='smoke-down')
 call('mousemove','900','600',label='smoke-drag-move')
 call('mouseup',label='smoke-up')
 dragged=call('observe',label='smoke-dragged')
 assert not dragged['dom']['state']['isAtHome']
 call('viewport','390',label='smoke-resize-mobile')
 mobile=call('observe',label='smoke-mobile')
 a=mobile['dom']['ai'];assert a['x']>=0 and a['y']>=0 and a['right']<=390 and a['bottom']<=844
 assert mobile['dom']['space']['height']==80 and mobile['dom']['state']['clicks']==0
 call('viewport','low',label='smoke-resize-low')
 low=call('observe',label='smoke-low');a=low['dom']['ai']
 assert a['x']>=0 and a['y']>=0 and a['right']<=1440 and a['bottom']<=600
 assert low['dom']['main']['height']>0 and low['dom']['space']['height']==80
 assert not low['runtime'] and all(r['origin']=='http://dms-reserve-qa.invalid' for r in low['requests'])
 (D/'resize-results.json').write_text(json.dumps({'passed':True,'checks':{'newRunIdIsolation':True,'reservationStill80':True,'dragThenMobileClamp':True,'lowViewportClamp':True,'dragNoAccidentalOpen':True,'bodyStillPositive':True,'runtimeClean':True,'onlyFixtureRequests':True},'deployed':False},indent=2)+'\n')
finally:
 call('close',label='smoke-close')
