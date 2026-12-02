async (page,{runDir='output/playwright/platform-grid-qa'}={})=>{
 const checks=[],errors=[];const runtime=e=>errors.push(e.message);const logger=e=>{if(['error','warning'].includes(e.type()))errors.push(e.text());};page.on('pageerror',runtime);page.on('console',logger);
 const check=(name,pass,actual)=>{checks.push({name,pass,actual});if(!pass)throw Error(name);};
 try{
  await page.reload();await page.setViewportSize({width:1920,height:1080});await page.getByRole('button',{name:'기본 텍스트 검증',exact:true}).click();await page.getByRole('button',{name:'자료형 검증 전환',exact:true}).click();
  await page.getByRole('button',{name:'열 설정',exact:true}).click();const dialog=page.getByRole('dialog');await dialog.getByRole('spinbutton',{name:'대상 너비',exact:true}).fill('180');await dialog.getByRole('button',{name:'닫기',exact:true}).click();await dialog.waitFor({state:'hidden'});
  const cell=page.locator('.ag-row[row-id="R1"] .ag-cell[col-id="name"]');
  const native=await cell.evaluate(e=>{const v=e.querySelector('.ag-cell-value'),s=getComputedStyle(v);return {width:v.clientWidth,scroll:v.scrollWidth,column:e.clientWidth,textOverflow:s.textOverflow,whiteSpace:s.whiteSpace};});
  check('native long text retains constrained ellipsis after vertical alignment',native.width<native.scroll&&native.width<native.column&&native.textOverflow==='ellipsis'&&native.whiteSpace==='nowrap',native);
  const identity=await page.locator('.ag-row[row-id="R1"] .ag-cell[col-id="locked"]').evaluate(e=>{const target=e.querySelector('[style*="text-align: left"]');const range=document.createRange();range.selectNodeContents(target);return {textLeft:range.getBoundingClientRect().left,cellLeft:e.getBoundingClientRect().left,align:getComputedStyle(target).textAlign};});
  check('numeric identity keeps caller left alignment inside full-width native wrapper',identity.align==='left'&&Math.abs(identity.textLeft-identity.cellLeft-12)<=1,identity);
  await cell.hover();await page.getByRole('tooltip').filter({hasText:'fx1106-boundary@example.invalid-with-a-long-unbroken-token'}).waitFor({timeout:10000});
  check('truncated native text exposes full value in tooltip',true);await page.screenshot({path:`${runDir}/native-text-ellipsis.png`,fullPage:true});
  check('native text rendering has no runtime errors',errors.length===0,errors);return {checks,errors};
 }catch(e){return {checks,errors,failure:e.message};}finally{page.off('pageerror',runtime);page.off('console',logger);}
}
