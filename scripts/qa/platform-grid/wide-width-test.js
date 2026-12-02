async page=>{
 const checks=[],errors=[];const runtime=e=>errors.push(e.message);const consoleError=e=>{if(['error','warning'].includes(e.type()))errors.push(e.text());};page.on('pageerror',runtime);page.on('console',consoleError);
 const check=(name,pass,actual)=>{checks.push({name,pass,actual});if(!pass)throw Error(name);};
 try{
  await page.reload();await page.getByRole('heading',{name:'공용 그리드 검증'}).waitFor();await page.setViewportSize({width:1920,height:1080});
  await page.getByRole('button',{name:'내용 맞춤',exact:true}).click();
  const resize=page.locator('.ag-header-cell[role="columnheader"][col-id="name"] .ag-header-cell-resize');const box=await resize.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();await page.mouse.move(box.x+box.width/2+600,box.y+box.height/2,{steps:12});await page.mouse.up();
  const width=()=>page.locator('.ag-header-cell[role="columnheader"][col-id="name"]').evaluate(e=>e.getBoundingClientRect().width);const before=await width();
  await page.getByRole('button',{name:'열 설정',exact:true}).click();const dialog=page.getByRole('dialog');
  check('width editor accepts the same wide value as native drag',before>800&&await dialog.getByRole('spinbutton',{name:'대상 너비',exact:true}).evaluate(e=>e.validity.valid),{before});
  await dialog.getByRole('textbox',{name:'보기 이름',exact:true}).fill('기본 보기');await dialog.getByRole('button',{name:'보기 저장',exact:true}).click();await dialog.getByRole('button',{name:'닫기',exact:true}).click();
  await page.reload();await page.getByRole('heading',{name:'공용 그리드 검증'}).waitFor();await page.waitForFunction(expected=>document.querySelector('.ag-header-cell[role="columnheader"][col-id="name"]')?.getBoundingClientRect().width===expected,before);
  await page.getByRole('combobox',{name:'목록 보기',exact:true}).click();const distinct=await page.getByRole('option',{name:'기본 보기',exact:true}).count()===1&&await page.getByRole('option',{name:'기본 보기 (저장됨)',exact:true}).count()===1;await page.keyboard.press('Escape');
  check('wide manually resized column and named default view survive reload',await width()===before&&distinct,{before,after:await width(),distinct});
  check('wide width restoration has no runtime errors',errors.length===0,errors);return {checks,errors};
 }catch(e){return {checks,errors,failure:e.message};}finally{page.off('pageerror',runtime);page.off('console',consoleError);}
}
