async (page, { runDir = 'output/playwright/platform-grid-qa' } = {}) => {
  const checks = [], errors = [], screenshots = [];
  const runtime = error => errors.push({type:'runtime', message:error.message});
  const consoleMessage = message => { if (['error','warning'].includes(message.type())) errors.push({type:message.type(),message:message.text()}); };
  page.on('pageerror',runtime); page.on('console',consoleMessage);
  const record = (name, pass, actual) => checks.push({name,pass,actual});
  const geometry = () => page.locator('[data-grid-parent]').evaluate(parent => {
    const grid=parent.querySelector('[data-ssoo-data-grid]');
    const body=grid.querySelector('.ag-root-wrapper');
    const footer=grid.lastElementChild;
    const rect=element=>{ const r=element.getBoundingClientRect(); return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height}; };
    return {parent:rect(parent),grid:rect(grid),body:rect(body),footer:rect(footer),pageWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth};
  });
  const capture = async name => { const path=`${runDir}/${name}.png`;await page.screenshot({path,fullPage:true});screenshots.push(path); };
  try {
    await page.reload(); await page.getByRole('heading',{name:'공용 그리드 검증'}).waitFor();
    await page.setViewportSize({width:1440,height:1000});
    await page.getByRole('button',{name:'제한된 공간',exact:true}).click();
    await page.waitForTimeout(400);
    const desktop=await geometry();
    record('desktop constrained parent contains grid and footer',desktop.grid.bottom<=desktop.parent.bottom+1&&desktop.footer.bottom<=desktop.parent.bottom+1,desktop);
    record('desktop viewport does not overlap footer',desktop.body.bottom<=desktop.footer.top+1,desktop);
    const token=await page.locator('.ag-row[row-id="R1"] .ag-cell[col-id="name"]').evaluate(cell=>{
      const span=cell.querySelector('span'); const range=document.createRange();range.selectNodeContents(span);
      const box=cell.getBoundingClientRect();const pieces=Array.from(range.getClientRects()).map(r=>({left:r.left,right:r.right,top:r.top,bottom:r.bottom}));
      return {cell:{left:box.left,right:box.right,top:box.top,bottom:box.bottom},pieces,overflowWrap:getComputedStyle(span).overflowWrap};
    });
    record('long token text remains inside its cell',token.pieces.every(r=>r.left>=token.cell.left-1&&r.right<=token.cell.right+1&&r.top>=token.cell.top-1&&r.bottom<=token.cell.bottom+1),token);
    const pinned=await page.locator('.ag-row[row-id="R1"] .ag-grid-pinned-right-cells').evaluate(element=>{
      const chain=[];let node=element;while(node){const style=getComputedStyle(node);chain.push({tag:node.tagName,class:node.className,background:style.backgroundColor});if(node.classList.contains('ag-row'))break;node=node.parentElement;}
      return chain;
    });
    record('pinned actions have opaque paint',pinned.some(item=>item.background!=='rgba(0, 0, 0, 0)'&&item.background!=='transparent'),pinned);
    const horizontal=await page.locator('[data-ssoo-data-grid]').evaluate(grid=>{
      const candidates=Array.from(grid.querySelectorAll('*')).filter(e=>e.clientWidth>0&&e.scrollWidth>e.clientWidth+2&&['auto','scroll'].includes(getComputedStyle(e).overflowX));
      return candidates.map(e=>({class:e.className,clientWidth:e.clientWidth,scrollWidth:e.scrollWidth}));
    });
    record('wide desktop columns have horizontal scrolling',horizontal.length>0,horizontal);
    const pinBefore=await page.locator('.ag-row[row-id="R1"] .ag-grid-pinned-right-cells').boundingBox();
    await page.locator('.ag-grid-viewport').hover();await page.mouse.wheel(600,0);await page.waitForTimeout(200);
    const pinAfter=await page.locator('.ag-row[row-id="R1"] .ag-grid-pinned-right-cells').boundingBox();
    const scrollLeft=await page.locator('.ag-grid-viewport').evaluate(e=>e.scrollLeft);
    record('horizontal scroll preserves pinned business actions',scrollLeft>0&&Math.abs(pinBefore.x-pinAfter.x)<=1,{scrollLeft,pinBefore,pinAfter});
    await page.locator('.ag-header-cell[col-id="amount"] .ag-floating-filter-button-button').click();
    const filter=page.getByRole('spinbutton',{name:'필터 값',exact:true}).first();await filter.waitFor({state:'visible'});
    const popup=await filter.evaluate(input=>{const popup=input.closest('.ag-popup-child')??input;const r=popup.getBoundingClientRect();return {outsideGrid:!popup.closest('[data-ssoo-data-grid]'),left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight};});
    record('native filter popup escapes clipped grid body',popup.outsideGrid&&popup.left>=0&&popup.right<=popup.viewportWidth+1&&popup.top>=0&&popup.bottom<=popup.viewportHeight+1,popup);
    await filter.fill('35');await page.waitForFunction(()=>document.querySelectorAll('.ag-row[row-id]').length===1);await page.keyboard.press('Escape');
    record('native popup filter remains usable',await page.locator('.ag-row[row-id="R1"]').count()===1,{rowIds:await page.locator('.ag-row[row-id]').evaluateAll(es=>es.map(e=>e.getAttribute('row-id')))});
    await page.getByRole('button',{name:'필터 초기화',exact:true}).click();
    await capture('review-constrained-desktop');
    await page.setViewportSize({width:390,height:844});await page.waitForTimeout(600);
    const mobile=await geometry();
    record('mobile constrained parent contains grid and footer',mobile.grid.bottom<=mobile.parent.bottom+1&&mobile.footer.bottom<=mobile.parent.bottom+1,mobile);
    record('mobile cards viewport does not overlap footer',mobile.body.bottom<=mobile.footer.top+1,mobile);
    record('mobile page has no horizontal overflow',mobile.pageWidth<=mobile.viewportWidth+1,mobile);
    await page.getByRole('combobox',{name:'열 필터',exact:true}).click();await page.getByRole('option',{name:'금액',exact:true}).click();
    const mobileFilter=page.getByRole('spinbutton',{name:'필터 값',exact:true}).first();await mobileFilter.waitFor({state:'visible'});
    const mobilePopup=await mobileFilter.evaluate(input=>{const popup=input.closest('.ag-popup-child')??input;const r=popup.getBoundingClientRect();return {outsideGrid:!popup.closest('[data-ssoo-data-grid]'),left:r.left,right:r.right,top:r.top,bottom:r.bottom,viewportWidth:innerWidth,viewportHeight:innerHeight};});
    record('mobile native filter popup escapes clipped body',mobilePopup.outsideGrid&&mobilePopup.left>=0&&mobilePopup.right<=mobilePopup.viewportWidth+1&&mobilePopup.top>=0&&mobilePopup.bottom<=mobilePopup.viewportHeight+1,mobilePopup);
    await mobileFilter.click();await page.keyboard.press('Escape');await mobileFilter.waitFor({state:'hidden'});
    const scroll=await page.locator('[data-ssoo-data-grid]').evaluate(grid=>{
      const candidates=Array.from(grid.querySelectorAll('*')).filter(e=>e.clientHeight>0&&e.scrollHeight>e.clientHeight+2&&['auto','scroll'].includes(getComputedStyle(e).overflowY));
      return candidates.map(e=>({class:e.className,clientHeight:e.clientHeight,scrollHeight:e.scrollHeight}));
    });
    const root=page.locator('.ag-root-wrapper');await root.hover();await page.mouse.wheel(0,6000);await page.waitForTimeout(500);
    const end=await page.locator('[data-row-id="R10"][data-ssoo-mobile-record]').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom};}));
    record('mobile scroll reaches final page record',end.some(r=>r.top<mobile.body.bottom&&r.bottom>mobile.body.top),{scroll,end,viewport:mobile.body});
    await capture('review-constrained-mobile');
    record('no runtime warnings or errors',errors.length===0,errors);
    return {checks,errors,screenshots,scope:'shared fixture only; no app route usability claim'};
  } catch(error) {return {checks,errors,screenshots,failure:error.message};}
  finally {page.off('pageerror',runtime);page.off('console',consoleMessage);}
}
