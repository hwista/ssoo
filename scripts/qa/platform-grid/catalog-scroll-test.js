async (initial, {runDir}) => {
 const page=await initial.context().newPage(), checks=[],events=[];
 await page.bringToFront();
 page.on('pageerror',e=>events.push({kind:'runtime',message:e.message}));
 page.on('console',e=>{if(e.type()==='error')events.push({kind:'console',message:e.text()});});
 page.on('response',r=>{if(r.status()>=400)events.push({kind:'http',status:r.status(),url:r.url().split('?')[0]});});
 try {
  for(const [width,height] of [[1440,1000],[1024,768],[390,844]]) {
   await page.setViewportSize({width,height});await page.goto('http://localhost:3000/roles?tab=catalog');
   await page.locator('[data-grid-id^="admin.roles.catalog."]').first().waitFor();await page.waitForLoadState('networkidle');
   const grids=page.locator('[data-ssoo-data-grid]').filter({visible:true});
   for(let i=0;i<await grids.count();i++) {
    const grid=grids.nth(i), viewport=grid.locator('.ag-grid-viewport');
    await viewport.scrollIntoViewIfNeeded();await page.waitForTimeout(300);
    const measure=()=>grid.evaluate(g=>{const v=g.querySelector('.ag-grid-viewport');const parents=[];for(let p=g.parentElement;p;p=p.parentElement)parents.push(p.scrollTop);return{id:g.dataset.gridId,height:g.getBoundingClientRect().height,parent:parents,scroll:v.scrollTop,max:v.scrollHeight-v.clientHeight,boundary:getComputedStyle(v).overscrollBehaviorY};});
    const before=await measure();
    if(before.max<2){checks.push({width,...before,case:'short table',pass:before.boundary==='auto'});continue;}
    // Auto-height rows are measured as they enter the viewport. Reaching the
    // previous scrollHeight is not proof that the final row is at the boundary.
    let atEnd=before, previousMax=-1, settled=false;
    for(let attempt=0;attempt<12;attempt++) {
     await viewport.evaluate(v=>v.scrollTop=v.scrollHeight);await page.waitForTimeout(200);
     atEnd=await measure();
     if(Math.abs(atEnd.scroll-atEnd.max)<2&&Math.abs(atEnd.max-previousMax)<2){settled=true;break;}
     previousMax=atEnd.max;
    }
    const box=await viewport.boundingBox();
    await page.mouse.move(box.x+box.width/2,Math.max(150,Math.min(height-80,box.y+box.height/2)));
    await page.mouse.wheel(0,1200);await page.waitForTimeout(350);
    const after=await measure();
    checks.push({width,before,atEnd,after,settled,case:'internal boundary',pass:settled&&Math.abs(after.scroll-after.max)<2&&after.boundary==='contain'&&Math.abs(before.height-after.height)<2&&JSON.stringify(before.parent)===JSON.stringify(atEnd.parent)&&JSON.stringify(atEnd.parent)===JSON.stringify(after.parent)});
    await page.screenshot({path:`${runDir}/catalog-${width}-${i}-end.png`});
   }
  }
  return {checks,events};
 } finally {await page.close();}
}
