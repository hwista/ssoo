const inspect=async(page,evidence)=>{
 const failures=[],errors=[],consoleErrors=[],mutations=[],temporaryDraftCollaboration=[];let stage='boot';
 page.on('response',r=>{if(r.status()>=400&&r.url().startsWith('http://localhost:'))failures.push({status:r.status(),url:r.url()});});
 page.on('requestfailed',r=>{if(r.url().includes('/api/')&&!r.failure()?.errorText.includes('ERR_ABORTED'))failures.push({network:r.failure()?.errorText,url:r.url()});});
 page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')consoleErrors.push(m.text());});
 page.on('request',r=>{if(['POST','PUT','PATCH','DELETE'].includes(r.method())&&/\/api\/.*(documents|content|files?)(?:\/|$)/.test(new URL(r.url()).pathname)&&!(new URL(r.url()).pathname==='/api/file'&&['read','metadata'].includes(r.postDataJSON()?.action)))mutations.push({method:r.method(),url:r.url()});if(r.url().includes('/api/collaboration')&&r.method()==='POST'&&r.postDataJSON()?.path==='drafts/new-doc.md')temporaryDraftCollaboration.push(r.url());});
 const assert=(v,m)=>{if(!v)throw Error(m);};
 try{
 await page.setViewportSize({width:1280,height:800});await page.goto('http://localhost:3003/');await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 await page.evaluate(()=>sessionStorage.removeItem('dms-tab-store'));await page.reload();await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
 const read=()=>page.evaluate(()=>JSON.parse(sessionStorage.getItem('dms-tab-store')).state);
 const tab=id=>page.locator(`[role=tab][data-mdi-tab-id=${JSON.stringify(id)}]`);
 const editor=()=>page.locator('[data-ssoo-mdi-active="true"] [contenteditable="true"][role="textbox"]');
 const prompt=page.getByRole('alertdialog');
 const make=async text=>{await page.getByRole('button',{name:'새 문서',exact:true}).click();await page.getByRole('button',{name:'새 문서 새 문서를 작성합니다',exact:true}).click();await editor().fill(text);await page.waitForTimeout(150);return(await read()).activeTabId;};
 const a=await make('탭 검수 보존 초안 A'),b=await make('탭 검수 폐기 초안 B');
 const action=async(id,name)=>{await tab(id).click({button:'right'});await page.getByRole('menuitem',{name,exact:true}).click();};
 const close=async name=>{await page.locator('[data-mdi-list-trigger]').click();await page.getByRole('menuitem',{name,exact:true}).click();await prompt.waitFor();};
 const cancel=async()=>{await prompt.getByRole('button',{name:'취소',exact:true}).click();await prompt.waitFor({state:'hidden'});};
 await action(a,'탭 고정');
 stage='unpinned';await close('고정 제외 모두 닫기');assert(await prompt.locator('li').count()===1,'pin excluded');await prompt.getByRole('alert').getByText('미저장 변경 1개가 삭제됩니다.',{exact:true}).waitFor();
 await prompt.getByRole('checkbox',{name:'전체 선택',exact:true}).uncheck();assert(await prompt.getByRole('alert').count()===0,'unchecked dirty warning removed');await prompt.getByRole('checkbox',{name:'전체 선택',exact:true}).check();await cancel();assert((await editor().innerText()).includes('초안 B'),'cancel preserves B');
 stage='all-including-pin';await close('모든 탭 닫기');assert(await prompt.locator('li').count()===2,'all includes pinned draft');await prompt.getByRole('alert').getByText('미저장 변경 2개가 삭제됩니다.',{exact:true}).waitFor();
 await prompt.locator('li').first().getByRole('checkbox').uncheck();await prompt.getByRole('alert').getByText('미저장 변경 1개가 삭제됩니다.',{exact:true}).waitFor();await page.screenshot({animations:'disabled',path:evidence+'dms-dirty-selected.png'});
 await prompt.getByRole('button',{name:'선택 닫기 (1)',exact:true}).click();await prompt.waitFor({state:'hidden'});assert(!(await read()).tabs.some(t=>t.id===b),'only selected B closed');await tab(a).click();assert((await editor().innerText()).includes('초안 A'),'unchecked pinned A preserved');
 stage='refresh';await action(a,'이 탭 새로고침');await prompt.getByRole('alert').getByText('미저장 변경이 초기화됩니다.',{exact:true}).waitFor();await cancel();assert((await editor().innerText()).includes('초안 A'),'refresh cancel preserved A');
 stage='individual';await tab(a).locator('..').getByRole('button',{name:/닫기/}).click();await prompt.getByRole('heading',{name:'탭 닫기',exact:true}).waitFor();await cancel();assert((await editor().innerText()).includes('초안 A'),'individual pin cancel preserved');
 stage='all-discard';await close('모든 탭 닫기');await prompt.getByRole('button',{name:'전체 닫기 (1)',exact:true}).click();await prompt.waitFor({state:'hidden'});assert((await read()).tabs.length===1,'explicit all discards pinned draft');
 await page.locator('[data-mdi-list-trigger]').click();const list=page.getByRole('menu');await list.getByRole('button',{name:/^최근 닫음/}).click();await list.locator(`[data-mdi-screen-id=${JSON.stringify(a)}]`).click();await page.waitForTimeout(200);assert(!(await page.locator('[data-ssoo-mdi-active="true"]').innerText()).includes('초안 A'),'reopen cannot revive explicitly discarded input');
 return {selectedWarning:true,pinnedExcluded:true,allIncludesPinned:true,cancelPreserves:true,partialPreservesUnchecked:true,refreshCancel:true,individualCancel:true,explicitDiscard:true,reopenClean:true,failures,errors,consoleErrors,mutations,temporaryDraftCollaboration};
 }catch(error){await page.screenshot({animations:'disabled',path:evidence+'dms-dirty-failure.png'});return{stage,error:String(error),failures,errors,consoleErrors,mutations,temporaryDraftCollaboration};}
};
process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify(process.argv[2]??'output/playwright/shared-tab-refine-20261125/')})\n`);
