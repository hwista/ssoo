async (page,{runDir='output/playwright/platform-grid-qa'}={})=>{
 const checks=[],errors=[];const runtime=e=>errors.push(e.message);const logger=e=>{if(['error','warning'].includes(e.type()))errors.push(e.text());};page.on('pageerror',runtime);page.on('console',logger);
 const check=(name,pass,actual)=>{checks.push({name,pass,actual});if(!pass)throw Error(name);};
 try{
  for(const mobile of [false,true]){
   await page.reload();await page.setViewportSize(mobile?{width:390,height:844}:{width:1440,height:1000});await page.getByRole('button',{name:'모달 목록 검증',exact:true}).click();const dialog=page.getByRole('dialog',{name:'모달 목록',exact:true});await dialog.waitFor();
   if(mobile){await dialog.getByRole('combobox',{name:'열 필터',exact:true}).click();await page.getByRole('option',{name:'상태',exact:true}).click();}
   else await dialog.locator('.ag-floating-filter[col-id="state"] .ag-floating-filter-button-button').click();
   const popup=dialog.locator('.ag-popup-child').first();await popup.getByRole('combobox').first().click();await page.getByRole('option',{name:'활성',exact:true}).click();
   await page.waitForFunction(()=>{const rows=[...document.querySelectorAll('[data-grid-id="qa-modal"] .ag-row[row-id]:not(.ag-opacity-zero)')];return rows.length===1&&rows[0].getAttribute('row-id')==='A';});
   check(`${mobile?'mobile':'desktop'} modal native filter can be selected`,await popup.isVisible()&&await dialog.isVisible());
   const geometry=await popup.evaluate(e=>{const r=e.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+20);return {inside:!!e.closest('[role="dialog"]'),hit:!!hit&&e.contains(hit),left:r.left,right:r.right,width:innerWidth};});
   check(`${mobile?'mobile':'desktop'} popup stays in dialog focus and visible hit area`,geometry.inside&&geometry.hit&&geometry.left>=0&&geometry.right<=geometry.width,geometry);
   await page.keyboard.press('Escape');await page.waitForTimeout(250);check(`${mobile?'mobile':'desktop'} Escape closes filter and retains dialog`,await dialog.isVisible()&&await dialog.locator('.ag-popup-child').count()===0);
   const focused=await page.evaluate(()=>({className:document.activeElement?.className,filterTrigger:document.activeElement?.hasAttribute('data-ssoo-grid-filter-trigger')}));
   check(`${mobile?'mobile':'desktop'} Escape restores filter trigger focus`,mobile?focused.filterTrigger:focused.className?.includes('ag-floating-filter-button-button'),focused);
   await dialog.getByRole('button',{name:'필터 초기화',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('[data-grid-id="qa-modal"] .ag-row[row-id]:not(.ag-opacity-zero)').length===2);
   await page.screenshot({path:`${runDir}/modal-${mobile?'mobile':'desktop'}.png`,fullPage:true});await dialog.getByRole('button',{name:'Close',exact:true}).click();await dialog.waitFor({state:'hidden'});
  }
  check('modal filters have no runtime errors',errors.length===0,errors);return {checks,errors};
 }catch(e){return {checks,errors,failure:e.message};}finally{page.off('pageerror',runtime);page.off('console',logger);}
}
