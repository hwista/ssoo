const inspect=async(page,{app,port,key,evidence})=>{
 const failures=[],errors=[],consoleErrors=[],unexpectedWrites=[],intercepted=[],observedSideEffects=[];let stage='setup',release,received;
 const held=new Promise(resolve=>{release=resolve;}),captured=new Promise(resolve=>{received=resolve;});
 const target=(path,request)=>app==='admin'?path.endsWith('/auth/admin/settings'):app==='bms'?path.endsWith('/bms/quote-seller-profile'):app==='pms'?path.endsWith('/projects'):app==='sns'?/\/sns\/posts\/[^/]+\/comments$/.test(path):path==='/api/file'&&request.postDataJSON()?.action==='write';
 const handler=async route=>{
  const request=route.request(),path=new URL(request.url()).pathname;
  if(['GET','HEAD','OPTIONS'].includes(request.method()))return route.fallback();
  if(target(path,request)){
   intercepted.push({url:request.url(),method:request.method()});received();await held;
   return route.fulfill({status:503,contentType:'application/json',body:JSON.stringify({success:false,error:{code:'QA_HELD_SAVE',message:'검수용 저장 보류: 서버에 전송하지 않았습니다.'},message:'검수용 저장 보류'})});
  }
  if(path.includes('/auth/')||(app==='dms'&&path==='/api/file'&&['read','metadata'].includes(request.postDataJSON()?.action)))return route.fallback();
  if(app==='dms'&&['/api/home/seen','/api/home/visits','/api/collaboration','/api/collaboration/lock/renew','/api/notifications/read-by-reference'].includes(path)){observedSideEffects.push({url:request.url(),method:request.method()});return route.fallback();}
  unexpectedWrites.push({url:request.url(),method:request.method()});return route.abort();
 };
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('/api/')&&!(r.status()===503&&intercepted.some(x=>x.url===r.url())))failures.push({status:r.status(),url:r.url()});});
 page.on('requestfailed',r=>{if(r.url().includes('/api/')&&!r.failure()?.errorText.includes('ERR_ABORTED'))failures.push({url:r.url(),error:r.failure()?.errorText});});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 const assert=(v,m)=>{if(!v)throw Error(m);};const read=()=>page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).state,key);
 const prompt=page.getByRole('alertdialog'),trigger=page.locator('[data-mdi-list-trigger]');
 const closeAll=async()=>{await trigger.click();await page.getByRole('menuitem',{name:'모든 탭 닫기',exact:true}).click();await prompt.waitFor();};
 const cancel=()=>prompt.getByRole('button',{name:'취소',exact:true}).click();
 await page.route('**/api/**',handler);
 try{
  await page.setViewportSize({width:1280,height:800});await page.goto(`http://localhost:${port}/`);await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
  if((await read()).tabs.some(t=>t.closable)){await closeAll();await prompt.getByRole('button',{name:/^전체 닫기/}).click();}
  if(app==='dms')await page.getByRole('button',{name:'새 문서',exact:true}).click();
  else{const search=page.getByRole('searchbox',{name:'통합 검색',exact:true});await search.fill('저장 대기 중 탭 보호 검수');await search.press('Enter');}
  await page.waitForFunction(k=>{const s=JSON.parse(sessionStorage.getItem(k)).state;return s.tabs.some(t=>t.id===s.activeTabId&&t.closable);},key);
  const cleanId=(await read()).activeTabId;
  if(app==='admin')await page.goto(`http://localhost:${port}/auth`);
  if(app==='bms')await page.goto(`http://localhost:${port}/quote-settings?mode=source-compatible`);
  if(app==='pms')await page.goto(`http://localhost:${port}/?entry=%2Frequest%2Fcreate`);
  if(app==='sns'){await page.goto(`http://localhost:${port}/`);await page.getByRole('link',{name:'게시물 상세 보기',exact:true}).first().click();await page.waitForURL(/\/post\//);await page.getByRole('button',{name:'게시물 삭제',exact:true}).waitFor();await page.getByRole('button',{name:'댓글',exact:true}).click();}
  if(app==='dms'){await page.getByRole('complementary').getByRole('button',{name:'리팩토링 개요',exact:true}).click();await page.getByRole('button',{name:'편집',exact:true}).click();}
  let input,changed;
  if(app==='admin'){input=page.getByRole('checkbox',{name:'비밀번호 로그인',exact:true});await input.waitFor();changed=!await input.isChecked();await input.setChecked(changed);}
  else{
   input=app==='bms'?page.getByRole('textbox',{name:'회사명 *',exact:true}):app==='pms'?page.getByPlaceholder('예: ○○사 ERP 고도화 요청'):app==='sns'?page.getByRole('textbox',{name:'댓글 내용',exact:true}):page.locator('[data-ssoo-mdi-active="true"] [contenteditable="true"][role="textbox"]');
   await input.waitFor();if(app!=='dms')await page.waitForFunction(el=>!el.disabled,await input.elementHandle());changed='저장 중 탭 보호 검수 - 서버에 전송하지 않음';await input.fill(changed);
  }
  if(app==='pms'){await page.getByRole('combobox',{name:'업무 조직',exact:true}).click();await page.getByRole('option').filter({hasNotText:'업무 조직 선택'}).first().click();}
  const busyId=(await read()).activeTabId;assert(cleanId!==busyId,'clean comparison tab exists');
  const busyTab=page.locator(`[role=tab][data-mdi-tab-id=${JSON.stringify(busyId)}]`);
  stage='start-save';await page.getByRole('button',{name:app==='pms'?'등록':app==='sns'?'댓글 등록':'저장',exact:true}).click();
  await Promise.race([captured,new Promise((_,reject)=>setTimeout(()=>reject(Error('save request was not intercepted')),15000))]);
  stage='single-close';await busyTab.locator('..').getByRole('button',{name:/닫기/}).click();await prompt.getByText('처리 중인 탭 1개가 있습니다. 완료 후 다시 시도해 주세요.',{exact:true}).waitFor();assert(await prompt.getByRole('button',{name:'닫기',exact:true}).isDisabled(),'busy single close disabled');await cancel();
  stage='refresh';await busyTab.click({button:'right'});await page.getByRole('menuitem',{name:'이 탭 새로고침',exact:true}).click();assert(await prompt.getByRole('button',{name:'새로고침',exact:true}).isDisabled(),'busy refresh disabled');await cancel();
  stage='partial';await closeAll();assert(await prompt.getByRole('button',{name:/^전체 닫기/}).isDisabled(),'busy all close disabled');
  const busyRow=prompt.locator('li').filter({hasText:'처리 중'});assert(await busyRow.count()===1,'only saving pane busy');await busyRow.getByRole('checkbox').uncheck();const selected=prompt.getByRole('button',{name:/^선택 닫기/});assert(await selected.isEnabled(),'unselected busy pane does not block other close');await selected.click();await prompt.waitFor({state:'hidden'});assert((await read()).tabs.some(t=>t.id===busyId)&&!(await read()).tabs.some(t=>t.id===cleanId),'partial close preserves pending save');
  await page.setViewportSize({width:390,height:844});await closeAll();const bounds=await prompt.boundingBox();assert(bounds.x>=0&&bounds.x+bounds.width<=391&&bounds.y>=0&&bounds.y+bounds.height<=845,'busy dialog remains inside mobile viewport');await page.screenshot({animations:'disabled',path:evidence+app+'-busy-blocked.png'});await cancel();await page.setViewportSize({width:1280,height:800});
  stage='release-failure';release();await page.waitForTimeout(600);await closeAll();await prompt.getByRole('alert').waitFor();assert(await prompt.getByRole('button',{name:/^전체 닫기/}).isEnabled(),'completed request releases close block');await cancel();
  const value=app==='admin'?await input.isChecked():app==='dms'?await input.innerText():await input.inputValue();assert(value===changed,'failed save preserves input');
  await closeAll();await prompt.getByRole('button',{name:/^전체 닫기/}).click();await prompt.waitFor({state:'hidden'});
  assert(intercepted.length===1,'one held request only');assert(!unexpectedWrites.length,'no unexpected writes');
  return{app,singleBlocked:true,refreshBlocked:true,bulkBlocked:true,uncheckedBusyPreserved:true,failureReleasesBlock:true,draftPreserved:true,forwardedBusinessWrites:0,expectedInjectedStatus:503,intercepted,failures,errors,consoleErrors,unexpectedWrites,observedSideEffects};
 }catch(error){await page.screenshot({animations:'disabled',path:evidence+app+'-busy-failure.png'});return{app,stage,error:String(error),intercepted,failures,errors,consoleErrors,unexpectedWrites,observedSideEffects};}
 finally{release();await page.unroute('**/api/**',handler);}
};
const apps={admin:[3000,'admin-mdi-tabs'],bms:[3001,'bms-mdi-tabs'],pms:[3002,'ssoo-tabs'],dms:[3003,'dms-tab-store'],sns:[3004,'sns-mdi-tabs']};const app=process.argv[2];if(!apps[app])throw Error('Specify app');const[port,key]=apps[app];process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify({app,port,key,evidence:process.argv[3]??'output/playwright/shared-tab-refine-20261125/'})})\n`);
