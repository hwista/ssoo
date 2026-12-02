async (page,{runDir='output/playwright/platform-grid-standard-20261113'}={})=>{
 const checks=[],errors=[]; const listener=e=>errors.push(e.message??e.text());const logger=e=>{if(e.type()==='error')listener(e);};
 page.on('pageerror',listener);page.on('console',logger);
 const check=(name,pass,actual)=>{checks.push({name,pass,actual});if(!pass)throw Error(name);};
 try{
  await page.bringToFront();
  await page.route('**/__live.js',r=>r.fulfill({path:runDir+'/live-context-fixture.js',contentType:'application/javascript'}));
  await page.route('**/__live.css',r=>r.fulfill({path:runDir+'/fixture.css',contentType:'text/css'}));
  await page.route('**/__live',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/__live.css"></head><body><div id="root"></div><script src="/__live.js"></script></body></html>'}));
  for(const width of [390,1440]){
   await page.setViewportSize({width,height:1000});await page.goto('http://localhost:3000/__live');await page.getByRole('heading',{name:'동적 권한과 빈 표 검증'}).waitFor();await page.waitForTimeout(600);
   const action=page.getByRole('button',{name:'대상 수정',exact:true});
   check(width+':initial permission disabled',await action.isDisabled());
   if(width===1440)check('domain action column can opt out of action pinning',await page.locator('.ag-grid-pinned-right-cells .ag-header-cell[col-id="action"]').count()===0&&await page.locator('.ag-grid-pinned-right-cells .ag-header-cell[col-id="actions"]').count()===1);
   if(width===390)await page.getByText('상세 정보',{exact:true}).click();
   await page.getByRole('button',{name:'권한 전환',exact:true}).click();await page.waitForTimeout(400);
   check(width+':permission grant updates existing row',await action.isEnabled());await action.click();check(width+':original handler',await page.locator('[data-action]').textContent()==='처리:0');
   await page.getByRole('button',{name:'처리 갱신',exact:true}).click();await action.click();check(width+':latest owner callback',await page.locator('[data-action]').textContent()==='처리:1');
   if(width===390)check('expanded mobile row survives context updates',await page.locator('[data-ssoo-mobile-record] details').evaluate(e=>e.open));
   await page.getByRole('button',{name:'권한 전환',exact:true}).click();check(width+':permission revoke updates existing row',await action.isDisabled());
   check(width+':outside draft preserved',await page.getByRole('textbox',{name:'외부 입력 유지'}).inputValue()==='초안');
   const wrapper=page.locator('[data-empty-table]').locator('..');await wrapper.scrollIntoViewIfNeeded();
   for(const edge of ['start','end']){
    await wrapper.evaluate((e,edge)=>e.scrollLeft=edge==='end'?e.scrollWidth:0,edge);await page.waitForTimeout(100);
    const bounds=await wrapper.evaluate(e=>{const b=e.getBoundingClientRect(),c=e.querySelector('[data-ssoo-table-empty]').getBoundingClientRect();return {viewport:{left:b.left,right:b.right,width:b.width},message:{left:c.left,right:c.right,width:c.width},scrollLeft:e.scrollLeft,overflow:e.scrollWidth>e.clientWidth};});
    check(width+':empty state visible at '+edge,bounds.overflow&&bounds.message.left>=bounds.viewport.left&&bounds.message.right<=bounds.viewport.right+1,bounds);
    await wrapper.screenshot({path:runDir+'/empty-table-'+width+'-'+edge+'.png',animations:'disabled'});
   }
   await page.getByRole('button',{name:'청구계획 추가',exact:true}).click();check(width+':empty action reachable after scroll',await page.locator('[data-action]').textContent()==='빈 표 작업');
   await page.screenshot({path:runDir+'/live-context-'+width+'.png',animations:'disabled'});
  }
  check('no related runtime or console errors',errors.length===0,errors);return {checks,errors};
 }catch(e){return {checks,errors,failure:e.message};}finally{page.off('pageerror',listener);page.off('console',logger);}
}
