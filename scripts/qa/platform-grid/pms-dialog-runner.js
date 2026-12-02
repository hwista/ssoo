async page => {
 const width=__WIDTH__, cases=__CASES__, results=[], events=[]; let current='';
 const onError=e=>events.push({case:current,kind:'runtime',message:e.message});
 const onConsole=m=>{if(m.type()==='error')events.push({case:current,kind:'console',message:m.text()})};
 const onResponse=r=>{if(r.status()>=400)events.push({case:current,kind:'http',status:r.status(),url:r.url().split('?')[0]})};
 page.on('pageerror',onError);page.on('response',onResponse);page.on('console',onConsole);
 await page.setViewportSize({width,height:width<768?844:1000});
 try {for(const c of cases){current=c.id;await page.bringToFront();const result={id:c.id,width,path:c.path,params:c.params,dialogs:[]};results.push(result);
 try {
 await page.evaluate(c=>{const userId=JSON.parse(localStorage.getItem('ssoo-auth')||'{}').state.user.userId;const now=new Date().toISOString();const tab={id:'pms-standard-qa',menuCode:'pms-standard-qa',menuId:'pms-standard-qa',title:'공용 표시 검수',path:c.path,params:c.params,closable:true,openedAt:now,lastActiveAt:now};sessionStorage.setItem('ssoo-tabs',JSON.stringify({state:{ownerUserId:String(userId),tabs:[{...tab,id:'HOME',menuCode:'HOME',menuId:'home',title:'홈',path:'/home',closable:false},tab],activeTabId:tab.id},version:0}))},c);
 await page.goto('http://localhost:3002/',{waitUntil:'load'});await page.waitForLoadState('networkidle');
 if(c.params?.managementTab)await page.getByTestId('pms-management-tab-'+c.params.managementTab).click();
 if(c.reveal)await page.getByRole('button',{name:new RegExp('^'+c.reveal)}).filter({visible:true}).first().click();
 for(const action of c.actions){const d={action:action.label||action.testid};result.dialogs.push(d);
 const trigger=action.testid?page.getByTestId(action.testid):page.getByRole('button',{name:action.label,exact:true}).filter({visible:true}).first();await trigger.click();
 const dialog=page.getByRole('dialog').filter({visible:true}).last();await dialog.waitFor();await page.waitForLoadState('networkidle');await page.waitForTimeout(250);
 d.text=await dialog.innerText();d.measure=await dialog.evaluate(node=>{const r=node.getBoundingClientRect();const buttons=[...node.querySelectorAll('button')].filter(e=>e.checkVisibility({checkOpacity:true}));return {width:r.width,left:r.left,right:r.right,scrollWidth:node.scrollWidth,buttons:buttons.map(e=>({text:e.innerText,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})),footers:[...node.querySelectorAll('[class*="justify-end"]')].filter(e=>e.querySelector('button')).map(e=>({gap:getComputedStyle(e).gap,direction:getComputedStyle(e).flexDirection}))}});
 d.screenshot=`output/playwright/platform-grid-standard-20261113/pms/dialog-${c.id}-${result.dialogs.length}-${width}.png`;await page.screenshot({path:d.screenshot,fullPage:true});
 if(c.path==='/admin/master'){
 d.relatedLookups=[];const lookups=dialog.getByRole('combobox');
 for(let i=0;i<await lookups.count();i++){const lookup=lookups.nth(i);if(await lookup.isDisabled())continue;const currentValue=await lookup.innerText();await lookup.click();const listbox=page.getByRole('listbox').filter({visible:true}).last();await listbox.waitFor();d.relatedLookups.push({current:currentValue,options:await listbox.getByRole('option').allTextContents()});await page.keyboard.press('Escape');await listbox.waitFor({state:'hidden'});}
 }
 const cancel=dialog.getByRole('button',{name:'취소',exact:true});if(await cancel.count())await cancel.click();else await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});d.closed=true;
 }
 result.status='measured';
 }catch(e){result.status='failed';result.error=e.message;result.body=(await page.locator('body').innerText()).slice(-2500)}
 }return {results,events,fixtureTrace:await page.evaluate(()=>window.readPmsFixtureTrace?.())};
 }finally{page.off('pageerror',onError);page.off('response',onResponse);page.off('console',onConsole)}
}
