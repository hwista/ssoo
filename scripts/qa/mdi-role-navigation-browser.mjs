const inspect = async (page, {port,evidence,width}) => {
 const failures=[],errors=[],consoleErrors=[],mutations=[];let stage='setup';
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('/api/'))failures.push({status:r.status(),url:r.url()});});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 page.on('requestfailed',r=>{if(r.url().includes('/api/')&&!r.failure()?.errorText.includes('ERR_ABORTED'))failures.push({url:r.url(),error:r.failure()?.errorText});});
 page.on('request',r=>{if(r.url().includes('/api/')&&!['GET','HEAD','OPTIONS'].includes(r.method())&&!r.url().includes('/auth/'))mutations.push({method:r.method(),url:r.url()});});
 const read=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('admin-mdi-tabs')).state);
 const tab=id=>page.locator(`[role=tab][data-mdi-tab-id=${JSON.stringify(id)}]`);
 const assert=(v,m)=>{if(!v)throw Error(m);};
 try {
 await page.setViewportSize({width,height:width===390?844:1000});await page.goto(`http://localhost:${port}/roles`);
 const reason=page.getByRole('textbox',{name:/^역할 권한 변경 사유/});await reason.waitFor();
 const roleSelect=page.getByRole('combobox',{name:'편집할 역할',exact:true});const historyRole=await roleSelect.inputValue();
 const before=await read(),roleId=before.activeTabId,oldPath=before.tabs.find(t=>t.id===roleId).path;
 stage='history';await page.getByRole('link',{name:'역할 변경 이력',exact:true}).click();await page.getByRole('button',{name:'변경 상세',exact:true}).first().click();const historyId=(await read()).activeTabId;const detail=page.getByRole('dialog',{name:'변경 상세',exact:true});await detail.waitFor();await page.keyboard.press('Escape');await detail.waitFor({state:'hidden'});
 await tab(roleId).click();const otherRole=await roleSelect.locator('option').evaluateAll((options,current)=>options.find(option=>!option.disabled&&option.value!==current)?.value,historyRole);assert(otherRole,'second role exists');await roleSelect.selectOption(otherRole);await reason.fill('탭 대상 이동 보호 검수 - 저장하지 않음');await tab(historyId).click();await page.getByRole('button',{name:'변경 상세',exact:true}).first().click();await detail.waitFor();
 const related=()=>page.getByRole('region',{name:'선택한 이력 상세',exact:true}).getByRole('link',{name:'역할·기능 권한 열기',exact:true});
 stage='cancel';await related().click();const prompt=page.getByRole('alertdialog');await prompt.getByRole('heading',{name:'탭 화면 변경',exact:true}).waitFor();await prompt.getByRole('button',{name:'취소',exact:true}).click();assert((await read()).tabs.find(t=>t.id===roleId).path===oldPath,'cancel keeps target');await page.keyboard.press('Escape');await detail.waitFor({state:'hidden'});await tab(roleId).click();assert((await reason.inputValue()).includes('저장하지 않음'),'cancel keeps draft');assert(await roleSelect.inputValue()===otherRole,'cancel keeps selected role');
 stage='accept';await tab(historyId).click();await page.getByRole('button',{name:'변경 상세',exact:true}).first().click();await detail.waitFor();await related().click();await prompt.getByRole('button',{name:'이동',exact:true}).click();await prompt.waitFor({state:'hidden'});await detail.waitFor({state:'hidden',timeout:5000});await reason.waitFor();assert(await reason.inputValue()==='','explicit move discards draft');assert(await roleSelect.inputValue()===historyRole,'explicit move reaches history role');assert((await read()).tabs.find(t=>t.id===roleId).path!==oldPath,'same tab changes target');
 await page.screenshot({animations:'disabled',path:evidence+`admin-role-navigate-${width}.png`});
 return{width,cancelPreservesTarget:true,cancelPreservesDraft:true,explicitMove:true,detailClosedAfterMove:true,failures,errors,consoleErrors,mutations};
 } catch(error){return{stage,error:String(error),openDialogs:await page.getByRole('dialog').allTextContents(),tabState:await read(),failures,errors,consoleErrors,mutations};}
};
process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify({port:3000,evidence:process.argv[3]??'output/playwright/shared-tab-refine-20261125/',width:Number(process.argv[4]??1440)})})\n`);
