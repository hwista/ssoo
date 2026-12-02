async page => {
 await page.bringToFront();await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'네 건 조회',exact:true}).click();
 await page.locator('[data-ssoo-mobile-record]').first().waitFor();await page.waitForTimeout(500);
 const measure=()=>page.locator('[data-ssoo-grid-footer]').evaluate(root=>{
  const box=root.getBoundingClientRect();
  const spans=[...root.querySelectorAll('span')].filter(e=>e.checkVisibility()&&['페이지당','개'].includes(e.textContent.trim()) || e.checkVisibility()&&e.textContent.includes('/ 총')).map(e=>({text:e.textContent,height:e.getBoundingClientRect().height,line:parseFloat(getComputedStyle(e).lineHeight)}));
  const controls=[...root.querySelectorAll('button')].map(e=>{const r=e.getBoundingClientRect();return {text:e.textContent,left:r.left,right:r.right,height:r.height};});
  return {width:box.width,left:box.left,right:box.right,spans,controls};
 });
 const client=await measure();
 await page.getByRole('button',{name:'서버 모드 전환',exact:true}).click();await page.waitForTimeout(300);
 const server=await measure();
 const check=value=>value.spans.every(s=>s.height<=s.line+1)&&value.controls.every(c=>c.left>=value.left-1&&c.right<=value.right+1);
 return {checks:[{name:'mobile client page controls remain readable',pass:check(client),actual:client},{name:'mobile server page controls remain readable',pass:check(server),actual:server}]};
}
