const inspect = async (page, { app, port, key, evidence }) => {
 const failures = [], errors = [], consoleErrors = [];
 let stage = 'boot';
 try {
 page.on('response', r => { if(r.status() >= 400 && r.url().includes('/api/')) failures.push({status:r.status(),url:r.url().replace(/token=[^&]+/g,'token=redacted')}); });
 page.on('requestfailed', request=>{const reason=request.failure()?.errorText ?? '';if(request.url().includes('/api/')&&!reason.includes('ERR_ABORTED'))failures.push({network:reason,url:request.url().replace(/token=[^&]+/g,'token=redacted')});});
 page.on('pageerror', e=>errors.push(e.message));
 page.on('console', message=>{if(message.type()==='error') consoleErrors.push(message.text());});
 await page.setViewportSize({width:1280,height:800});
 await page.goto(`http://localhost:${port}/`);
 await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 await page.addInitScript(()=>{const resetKey=sessionStorage.getItem('ssoo-tabtools-qa-reset');if(resetKey){sessionStorage.removeItem(resetKey);sessionStorage.removeItem('ssoo-tabtools-qa-reset');}});await page.evaluate(k=>sessionStorage.setItem('ssoo-tabtools-qa-reset',k),key);
 await page.reload();
 await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 const read = ()=>page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).state,key);
 const search = page.getByRole('searchbox',{name:'통합 검색',exact:true});
 const open = async i => {
   if(app==='dms') await page.getByRole('button',{name:'새 문서',exact:true}).click();
   else { await search.fill(`공용탭검수${String(i).padStart(2,'0')}`); await search.press('Enter'); }
   await page.waitForTimeout(150);
 };
 for(let i=1;i<=15;i++) { stage=`open-${i}`; await open(i); }
 await page.waitForTimeout(1000);
 const full = await read();
 if(full.tabs.length!==16) throw Error(`${app}: expected 16 tabs, got ${full.tabs.length}`);
 await page.screenshot({path:`${evidence}${app}-desktop-full.png`});
 const initial = await page.getByRole('tab',{selected:true}).evaluate(el=>({left:el.parentElement.getBoundingClientRect().left,right:el.parentElement.getBoundingClientRect().right,width:innerWidth}));
 if(initial.left<0||initial.right>initial.width) throw Error('active tab is outside viewport');
 const prev = page.getByRole('button',{name:'이전 열린 화면 보기',exact:true});
 const beforeScroll = await page.getByRole('tab').first().evaluate(el=>el.parentElement.parentElement.scrollLeft);
 await prev.click(); await page.waitForTimeout(600);
 const scrolled = await page.getByRole('tab').first().evaluate(el=>el.parentElement.parentElement.scrollLeft);
 if(scrolled>=beforeScroll-50)throw Error('previous arrow did not preserve manual scrolling');
 stage='capacity'; await open(16);
 const dialog=page.getByRole('alertdialog'); await dialog.waitFor();
 const promptText=await dialog.innerText();
 await page.screenshot({path:`${evidence}${app}-capacity.png`});
 await dialog.getByRole('button',{name:'취소',exact:true}).click();
 const canceled=await read();
 if(canceled.tabs.length!==16||canceled.activeTabId!==full.activeTabId||canceled.tabs.map(t=>t.id).join()!==full.tabs.map(t=>t.id).join())throw Error('cancel changed tabs or active target');
 const focus=await page.evaluate(()=>({label:document.activeElement.getAttribute('aria-label'),text:document.activeElement.textContent.trim()}));
 if(app==='dms' ? focus.text!=='새 문서' : focus.label!=='통합 검색')throw Error('cancel did not return keyboard focus to the opener');
 await open(16);await dialog.waitFor();await page.keyboard.press('Escape');await page.waitForTimeout(150);
 const escaped=await read();
 if(await dialog.count()||escaped.tabs.map(t=>t.id).join()!==full.tabs.map(t=>t.id).join()||escaped.activeTabId!==full.activeTabId)throw Error('Escape did not cancel without changing work');
 await open(16);await dialog.waitFor();
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(700);
 const modalBounds=await dialog.boundingBox();
 if(!modalBounds||modalBounds.x<0||modalBounds.x+modalBounds.width>391||modalBounds.y+modalBounds.height>844)throw Error('mobile capacity dialog is clipped');
 await page.screenshot({path:`${evidence}${app}-mobile-capacity.png`});
 await dialog.getByRole('button',{name:'취소',exact:true}).click();
 if((await read()).activeTabId!==full.activeTabId)throw Error('mobile cancel changed active tab');
 await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(500);
 const target=full.tabs[7];
 await open(16); await dialog.waitFor();
 await dialog.getByRole('combobox',{name:'닫을 화면',exact:true}).selectOption(target.id);
 await dialog.getByRole('button',{name:/선택한 화면 닫고 열기|선택한 화면 닫고 열기/}).click();
 await page.waitForTimeout(600);
 const replaced=await read();
 if(replaced.tabs.length!==16||replaced.tabs.some(t=>t.id===target.id)||!replaced.tabs.some(t=>t.id===full.tabs[1].id)||replaced.activeTabId===full.activeTabId)throw Error('replacement did not preserve unselected tabs');
 if(app!=='dms') {await open(1);if(await dialog.count())throw Error('reopening existing tab prompted');}
 stage='reorder';
 await page.getByRole('tab').first().click();
 const beforeOrder=(await read()).tabs.map(t=>t.id);
 await page.getByRole('tab').first().locator('..').dragTo(page.getByRole('tab').nth(1).locator('..'));
 await page.waitForTimeout(250);
 const afterOrder=(await read()).tabs.map(t=>t.id);
 if(afterOrder[0]!==beforeOrder[0]||afterOrder[1]!==beforeOrder[2]||afterOrder[2]!==beforeOrder[1])throw Error('drag reorder or fixed home failed');
 stage='mobile'; await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'모바일 메뉴 열기',exact:true}).waitFor();await page.waitForTimeout(700);
 await page.screenshot({path:`${evidence}${app}-mobile-full.png`});
 const mobile=await page.evaluate(()=>({width:innerWidth,document:document.documentElement.scrollWidth,active:[...document.querySelectorAll('[role="tab"][aria-selected="true"]')].map(el=>({left:el.parentElement.getBoundingClientRect().left,right:el.parentElement.getBoundingClientRect().right}))}));
 if(mobile.document>mobile.width||mobile.active.some(r=>r.left<0||r.right>mobile.width))throw Error('mobile overflow or active tab hidden');
 await page.getByRole('tab',{selected:true}).locator('..').getByRole('button',{name:/닫기/}).click();
 await page.waitForTimeout(300);
 const afterClose=await read();
 if(afterClose.tabs.length!==15)throw Error('mobile close did not remove selected tab');
 await page.setViewportSize({width:1280,height:800});await page.waitForTimeout(500);
 stage='reload'; const beforeReload=await read();await page.reload();await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();await page.waitForTimeout(700);
 const reloaded=await read();
 if(reloaded.tabs.map(t=>t.id).join()!==beforeReload.tabs.map(t=>t.id).join())throw Error('reload changed tab identities/order');
 await page.screenshot({path:`${evidence}${app}-reloaded.png`});
 return {app,count:full.tabs.length,promptText,cancelPreserved:true,keyboardCancelPreserved:true,focusReturned:true,mobileDialogVisible:true,selectedReplaced:target.title,oldestPreserved:true,existingReopened:app!=='dms',mobile,afterClose:afterClose.tabs.length,reloadRetained:true,dragReordered:true,beforeScroll,scrolled,failures,errors,consoleErrors,url:page.url()};
 } catch(error) { await page.screenshot({path:`${evidence}${app}-failure.png`}); return {app,stage,error:String(error),url:page.url(),body:(await page.locator('body').innerText()).slice(0,1500),failures,errors,consoleErrors}; }
};

const applications = {
  admin: [3000, 'admin-mdi-tabs'], bms: [3001, 'bms-mdi-tabs'],
  pms: [3002, 'ssoo-tabs'], dms: [3003, 'dms-tab-store'], sns: [3004, 'sns-mdi-tabs'],
};
const app = process.argv[2];
if (!applications[app]) throw new Error('Choose admin, bms, pms, dms, or sns');
const [port, key] = applications[app];
const evidence = process.argv[3] ?? 'output/playwright/shared-mdi-20261123/';
process.stdout.write(`async page => (${inspect.toString()})(page, ${JSON.stringify({ app, port, key, evidence })})\n`);
