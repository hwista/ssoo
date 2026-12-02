async page => {
 const checks=[],errors=[]; page.on('pageerror',e=>errors.push(e.message));
 for (const width of [1440,390]) {
  await page.setViewportSize({width,height:width===1440?1000:844}); await page.reload();
  await page.locator('[data-mode="short"] .ag-grid-viewport').waitFor({state:'attached'});
  await page.waitForTimeout(700);
  for (const mode of ['content','bounded','fill','short']) {
   const section=page.locator(`[data-mode="${mode}"]`);
   await section.evaluate(el=>{const parent=document.querySelector('[data-scroll-parent]');parent.scrollTop=el.offsetTop-80;});
   await page.waitForTimeout(400);
   const measure=()=>section.evaluate(el=>{const v=el.querySelector('.ag-grid-viewport'),g=el.querySelector('[data-ssoo-data-grid]');return {height:g.getBoundingClientRect().height,parent:document.querySelector('[data-scroll-parent]').scrollTop,scroll:v.scrollTop,max:v.scrollHeight-v.clientHeight,boundary:getComputedStyle(v).overscrollBehaviorY};});
   const before=await measure();
   const v=section.locator('.ag-grid-viewport'); const box=await v.boundingBox();
   await page.mouse.move(box.x+box.width/2,Math.min(box.y+100,(await page.viewportSize()).height-80));
   for(let i=0;i<4;i++){await page.mouse.wheel(0,2000);await page.waitForTimeout(200);}
   const after=await measure();
   checks.push({width,mode,before,after,pass:Math.abs(before.height-after.height)<2&&(mode==='short'?after.parent>before.parent:before.max>0&&after.scroll>0&&Math.abs(after.parent-before.parent)<2&&after.boundary==='contain')});
  }
 }
 return {checks,errors};
}
