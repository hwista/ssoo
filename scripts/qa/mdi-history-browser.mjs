const inspect=async(page,{app,port,key,evidence})=>{
 const failures=[],errors=[],consoleErrors=[];let stage='setup';
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://localhost:'))failures.push({status:r.status(),url:r.url().replace(/token=[^&]+/g,'token=redacted')});});
 page.on('requestfailed',r=>{if(r.url().includes('/api/')&&!r.failure()?.errorText.includes('ERR_ABORTED'))failures.push({network:r.failure()?.errorText,url:r.url().replace(/token=[^&]+/g,'token=redacted')});});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 try{
 await page.setViewportSize({width:1280,height:800});await page.goto(`http://localhost:${port}/`);await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 await page.addInitScript(()=>{if(location.origin==='null')return;const key=sessionStorage.getItem('ssoo-tabtools-qa-reset');if(key){sessionStorage.removeItem(key);sessionStorage.removeItem('ssoo-tabtools-qa-reset');}});
 await page.evaluate(k=>sessionStorage.setItem('ssoo-tabtools-qa-reset',k),key);await page.reload();await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 const read=()=>page.evaluate(k=>JSON.parse(sessionStorage.getItem(k))?.state,key);
 if(app==='dms')await page.getByRole('button',{name:'새 문서',exact:true}).click();
 else{const search=page.getByRole('searchbox',{name:'통합 검색',exact:true});await search.fill('최근기록이동검수');await search.press('Enter');}
 await page.waitForTimeout(300);const target=(await read()).activeTabId;
 await page.getByRole('tab',{selected:true}).locator('..').getByRole('button',{name:/닫기/}).click();
 if(!(await read()).recentlyClosedTabs.some(t=>t.id===target))throw Error('closed screen was not recorded');
 stage='settings-navigation';await page.getByRole('button',{name:'사용자 메뉴',exact:true}).click();
 await page.getByRole('menuitem',{name:app==='dms'?'내 문서 환경 설정':'내 설정',exact:true}).click();
 await page.waitForURL(/settings/);await page.waitForTimeout(1000);
 if(!(await read()).recentlyClosedTabs.some(t=>t.id===target))throw Error('settings navigation erased recent screen');
 await page.getByRole('button',{name:app==='dms'?'설정 닫기':'홈으로',exact:true}).click();await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();await page.waitForTimeout(700);
 if(!(await read()).recentlyClosedTabs.some(t=>t.id===target))throw Error('return home erased recent screen');
 await page.reload();await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 if(!(await read()).recentlyClosedTabs.some(t=>t.id===target))throw Error('same-account reload erased recent screen');
 await page.locator('[data-ssoo-mdi-tools]').getByRole('button',{name:/^탭 목록 \d+개$/}).click();
 await page.locator('[role=menu]').filter({has:page.locator('[data-mdi-screen-list]')}).getByRole('button',{name:/^최근 닫음/}).click();
 await page.locator('[role=menu]').filter({has:page.locator('[data-mdi-screen-list]')}).locator(`[data-mdi-screen-id=${JSON.stringify(target)}]`).waitFor();await page.waitForTimeout(250);
 await page.screenshot({path:evidence+app+'-history-after-settings.png'});await page.keyboard.press('Escape');await page.locator('[role=menu]').filter({has:page.locator('[data-mdi-screen-list]')}).waitFor({state:'hidden'});
 stage='logout';await page.getByRole('button',{name:'사용자 메뉴',exact:true}).click();await page.getByRole('menuitem',{name:'로그아웃',exact:true}).click();
 await page.waitForURL(/login/);await page.waitForTimeout(300);
 if((await read())?.recentlyClosedTabs?.length)throw Error('logout retained recent screen history');
 return{app,settingsNavigation:true,returnHome:true,sameUserReload:true,logoutCleared:true,failures,errors,consoleErrors};
 }catch(error){await page.screenshot({path:evidence+app+'-history-failure.png'});return{app,stage,error:String(error),failures,errors,consoleErrors};}
};
const apps={admin:[3000,'admin-mdi-tabs'],bms:[3001,'bms-mdi-tabs'],pms:[3002,'ssoo-tabs'],dms:[3003,'dms-tab-store'],sns:[3004,'sns-mdi-tabs']};
const app=process.argv[2];if(!apps[app])throw Error('Specify app');const [port,key]=apps[app];
process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify({app,port,key,evidence:process.argv[3]??'output/playwright/shared-tab-tools-20261124/'})})\n`);
