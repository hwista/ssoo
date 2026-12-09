// Reuses the verified basic and dynamic owner scenarios; caller supplies a synthetic context.
// Known baseline Radix description warnings stay in the shared failure monitor.
async (page, { runDir }) => {
  // Capacity predicate start: extracted verbatim for saved-geometry verification.
  const assessPickerCapacity = geometry => {
    // Four CSS pixels cover integer client/scroll rounding, fractional rectangles,
    // the production 1px update threshold and the existing 2px settled tolerance.
    // This is numerical slack, not a font- or content-dependent 50px allowance.
    const tolerance = 4;
    const rowCount = geometry.owner
      ? Math.min(20, Math.max(0, geometry.owner.count - ((geometry.owner.page ?? 1) - 1) * 20))
      : geometry.rows;
    const maximum = Number.parseFloat(geometry.dialog?.maxHeight);
    const height = geometry.dialog?.height;
    const client = geometry.viewport?.clientHeight;
    const scroll = geometry.viewport?.scrollHeight;
    const measured = [rowCount, maximum, height, client, scroll].every(Number.isFinite);
    const demand = measured && rowCount > 0 && scroll - client > tolerance;
    const unused = measured ? maximum - height : null;
    const unusedCapacityWhileRowsScroll = demand && unused > tolerance;
    return {
      pass: measured && !unusedCapacityWhileRowsScroll,
      measured, rowCount, tolerance, demand,
      scrollExcess: measured ? scroll - client : null,
      unusedDialogCapacity: unused,
      unusedCapacityWhileRowsScroll,
    };
  };
  // Capacity predicate end.
  // Description contract start.
  const descriptionContract = async (page, { runDir }) => {
  const out = { checks: [], captures: [] };
  const check = (name, pass, detail) => { out.checks.push({ name, pass, detail }); if (!pass) throw Error(name); };
  const settle = async () => {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).length === 0);
    await page.waitForTimeout(250);
  };
  try {
    for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
      const tag = String(viewport.width);
      await page.setViewportSize(viewport);
      await page.goto('http://grid-qa.invalid/?nested');
      const outerTrigger = page.getByRole('button', { name: '상위 업무 열기', exact: true });
      await outerTrigger.click();
      const outer = page.getByRole('dialog', { name: '상위 업무 편집', exact: true });
      await outer.waitFor();
      check(tag + ' outer absent description explicit', await outer.getAttribute('aria-describedby') === null);
      await page.getByTestId('picker-trigger').click();
      const inner = page.getByRole('dialog', { name: '기술 선택', exact: true });
      await inner.waitFor();
      await settle();
      const description = await inner.evaluate(el => {
        const id = el.getAttribute('aria-describedby');
        return { id, text: id ? document.getElementById(id)?.textContent : null, contentId: el.id, controls: document.querySelector('[data-testid="picker-trigger"]')?.getAttribute('aria-controls') };
      });
      check(tag + ' Entity description uses existing linked text', Boolean(description.id) && description.text === '원하는 기술을 검색하고 선택합니다.', description);
      check(tag + ' trigger controls actual nested dialog', description.controls === description.contentId && Boolean(description.contentId), description);
      if (viewport.width === 1440) {
        await inner.getByRole('searchbox', { name: '기술 검색', exact: true }).fill('24');
        await inner.getByRole('searchbox', { name: '기술 검색', exact: true }).press('Enter');
        await settle();
        await page.waitForTimeout(700);
        const geometry = await inner.evaluate(el => {
          const v = el.querySelector('.ag-grid-viewport');
          return { rows: el.querySelectorAll('.ag-row[row-id]').length, viewport: { clientHeight: v.clientHeight, scrollHeight: v.scrollHeight }, dialog: { height: el.getBoundingClientRect().height, maxHeight: getComputedStyle(el).maxHeight } };
        });
        const capacity = assessPickerCapacity(geometry);
        check('1440 final source capacity sample', capacity.pass, { geometry, capacity });
      }
      const meta = await inner.evaluate(el => ({ font: document.fonts.status, opacity: getComputedStyle(el).opacity, animations: document.getAnimations().filter(a => a.playState === 'running' && a.effect?.getTiming().iterations !== Infinity).length }));
      check(tag + ' stable capture', meta.font === 'loaded' && meta.opacity === '1' && meta.animations === 0, meta);
      const path = runDir + '/description-nested-' + tag + '.png';
      await page.screenshot({ path }); out.captures.push({ path, meta });
      await inner.getByRole('button', { name: '취소', exact: true }).click();
      await inner.waitFor({ state: 'hidden' });
      check(tag + ' nested cancel restores parent trigger', await page.getByTestId('picker-trigger').evaluate(el => el === document.activeElement));
      await outer.getByRole('button', { name: '업무 닫기', exact: true }).click();
      await outer.waitFor({ state: 'hidden' });
      check(tag + ' outer close restores original trigger', await outerTrigger.evaluate(el => el === document.activeElement));
      await page.goto('http://grid-qa.invalid/?noDescription');
      await page.getByTestId('picker-trigger').click();
      const absent = page.getByRole('dialog', { name: '기술 선택', exact: true });
      await absent.waitFor(); await settle();
      check(tag + ' Entity absent description opt out', await absent.getAttribute('aria-describedby') === null);
      check(tag + ' absent description trigger controls maintained', await absent.getAttribute('id') === await page.getByTestId('picker-trigger').getAttribute('aria-controls'));
      await absent.getByRole('button', { name: '취소', exact: true }).click();
      await absent.waitFor({ state: 'hidden' });
      check(tag + ' absent description cancel focus', await page.getByTestId('picker-trigger').evaluate(el => el === document.activeElement));
    }
  } catch (error) { out.failure = error.message; }
  out.passed = !out.failure && out.checks.every(x => x.pass);
  return out;
};
  // Description contract end.
  const basic = async(page,{runDir,stage})=>{
 const out={stage,observations:[],checks:[],captures:[]};
 const settle=async()=>{await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity).length===0);await page.waitForTimeout(700)};
 const dialog=()=>page.getByRole('dialog',{name:'기술 선택',exact:true});
 const measure=async label=>{await settle();const g=await dialog().evaluate(d=>{const r=e=>{if(!e)return null;const b=e.getBoundingClientRect(),s=getComputedStyle(e);return{x:b.x,y:b.y,width:b.width,height:b.height,bottom:b.bottom,scrollTop:e.scrollTop,clientHeight:e.clientHeight,scrollHeight:e.scrollHeight,maxHeight:s.maxHeight,overflowY:s.overflowY}};const grid=d.querySelector('[data-ssoo-data-grid]'),v=grid?.querySelector('.ag-grid-viewport');return{dialog:r(d),header:r(d.querySelector('[data-ssoo-dialog-header]')),body:r(d.querySelector('[data-ssoo-dialog-body]')),footer:r(d.querySelector('[data-ssoo-dialog-footer]')),grid:r(grid),gridBody:r(d.querySelector('[data-ssoo-grid-body]')),viewport:r(v),rows:d.querySelectorAll('.ag-row[row-id]').length,font:document.fonts.status,opacity:getComputedStyle(d).opacity,animations:document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity).length,window:{width:innerWidth,height:innerHeight}}});if(stage.startsWith('after')){g.stability=[];for(const ms of [80,160,320]){await page.waitForTimeout(ms);g.stability.push(await dialog().evaluate(el=>({dialog:el.getBoundingClientRect().height,grid:el.querySelector('[data-ssoo-grid-body]').getBoundingClientRect().height,body:el.querySelector('[data-ssoo-dialog-body]').getBoundingClientRect().height})));}const stable=g.stability.every(x=>Math.abs(x.grid-g.gridBody.height)<=2&&Math.abs(x.dialog-g.dialog.height)<=2);out.checks.push({name:label+' multi-time height stable',pass:stable,detail:g.stability});}if(stage.startsWith('after')){g.capacity=assessPickerCapacity(g);out.checks.push({name:label+' scrolling rows use available dialog capacity',pass:g.capacity.pass,detail:g.capacity});}out.observations.push({label,...g});return g};
 const check=(name,pass,detail)=>{out.checks.push({name,pass,detail})};
 const search=async value=>{const input=dialog().getByRole('searchbox',{name:'기술 검색',exact:true});await input.fill(value);await input.press('Enter');await page.waitForFunction(v=>JSON.parse(document.querySelector('[data-owner-state]').textContent).query===v,value)};
 const shot=async name=>{const g=await measure(name);if(g.font!=='loaded'||g.opacity!=='1'||g.animations)throw Error('unstable screenshot');const path=runDir+'/'+name+'.png';await page.screenshot({path});out.captures.push({path,meta:g});};
 try{
 for(const view of [{width:1440,height:1000},{width:390,height:844},{width:390,height:600}]){
 await page.setViewportSize(view);const tag=view.width+'x'+view.height;
 for(const mode of ['basic','hint','nested']){
 await page.goto('http://grid-qa.invalid/'+(mode==='basic'?'':'?'+mode));await page.getByRole('heading',{name:'선택기 높이 격리 검수'}).waitFor();if(mode==='nested')await page.getByRole('button',{name:'상위 업무 열기',exact:true}).click();await page.getByTestId('picker-trigger').click();await dialog().waitFor();
 const empty=await measure(tag+'-'+mode+'-empty');await search('24');const long=await measure(tag+'-'+mode+'-24');
 const capacity=assessPickerCapacity(long).unusedCapacityWhileRowsScroll;
 out.observations[out.observations.length-1].unusedCapacityWhileRowsScroll=capacity;
 check(tag+' '+mode+' header/footer visible',long.header.y>=long.dialog.y-1&&long.footer.bottom<=long.dialog.bottom+1&&long.dialog.bottom<=view.height-15,{header:long.header,footer:long.footer,dialog:long.dialog});
 if(mode==='basic'||view.height===600&&mode==='hint')await shot(tag+'-'+mode+'-24');
 const vp=dialog().locator('.ag-grid-viewport');const box=await vp.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+Math.min(box.height/2,60));await page.mouse.wheel(0,450);const scrolled=await measure(tag+'-'+mode+'-wheel');check(tag+' '+mode+' wheel and stable height',scrolled.viewport.scrollTop>0&&Math.abs(scrolled.gridBody.height-long.gridBody.height)<3,{before:long.gridBody.height,after:scrolled.gridBody.height,scroll:scrolled.viewport.scrollTop});
 await search('2');const short=await measure(tag+'-'+mode+'-2');check(tag+' '+mode+' short shrinks',short.gridBody.height<=long.gridBody.height+2,{empty:empty.gridBody.height,short:short.gridBody.height,long:long.gridBody.height});
 await search('error');const error=await measure(tag+'-'+mode+'-error');check(tag+' '+mode+' error and cancel available',await dialog().getByRole('button',{name:'취소',exact:true}).isEnabled()&&await dialog().getByText('조회하지 못했습니다. 다시 검색해 주세요.',{exact:true}).count()===1);if(mode==='basic'&&view.height===600)await shot(tag+'-error');
 await dialog().getByRole('button',{name:'취소',exact:true}).click();await dialog().waitFor({state:'hidden'});check(tag+' '+mode+' focus returns',await page.getByTestId('picker-trigger').evaluate(e=>e===document.activeElement));if(mode==='nested'){check(tag+' parent remains',await page.getByRole('dialog',{name:'상위 업무 편집',exact:true}).isVisible());await page.getByRole('button',{name:'업무 닫기',exact:true}).click();}
 }
 }
 }catch(e){out.failure=e.message}
 out.passed=!out.failure&&out.checks.every(x=>x.pass);return out;
};
  const transitions = async(page,{runDir,stage})=>{
 const out={stage,checks:[],observations:[],captures:[]};
 const d=()=>page.getByRole('dialog',{name:'기술 선택',exact:true});
 const settle=async()=>{await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>!JSON.parse(document.querySelector('[data-owner-state]').textContent).loading);await page.waitForFunction(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity).length===0);await page.waitForTimeout(700)};
 const read=async label=>{await settle();const g=await d().evaluate(el=>{const rect=e=>{if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {y:r.y,bottom:r.bottom,height:r.height,scrollTop:e.scrollTop,scrollHeight:e.scrollHeight,clientHeight:e.clientHeight,maxHeight:s.maxHeight}};const vp=el.querySelector('.ag-grid-viewport');return{dialog:rect(el),header:rect(el.querySelector('[data-ssoo-dialog-header]')),body:rect(el.querySelector('[data-ssoo-dialog-body]')),footer:rect(el.querySelector('[data-ssoo-dialog-footer]')),grid:rect(el.querySelector('[data-ssoo-data-grid]')),gridBody:rect(el.querySelector('[data-ssoo-grid-body]')),viewport:rect(vp),tail:rect(el.querySelector('[data-tail]')),font:document.fonts.status,opacity:getComputedStyle(el).opacity,animations:document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity).length,owner:JSON.parse(document.querySelector('[data-owner-state]').textContent),width:innerWidth,height:innerHeight}});if(stage.startsWith('after')){g.stability=[];for(const ms of [80,160,320]){await page.waitForTimeout(ms);g.stability.push(await d().evaluate(el=>({dialog:el.getBoundingClientRect().height,grid:el.querySelector('[data-ssoo-grid-body]').getBoundingClientRect().height,body:el.querySelector('[data-ssoo-dialog-body]').getBoundingClientRect().height})));}const stable=g.stability.every(x=>Math.abs(x.grid-g.gridBody.height)<=2&&Math.abs(x.dialog-g.dialog.height)<=2);out.checks.push({name:label+' multi-time height stable',pass:stable,detail:g.stability});}if(stage.startsWith('after')){g.capacity=assessPickerCapacity(g);out.checks.push({name:label+' scrolling rows use available dialog capacity',pass:g.capacity.pass,detail:g.capacity});}out.observations.push({label,...g});return g};
 const check=(name,pass,detail)=>out.checks.push({name,pass,detail});
 const search=async q=>{await d().getByRole('searchbox',{name:'기술 검색',exact:true}).fill(q);await d().getByRole('searchbox',{name:'기술 검색',exact:true}).press('Enter');await settle()};
 const shot=async label=>{const g=await read(label);if(g.font!=='loaded'||g.opacity!=='1'||g.animations)throw Error('unstable');const path=runDir+'/'+label+'.png';await page.screenshot({path});out.captures.push({path,meta:g})};
 try{
 for(const v of [{width:1440,height:1000},{width:390,height:844},{width:390,height:600}]){
 await page.setViewportSize(v);const tag=v.width+'x'+v.height;await page.goto('http://grid-qa.invalid/?scenario=transitions&selected');await page.getByTestId('picker-trigger').click();const empty=await read(tag+'-selected-empty');await search('24');const full=await read(tag+'-selected-24of20');await shot(tag+'-selected-24of20');check(tag+' async result with selected independent',full.owner.count===24&&full.owner.selected==='99'&&!full.owner.loading);
 const next=d().getByRole('button',{name:'다음 페이지',exact:true});await next.click();const page2=await read(tag+'-page2');check(tag+' page2 four shrinks',page2.owner.page===2&&page2.gridBody.height<=full.gridBody.height+2,{full:full.gridBody.height,page2:page2.gridBody.height});
 await search('2');const short=await read(tag+'-short2');check(tag+' short2 bounded',short.owner.count===2&&short.gridBody.height<=full.gridBody.height+2);
 await search('hint');const hint=await read(tag+'-dynamic-hint');await search('error');const error=await read(tag+'-footer-error');await shot(tag+'-footer-error');check(tag+' footer error stays inside surface',error.footer.bottom<=error.dialog.bottom+1&&error.dialog.bottom<=v.height-15,error.footer);
 const tail=d().getByRole('button',{name:'후보 안내 확인',exact:true});await tail.focus();await page.keyboard.press('Tab');const reached=await read(tag+'-tail-focus');check(tag+' trailing action reachable',await tail.isVisible()&&reached.tail.y>=reached.body.y-2&&reached.tail.bottom<=reached.body.bottom+2,{tail:reached.tail,body:reached.body});
 await search('24');if(v.width===1440){await page.setViewportSize({width:390,height:600});await read('resize-low');await page.setViewportSize(v);const back=await read('resize-PC-return');check('resize PC return stable',Math.abs(back.gridBody.height-full.gridBody.height)<=3,{before:full.gridBody.height,back:back.gridBody.height});}
 await d().getByRole('button',{name:'취소',exact:true}).click();await d().waitFor({state:'hidden'});check(tag+' cancel selected preserved focus',await page.getByTestId('picker-trigger').evaluate(e=>e===document.activeElement)&&JSON.parse(await page.locator('[data-owner-state]').textContent()).selected==='99');
 }
 }catch(e){out.failure=e.message}out.passed=!out.failure&&out.checks.every(x=>x.pass);return out;
};
  // Form contract start.
  const formContract = async (page,{runDir})=>{
 const out={checks:[],measurements:[],captures:[]};
 const check=(name,pass,detail)=>{out.checks.push({name,pass,detail});if(!pass)throw Error(name);};
 const settle=async()=>{await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity).length===0);await page.waitForTimeout(500);};
 const state=()=>page.locator('[data-form-state]').evaluate(e=>JSON.parse(e.textContent));
 const geometry=()=>page.getByRole('dialog',{name:'양식 후보 선택',exact:true}).evaluate(el=>{const v=el.querySelector('.ag-grid-viewport'),body=el.querySelector('[data-ssoo-dialog-body]'),footer=el.querySelector('[data-ssoo-dialog-footer]'),header=el.querySelector('[data-ssoo-dialog-header]'),form=el.querySelector('form[data-ssoo-dialog-form]'),tail=el.querySelector('[data-form-tail]');const rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,height:r.height}};return {rows:JSON.parse(document.querySelector('[data-form-state]').textContent).count,viewport:{clientHeight:v.clientHeight,scrollHeight:v.scrollHeight},dialog:{...rect(el),maxHeight:getComputedStyle(el).maxHeight},body:{...rect(body),scrollHeight:body.scrollHeight,clientHeight:body.clientHeight,scrollTop:body.scrollTop},footer:rect(footer),header:rect(header),tail:rect(tail),structure:body.parentElement===form&&footer.parentElement===form&&form.parentElement===el&&header.parentElement===el,formOverflow:getComputedStyle(form).overflowY,font:document.fonts.status,opacity:getComputedStyle(el).opacity};});
 const measure=async label=>{await settle();const a=await geometry();await page.waitForTimeout(160);const b=await geometry();await page.waitForTimeout(320);const c=await geometry();out.measurements.push({label,samples:[a,b,c]});const capacity=assessPickerCapacity(c);check(label+' capacity',capacity.pass,{capacity,geometry:c});check(label+' stable',Math.max(a.viewport.clientHeight,b.viewport.clientHeight,c.viewport.clientHeight)-Math.min(a.viewport.clientHeight,b.viewport.clientHeight,c.viewport.clientHeight)<=2,{heights:[a.viewport.clientHeight,b.viewport.clientHeight,c.viewport.clientHeight]});return c;};
 const capture=async label=>{const g=await geometry();check(label+' capture settled',g.font==='loaded'&&g.opacity==='1',g);const path=runDir+'/form-'+label+'.png';await page.screenshot({path});out.captures.push({path,meta:g});};
 try{
  await page.setViewportSize({width:1440,height:1000});await page.goto('http://grid-qa.invalid/?form');const trigger=page.getByRole('button',{name:'양식 열기',exact:true});await trigger.click();const dialog=page.getByRole('dialog',{name:'양식 후보 선택',exact:true});await dialog.waitFor();
  const initial=await measure('pc24');check('exact canonical form nesting',initial.structure&&initial.formOverflow==='visible',initial);
  await capture('pc24');
  await dialog.getByRole('button',{name:'하단 안내 전환',exact:true}).click();const feedback=await measure('pc-footer');check('long footer consumes grid allocation',feedback.footer.height>initial.footer.height&&feedback.viewport.clientHeight<initial.viewport.clientHeight,{initial,feedback});
  await dialog.getByRole('button',{name:'짧은 목록',exact:true}).click();const short=await measure('pc2');check('short demand compacts',short.viewport.clientHeight<feedback.viewport.clientHeight,{short,feedback});
  await dialog.getByRole('button',{name:'긴 목록',exact:true}).click();
  for(const v of [{width:390,height:844},{width:390,height:600}]){await page.setViewportSize(v);const g=await measure('mobile'+v.height);check('footer reachable '+v.height,g.footer.top>=g.dialog.top&&g.footer.bottom<=g.dialog.bottom+2&&g.footer.bottom<=v.height,{g});await dialog.getByRole('button',{name:'적용',exact:true}).focus();check('footer actual focus '+v.height,await dialog.getByRole('button',{name:'적용',exact:true}).evaluate(e=>e===document.activeElement));if(v.height===600)await capture('mobile-low');}
  const input=dialog.getByLabel('검수값',{exact:true});await input.fill('새 값');await input.press('Enter');check('Enter one owner submit ancestor zero',(await state()).submitted===1&&(await state()).ancestor===0,await state());
  await input.fill('');await input.press('Enter');check('native required prevents empty submit',(await state()).submitted===1&&(await state()).ancestor===0,await state());await input.fill('다시 값');await dialog.getByRole('button',{name:'적용',exact:true}).click();check('button one additional owner submit',(await state()).submitted===2&&(await state()).ancestor===0,await state());
  await page.setViewportSize({width:1440,height:1000});const back=await measure('pc-return');check('PC allocation returns',Math.abs(back.viewport.clientHeight-feedback.viewport.clientHeight)<=2,{back,feedback});await dialog.getByRole('button',{name:'양식 닫기',exact:true}).click();await dialog.waitFor({state:'hidden'});check('close focus returns',await trigger.evaluate(e=>e===document.activeElement));out.passed=true;
 }catch(e){out.passed=false;out.failure=e.message;}return out;
};
  // Form contract end.
  // Form scroll contract start.
  const formScrollContract = async (page,{runDir})=>{
 const out={checks:[],captures:[]};const check=(name,pass,detail)=>{out.checks.push({name,pass,detail});if(!pass)throw Error(name);};
 try{
 await page.setViewportSize({width:390,height:600});await page.goto('http://grid-qa.invalid/?form');await page.getByRole('button',{name:'양식 열기',exact:true}).click();const d=page.getByRole('dialog',{name:'양식 후보 선택',exact:true});await d.waitFor();await d.getByRole('button',{name:'하단 안내 전환',exact:true}).click();await page.evaluate(()=>document.fonts.ready);await page.waitForFunction(()=>document.getAnimations().filter(a=>a.playState==='running'&&a.effect?.getTiming().iterations!==Infinity).length===0);await page.waitForTimeout(700);
 const read=()=>d.evaluate(el=>{const r=e=>{const b=e.getBoundingClientRect();return {left:b.left,top:b.top,right:b.right,bottom:b.bottom,height:b.height,scrollTop:e.scrollTop,clientHeight:e.clientHeight,scrollHeight:e.scrollHeight}};const body=el.querySelector('[data-ssoo-dialog-body]'),feedback=el.querySelector('[data-ssoo-dialog-feedback]'),tail=el.querySelector('[data-form-tail]');return {body:r(body),feedback:r(feedback),tail:r(tail),footer:r(el.querySelector('[data-ssoo-dialog-footer]')),dialog:r(el),font:document.fonts.status,opacity:getComputedStyle(el).opacity};});
 const before=await read();check('low tail starts outside body clip',before.tail.bottom>before.body.bottom,{before});
 await page.mouse.move(before.body.left+8,before.body.top+Math.min(160,before.body.height/2));await page.mouse.wheel(0,180);await page.waitForTimeout(300);const bodyAfter=await read();check('actual body wheel reaches tail',bodyAfter.body.scrollTop>before.body.scrollTop&&bodyAfter.tail.top>=bodyAfter.body.top-2&&bodyAfter.tail.bottom<=bodyAfter.body.bottom+2,{before,after:bodyAfter});
 const tail=d.getByRole('button',{name:'목록 뒤 안내',exact:true});await tail.focus();check('visible tail gets real focus',await tail.evaluate(e=>e===document.activeElement));
 await page.mouse.move(bodyAfter.feedback.left+bodyAfter.feedback.right>0?(bodyAfter.feedback.left+bodyAfter.feedback.right)/2:100,bodyAfter.feedback.top+Math.min(70,bodyAfter.feedback.height/2));await page.mouse.wheel(0,1000);await page.waitForTimeout(300);const feedbackAfter=await read();check('actual feedback wheel reaches text end',feedbackAfter.feedback.scrollTop>before.feedback.scrollTop&&feedbackAfter.feedback.scrollHeight-feedbackAfter.feedback.clientHeight-feedbackAfter.feedback.scrollTop<=2,{before,after:feedbackAfter});
 const apply=d.getByRole('button',{name:'적용',exact:true});const box=await apply.boundingBox();check('footer apply remains in viewport',box.y>=feedbackAfter.footer.top&&box.y+box.height<=feedbackAfter.footer.bottom+2&&box.y+box.height<=600,{box,feedbackAfter});
 check('scroll capture settled',feedbackAfter.font==='loaded'&&feedbackAfter.opacity==='1',feedbackAfter);const path=runDir+'/form-mobile-low-scrolled.png';await page.screenshot({path});out.captures.push({path,meta:feedbackAfter});await d.getByRole('button',{name:'양식 닫기',exact:true}).click();await d.waitFor({state:'hidden'});out.passed=true;
 }catch(e){out.passed=false;out.failure=e.message;}return out;
};
  // Form scroll contract end.
  const descriptionResult = await descriptionContract(page, { runDir });
  const formResult = await formContract(page, { runDir });
  const formScrollResult = await formScrollContract(page, { runDir });
  const basicResult = await basic(page, { runDir, stage: 'after-promoted-basic' });
  const dynamicResult = await transitions(page, { runDir, stage: 'after-promoted-transitions' });
  return {
    passed: descriptionResult.passed && formResult.passed && formScrollResult.passed && basicResult.passed && dynamicResult.passed,
    functionalPassed: descriptionResult.passed && formResult.passed && formScrollResult.passed && basicResult.passed && dynamicResult.passed,
    checks: [...descriptionResult.checks, ...formResult.checks, ...formScrollResult.checks, ...basicResult.checks, ...dynamicResult.checks],
    description: descriptionResult,
    form: formResult,
    formScroll: formScrollResult,
    basic: basicResult,
    transitions: dynamicResult,
    scope: 'Synthetic actual components; not original SNS defect reproduction or runtime app acceptance',
  };
}
