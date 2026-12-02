// Shared frame/body evidence collector. Business flows are verified separately.
export const inspectWorkspaceBody=async (page,{cases,width,height,baseUrl,storageKey,skipNavigation=false,outputPath}) => {
 const results=[],events=[],expectedAborts=[];let current='';
 const pending=new Set();let lastRead=Date.now();
 page.removeAllListeners('request');page.removeAllListeners('requestfinished');
 page.on('request',r=>{if(/\/api\/(?:bms|codes|business-years)(?:\/|\?|$)/.test(r.url())){pending.add(r);lastRead=Date.now();}});
 page.on('requestfinished',r=>{if(pending.delete(r))lastRead=Date.now();});
 page.removeAllListeners('console');page.removeAllListeners('pageerror');page.removeAllListeners('response');page.removeAllListeners('requestfailed');
 page.on('console',m=>{if(m.type()==='error')events.push({current,kind:'console',message:m.text()})});
 page.on('requestfailed',r=>{if(pending.delete(r))lastRead=Date.now();const e={current,kind:'request',url:r.url().split('?')[0],message:r.failure()?.errorText};if(e.message==='net::ERR_ABORTED'&&(e.url.endsWith('/notifications/events')||(!e.url.includes('/api/')&&(r.headers().rsc==='1'||r.headers()['next-router-prefetch']==='1'))))expectedAborts.push(e);else events.push(e)});
 page.on('pageerror',e=>events.push({current,kind:'runtime',message:e.message}));
 page.on('response',r=>{if(r.status()>=400)events.push({current,kind:'http',status:r.status(),url:r.url().split('?')[0]})});
 page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:height ?? (width===390?844:width===1280?720:1080)});
 for(const c of cases){
  if(!skipNavigation)await page.waitForTimeout(3500);
  current=c.id;const r={id:c.id,route:c.route,width};results.push(r);
  try{
   if(!skipNavigation){await page.evaluate(key=>sessionStorage.removeItem(key),storageKey);
   await page.goto(baseUrl+c.route,{waitUntil:'domcontentloaded'});
   await page.getByRole('button',{name:'사용자 메뉴',exact:true}).waitFor();
   await page.locator('[data-ssoo-page-frame]:visible').last().waitFor();
   if(c.click)await page.getByRole(c.clickRole ?? 'button',{name:c.click,exact:true}).click();}
   if(c.clickRole==='tab')await page.getByRole('tab',{name:c.click,exact:true,selected:true}).waitFor();
   await page.locator('[data-ssoo-page-frame]:visible').last().evaluate(e=>{e.scrollTop=0;for(const n of e.querySelectorAll('*'))if(n.scrollTop)n.scrollTop=0});
   const started=Date.now();
   while(pending.size||Date.now()-lastRead<500){if(Date.now()-started>30000)throw Error('BMS reads did not settle');await page.waitForTimeout(100);}
   await page.waitForTimeout(300);
   await page.waitForFunction(()=>[...document.querySelectorAll('[data-ssoo-page-frame]')].filter(e=>e.checkVisibility()).every(e=>{
    const walker=document.createTreeWalker(e,NodeFilter.SHOW_TEXT);let node;
    while(node=walker.nextNode()){
     const parent=node.parentElement;
     if(parent&&!parent.closest('.ag-aria-description-container')&&parent.checkVisibility({checkOpacity:true,checkVisibilityCSS:true})&&/불러오는 중|불러오고 있습니다|결과 가져오는 중|로딩 중|운영 상태를 확인하는 중입니다/.test(node.textContent))return false;
    }
    return true;
   }),{},{timeout:15000});
   r.visibleText=await page.locator('[data-ssoo-page-frame]:visible').last().innerText();
   if(/timeout of|불러오지 못했습니다|문제가 발생했습니다|오류가 발생했습니다/.test(r.visibleText))throw Error('Visible runtime error: '+r.visibleText.slice(-500));
   r.layout=await page.evaluate(()=>{
    const box=e=>{const b=e.getBoundingClientRect();return{x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom}};
    const visible=e=>e.checkVisibility()&&e.getBoundingClientRect().width>0;
    const f=[...document.querySelectorAll('[data-ssoo-page-frame]')].filter(visible).at(-1),s=getComputedStyle(f);
    let parent=f.parentElement;while(parent&&parent.getBoundingClientRect().width===0)parent=parent.parentElement;
    const insets=e=>{let sum=0;for(let n=e;n&&n.parentElement!==f;n=n.parentElement){const parent=n.parentElement;if(!parent)break;const cs=getComputedStyle(parent);sum+=(parseFloat(cs.paddingBottom)||0)+(parseFloat(cs.borderBottomWidth)||0);for(let next=n.nextElementSibling;next;next=next.nextElementSibling)if(visible(next)&&getComputedStyle(next).position!=='absolute')sum+=next.getBoundingClientRect().height+(parseFloat(cs.rowGap)||0);if(parent.hasAttribute('data-ssoo-workspace-content-lane'))break;}return sum;};
    const b=f.querySelector('[data-ssoo-content-page-template]');
    const h=f.querySelector('[data-ssoo-page-header]');
    const lane=f.querySelector('[data-ssoo-workspace-content-lane]');
    return {frame:{...box(f),client:f.clientHeight,scroll:f.scrollHeight,clientWidth:f.clientWidth,overflowY:s.overflowY},parent:box(parent),padding:[s.paddingLeft,s.paddingRight,s.paddingBottom],body:b?box(b):null,header:h?box(h):null,lane:lane?{...box(lane),scroll:lane.scrollHeight,client:lane.clientHeight}:null,regions:[...f.querySelectorAll('[data-ssoo-workspace-results], [data-ssoo-data-workspace-content], [data-ssoo-collection-viewport="workspace"]')].filter(visible).map(e=>({tag:e.tagName,...box(e),bottomInset:insets(e),client:e.clientHeight,scroll:e.scrollHeight})),settings:f.querySelector('[data-ssoo-settings-content]')?{...box(f.querySelector('[data-ssoo-settings-content]')),client:f.querySelector('[data-ssoo-settings-content]').clientHeight,scroll:f.querySelector('[data-ssoo-settings-content]').scrollHeight}:null,profile:f.querySelector('[data-ssoo-shared-surface-content]')?box(f.querySelector('[data-ssoo-shared-surface-content]').firstElementChild):null,grids:[...f.querySelectorAll('[data-grid-id]')].filter(visible).map(g=>({id:g.dataset.gridId,view:g.dataset.gridView,mode:g.dataset.gridHeightMode,box:box(g),body:box(g.querySelector('[data-ssoo-grid-body]')),footer:g.querySelector('[data-ssoo-grid-footer]')?box(g.querySelector('[data-ssoo-grid-footer]')):null,filters:[...g.querySelectorAll('.ag-floating-filter input')].filter(visible).length})),overflow:document.documentElement.scrollWidth>innerWidth+1};
   });
   const {frame,parent,body,header,padding,profile}=r.layout;
   const max=c.bodyKind==='search'?Infinity:1325;
   r.expectedWidth=Math.min(parent.w,max+32);
   r.checks={width:Math.abs(frame.w-r.expectedWidth)<2,center:Math.abs((frame.x+frame.w/2)-(parent.x+parent.w/2))<2,padding:padding.every(p=>p==='16px'),body:body&&Math.abs(body.x-frame.x-16)<2&&Math.abs(body.w-frame.clientWidth+32)<2&&(Math.abs(body.bottom-frame.bottom+16)<2||(frame.scroll>frame.client&&frame.overflowY==='auto'&&body.h>=(width===390?320:256))),header:header&&Math.abs(header.x-body.x)<2&&Math.abs(header.w-body.w)<2,profile:!profile||Math.abs(profile.x-body.x)<2&&Math.abs(profile.w-body.w)<2,overflow:!r.layout.overflow};
   if(c.bodyKind==='grid'){
     r.checks.fillMode=r.layout.grids.length>0&&r.layout.grids.every(g=>g.mode==='fill');
     r.checks.expectedGrid=(c.expected ?? []).every(id=>r.layout.grids.some(g=>g.id===id));
     r.checks.resultRegion=r.layout.regions.length>0;
     r.checks.readableBodyViewport=r.layout.lane.h>=(width===390?320:256)-1;
     r.checks.bodyNotCollapsed=r.layout.grids.every(g=>g.body.h>=70);
   }
   if(c.bodyKind==='grid'&&r.layout.regions.length&&r.layout.lane){
     const last=r.layout.regions.at(-1);r.unusedBottom=r.layout.lane.bottom-last.bottom;
     r.checks.remainingHeight=r.unusedBottom<=2+last.bottomInset;
   }
   if(c.primary){
     const primary=page.locator('[data-ssoo-page-frame]:visible').last().locator(c.primary).filter({visible:true});
     r.checks.primaryPresent=['grid','form'].includes(c.bodyKind) ? await primary.count()===1 : await primary.count()>0;
     if(r.checks.primaryPresent && ['grid','form'].includes(c.bodyKind)){
       r.primary=await primary.evaluate(e=>{const b=e.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,bottom:b.bottom,scroll:e.scrollHeight,client:e.clientHeight}});
       const lane=page.locator('[data-ssoo-page-frame]:visible').last().locator('[data-ssoo-workspace-content-lane], [data-ssoo-settings-content], [data-ssoo-shared-surface-content]');
       const lb=await lane.boundingBox();
       r.checks.primaryFills=c.bodyKind==='grid' ? r.layout.regions.length>0&&r.checks.remainingHeight===true : lb.y+lb.height-r.primary.bottom<=2;
       if(c.bodyKind!=='grid')r.checks.primaryAllocation=Math.abs(r.primary.h-Math.max(width===390?320:256,lb.y+lb.height-r.primary.y))<2;
       r.checks.primaryUsable=r.primary.h>=(width===390?320:256)-1;
       if(c.bodyKind==='form'){
         const scroll=primary.locator('[data-ssoo-section-scroll]');
         r.checks.innerScrollOwner=await scroll.count()===1&&await scroll.evaluate(e=>getComputedStyle(e).overflowY==='auto');
         const before=await primary.boundingBox();await scroll.evaluate(e=>e.scrollTop=e.scrollHeight);const after=await primary.boundingBox();
         r.checks.stableBoundary=Math.abs(before.y-after.y)<1&&Math.abs(before.height-after.height)<1;
         const sb=await scroll.boundingBox();r.checks.scrollContained=sb.x>=before.x&&sb.x+sb.width<=before.x+before.width+1&&sb.y+sb.height<=before.y+before.height+1;
         await scroll.evaluate(e=>e.scrollTop=0);
       }

     }
   }
   r.passed=Object.values(r.checks).every(Boolean);
   await page.screenshot({path:outputPath+'/final-'+c.id+'-'+width+'.png'});
   if(r.layout.regions.length){ const footer=page.locator('[data-ssoo-grid-footer]:visible, [data-ssoo-collection-footer]:visible').last(); if(await footer.count()){await footer.scrollIntoViewIfNeeded();await page.screenshot({path:outputPath+'/reached-'+c.id+'-'+width+'.png'});} }
  }catch(e){r.error=e.message;r.passed=false;}
 }
 return {results,events,expectedAborts,passed:results.every(r=>r.passed)&&events.length===0};
};

