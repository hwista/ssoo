async (page, {runDir='output/playwright/platform-grid-qa'}={}) => {
 const checks=[], errors=[];
 const error=e=>errors.push(e.message??e.text());
 const consoleError=e=>{if(['error','warning'].includes(e.type()))error(e);};
 page.on('pageerror',error);page.on('console',consoleError);
 const record=(name,pass,actual)=>{checks.push({name,pass,actual});if(!pass)throw Error(name);};
 const click=name=>page.getByRole('button',{name,exact:true}).click();
 const settle=()=>page.waitForTimeout(350);
 const size=()=>page.locator('[data-ssoo-data-grid]').evaluate(grid=>({height:grid.getBoundingClientRect().height,body:grid.querySelector('.ag-root-wrapper').getBoundingClientRect().height}));
 const width=()=>page.locator('.ag-header-cell[role="columnheader"][col-id="name"]').evaluate(e=>e.getBoundingClientRect().width);
 const select=async(name,value)=>{await page.getByRole('combobox',{name,exact:true}).click();await page.getByRole('option',{name:value,exact:true}).click();await settle();};
 try {
  await page.reload();await page.getByRole('heading',{name:'공용 그리드 검증'}).waitFor();await page.setViewportSize({width:1920,height:1080});await settle();
  const gap=await page.locator('.ag-header').evaluate(e=>{const cols=[...e.querySelectorAll('[role="columnheader"][col-id]')].map(x=>({id:x.getAttribute('col-id'),r:x.getBoundingClientRect()}));return cols.find(x=>x.id==='actions').r.left-Math.max(...cols.filter(x=>x.id!=='actions').map(x=>x.r.right));});
  record('wide grid fills unused column space',Math.abs(gap)<=2,{gap});
  const compact=await page.locator('.ag-row[row-id="R2"]').evaluate(e=>e.getBoundingClientRect().height);
  await select('행 간격','여유 있게');const comfortable=await page.locator('.ag-row[row-id="R2"]').evaluate(e=>e.getBoundingClientRect().height);
  record('density visibly changes row height',comfortable>compact,{compact,comfortable});
  const alignment=await page.locator('.ag-row[row-id="R2"] .ag-cell[col-id="amount"]').evaluate(cell=>{const text=document.createRange();text.selectNodeContents(cell);const r=text.getBoundingClientRect(),c=cell.getBoundingClientRect();return {offset:Math.abs((r.top+r.bottom-c.top-c.bottom)/2),align:getComputedStyle(cell).textAlign};});
  record('numeric value centers vertically with business actions and stays right aligned',alignment.offset<2&&alignment.align==='right',alignment);
  await click('열 설정');const dialog=page.getByRole('dialog');await dialog.getByRole('spinbutton',{name:'대상 너비',exact:true}).fill('310');await dialog.getByRole('textbox',{name:'보기 이름',exact:true}).fill('너비와 간격');await dialog.getByRole('button',{name:'보기 저장',exact:true}).click();await dialog.getByRole('button',{name:'닫기',exact:true}).click();
  await page.reload();await page.getByRole('heading',{name:'공용 그리드 검증'}).waitFor();await settle();
  record('saved manual width and density survive reload',Math.abs(await width()-310)<2&&await page.locator('[data-grid-density="comfortable"]').count()===1,{width:await width()});
  await page.setViewportSize({width:1280,height:900});await settle();record('manual width survives viewport resize',Math.abs(await width()-310)<2,{width:await width()});
  await select('목록 보기','기본 보기');const narrow=await width();await page.setViewportSize({width:1920,height:1080});await settle();const wide=await width();
  record('default view restores responsive column width',wide>narrow+300,{narrow,wide});
  await page.setViewportSize({width:1280,height:900});await settle();await click('내용 맞춤');await settle();const content=await width();await page.setViewportSize({width:1920,height:1080});await settle();record('content fit preserves measured width across viewport sizes',Math.abs(await width()-content)<2,{content,width:await width()});
  await click('화면 맞춤');await settle();record('viewport fit redistributes available width',await width()>content,{content,width:await width()});
  const numericWidth=await page.locator('.ag-header-cell[role="columnheader"][col-id="amount"]').evaluate(e=>e.getBoundingClientRect().width);record('viewport fit keeps numeric column at its intended width',numericWidth===200,{numericWidth});
  await click('한 건 조회');await settle();const one=await size();record('one row does not reserve a full page of blank space',one.body<180,one);
  await click('네 건 조회');await settle();const four=await size();record('body grows with actual rows',four.body>one.body&&four.body<350,{one,four});
  await click('빈 목록 조회');await settle();record('empty state stays visible and compact',await page.getByText('조회된 데이터가 없습니다',{exact:true}).isVisible()&&(await size()).body<200,await size());
  await click('네 건 조회');await click('자료형 검증 전환');await settle();
  await page.locator('.ag-header-cell[role="columnheader"][col-id="date"] .ag-header-cell-text').click();await settle();
  const datedOrder=await page.locator('.ag-row[row-id]:not(.ag-opacity-zero)').evaluateAll(es=>es.sort((a,b)=>Number(a.getAttribute('row-index'))-Number(b.getAttribute('row-index'))).map(e=>e.getAttribute('row-id')));record('timestamp sorting retains time and offset',datedOrder.indexOf('R2')<datedOrder.indexOf('R1')&&datedOrder.indexOf('R2')>=0,{datedOrder});
  await page.locator('.ag-floating-filter[col-id="status"] .ag-floating-filter-button-button').click();await settle();
  const popup=page.locator('.ag-popup-child');await popup.getByRole('combobox').first().click();await page.getByRole('option',{name:'활성',exact:true}).click();await page.waitForFunction(()=>document.querySelectorAll('.ag-row[row-id]').length===2);await page.keyboard.press('Escape');
  const ids=await page.locator('.ag-row[row-id]').evaluateAll(es=>es.map(e=>e.getAttribute('row-id')));
  record('enum filter distinguishes active from inactive',ids.length===2&&ids.includes('R1')&&ids.includes('R3'),ids);
  await click('필터 초기화');await page.screenshot({path:`${runDir}/typed-desktop.png`,fullPage:true});
  await page.setViewportSize({width:390,height:844});await page.locator('[data-ssoo-mobile-record]').first().waitFor();
  await page.waitForFunction(()=>{const body=document.querySelector('.ag-root-wrapper');const card=document.querySelector('.ag-row[row-index="0"] [data-ssoo-mobile-record]');return body&&card&&body.getBoundingClientRect().height>=Math.min(560,card.getBoundingClientRect().height);});
  const mobile=await page.locator('[data-ssoo-data-grid]').evaluate(grid=>({body:grid.querySelector('.ag-root-wrapper').getBoundingClientRect().height,card:grid.querySelector('.ag-row[row-index="0"] [data-ssoo-mobile-record]').getBoundingClientRect().height,scrollTop:grid.querySelector('.ag-grid-viewport').scrollTop}));
  record('mobile first card fits without internal scrolling',mobile.body>=mobile.card&&mobile.scrollTop===0,mobile);
  const firstCard=page.locator('.ag-row[row-index="0"] [data-ssoo-mobile-record]');await firstCard.getByRole('button',{name:'편집',exact:true}).scrollIntoViewIfNeeded();
  record('outer scrolling reveals primary action without scrolling the grid',await page.locator('.ag-grid-viewport').evaluate(e=>e.scrollTop)===0&&await firstCard.getByRole('button',{name:'편집',exact:true}).isVisible());
  await page.screenshot({path:`${runDir}/first-mobile-card.png`,fullPage:true});
  record('no runtime or console errors',errors.length===0,errors);
  return {checks,errors};
 }catch(e){return {checks,errors,failure:e.message};}
 finally {page.off('pageerror',error);page.off('console',consoleError);}
}
