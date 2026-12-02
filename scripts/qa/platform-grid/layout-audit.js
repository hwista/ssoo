/* Read-only layout evidence. Findings require visual/task review, not just numeric PASS. */
async (page, { id, width, runDir }) => {
  const capture = async () => page.evaluate(() => {
    const visible = e => e.checkVisibility({ checkOpacity: true }) && e.getBoundingClientRect().width > 0 && !e.closest('[aria-hidden="true"]');
    const rect = e => { const r = e.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height, bottom:r.bottom, right:r.right }; };
    const scroller = e => { const s = getComputedStyle(e); return { tag:e.tagName, class:e.className, rect:rect(e), top:e.scrollTop, client:e.clientHeight, total:e.scrollHeight, overflow:s.overflowY, overscroll:s.overscrollBehaviorY, shrink:s.flexShrink }; };
    const ancestors = e => { const out=[]; for(let p=e.parentElement;p;p=p.parentElement) if(p.scrollHeight > p.clientHeight + 1 || ['auto','scroll'].includes(getComputedStyle(p).overflowY)) out.push(scroller(p)); return out; };
    const controls = e => [...e.querySelectorAll('button,a,[role="combobox"],input,select')].filter(visible).map(c => ({label:(c.getAttribute('aria-label') || c.textContent || c.getAttribute('placeholder') || '').trim().slice(0,80), ...rect(c)}));
    const grids = [...document.querySelectorAll('[data-ssoo-data-grid]')].filter(visible).map(root => {
      const tools=root.querySelector('[data-ssoo-grid-tools]');
      const rows=[...root.querySelectorAll('.ag-row[row-id]:not(.ag-full-width-row),[data-ssoo-mobile-record]')].filter(visible);
      const footer=root.querySelector('[data-ssoo-grid-footer]');
      return { id:root.dataset.gridId, mode:root.dataset.gridHeightMode, rect:rect(root), ancestors:ancestors(root), tools:tools?{rect:rect(tools),controls:controls(tools)}:null,
        headers:[...root.querySelectorAll('.ag-header-cell[col-id]')].filter(visible).map(c=>({id:c.getAttribute('col-id'),text:c.textContent.trim(),...rect(c)})),
        rows:rows.slice(0,5).map(row=>({id:row.getAttribute('row-id')||row.dataset.rowId,card:row.hasAttribute('data-ssoo-mobile-record'),rect:rect(row),text:row.textContent.trim().slice(0,240),controls:controls(row)})),
        scrolls:[...root.querySelectorAll('*')].filter(e=>visible(e)&&e.scrollHeight>e.clientHeight+2&&['auto','scroll'].includes(getComputedStyle(e).overflowY)).map(scroller),
        footer:footer?rect(footer):null };
    });
    return { viewport:{width:innerWidth,height:innerHeight},page:{width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,top:scrollY},
      headings:[...document.querySelectorAll('h1,h2,h3')].filter(visible).map(e=>({text:e.textContent,...rect(e)})),grids,
      tables:[...document.querySelectorAll('table')].filter(visible).map(t=>({rect:rect(t),ancestors:ancestors(t),headers:[...t.querySelectorAll('thead th')].map(e=>e.textContent.trim()),rows:[...t.querySelectorAll('tbody tr')].slice(0,3).map(e=>({rect:rect(e),text:e.textContent.trim().slice(0,200)}))})) };
  });
  // Preserve the initial position separately. Explicitly reset scroll only for first-screen evidence.
  const initial=await capture();
  await page.evaluate(()=>{window.scrollTo(0,0);for(const e of document.querySelectorAll('*'))if(e.scrollTop&&e.checkVisibility())e.scrollTop=0;});
  await page.waitForTimeout(250);
  const first=await capture();
  const prefix=runDir+'/'+id+'-'+width+'-layout';
  await page.screenshot({path:prefix+'-first.png',fullPage:false,animations:'disabled'});
  const motions=[];
  const grids=page.locator('[data-ssoo-data-grid]').filter({visible:true});
  for(let index=0;index<await grids.count();index++) {
    const root=grids.nth(index);
    await root.scrollIntoViewIfNeeded();
    await page.waitForTimeout(150);
    const before=await capture();
    const b=await root.boundingBox();
    if(!b||b.width<20||b.height<30)continue;
    const point={x:Math.min(width-15,b.x+b.width/2),y:Math.max(125,Math.min((width<768?844:1000)-70,b.y+b.height*.65))};
    await page.mouse.move(point.x,point.y);
    for(let n=0;n<3;n++){await page.mouse.wheel(0,700);await page.waitForTimeout(120);}
    const after=await capture();
    await page.screenshot({path:prefix+'-wheel-'+index+'.png',fullPage:false,animations:'disabled'});
    motions.push({grid:index,point,before,after});
    await page.evaluate(()=>{window.scrollTo(0,0);for(const e of document.querySelectorAll('*'))if(e.scrollTop&&e.checkVisibility())e.scrollTop=0;});
  }
  const filterToggle=page.getByRole('button',{name:/^검색 조건 (펼치기|접기)$/}).filter({visible:true}).first();
  let filterCycle=null;
  if(await filterToggle.count()) {
    const before=await capture(); const label=await filterToggle.innerText();
    await filterToggle.click();await page.waitForTimeout(250);const toggled=await capture();
    await page.screenshot({path:prefix+'-filter.png',fullPage:false,animations:'disabled'});
    await page.getByRole('button',{name:/^검색 조건 (펼치기|접기)$/}).filter({visible:true}).first().click();
    await page.waitForTimeout(250);filterCycle={label,before,toggled,restored:await capture()};
  }
  await page.evaluate(()=>{window.scrollTo(0,0);for(const e of document.querySelectorAll('*'))if(e.scrollTop&&e.checkVisibility())e.scrollTop=0;});
  await page.waitForTimeout(200);
  return {initial,first,motions,filterCycle,final:await capture(),firstScreenshot:prefix+'-first.png'};
}
