async page => {
  const userId=await page.evaluate(()=>String(JSON.parse(localStorage.getItem('ssoo-auth')).state.user.userId));
  const condition={projectId:99001303,statusCode:'execution',conditionCode:'QA-COND-HELPER',requiresDeliverable:true,isChecked:false,memo:'QA 표시 전용 종료조건 helper 호출 검수',eventId:'990701',event:{eventId:'990701',eventName:'QA 표시 전용 리뷰 이벤트'},approvalSteps:['pending','approved','rejected','skipped'].map((approvalStatusCode,index)=>({approvalStepId:String(990901+index),sequenceNo:index+1,approverUserId:index===0?userId:'990099',approvalStatusCode}))};
  await page.route('**/api/projects/99001303/close-conditions**',async route=>{
    if(new URL(route.request().url()).pathname!=='/api/projects/99001303/close-conditions'||route.request().method()!=='GET')return route.fallback();
    return route.fulfill({status:200,headers:{'access-control-allow-origin':'http://localhost:3002','access-control-allow-credentials':'true'},json:{success:true,data:[condition],message:'QA browser read helper fixture — not persisted'}});
  });
  return {mode:'browser-read-interception-only',case:'closeConditions helper caller',rows:1};
}
