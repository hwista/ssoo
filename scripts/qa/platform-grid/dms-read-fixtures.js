// Presentation fixtures only: retain real session/permissions/metadata; never write jobs or grants.
async page=>{
 const trace=[];await page.exposeFunction('readDmsFixtureTrace',()=>trace);
 await page.route(url=>url.origin==='http://localhost:3003'&&(url.pathname.startsWith('/api/access/documents/')||url.pathname.startsWith('/api/ingest/jobs')),async route=>{
 const req=route.request(),path=new URL(req.url()).pathname;
 if(req.method()!=='GET'){trace.push({path,method:req.method(),blocked:true});return route.fulfill({status:409,json:{error:'QA read-only fixture: writes disabled'}});}
 if(!['/api/access/documents/manageable','/api/ingest/jobs'].includes(path))return route.continue();
 const response=await route.fetch();if(!response.ok())return route.fulfill({response});const data=await response.json();
 if(path.endsWith('/manageable')){if(!data.length)throw Error('Fixture needs one real manageable document');const doc=data[0];doc.grants=[...doc.grants,{grantId:'qa-display-grant-active',principalType:'user',principalId:'qa-display-user',principalDisplayName:'QA 표시 전용 사용자',principalLoginId:'qa-display-user',role:'read',grantedAt:'2026-11-13T01:00:00Z',expiresAt:'2099-12-31T00:00:00Z',source:'direct'},{grantId:'qa-display-grant-expired',principalType:'organization',principalId:'qa-display-org',principalDisplayName:'QA 표시 전용 조직',role:'write',grantedAt:'2020-01-01T01:00:00Z',expiresAt:'2020-12-31T00:00:00Z',source:'request'}];trace.push({path,readResponseFixture:true,rows:doc.grants.length});return route.fulfill({response,json:[doc]});}
 if(!data.jobs?.length)throw Error('Fixture needs existing job shape');const base=data.jobs[0];data.jobs=['draft','pending_confirm','processing','published','failed','cancelled'].map((status,i)=>({...base,id:'qa-display-job-'+i,title:'QA 표시 전용 '+status,status,attemptCount:i,docPath:status==='published'?'docs/QA/'+ '긴문서경로'.repeat(6)+'.md':undefined,error:status==='failed'?'검수용 오류: 수집 실패 사유와 복구 작업이 같은 행에서 보이는지 확인합니다. '+ 'ABCDEF'.repeat(12):undefined}));trace.push({path,readResponseFixture:true,rows:data.jobs.length});return route.fulfill({response,json:data});
 });
 await page.addInitScript(()=>{const mark=()=>{if(!document.documentElement)return;document.documentElement.dataset.qaEvidence='read-response-fixture';};mark();document.addEventListener('DOMContentLoaded',mark,{once:true});});
 return {installed:true,evidence:'read-response-fixture',writes:'blocked'};
}
