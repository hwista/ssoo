const inspect=async(page,{app,port,key,evidence})=>{
 const failures=[],errors=[],consoleErrors=[],mutations=[];let stage='setup';
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://localhost:'))failures.push({status:r.status(),url:r.url()});});
 page.on('requestfailed',r=>{if(r.url().includes('/api/')&&!r.failure()?.errorText.includes('ERR_ABORTED'))failures.push({url:r.url(),error:r.failure()?.errorText});});
 page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD','OPTIONS'].includes(r.method())&&!r.url().includes('/auth/'))mutations.push({url:r.url(),method:r.method()});});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 const assert=(v,m)=>{if(!v)throw Error(m);};
 try{
 await page.setViewportSize({width:1280,height:800});await page.goto(`http://localhost:${port}/`);await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 await page.evaluate(k=>sessionStorage.removeItem(k),key);await page.reload();await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 if(app==='admin')await page.goto(`http://localhost:${port}/auth`);
 if(app==='bms')await page.goto(`http://localhost:${port}/quote-settings?mode=source-compatible`);
 if(app==='pms')await page.goto(`http://localhost:${port}/?entry=%2Frequest%2Fcreate`);
 if(app==='sns'){await page.getByRole('link',{name:'게시물 상세 보기',exact:true}).first().click();await page.waitForURL(/\/post\//);await page.getByRole('button',{name:'게시물 삭제',exact:true}).waitFor();await page.getByRole('button',{name:'댓글',exact:true}).click();}
 let input,original,changed;
 if(app==='admin'){input=page.getByRole('checkbox',{name:'비밀번호 로그인',exact:true});await input.waitFor();original=await input.isChecked();await input.setChecked(!original);changed=!original;}
 else{
 input=app==='bms'?page.getByRole('textbox',{name:'회사명 *',exact:true}):app==='pms'?page.getByPlaceholder('예: ○○사 ERP 고도화 요청'):page.getByRole('textbox',{name:'댓글 내용',exact:true});
 await input.waitFor();await page.waitForFunction(el=>!el.disabled,await input.elementHandle());original=await input.inputValue();changed=original+' 탭 미저장 보호 검수';await input.fill(changed);
 }
 const read=()=>page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).state,key);const dirtyId=(await read()).activeTabId;
 const dirtyTab=page.locator(`[role=tab][data-mdi-tab-id=${JSON.stringify(dirtyId)}]`);
 await dirtyTab.waitFor();await page.waitForTimeout(150);
 stage='restore-original';if(app==='admin')await input.setChecked(original);else await input.fill(original);await page.waitForTimeout(150);await page.locator('[data-mdi-list-trigger]').click();await page.getByRole('menuitem',{name:'모든 탭 닫기',exact:true}).click();let restoredPrompt=page.getByRole('alertdialog');await restoredPrompt.waitFor();assert(await restoredPrompt.getByRole('alert').count()===0,'restoring original values clears dirty warning');await restoredPrompt.getByRole('button',{name:'취소',exact:true}).click();if(app==='admin')await input.setChecked(changed);else await input.fill(changed);await page.waitForTimeout(150);
 stage='selected-warning';await page.locator('[data-mdi-list-trigger]').click();await page.getByRole('menuitem',{name:'모든 탭 닫기',exact:true}).click();const prompt=page.getByRole('alertdialog');await prompt.getByRole('alert').getByText('미저장 변경 1개가 삭제됩니다.',{exact:true}).waitFor();
 await prompt.getByRole('checkbox',{name:'전체 선택',exact:true}).uncheck();assert(await prompt.getByRole('alert').count()===0,'unselected edit must not warn');await prompt.getByRole('checkbox',{name:'전체 선택',exact:true}).check();await page.screenshot({animations:'disabled',path:evidence+app+'-domain-dirty.png'});
 await prompt.getByRole('button',{name:'취소',exact:true}).click();await prompt.waitFor({state:'hidden'});assert((app==='admin'?await input.isChecked():await input.inputValue())===changed,'cancel preserves form');
 stage='pin-included';await dirtyTab.click({button:'right'});await page.getByRole('menuitem',{name:'탭 고정',exact:true}).click();await page.locator('[data-mdi-list-trigger]').click();const global=page.getByRole('menuitem',{name:'고정 제외 모두 닫기',exact:true});if(await global.getAttribute('data-disabled')===null){await global.click();await prompt.waitFor();assert(await prompt.getByRole('alert').count()===0,'pinned draft excluded from warning');await prompt.getByRole('button',{name:'취소',exact:true}).click();await page.locator('[data-mdi-list-trigger]').click();}await page.getByRole('menuitem',{name:'모든 탭 닫기',exact:true}).click();await prompt.getByRole('alert').waitFor();await prompt.getByRole('button',{name:'취소',exact:true}).click();assert((app==='admin'?await input.isChecked():await input.inputValue())===changed,'pinned cancel preserves');
 stage='individual';await dirtyTab.locator('..').getByRole('button',{name:/닫기/}).click();await prompt.getByRole('heading',{name:'탭 닫기',exact:true}).waitFor();await prompt.getByRole('button',{name:'취소',exact:true}).click();assert((app==='admin'?await input.isChecked():await input.inputValue())===changed,'individual cancel preserves');
 await dirtyTab.locator('..').getByRole('button',{name:/닫기/}).click();await prompt.getByRole('button',{name:'닫기',exact:true}).click();await prompt.waitFor({state:'hidden'});assert(!(await read()).tabs.some(t=>t.id===dirtyId),'explicit discard only target');
 return{app,restoredOriginalNoWarning:true,selectedWarning:true,uncheckedNoWarning:true,cancelPreserves:true,pinnedProtection:true,individualCancel:true,explicitDiscard:true,failures,errors,consoleErrors,mutations};
 }catch(error){await page.screenshot({animations:'disabled',path:evidence+app+'-domain-dirty-failure.png'});return{app,stage,error:String(error),failures,errors,consoleErrors,mutations};}
};
const apps={admin:[3000,'admin-mdi-tabs'],bms:[3001,'bms-mdi-tabs'],pms:[3002,'ssoo-tabs'],sns:[3004,'sns-mdi-tabs']};const app=process.argv[2];if(!apps[app])throw Error('Specify app');const[port,key]=apps[app];process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify({app,port,key,evidence:process.argv[3]??'output/playwright/shared-tab-refine-20261125/'})})\n`);
