async page => {
  await page.bringToFront();
  await page.setViewportSize({width:1440,height:1000});
  await page.evaluate(()=>{
    const ownerUserId=String(JSON.parse(localStorage.getItem('ssoo-auth')).state.user.userId), now=new Date().toISOString();
    const tabs=[{id:'HOME',menuCode:'HOME',menuId:'home',title:'홈',path:'/home',closable:false},{id:'qa-codes',menuCode:'qa-codes',menuId:'qa-codes',title:'QA 코드',path:'/admin/code?codeGroup=PROJECT_MEMBER_ROLE',closable:true},{id:'qa-menu',menuCode:'qa-menu',menuId:'qa-menu',title:'QA 메뉴',path:'/admin/menu',closable:true}].map(t=>({...t,openedAt:now,lastActiveAt:now}));
    sessionStorage.setItem('ssoo-tabs',JSON.stringify({state:{ownerUserId,tabs,activeTabId:'qa-codes'},version:0}));
  });
  await page.goto('http://localhost:3002/',{waitUntil:'load'});await page.waitForLoadState('networkidle');await page.waitForTimeout(300);
  const measure=()=>page.evaluate(()=>[...document.querySelectorAll('[data-grid-id="pms.admin.codes"] .ag-row[row-id]:not(.ag-opacity-zero)')].filter(r=>r.checkVisibility({checkOpacity:true})).map(row=>({id:row.getAttribute('row-id'),height:row.getBoundingClientRect().height,cells:[...row.querySelectorAll('.ag-cell')].map(cell=>{const parent=cell.getBoundingClientRect(),content=cell.querySelector('[data-ssoo-grid-cell-content]');const range=document.createRange();range.selectNodeContents(cell.querySelector('.ag-cell-value')||cell);const inner=content?.getBoundingClientRect()||range.getBoundingClientRect();return {text:cell.textContent.trim(),top:inner.y-parent.y,bottom:parent.bottom-inner.bottom,expected:cell.closest('[data-ssoo-data-grid]').dataset.gridDensity==='comfortable'?8:4,hasContent:inner.height>0}})})));
  const before=await measure();
  await page.getByRole('tab',{name:'QA 메뉴',exact:true}).click();await page.waitForLoadState('networkidle');await page.waitForTimeout(300);
  const menuVisible=await page.getByRole('heading',{name:'메뉴 관리',exact:true}).count();
  await page.getByRole('tab',{name:'QA 코드',exact:true}).click();await page.waitForTimeout(500);
  const after=await measure();
  await page.screenshot({path:'output/playwright/platform-grid-standard-20261113/pms/final/mdi-codes-return-1440.png',fullPage:true});
  return {before,after,menuVisible,assertions:[{name:'rows remain after inactive MDI return',pass:before.length>0&&JSON.stringify(before.map(r=>r.id))===JSON.stringify(after.map(r=>r.id))},{name:'content density clearance survives MDI return',pass:after.length>0&&after.every(r=>r.cells.filter(c=>c.hasContent).every(c=>c.top>=c.expected-1&&c.bottom>=c.expected-1))}]};
}
