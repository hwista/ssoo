/* Read-only Admin visual measurements. Business mutations are not invoked.
 * cases: admin-browser-cases.json; fixtures must be installed separately on a dedicated page. */
async (page, { cases, width = 1440, runDir = 'output/playwright/platform-grid-standard-20261113/shared-final-admin', readResponseFixture = false }) => {
 const measure=async page => {
 await page.waitForLoadState('networkidle');
 const result = await page.locator('[data-ssoo-data-grid]').filter({visible:true}).evaluateAll(roots=>roots.filter(root=>{let n=root;while(n){const s=getComputedStyle(n);if(s.opacity==="0"||n.getAttribute("aria-hidden")==="true")return false;n=n.parentElement;}return true;}).map(root=>{
  const rect=e=>{if(!e)return null; const r=e.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};};
  const visible=e=>e.checkVisibility({checkOpacity:true})&&e.getBoundingClientRect().width>0;
  const style=e=>{const s=getComputedStyle(e);return {padding:[s.paddingTop,s.paddingRight,s.paddingBottom,s.paddingLeft],margin:[s.marginTop,s.marginRight,s.marginBottom,s.marginLeft],gap:s.gap,font:s.fontSize,line:s.lineHeight,align:s.textAlign,display:s.display,items:s.alignItems,justify:s.justifyContent};};
  const controls=e=>[...e.querySelectorAll('button,a,[role=combobox]')].filter(visible).map(c=>({label:c.textContent?.trim().slice(0,70),disabled:c.disabled===true,ariaDisabled:c.getAttribute('aria-disabled'),title:c.getAttribute('title'),rect:rect(c),...style(c)}));
  const tools=root.querySelector('[data-ssoo-grid-tools]');
  const header=[...root.querySelectorAll('.ag-header-cell[col-id]')].filter(visible).map(e=>({id:e.getAttribute('col-id'),rect:rect(e),label:rect(e.querySelector('.ag-header-cell-text')),...style(e)}));
  const rows=[...root.querySelectorAll('.ag-row[row-id]:not(.ag-opacity-zero):not(.ag-full-width-row)')].filter(visible).slice(0,8).map(row=>({id:row.getAttribute('row-id'),rect:rect(row),cells:[...row.querySelectorAll('.ag-cell')].map(e=>({id:e.getAttribute('col-id'),rect:rect(e),...style(e),text:e.textContent?.slice(0,90),wrapper:rect(e.querySelector('.ag-cell-wrapper')),content:rect(e.querySelector('.ag-cell-value > div')),contentStyle:e.querySelector('.ag-cell-value > div')?style(e.querySelector('.ag-cell-value > div')):null,controls:controls(e)}))}));
  const cards=[...root.querySelectorAll('[data-ssoo-mobile-record]')].filter(visible).slice(0,2).map(e=>({rect:rect(e),...style(e),fields:[...e.querySelectorAll('dd')].map(d=>({rect:rect(d),...style(d),text:d.textContent?.slice(0,50),controls:controls(d)}))}));
  return {id:root.dataset.gridId,density:root.dataset.gridDensity,mode:root.dataset.gridHeightMode,rect:rect(root),tools:tools?{rect:rect(tools),...style(tools),controls:controls(tools)}:null,headers:header,rows,cards,body:[...root.querySelectorAll('.ag-grid-viewport,.ag-body-viewport,.ag-grid-scrollable-area')].map(e=>({class:e.className,rect:rect(e),clientHeight:e.clientHeight,scrollHeight:e.scrollHeight})),parents:[root.parentElement,root.parentElement?.parentElement].filter(Boolean).map(e=>({tag:e.tagName,class:e.className,...style(e)}))};
 }));
 return result;
}
;
 const results=[];let current,phase='navigation';const events=[];
 const onConsole=m=>{if(m.type()==='error')events.push({id:current,kind:'console',message:m.text()});};
 const onError=e=>events.push({id:current,kind:'runtime',message:e.message});
 const onResponse=r=>{if(r.status()>=400)events.push({id:current,kind:'http',status:r.status(),url:r.url().split('?')[0]});};
 const onFailed=r=>events.push({id:current,kind:'request',phase,at:new Date().toISOString(),reason:r.failure()?.errorText,url:r.url().split('?')[0],prefetch:r.headers()['next-router-prefetch']==='1'||r.headers()['purpose']==='prefetch'});
 page.on('console',onConsole);page.on('pageerror',onError);page.on('response',onResponse);page.on('requestfailed',onFailed);
 page.setDefaultTimeout(10000);page.setDefaultNavigationTimeout(30000);
 const button=name=>page.getByRole('button',{name,exact:true}).filter({visible:true}).first();
 try {
 await page.setViewportSize({width,height:width===390?844:1000});
 for(const c of cases){current=c.id;phase='navigation';const r={id:c.id,route:c.route,width,kind:c.kind??'grid'};results.push(r);
 try{
  // Browser-local QA tabs only; keep this fresh audit under the normal tab limit.
  while(await page.locator('.group[draggable] > [role="tab"]').count()>5){const tab=page.locator('.group[draggable] > [role="tab"][aria-selected="false"]').first();const group=tab.locator('..');await group.hover();await group.locator('button:not([role="tab"])').click();}
  await page.goto('http://localhost:'+c.port+c.route,{waitUntil:'load'});
 await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();await page.waitForLoadState('networkidle',{timeout:20000});
 if(c.reveal){const b=page.getByRole('button',{name:new RegExp('^'+c.reveal)}).filter({visible:true}).first();await b.click();}
 if(c.id==='admin-email-records')await button('전체 전송 기록').click();
 if(c.id==='admin-ai-sources')await button('색인 대상').click();
 if(c.id==='admin-registration'){const status=page.getByLabel(/^가입 처리 상태/).filter({visible:true}).first();if(await status.count())await status.selectOption('');}
 if(c.id==='admin-roles'){const s=page.locator('summary').filter({hasText:'변경 영향:'}).first();if(await s.count()&&!await s.evaluate(n=>n.parentElement.open))await s.click();const select=page.locator('select').filter({visible:true}).first();if(await select.count()&&!await select.inputValue()){const opts=await select.locator('option').evaluateAll(ns=>ns.map(n=>n.value).filter(Boolean));if(opts.length)await select.selectOption(opts[0]);}}
 if(c.id==='admin-diagnosis'){const d=page.locator('details').filter({has:page.locator('#admin-access-user-lookup-input')}).first();if(!await d.evaluate(n=>n.open))await d.locator('summary').click();await d.getByRole('button').filter({visible:true}).first().click();const s=page.locator('summary').filter({hasText:'세부 자료 권한 조회'}).first();if(await s.count()&&!await s.evaluate(n=>n.parentElement.open))await s.click();if(await button('조회').count())await button('조회').click();}
 await page.waitForLoadState('networkidle',{timeout:20000});await page.waitForTimeout(450);
 if(readResponseFixture){const expand=page.getByRole('button',{name:'검색 조건 펼치기',exact:true}).filter({visible:true}).first();if(await expand.count())await expand.click();const statusSelect=page.locator('select').filter({has:page.locator('option[value=all]')}).filter({visible:true}).first();if(await statusSelect.count())await statusSelect.selectOption('all');await page.waitForTimeout(400);if(width===390){const collapse=page.getByRole('button',{name:'검색 조건 접기',exact:true}).filter({visible:true}).first();if(await collapse.count())await collapse.click();await page.waitForTimeout(400);}}
 phase='inspection';r.grids=await measure(page);r.readResponseFixture=readResponseFixture;
 r.checks=[];const check=(name,pass,actual)=>r.checks.push({name,pass,actual});
 for(const g of r.grids){check(g.id+':toolbar inset12/8',g.tools.padding.join(',')==='8px,12px,8px,12px',g.tools.padding);check(g.id+':toolbar consistent36',g.tools.controls.every(c=>c.rect.height===36),g.tools.controls.map(c=>({label:c.label,height:c.rect.height})));for(const row of g.rows)for(const cell of row.cells){if(cell.content&&cell.content.height>0)check(g.id+':'+cell.id+':actual vertical clearance',cell.content.y-cell.rect.y>=(g.density==='comfortable'?8:4)-1&&cell.rect.bottom-cell.content.bottom>=(g.density==='comfortable'?8:4)-1,{cell:cell.rect,content:cell.content,density:g.density});for(const control of cell.controls)check(g.id+':'+cell.id+':'+control.label+' fits cell',control.rect.x>=cell.rect.x-1&&control.rect.right<=cell.rect.right+1&&control.rect.y>=cell.rect.y-1&&control.rect.bottom<=cell.rect.bottom+1,{cell:cell.rect,control:control.rect});}for(const card of g.cards)for(const field of card.fields)for(const control of field.controls)check(g.id+':mobile '+control.label+' target',control.rect.height>=40&&control.rect.right<=card.rect.right+1,control.rect);}
 const usable={'admin-users':'정보 수정','admin-users-source':'정보 수정','admin-accounts':'계정 상태·복구','admin-organizations':'정보 수정','admin-memberships':'소속 변경','admin-grants':'회수','admin-applications':'BMS 이용권 보기','admin-history':'변경 상세','admin-codes':'수정','admin-codes-source':'참조·이력','admin-ai-jobs':'작업 상세','admin-email-recent':'메일 상세·재시도','admin-email-records':'메일 상세·재시도','admin-registration':'상세·처리'};if(usable[c.id]&&r.grids.length){const controls=r.grids.flatMap(g=>g.rows.flatMap(row=>row.cells.flatMap(cell=>cell.controls)).concat(g.cards.flatMap(card=>card.fields.flatMap(field=>field.controls)))).filter(control=>control.label===usable[c.id]);check('settled primary action enabled',controls.length>0&&controls.some(control=>!control.disabled&&control.ariaDisabled!=='true'),{label:usable[c.id],controls:controls.map(control=>({label:control.label,disabled:control.disabled,ariaDisabled:control.ariaDisabled}))});}
 const activeExceptionsEmpty=c.id==='admin-exceptions'&&r.grids.length===0&&await page.getByText('예외 기록이 없습니다.',{exact:true}).isVisible()&&!await page.getByRole('checkbox',{name:'비활성 포함',exact:true}).isChecked();
 if(activeExceptionsEmpty){r.emptyReason='No current permission exceptions; historical records are checked separately';check('current exceptions empty state',true,r.emptyReason);}
 if(c.expected&&c.id!=='admin-diagnosis'&&!activeExceptionsEmpty)check('expected grid owner',c.expected.every(id=>r.grids.some(g=>g.id.startsWith(id))),r.grids.map(g=>g.id));if(c.id==='admin-diagnosis')check('diagnosis result present',await page.getByText('기능 권한 예외',{exact:true}).isVisible());
 r.tables=await page.locator('table').filter({visible:true}).evaluateAll(ns=>ns.map(t=>({headers:[...t.querySelectorAll('th')].slice(0,15).map(e=>({text:e.textContent?.trim().slice(0,60),padding:getComputedStyle(e).padding,align:getComputedStyle(e).textAlign})),cells:[...t.querySelectorAll('td')].slice(0,15).map(e=>({text:e.textContent?.trim().slice(0,60),padding:getComputedStyle(e).padding,align:getComputedStyle(e).textAlign,height:e.getBoundingClientRect().height})),width:t.getBoundingClientRect().width})));
 r.url=page.url();r.headings=await page.getByRole('heading').filter({visible:true}).allTextContents();r.body=(await page.locator('body').innerText()).slice(-3500);
 if(r.grids.length)await page.locator('[data-ssoo-data-grid]').filter({visible:true}).last().scrollIntoViewIfNeeded();
 r.screenshot=runDir+'/'+c.id+(readResponseFixture?'-fixture':'')+'-'+width+'.png';await page.screenshot({path:r.screenshot,fullPage:true});
 r.status=r.checks.some(check=>!check.pass)?'failed':r.grids.length?'measured':r.tables.length?'retained-table-measured':'no-visible-grid';
 }catch(e){r.status='blocked';r.error=e.message;}
 }
 return {results,events};
 }finally{page.off('console',onConsole);page.off('pageerror',onError);page.off('response',onResponse);page.off('requestfailed',onFailed);}
}
