const inspect = async (page, { app, port, key, evidence }) => {
  const failures = [], errors = [], consoleErrors = [], mutations = [], observedSideEffects = [], passed = [];
  let stage = 'boot';
  page.on('response', r => { if (r.status() >= 400 && r.url().startsWith('http://localhost:')) failures.push({ status: r.status(), url: r.url() }); });
  page.on('requestfailed', r => { if (r.url().includes('/api/') && !r.failure()?.errorText.includes('ERR_ABORTED')) failures.push({ network: r.failure()?.errorText, url: r.url() }); });
  page.on('request', r => {
    if (!r.url().includes('/api/') || ['GET', 'HEAD', 'OPTIONS'].includes(r.method()) || /\/auth\//.test(r.url())) return;
    const pathname=new URL(r.url()).pathname, entry={method:r.method(),url:r.url()};
    if(app==='dms' && pathname==='/api/file' && ['read','metadata'].includes(r.postDataJSON()?.action)) return;
    if(app==='dms' && ['/api/home/seen','/api/home/visits','/api/notifications/read-by-reference','/api/collaboration','/api/collaboration/lock/renew'].includes(pathname)){observedSideEffects.push(entry);return;}
    mutations.push(entry);
  });
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  const assert = (value, message) => { if (!value) throw Error(message); };
  const same = (a, b, message) => assert(JSON.stringify(a) === JSON.stringify(b), message);
  try {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`http://localhost:${port}/`);
    await page.getByRole('button', { name: '사용자 메뉴', exact: true }).waitFor();
    await page.evaluate(k => sessionStorage.removeItem(k), key);
    await page.reload(); await page.getByRole('button', { name: '사용자 메뉴', exact: true }).waitFor();
    const read = () => page.evaluate(k => JSON.parse(sessionStorage.getItem(k)).state, key);
    const ids = async () => (await read()).tabs.map(t => t.id);
    const active = async () => (await read()).activeTabId;
    const button = page.locator('[data-mdi-list-trigger]');
    const menu = page.locator('[role=menu]').filter({has: page.locator('[data-mdi-screen-list]')});
    const prompt = page.getByRole('alertdialog');
    const list = menu.locator('[data-mdi-screen-list]');
    const search = menu.getByRole('searchbox', { name: '열린 탭 제목·대상 검색' });
    const row = id => menu.locator(`[data-mdi-list-row=${JSON.stringify(id)}]`);
    const title = id => menu.locator(`[data-mdi-screen-id=${JSON.stringify(id)}]`);
    const handle = id => menu.locator(`[data-mdi-reorder-handle=${JSON.stringify(id)}]`);
    const tab = id => page.locator(`[role="tab"][data-mdi-tab-id=${JSON.stringify(id)}]`);
    const find = async () => { await button.click(); await menu.waitFor(); };
    const dismiss = async () => { await page.keyboard.press('Escape'); await menu.waitFor({ state: 'hidden' }); };
    const choose = async id => { await find(); await title(id).click(); await menu.waitFor({ state: 'hidden' }); await page.waitForFunction(({ key, id }) => JSON.parse(sessionStorage.getItem(key)).state.activeTabId === id, { key, id }); };
    const action = async (id, name) => { await tab(id).scrollIntoViewIfNeeded(); await tab(id).click({ button: 'right' }); await page.locator('[role="menu"][data-state="open"]').getByRole('menuitem', { name, exact: true }).click(); };
    const open = async i => { if(app==='dms') {
      if(i===2||i===4){
        const label=i===2?'리팩토링 개요':'Power BI + VS Code 개발 환경 조사';
        await page.getByRole('complementary').getByRole('button',{name:label,exact:true}).click();
        await page.waitForFunction(({key,label})=>{const state=JSON.parse(sessionStorage.getItem(key)).state;return state.tabs.find(t=>t.id===state.activeTabId)?.title===label;},{key,label});
        await page.getByRole('button',{name:'편집',exact:true}).waitFor();
      }
      else await page.getByRole('button',{name:'새 문서',exact:true}).click();
      await page.waitForTimeout(250);return;
    } const q = page.getByRole('searchbox', { name: '통합 검색', exact: true }); await q.fill(`탭검수-${i % 2 ? '정렬' : '숨김'}-${String(i).padStart(2, '0')}${i === 1 ? ' 긴 제목의 전체 대상명이 목록에서 잘리지 않고 표시되는지 확인' : ''}`); await q.press('Enter'); await page.waitForTimeout(250); };
    const cancel = async () => { await prompt.getByRole('button', { name: '취소', exact: true }).click(); await prompt.waitFor({ state: 'hidden' }); };
    const globalClose = async name => { await find(); await menu.getByRole('menuitem', { name, exact: true }).click(); await prompt.waitFor(); };
    const confirm = async () => { await prompt.getByRole('button', { name: /^(전체|선택) 닫기 \(\d+\)$/ }).click(); await prompt.waitFor({ state: 'hidden' }); };
    const shot = async name => page.screenshot({ animations: 'disabled', path: evidence + app + '-' + name + '.png' });
    const drag = async (source, target, after = true, outside = false, escape = false) => {
      await handle(source).scrollIntoViewIfNeeded(); const a = await handle(source).boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2); await page.mouse.down();
      const b = await row(target).boundingBox();
      await page.mouse.move(outside ? 30 : b.x + b.width / 2, outside ? 300 : b.y + (after ? b.height - 4 : 4), { steps: 8 });
      if (escape) await page.keyboard.press('Escape');
      await page.mouse.up(); await page.waitForTimeout(120);
    };
    stage = 'zero-one-list';
    await button.waitFor();
    // The running store can persist again while reload is in flight. Reset this
    // isolated QA session through the public close actions before zero-tab checks.
    if ((await read()).tabs.some(t=>t.closable)) { await globalClose('모든 탭 닫기'); await confirm(); }
    if ((await read()).recentlyClosedTabs.length) { await find(); await menu.getByRole('button',{name:/^최근 닫음/}).click(); await menu.getByRole('menuitem',{name:'최근 닫은 기록 지우기',exact:true}).click(); await dismiss(); }
    await button.waitFor(); assert(await button.locator('svg').count() === 1, 'trigger must have only list icon');
    await find(); for (const label of ['고정 제외 모두 닫기', '모든 탭 닫기']) assert(await menu.getByRole('menuitem', { name: label, exact: true }).getAttribute('data-disabled') !== null, 'zero actions disabled'); await dismiss();
    await shot('zero'); await open(1); await shot('one');
    await find(); assert(await menu.getByText('현재 탭 새로고침', { exact: true }).count() === 0, 'old refresh removed'); assert(await menu.getByText('여러 탭 선택하여 닫기', { exact: true }).count() === 0, 'old selection removed');
    await search.fill('no-results'); await menu.getByText('일치하는 탭이 없습니다.').waitFor(); await search.fill(''); await search.press('ArrowDown'); assert(await title((await read()).activeTabId).evaluate(el => el === document.activeElement), 'search arrow focus'); await dismiss(); assert(await button.evaluate(el => el === document.activeElement), 'escape focus'); passed.push('TAB-01/02/03/27');
    for (let i = 2; i <= 5; i++) await open(i);
    const base = await read(), original = base.tabs.filter(t => t.closable), [a,b,c,d,e] = original.map(t => t.id);
    stage = 'pin-menu';
    await action(c, '탭 고정'); same(await active(), base.activeTabId, 'inactive pin must not activate');
    same((await ids()).slice(1), [c,a,b,d,e], 'pin goes first'); await action(e, '탭 고정');
    same((await ids()).slice(1), [c,e,a,b,d], 'second pin appends');
    await choose(b); await tab(b).click({ button: 'right' }); const ownMenu = page.getByRole('menu');
    assert(await ownMenu.getByText('고정된 탭은 일괄 닫기에서 제외됩니다.').count() === 0, 'no explanatory text');
    assert(await ownMenu.getByRole('menuitem', { name: '모든 탭 닫기', exact: true }).count() === 0, 'global removed from tab');
    assert(await ownMenu.getByRole('menuitem', { name: '고정 제외 모두 닫기', exact: true }).count() === 0, 'global removed from tab');
    await shot('tab-menu'); await page.keyboard.press('Escape');
    const tones = await Promise.all([a,c,b].map(id => tab(id).locator('..').evaluate(el => getComputedStyle(el).backgroundColor)));
    assert(new Set(tones).size === 3, 'regular/pinned/active backgrounds distinguishable'); await shot('pin-tones');
    // Show all three states in one capture; the normal viewport may scroll pins out.
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.waitForTimeout(250);
    for (const id of [a,c,b]) {
      const bounds = await tab(id).boundingBox();
      assert(bounds && bounds.x >= 0 && bounds.x + bounds.width <= 1920, 'tone comparison tabs visible');
    }
    await shot('pin-tones-visible');
    await page.setViewportSize({ width: 1280, height: 800 });
    passed.push('TAB-09/10/23');
    stage='bar-reorder'; const barBefore=await ids();
    await tab(a).locator('..').dragTo(tab(b).locator('..')); assert((await ids()).indexOf(a)>(await ids()).indexOf(b),'native bar drag'); await tab(a).locator('..').dragTo(tab(b).locator('..')); same(await ids(),barBefore,'native bar reverse');
    await action(a,'오른쪽으로 이동'); assert((await ids()).indexOf(a)>(await ids()).indexOf(b),'menu move right'); await action(a,'왼쪽으로 이동'); same(await ids(),barBefore,'menu move left');
    await tab(a).focus(); await page.keyboard.press('Control+Shift+ArrowRight'); await page.keyboard.press('Control+Shift+ArrowLeft'); same(await ids(),barBefore,'bar keyboard reverse'); passed.push('TAB-11');
    stage = 'inline-unpin'; await page.evaluate(()=>{window.__mdiFocusTrace=[];document.addEventListener('focusin',e=>{const t=e.target;window.__mdiFocusTrace.push({time:performance.now(),role:t.getAttribute('role'),label:t.getAttribute('aria-label'),screen:t.dataset.mdiScreenId,listOpen:Boolean(document.querySelector('[data-mdi-screen-list]'))});window.__mdiFocusTrace=window.__mdiFocusTrace.slice(-30);});});await find(); await search.fill(app==='dms'?'새 문서':'정렬'); const beforePinActive = await active();
    const pin = row(c).getByRole('menuitem', { name: / 고정 해제$/ }); await pin.click();
    await menu.waitFor(); same(await active(), beforePinActive, 'unpin never activates'); assert(await search.inputValue() === (app==='dms'?'새 문서':'정렬'), 'unpin preserves search');
    same((await ids()).slice(1), [e,c,a,b,d], 'inline unpin enters regular head');
    assert(await title(c).evaluate(el => el === document.activeElement), 'unpin focuses surviving row');
    await dismiss(); await action(c,'탭 고정'); await find(); await search.fill(app==='dms'?'새 문서':'정렬');
    await row(c).getByRole('menuitem',{name:/ 고정 해제$/}).focus(); await page.keyboard.press('Enter'); await menu.waitFor();
    assert(!(await read()).tabs.find(t=>t.id===c).pinned,'keyboard inline unpin'); assert(await search.inputValue()===(app==='dms'?'새 문서':'정렬'),'keyboard unpin preserves search'); same(await active(),beforePinActive,'keyboard unpin does not activate'); await search.fill('');
    stage='handle-threshold'; const still=await ids(),small=await handle(c).boundingBox(); await page.mouse.move(small.x+10,small.y+10); await page.mouse.down(); await page.mouse.move(small.x+12,small.y+12); await page.mouse.up(); same(await ids(),still,'small handle motion does not reorder'); await menu.waitFor();
    stage = 'pointer-drag'; const beforeDragActive = await active(); await drag(c,d); same((await ids()).slice(1), [e,a,b,d,c], 'handle drag order'); await menu.waitFor(); same(await active(), beforeDragActive, 'drag never activates');
    stage='drag-outside'; const stable = await ids(); await drag(a,d,true,true); same(await ids(), stable, 'outside drop cancels'); stage='drag-escape'; await drag(a,d,true,false,true); same(await ids(), stable, 'Escape drag cancels'); await menu.waitFor();
    stage='drag-pin-boundary'; await drag(a,e,false); same(await ids(), stable, 'cross pin boundary rejected');
    stage='drag-keyboard'; await handle(a).focus(); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); same((await ids()).slice(1), [e,b,a,d,c], 'keyboard handle reorder');
    const beforeEscape = await ids(); await handle(a).focus(); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Escape'); same(await ids(), beforeEscape, 'keyboard cancel');
    stage='drag-filtered'; await search.fill(app==='dms'?'새 문서':'정렬'); await drag(c,a,false); same((await ids()).slice(1), [e,b,c,a,d], 'filtered drag actual positions');
    await search.fill(''); same((await ids()).filter(id => [b,d].includes(id)), [b,d], 'hidden relative order'); await shot('list-handles'); await dismiss(); passed.push('TAB-12/13/14/16/17/24');
    stage = 'owner-selection'; await choose(d); await action(a,'다른 탭 닫기'); await prompt.getByRole('heading',{name:'다른 탭 닫기',exact:true}).waitFor();
    assert((await prompt.textContent()).includes(original.find(t=>t.id===a).title), 'owner label'); same(await active(),d,'open preserves active'); assert(await prompt.locator('li').count()===3,'others excludes owner/pin/home');
    const beforeCancel = await read(); await prompt.getByRole('checkbox',{name:'전체 선택',exact:true}).uncheck(); assert(await prompt.getByRole('button',{name:'선택 닫기 (0)',exact:true}).isDisabled(),'zero disabled');
    await prompt.locator('li').first().getByRole('checkbox').check(); assert(await prompt.getByRole('checkbox',{name:'전체 선택',exact:true}).getAttribute('aria-checked')==='mixed','mixed select all'); await shot('partial-close'); await cancel(); same(await read(),beforeCancel,'cancel preserves full state');
    await action(a,'오른쪽 탭 닫기'); await prompt.getByRole('heading',{name:'오른쪽 탭 닫기',exact:true}).waitFor(); assert(await prompt.locator('li').count()===1,'right candidates after reorder'); await cancel();
    await find(); await search.fill('no-results'); await menu.getByRole('menuitem',{name:'고정 제외 모두 닫기',exact:true}).click(); await prompt.waitFor(); assert(await prompt.locator('li').count()===4,'global candidates ignore search'); await cancel(); assert(await button.evaluate(el=>el===document.activeElement),'global cancel focus');
    await globalClose('모든 탭 닫기'); assert(await prompt.locator('li').count()===5,'all includes pin');
    await prompt.getByRole('checkbox',{name:'전체 선택',exact:true}).uncheck(); const closingLabel=(await read()).tabs.find(t=>t.id===d).title; await prompt.getByRole('checkbox',{name:closingLabel,exact:true}).check(); await confirm(); assert(!(await ids()).includes(d)&&(await ids()).includes(e),'selected close exact'); passed.push('TAB-04/05/06/07/08/25/26');
    stage = 'recent-refresh'; await find(); await menu.getByRole('button',{name:/^최근 닫음/}).click(); assert(await menu.locator('[data-mdi-reorder-handle]').count()===0,'recent no drag'); await title(d).click(); await menu.waitFor({state:'hidden'}); same(await active(),d,'reopen');
    const versions = (await read()).tabs.map(t=>[t.id,t.refreshVersion??0]); await action(d,'이 탭 새로고침'); await cancel(); same((await read()).tabs.map(t=>[t.id,t.refreshVersion??0]),versions,'refresh cancel');
    await action(d,'이 탭 새로고침'); await prompt.getByRole('button',{name:'새로고침',exact:true}).click(); await prompt.waitFor({state:'hidden'}); await page.waitForFunction(({key,d})=>(JSON.parse(sessionStorage.getItem(key)).state.tabs.find(t=>t.id===d)?.refreshVersion??0)>0,{key,d});
    same((await read()).tabs.filter(t=>t.id!==d).map(t=>[t.id,t.refreshVersion??0]),versions.filter(([id])=>id!==d),'other panes untouched');
    const home=page.getByRole('button',{name:'홈으로',exact:true}); await home.click({button:'right'}); await page.getByRole('menuitem',{name:'이 탭 새로고침',exact:true}).click(); await prompt.waitFor(); await cancel(); passed.push('TAB-21/22');
    stage = 'all-close'; await globalClose('모든 탭 닫기'); await confirm(); assert((await ids()).length===1,'explicit all includes pins');
    for(let i=1;i<=15;i++) await open(i); assert((await ids()).length===16,'15 tabs');
    const many=(await read()).tabs.filter(t=>t.closable); await find();
    stage='edge-scroll'; await handle(many[0].id).scrollIntoViewIfNeeded(); const from=await handle(many[0].id).boundingBox(),box=await list.boundingBox(); await page.mouse.move(from.x+15,from.y+15); await page.mouse.down(); await page.mouse.move(box.x+box.width/2,box.y+box.height-8,{steps:8}); await page.waitForTimeout(900); assert(await list.evaluate(el=>el.scrollTop)>0,'edge autoscroll'); await page.keyboard.press('Escape'); await page.mouse.up(); await dismiss(); passed.push('TAB-15');
    for(const size of [{width:1440,height:1000},{width:390,height:844},{width:1280,height:480}]){
      stage=`viewport-${size.width}-${size.height}`; await page.setViewportSize(size); await find(); await title(many.at(-1).id).scrollIntoViewIfNeeded();
      const bounds=await menu.boundingBox(); assert(bounds.x>=0&&bounds.x+bounds.width<=size.width+1&&bounds.y>=0&&bounds.y+bounds.height<=size.height+1,'menu within viewport'); await shot(`list-${size.width}-${size.height}`); await dismiss();
      await globalClose('모든 탭 닫기'); const dialog=await prompt.boundingBox(); assert(dialog.y>=0&&dialog.y+dialog.height<=size.height+1&&dialog.x>=0&&dialog.x+dialog.width<=size.width+1,'dialog within viewport'); await prompt.getByRole('button',{name:'취소',exact:true}).scrollIntoViewIfNeeded(); await shot(`close-${size.width}-${size.height}`); await cancel();
    }
    stage='touch'; await page.setViewportSize({width:390,height:844}); await find(); await list.evaluate(el=>{el.scrollTop=0;});
    const touchOrder=await ids(),touchSource=touchOrder[1],touchTarget=touchOrder[3]; const s=await handle(touchSource).boundingBox(),t=await row(touchTarget).boundingBox();
    const cdp=await page.context().newCDPSession(page); await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    const viewport=await list.boundingBox(); const swipeX=viewport.x+viewport.width*0.7, swipeY=viewport.y+viewport.height-20;
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:swipeX,y:swipeY}]});
    for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:swipeX,y:swipeY-i*12}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await page.waitForTimeout(200);
    assert(await list.evaluate(el=>el.scrollTop)>0,'title area allows touch scroll'); same(await ids(),touchOrder,'title swipe never reorders');
    await list.evaluate(el=>{el.scrollTop=0;}); await page.waitForTimeout(200);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:s.x+s.width/2,y:s.y+s.height/2}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:t.x+t.width/2,y:t.y+t.height-4}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]}); same(await ids(),touchOrder,'touch pointercancel preserves order'); await menu.waitFor();
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:s.x+s.width/2,y:s.y+s.height/2}]});
    for(let i=1;i<=8;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:s.x+s.width/2+(t.width/2)*i/8,y:s.y+s.height/2+(t.y+t.height-4-s.y-s.height/2)*i/8}]});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]}); await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false}); await cdp.detach(); await page.waitForTimeout(150);
    assert((await ids())[3]===touchSource,'touch drag commits exact source'); await menu.waitFor(); await dismiss();
    const beforeTouchPin=await active(); await action(touchSource,'탭 고정'); await find(); const touchPin=menu.getByRole('menuitem',{name:/ 고정 해제$/}); const pinBox=await touchPin.boundingBox();
    const pinCdp=await page.context().newCDPSession(page); await pinCdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
    await pinCdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:pinBox.x+pinBox.width/2,y:pinBox.y+pinBox.height/2}]}); await pinCdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await pinCdp.send('Emulation.setTouchEmulationEnabled',{enabled:false}); await pinCdp.detach(); await menu.waitFor(); assert(!(await read()).tabs.find(t=>t.id===touchSource).pinned,'touch inline unpin'); same(await active(),beforeTouchPin,'touch unpin never activates'); await dismiss(); passed.push('TAB-18');
    stage='persist-capacity'; await page.setViewportSize({width:1280,height:800}); const beforeReload=await read(); await page.reload(); await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor(); same(await ids(),beforeReload.tabs.map(t=>t.id),'reload order');
    await page.evaluate(()=>{window.__mdiFocusTrace=[];document.addEventListener('focusin',e=>{const t=e.target;window.__mdiFocusTrace.push({time:performance.now(),label:t.getAttribute('aria-label'),text:t.textContent?.slice(0,60),openMenus:Array.from(document.querySelectorAll('[role=menu][data-state=open]')).map(el=>el.getAttribute('aria-label'))});window.__mdiFocusTrace=window.__mdiFocusTrace.slice(-40);});});
    for(const item of (await read()).tabs.filter(t=>t.closable))await action(item.id,'탭 고정');
    await find(); assert(await menu.getByRole('menuitem',{name:'고정 제외 모두 닫기',exact:true}).getAttribute('data-disabled')!==null,'all pinned disables unpinned close'); assert(await menu.getByRole('menuitem',{name:'모든 탭 닫기',exact:true}).getAttribute('data-disabled')===null,'all pinned allows explicit all'); await dismiss();
    await open(16); await prompt.getByText('닫을 수 있는 탭이 없습니다.',{exact:true}).waitFor(); assert(await prompt.getByRole('button',{name:'선택한 화면 닫고 열기',exact:true}).isDisabled(),'pinned capacity protects'); await cancel();
    stage='successive-menu-focus';
    const successive=(await read()).tabs.filter(t=>t.closable).slice(0,3);
    for(let round=0;round<3;round++){
      for(const item of successive)await action(item.id,'고정 해제');
      for(const item of successive)await action(item.id,'탭 고정');
    }
    assert((await read()).tabs.filter(t=>t.closable).every(t=>t.pinned),'successive menus complete pin actions');
    await find();await dismiss();passed.push('TAB-28');
    await globalClose('모든 탭 닫기'); await confirm(); passed.push('TAB-19/20/27');
    return {app,passed,failures,errors,consoleErrors,mutations,observedSideEffects};
  }catch(error){await page.screenshot({animations:'disabled',path:evidence+app+'-failure.png'});return{app,stage,error:String(error),focusTrace:await page.evaluate(()=>window.__mdiFocusTrace??[]),passed,failures,errors,consoleErrors,mutations,observedSideEffects};}
};
const apps={admin:[3000,'admin-mdi-tabs'],bms:[3001,'bms-mdi-tabs'],pms:[3002,'ssoo-tabs'],dms:[3003,'dms-tab-store'],sns:[3004,'sns-mdi-tabs']};
const app=process.argv[2];if(!apps[app])throw Error('Specify app');const[port,key]=apps[app];process.stdout.write(`async page=>(${inspect.toString()})(page,${JSON.stringify({app,port,key,evidence:process.argv[3]??'output/playwright/shared-tab-refine-20261125/'})})\n`);
