async page => {
  const cases = __CASES__;
  const width = __WIDTH__;
  const out = 'output/playwright/platform-grid-standard-20261113/pms';
  const results = [], events = [];
  let current = '', navigating = false;
  const onFailed = request => events.push({case:current,kind:'request-failed',url:request.url().split('?')[0],reason:request.failure()?.errorText,duringNavigation:navigating});
  const onError = error => events.push({ case: current, kind: 'runtime', message: error.message });
  const onConsole = message => { if (message.type() === 'error') events.push({ case: current, kind: 'console', message: message.text() }); };
  const onResponse = response => { if (response.status() >= 400) events.push({ case: current, kind: 'http', status: response.status(), url: response.url().split('?')[0] }); };
  page.on('pageerror', onError); page.on('console', onConsole); page.on('response', onResponse); page.on('requestfailed',onFailed);
  const visibleButton = name => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first();
  await page.setViewportSize({ width, height: width < 768 ? 844 : 1000 });
  const measure = async () => page.evaluate(() => {
    const baseVisible = node => node.checkVisibility({checkOpacity:true}) && node.getBoundingClientRect().width > 0 && !node.closest('[aria-hidden="true"]');
    const activeDialog=[...document.querySelectorAll('[role="dialog"]')].filter(baseVisible).at(-1);
    const visible = node => baseVisible(node)&&(!activeDialog||activeDialog.contains(node));
    const rect = node => { const r = node.getBoundingClientRect(); return { x:r.x, y:r.y, width:r.width, height:r.height, right:r.right, bottom:r.bottom }; };
    const controls = cell => [...cell.querySelectorAll('button,a,input,select,[role="combobox"]')].filter(visible).map(node => {
      const r = rect(node), parent = rect(cell), style = getComputedStyle(node);
      return { tag:node.tagName, role:node.getAttribute('role'), label:(node.textContent || node.getAttribute('aria-label') || '').trim().slice(0,70), disabled:node.disabled, ...r, font:style.fontSize, opacity:style.opacity, padding:style.padding, outsideCell:r.x < parent.x - 1 || r.right > parent.right + 1 };
    });
    const gridCell = cell => {
      const bounds=rect(cell), style=getComputedStyle(cell), wrapper=cell.querySelector('.ag-cell-wrapper');
      const content=cell.querySelector('[data-ssoo-grid-cell-content]');
      const value=cell.querySelector('.ag-cell-value')||cell;
      let inner=content?rect(content):null;
      if(!inner&&value.textContent.trim()){const range=document.createRange();range.selectNodeContents(value);const r=range.getBoundingClientRect();if(r.height>0)inner={x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom};}
      const density=cell.closest('[data-ssoo-data-grid]')?.dataset.gridDensity;
      const expected=density==='comfortable'?8:4;
      return {id:cell.getAttribute('col-id'),text:cell.textContent.trim().slice(0,100),...bounds,padding:style.padding,valuePadding:getComputedStyle(value).padding,controls:controls(cell),wrapper:wrapper?rect(wrapper):null,content:inner,clearance:inner?{top:inner.y-bounds.y,bottom:bounds.bottom-inner.bottom,expectedTop:expected,expectedBottom:expected}:null};
    };
    return {
      grids: [...document.querySelectorAll('[data-ssoo-data-grid]')].filter(visible).map(root => ({
        id:root.dataset.gridId, ...rect(root), density:root.dataset.gridDensity,
        headers:[...root.querySelectorAll('.ag-header-cell[col-id]')].filter(visible).map(cell=>({ id:cell.getAttribute('col-id'), text:cell.textContent.trim(),...rect(cell),align:getComputedStyle(cell).textAlign })),
        rows:[...root.querySelectorAll('.ag-row[row-id]:not(.ag-opacity-zero)')].filter(row=>visible(row)&&row.closest('[data-ssoo-data-grid]')===root).map(row=>({id:row.getAttribute('row-id'),...rect(row),cells:[...row.querySelectorAll('.ag-cell')].map(gridCell)})),
        cards:[...root.querySelectorAll('[data-ssoo-mobile-record]')].filter(card=>visible(card)&&card.closest('[data-ssoo-data-grid]')===root).map(card=>({text:card.textContent.trim().slice(0,250),...rect(card),controls:controls(card)})),
        toolbar:[...root.querySelectorAll('[data-ssoo-grid-tools]')].filter(visible).map(node=>({ ...rect(node),padding:getComputedStyle(node).padding,controls:controls(node) })),
      })),
      tables:[...document.querySelectorAll('table')].filter(visible).map((table,index)=>({ index,...rect(table),density:table.dataset.ssooTableDensity,headers:[...table.querySelectorAll('th')].map(cell=>({text:cell.textContent.trim(),padding:getComputedStyle(cell).padding,align:getComputedStyle(cell).textAlign})),rows:[...table.querySelectorAll('tbody > tr')].map(row=>({text:row.textContent.trim().slice(0,400),cells:[...row.querySelectorAll('td')].map(cell=>({text:cell.textContent.trim().slice(0,160),padding:getComputedStyle(cell).padding,paddingLeft:parseFloat(getComputedStyle(cell).paddingLeft),paddingRight:parseFloat(getComputedStyle(cell).paddingRight),layout:cell.getAttribute('data-ssoo-table-cell-layout'),indent:cell.style.paddingLeft,...rect(cell),controls:controls(cell)}))}))})),
      documentWidth:document.documentElement.scrollWidth,viewportWidth:innerWidth,
    };
  });
  try {
    for (const c of cases) {
      current=c.id;await page.bringToFront();
      const result={id:c.id,width,mode:c.fixture?'browser-read-fixture':'real-server-read',path:c.route||c.path,params:c.params}; results.push(result);
      try {
        await page.evaluate(c=>{
          const userId=JSON.parse(localStorage.getItem('ssoo-auth')||'{}').state?.user?.userId;
          if(!userId)throw Error('Missing authenticated PMS identity');
          const now=new Date().toISOString();
          const home={id:'HOME',menuCode:'HOME',menuId:'home',title:'홈',path:'/home',closable:false,openedAt:now,lastActiveAt:now};
          const tab={id:'pms-standard-qa',menuCode:'pms-standard-qa',menuId:'pms-standard-qa',title:'공용 표시 검수',path:c.route||c.path,params:c.params,closable:true,openedAt:now,lastActiveAt:now};
          sessionStorage.setItem('ssoo-tabs',JSON.stringify({state:{ownerUserId:String(userId),tabs:[home,tab],activeTabId:tab.id},version:0}));
        },c);
        navigating=true;try{await page.goto('http://localhost:3002/',{waitUntil:'load'});}finally{navigating=false}
        await page.getByRole('tab',{name:'공용 표시 검수',exact:true}).waitFor({timeout:20000});
        await page.waitForLoadState('networkidle',{timeout:20000});
        if(c.params?.managementTab){const tab=page.getByTestId(`pms-management-tab-${c.params.managementTab}`);await tab.click();await tab.scrollIntoViewIfNeeded();}
        for(const section of c.sections||[])await page.getByRole('navigation',{name:section.nav,exact:true}).getByRole('button',{name:new RegExp(section.label)}).click();
        if(c.allRecords)await page.locator('label').filter({hasText:c.allRecords}).locator('select').filter({visible:true}).selectOption('all');
        if(c.reveal)await page.getByRole('button',{name:new RegExp('^'+c.reveal)}).filter({visible:true}).first().click();
        if(c.id.includes('roles'))await page.getByRole('button',{name:/관리자.*admin/}).filter({visible:true}).first().click();
        if(c.id.includes('templates')){
          const grid=page.locator('[data-grid-id="pms.templates.groups"]');
          const rowLinks=grid.locator('.ag-row [col-id="name"] button,[data-ssoo-mobile-record] dd button').filter({visible:true});
          const link=c.fixture?rowLinks.filter({hasText:'QA 표시 전용 표준 그룹'}).first():rowLinks.first();
          if(await link.count())await link.click();
        }
        if(c.id.includes('import-')){
          await visibleButton('기준정보 반입').click();
          const dialog=page.getByRole('dialog');
          await dialog.getByRole('button',{name:'CSV/TSV 파일',exact:true}).click();
          await dialog.locator('input[type="file"]').setInputFiles('scripts/qa/platform-grid/pms-import-read-only.csv');
          if(c.id.includes('import-result')){await dialog.getByRole('button',{name:'미리보기',exact:true}).click();await page.locator('[data-grid-id="pms.master.import-result"]').waitFor();}
        }
        if(c.id.includes('request-detail')){
          const grid=page.locator('[data-grid-id="pms.request.projects"]');
          if(width<768)await grid.getByRole('button',{name:'요청 요약 보기',exact:true}).first().click();
          else await grid.locator('.ag-row[row-id]:not(.ag-opacity-zero) [col-id="projectName"]').first().click();
          await page.locator('[data-grid-id="pms.request.detail"]').waitFor();
        }
        await page.waitForLoadState('networkidle',{timeout:20000});
        await page.waitForTimeout(250);
        result.snapshot=await page.locator('body').ariaSnapshot();
        result.measure=await measure();
        result.screenshots=[];
        const screenshot=`${out}/${c.id}-${width}.png`;await page.screenshot({path:screenshot,fullPage:true});result.screenshots.push(screenshot);
        const tables=page.locator('table').filter({visible:true});
        for(let i=0;i<await tables.count();i++){const path=`${out}/${c.id}-${width}-table-${i}.png`;await tables.nth(i).screenshot({path});result.screenshots.push(path);}
        result.tableHorizontal=[];
        for(let i=0;i<await tables.count();i++){
          const flow=await tables.nth(i).evaluate(table=>{const e=table.parentElement;const before={client:e.clientWidth,total:e.scrollWidth};e.scrollLeft=e.scrollWidth;const after=e.scrollLeft;e.scrollLeft=0;return {...before,after}});
          if(flow.total>flow.client+1)result.tableHorizontal.push({index:i,...flow});
        }
        if(width<768 && c.params?.managementTab){
          const owner=page.getByTestId(`pms-management-tab-${c.params.managementTab}`).locator('xpath=../../..');
          const cards=owner.locator('[class~="p-3"][class~="bg-card"][class~="border"], [data-testid="pms-review-pmr-prr-ledger-item"], [data-testid="pms-review-launch-feedback-item"], [data-testid="pms-review-event-list"] .md\\:hidden > div, [data-testid="pms-review-feedback-queue"] .md\\:hidden > div').filter({visible:true});
          result.ownerCards=[];
          for(let i=0;i<await cards.count();i++){
            const card=cards.nth(i);await card.scrollIntoViewIfNeeded();
            const path=`${out}/${c.id}-${width}-card-${i}.png`;await card.screenshot({path});result.screenshots.push(path);
            result.ownerCards.push(await card.evaluate(node=>({text:node.innerText,controls:[...node.querySelectorAll('button,input,select,[role="combobox"]')].map(c=>({label:(c.textContent||c.getAttribute('aria-label')||'').trim(),width:c.getBoundingClientRect().width,height:c.getBoundingClientRect().height,disabled:c.disabled}))})).catch(()=>({text:'measure-error'})));
          }
        }
        const activeDialog=page.getByRole('dialog').filter({visible:true}).last();
        const gridScope=await activeDialog.count()?activeDialog:page;
        const grids=gridScope.locator('[data-ssoo-data-grid]:not([aria-hidden="true"], [aria-hidden="true"] *)').filter({visible:true});
        for(let i=0;i<await grids.count();i++){const grid=grids.nth(i);const path=`${out}/${c.id}-${width}-grid-${i}.png`;await grid.scrollIntoViewIfNeeded();await grid.screenshot({path});result.screenshots.push(path);}
        const tools=grids.first().getByRole('button',{name:'열 설정',exact:true});
        if(await tools.count()){
          await tools.click();await page.getByRole('dialog').last().waitFor();
          result.columnDialog=await page.getByRole('dialog').last().innerText();
          await page.keyboard.press('Escape');
        }
        const horizontal=page.locator('.ag-body-horizontal-scroll-viewport').filter({visible:true});
        result.horizontal=[];
        for(let i=0;i<await horizontal.count();i++){const scroller=horizontal.nth(i);const before=await scroller.evaluate(e=>({client:e.clientWidth,total:e.scrollWidth}));if(before.total>before.client+1){await scroller.evaluate(e=>{e.scrollLeft=e.scrollWidth});result.horizontal.push({...before,after:await scroller.evaluate(e=>e.scrollLeft)});await scroller.evaluate(e=>{e.scrollLeft=0})}}
        result.assertions=[];
        if(c.id==='pms-codes') {
          for(const viewportWidth of [width,width<768?1440:390,width]) {
            await page.setViewportSize({width:viewportWidth,height:viewportWidth<768?844:1000});await page.waitForTimeout(500);
            const position=await page.locator('[aria-current="true"]').filter({visible:true}).first().evaluate(selected=>{
              const list=selected.closest('ul').parentElement,item=selected.getBoundingClientRect(),bounds=list.getBoundingClientRect();
              return {top:item.top,bottom:item.bottom,listTop:bounds.top,listBottom:bounds.bottom,scroll:list.scrollTop};
            });
            result.assertions.push({name:'selected code group visible after resize '+viewportWidth,pass:position.top>=position.listTop-1&&position.bottom<=position.listBottom+1,actual:position});
          }
        }
        if(c.id.includes('import-')) {
          const bounds=await page.getByRole('dialog').evaluate(dialog=>({client:dialog.clientWidth,total:dialog.scrollWidth}));
          result.assertions.push({name:'import dialog scrolls only its wide tables horizontally',pass:bounds.total<=bounds.client+1,actual:bounds});
          const actions=page.getByRole('dialog').getByRole('button',{name:/^(미리보기|적용|닫기)$/});
          for(let i=0;i<await actions.count();i++) {
            const action=actions.nth(i);await action.scrollIntoViewIfNeeded();
            const bounds=await action.evaluate(button=>{const r=button.getBoundingClientRect();return {label:button.textContent,left:r.left,right:r.right,width:innerWidth};});
            result.assertions.push({name:'import action remains reachable: '+bounds.label,pass:bounds.left>=0&&bounds.right<=bounds.width,actual:bounds});
          }
        }
        result.assertions.push({name:'retained table horizontal overflow remains scrollable',pass:result.tableHorizontal.every(t=>t.after>0),actual:result.tableHorizontal});
        const tableCells=result.measure.tables.flatMap(t=>t.rows.flatMap(r=>r.cells));
        result.assertions.push({name:'retained table shared12px horizontal padding',pass:tableCells.every(c=>c.paddingRight===12&&(c.paddingLeft===12||Boolean(c.indent))),actual:tableCells.filter(c=>c.paddingRight!==12||(c.paddingLeft!==12&&!c.indent)).map(c=>({text:c.text,left:c.paddingLeft,right:c.paddingRight,indent:c.indent}))});
        const gridRows=result.measure.grids.flatMap(g=>g.rows);
        result.assertions.push({name:'grid cell and row geometry consistent',pass:gridRows.every(r=>r.cells.every(c=>Math.abs(c.height-r.height)<2&&Math.abs(c.y-r.y)<2)),actual:gridRows.map(r=>({height:r.height,cellHeights:r.cells.map(c=>c.height)}))});
        const clearances=gridRows.flatMap(r=>r.cells).filter(c=>c.clearance);
        result.assertions.push({name:'actual grid content top and bottom clearance meets density',pass:clearances.every(c=>c.clearance.top>=c.clearance.expectedTop-1&&c.clearance.bottom>=c.clearance.expectedBottom-1),actual:clearances.filter(c=>c.clearance.top<c.clearance.expectedTop-1||c.clearance.bottom<c.clearance.expectedBottom-1).map(c=>({id:c.id,text:c.text,...c.clearance,height:c.height,contentHeight:c.content.height}))});
        const gridActions=result.measure.grids.flatMap(g=>g.rows.flatMap(r=>r.cells.flatMap(c=>c.controls)).concat(g.cards.flatMap(c=>c.controls))).filter(c=>['BUTTON','A'].includes(c.tag)&&c.role!=='checkbox');
        result.assertions.push({name:'AG row action controls meet32or40',pass:gridActions.every(c=>c.height>=(width<768?39.5:31.5)),actual:gridActions.filter(c=>c.height<(width<768?39.5:31.5)).map(c=>({label:c.label,height:c.height}))});
        const tableControls=result.measure.tables.flatMap(t=>t.rows.flatMap(r=>r.cells.flatMap(c=>c.controls))).filter(c=>c.tag==='BUTTON'&&c.role!=='checkbox'&&c.label&&!c.label.includes('Close'));
        result.assertions.push({name:'row action controls meet32or40',pass:tableControls.every(c=>c.height>=(width<768?39.5:31.5)),actual:tableControls.filter(c=>c.height<(width<768?39.5:31.5)).map(c=>({label:c.label,height:c.height}))});
        if(width<768&&result.ownerCards){
          const actions=result.ownerCards.flatMap(c=>c.controls).filter(c=>['삭제','숨기기'].includes(c.label));
          result.assertions.push({name:'mobile short action label stays on one40px line',pass:actions.every(c=>c.height>=39.5&&c.height<=40.5),actual:actions.map(c=>({label:c.label,width:c.width,height:c.height}))});
        }
        result.assertions.push({name:'page does not horizontally overflow',pass:result.measure.documentWidth<=width+1,actual:result.measure.documentWidth});
        if(c.fixture){
          const expect=(name,pass,actual)=>result.assertions.push({name,pass,actual});
          const body=await page.locator('body').innerText();
          expect('QA sample visible',body.includes('QA 표시 전용'),body.includes('QA 표시 전용'));
          const tab=c.params?.managementTab;
          const expectedTableCount=c.ownerTables??1;
          if(width>=768&&tab&&tab!=='members'){
            expect('owner tables rendered',result.measure.tables.length===expectedTableCount,result.measure.tables.length);
            expect('all owner tables contain rows',result.measure.tables.every(t=>t.rows.length>0),result.measure.tables.map(t=>t.rows.length));
          }
          for(const text of c.expectedTexts||[])expect('visible '+text,body.includes(text),body.includes(text));
          if(width>=768&&tab){
            const fields=result.measure.tables.flatMap(t=>t.rows.flatMap(r=>r.cells.flatMap(c=>c.controls))).filter(c=>['INPUT','SELECT'].includes(c.tag)||c.role==='combobox');
            expect('row edit fields at least64px',fields.every(c=>c.width>=63.5),fields.map(c=>({label:c.label,width:c.width})));
          }
          if(c.reviewApprovals){
            const ledger=page.getByTestId('pms-review-pmr-prr-ledger-item').filter({visible:true});
            expect('PMR/PRR seven branch rows',await ledger.count()===7,await ledger.count());
            const own=ledger.filter({hasText:'QA 표시 전용 PMR/PRR approval_requested'}).first();
            const other=ledger.filter({hasText:'QA 표시 전용 PMR/PRR 다른 승인자'}).first();
            expect('designated approver enabled',await own.getByRole('button',{name:'승인',exact:true}).isEnabled(),null);
            expect('other approver disabled',await other.getByRole('button',{name:'승인',exact:true}).isDisabled(),null);
          }
          if(!tab&&!c.id.includes('templates')&&!c.id.includes('import-'))expect('fixture grid has rows or cards',result.measure.grids.some(g=>g.rows.length||g.cards.length),result.measure.grids.map(g=>({id:g.id,rows:g.rows.length,cards:g.cards.length})));
          if(c.id.includes('import-result'))expect('four import preview statuses',result.measure.grids.some(g=>g.id==='pms.master.import-result'&&(g.rows.length===4||g.cards.length===4)),result.measure.grids.map(g=>({id:g.id,rows:g.rows.length,cards:g.cards.length})));
          if(c.id.includes('request-detail'))expect('request detail own grid has a row or card',result.measure.grids.some(g=>g.id==='pms.request.detail'&&(g.rows.length>0||g.cards.length>0)),result.measure.grids.map(g=>({id:g.id,rows:g.rows.length,cards:g.cards.length})));
          if(tab==='members')expect('two members',result.measure.grids.some(g=>g.id==='pms.project.members'&&(g.rows.length>=2||g.cards.length>=2)),null);
          if(c.id.includes('templates')||c.id.includes('import-'))expect('retained rows rendered',result.measure.tables.length>0&&result.measure.tables.every(t=>t.rows.length>0),result.measure.tables.map(t=>t.rows.length));
        }
        result.status=result.assertions.every(a=>a.pass)?'measured':'failed-assertion';
      }catch(error){result.status='failed';result.error=error.message;result.body=(await page.locator('body').innerText()).slice(-3000)}
    }
    return {results,events,fixtureTrace:await page.evaluate(async()=>typeof window.readPmsFixtureTrace==='function'?await window.readPmsFixtureTrace():[])};
  }finally{page.off('pageerror',onError);page.off('console',onConsole);page.off('response',onResponse);page.off('requestfailed',onFailed)}
}
