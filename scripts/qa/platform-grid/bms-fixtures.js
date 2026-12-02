/* Presentation-only browser fixtures. Never use as API/DB correctness evidence.
 * installBmsFixtures(page) intercepts this browser's BMS reads, never writes DB.
 * Unknown GET requests retain actual behavior; all BMS mutations are blocked.
 * billing-split-preview POST is a pure mocked calculation and is fulfilled locally.
 */
const schemas = require('./bms-fixture-schema.js');
const copy = value => JSON.parse(JSON.stringify(value));
const make = (type, extra = {}) => Object.assign(copy(schemas[type]), extra);
const year = 2026;
const now = '2026-11-13T01:00:00.000Z';
const monthly = Array.from({ length: 12 }, (_, i) => i === 0 ? 1234567890 : i === 1 ? -123456789 : 10000000 + i);
const filters = { ownerOrganizationId: '', year, baseYear: year, businessType: '', industryLine: '', region: 'all', search: '', status: 'all', sort:'customer-asc', mode: 'source-compatible' };
const line = (id, category = 'product', amount = 1234567890) => make('BmsContractLine', { id, category, label: 'QA 긴 항목명 · 공용 셀 간격 확인', quantity: 1, unitPrice: amount, amount, marginRate: 12.5, truncUnit: 1, department: '검증 소속', memberName: '검증 담당', grade: '고급', serviceType: 'internal', revenueUnitPrice: amount });
const contract = make('BmsContract', { id: 'qa-grid-contract', code: 'QA-2026-001', customerName: 'QA 긴 고객사 이름 주식회사', contractName: 'QA 계약 금액·기간·작업 정렬 검증', ownerName: '검증 담당자', businessType: 'SI', industryLine: '제조', region: 'domestic', status: 'active', confirmed: true, contractStartDate: '2026-01-01', contractEndDate: '2026-12-31', wbsCode: 'QA-WBS-2026', paymentTermCode: 'CASH', revenueSubtotal: 1234567890, revenueTotal: 1234567890, costTotal: 987654321, externalCostTotal: 800000000, marginTotal: 246913569, marginRate: 20, specialDiscountType: 'amount', specialDiscountValue: 0, specialDiscountAmount: 0, revenueLines: [line('qa-revenue', 'product', 1224567890), line('qa-service', 'service', 10000000)], costLines: [line('qa-cost-product', 'product', 600000000), line('qa-cost', 'internal-cost', 200000000), {...line('qa-cost-external', 'external-cost', 187654321),serviceType:'external'}], billingPlan: [{id:'qa-billing',billingYm:'2026-11',revenueAmount:1234567890,externalCostAmount:800000000}], updatedAt: now });
const draftContract = { ...contract, id: 'qa-grid-draft', code: 'QA-2026-002', contractName: 'QA 수정 가능한 계약', status: 'review', confirmed: false };
const contractList = make('BmsContractListResponse', { items: [contract,draftContract], summary: {...schemas.BmsContractSummary,totalCount:2,filteredCount:2,reviewCount:1,activeCount:1,grossMarginRate:20,activeFilters:filters} });
const billing = make('BmsContractBillingActualResponse', { contractId: contract.id, contractCode:contract.code, confirmed:true, planLines:contract.billingPlan, actualLines:[{id:'qa-actual',billingYm:'2026-11',revenueAmount:1111111111,externalCostAmount:777777777}] });
const opportunity = make('BmsOpportunity', { ...contract, id:'qa-grid-opportunity',groupId:'qa-grid-group',opportunityName:'QA 수주금액·이전 차수 비교',status:'proposal',priority:'high',version:2,versionCount:2,isLatest:true,confirmed:false,contractCreated:false,expectedStartDate:'2026-01-01',expectedEndDate:'2026-12-31',quoteStatus:'draft',revenueLines:contract.revenueLines,costLines:contract.costLines });
const previousOpportunity = make('BmsOpportunityVersionSummary',{...opportunity,id:'qa-grid-opportunity-v1',version:1,isLatest:false,revenueTotal:1000000000,costTotal:900000000,marginTotal:100000000,marginRate:10});
const confirmedOpportunity={...opportunity,id:'qa-grid-opportunity-confirmed',groupId:'qa-confirmed-group',opportunityName:'QA 확정 영업기회 계약서 라디오',confirmed:true,version:1,versionCount:1};
const opportunities = make('BmsOpportunityListResponse',{items:[opportunity,confirmedOpportunity],summary:{...schemas.BmsOpportunitySummary,totalCount:2,filteredCount:2,activeFilters:filters}});
const quote = make('BmsOpportunityQuotePreview',{ productLines:[make('BmsQuotePreviewLine',{...contract.revenueLines[0],lineNo:1})], serviceLines:[make('BmsQuotePreviewLine',{...contract.revenueLines[1],lineNo:2})] });
quote.workflow.sourceOpportunityId=opportunity.id; quote.workflow.previewStatus='candidate'; quote.workflow.issuedAt='2026-11-13'; quote.workflow.validUntil='2026-12-13'; quote.summary.quoteTotal=1234567890;
const planYears=Array.from({length:3},(_,i)=>make('BmsBusinessPlanRowYear',{lineId:'qa-plan-line-'+i,targetYear:year+i,revenueAmount:1234567890,externalCostAmount:800000000,marginAmount:434567890,monthlyRevenueAmounts:monthly,monthlyExternalCostAmounts:monthly.map(x=>Math.round(x*.7)),monthlyRevenueInputMode:'manual',monthlyExternalCostInputMode:'manual'}));
const planRows=[make('BmsBusinessPlanRow',{rowCode:'qa-plan-row',businessType:'SI',industryLine:'제조',ownerName:'검증 담당자',businessName:'QA 사업계획 삭제 열과 고정 열 확인',wbsCode:'QA-WBS-2026',region:'domestic',years:planYears})];
const plan=make('BmsBusinessPlan',{id:'qa-grid-plan',code:'QA-PLAN-2026',planName:'QA 입력 가능한 사업계획',baseYear:year,status:'draft',confirmed:false,version:1,filters,rowCount:1,rows:planRows,lines:planYears.map((y,i)=>make('BmsBusinessPlanLine',{...planRows[0],id:y.lineId,lineCode:'qa-line-'+i,targetYear:y.targetYear,monthlyPlanRevenueAmounts:y.monthlyRevenueAmounts,monthlyPlanExternalCostAmounts:y.monthlyExternalCostAmounts,monthlyPlanInputMode:'manual',monthlyPlanExternalCostInputMode:'manual'}))});
const previewYears=planYears.map(y=>make('BmsBusinessPlanPreviewYear',{year:y.targetYear,monthlyPlanRevenueAmounts:y.monthlyRevenueAmounts,monthlyPlanExternalCostAmounts:y.monthlyExternalCostAmounts}));
const planPreview=make('BmsBusinessPlanPreviewResponse',{years:previewYears,rows:[make('BmsBusinessPlanPreviewRow',{key:'qa-preview-plan',businessType:'SI',industryLine:'제조',ownerName:'검증 담당자',region:'domestic',years:previewYears})]});
planPreview.summary={...planPreview.summary,baseYear:year,rowCount:1,yearCount:3,activeFilters:filters,businessTypeOptions:['SI'],industryLineOptions:['제조']};
const planList=make('BmsBusinessPlanListResponse',{items:[plan],summary:{...schemas.BmsBusinessPlanListSummary,baseYear:year,rowCount:1,draftCount:1,activeFilters:filters}});
const performanceMonths=Array.from({length:12},(_,i)=>make('BmsBusinessPlanPerformanceMonth',{month:i+1}));
const planPerformance=make('BmsBusinessPlanPerformanceResponse',{months:performanceMonths,rows:[make('BmsBusinessPlanPerformanceRow',{key:'qa-performance',label:'QA 사업계획 실적',businessType:'SI',industryLine:'제조',ownerName:'검증 담당자',region:'domestic',source:'confirmed-plan',wbsCode:'QA-WBS-2026',months:performanceMonths,total:performanceMonths[0]})]});
planPerformance.summary={...planPerformance.summary,year,rowCount:1,activeFilters:filters,confirmedPlanAvailable:true,confirmedPlanId:plan.id,confirmedPlanCode:plan.code,confirmedPlanName:plan.planName,confirmedPlanVersion:1};
const contractMonths=Array.from({length:12},(_,i)=>make('BmsContractPerformanceMonth',{month:i+1}));
const contractPerformance=make('BmsContractPerformanceResponse',{items:[make('BmsContractPerformanceRow',{...contract,contractId:contract.id,contractCode:contract.code,hasBillingPlanInYear:true,months:contractMonths,total:contractMonths[0]})]});
contractPerformance.summary={...contractPerformance.summary,year,contractCount:1,activeFilters:filters};
const internalItems=['labor','other','dept_adj','svc','dept_common'].map((itemCode,i)=>make('BmsCostPlanInternalSourceItem',{itemCode,itemName:['인건비','기타','부서조정','서비스','부서공통'][i],monthlyPlanAmounts:monthly,monthlyActualAmounts:monthly.map(x=>x+1000)}));
const vendor={id:'qa-vendor',targetYear:year,vendorName:'QA 긴 공급업체 이름 주식회사',wbs:[{id:'qa-map',wbsCode:'QA-WBS-2026',contractId:contract.id},{id:'qa-map2',wbsCode:'QA-WBS-2027',contractId:contract.id}],updatedAt:now};
const amsRows=vendor.wbs.map(w=>make('BmsCostPlanAmsSourceExternalCostRow',{vendorId:vendor.id,vendorName:vendor.vendorName,wbsCode:w.wbsCode,monthlyPlanAmounts:monthly,monthlyActualAmounts:monthly.map(x=>x+987654321)}));
const costMonths=Array.from({length:12},(_,i)=>make('BmsCostPlanPreviewMonth',{month:i+1}));
const costRow=make('BmsCostPlanPreviewRow',{key:'qa-cost-diagnostic',businessType:'SI',industryLine:'제조',ownerName:'검증 담당자',region:'domestic',wbsCode:'QA-WBS-2026',amsReadiness:'blocked',amsMappingStatus:'mapped',amsVendorName:vendor.vendorName,amsVendorContractNo:'QA-VENDOR-2026',blockedReasons:['QA 긴 오류 사유 · 수정 위치와 작업 간격 확인'],months:costMonths});
const costPreview=make('BmsCostPlanPreviewResponse',{months:costMonths,rows:[costRow],internalCostSourceGrid:{targetYear:year,items:internalItems,boundaryNotice:'QA presentation only'},amsSourceWorkspace:{targetYear:year,eligibleWbs:vendor.wbs.map(w=>make('BmsCostPlanAmsSourceEligibleWbs',{...w,contractId:contract.id,contractCode:contract.code})),vendors:[vendor],externalCostRows:amsRows,boundaryNotice:'QA presentation only'}});
costPreview.summary={...costPreview.summary,year,rowCount:1,activeFilters:filters};
const attempts=make('BmsOperationAttemptListResponse',{items:[make('BmsOperationAttempt',{id:'qa-attempt',target:'dms',action:'contract-dms-lifecycle',sourceEntityId:contract.id,sourceEntityType:'contract',status:'failed',attemptNumber:2,correlationId:'qa-grid-long-correlation-2026-11-13',ownerHref:'/contracts?selected='+contract.id,sourceHref:'/contracts?selected='+contract.id,retryable:true,recoveryStatus:'unresolved',recoverySummary:'QA 소유 프로그램에서 원인을 확인한 뒤 재시도',errorMessage:'QA 인증 설정이 준비되지 않았습니다. 작업 버튼과 오류 정보의 간격을 검증합니다.',requestedBy:'검증 사용자',createdAt:now,updatedAt:now})],totalCount:1,failedCount:1,unresolvedFailedCount:1,recoveringFailedCount:0,recoveredFailedCount:0,runningCount:0,stalledCount:0,stalledAfterMinutes:60});
const operationsPreview=make('BmsOperationsPreviewResponse',{businessYears:[make('BmsOperationsBusinessYear',{year,displayName:'2026년',isActive:true})],codeGroups:[make('BmsOperationsCodeGroup',{options:[make('BmsOperationsCodeOption',{code:'QA',label:'QA 코드'})]})],adminBoundaries:[make('BmsOperationsAdminBoundaryItem',{key:'qa',label:'QA 공통 경계'})]});
const split=make('BmsBillingSplitPreviewResponse',{target:'both',periodMonths:1,truncUnit:1,includeLastMonth:true,lines:[{billingYm:'2026-11',revenueAmount:1234567890,externalCostAmount:800000000,isRemainderRow:false}]});
const reports=make('BmsReportsPreviewResponse',{monthlyTrend:Array.from({length:12},(_,i)=>make('BmsReportsMonthlyTrend',{month:i+1,revenueAchievementRate:87.5})),breakdowns:[make('BmsReportsBreakdown',{id:'qa-report',kind:'business-type',label:'QA 긴 보고 집계 기준 · 사업구분별 매출',opportunityCount:2,contractCount:2,revenueDelta:-123456789,marginDelta:-98765432,revenueAchievementRate:87.5,href:'/contracts?businessType=SI&year=2026'})],attentionItems:[]});
reports.summary={...reports.summary,year,activeFilters:filters,businessTypeOptions:['SI'],industryLineOptions:['제조'],latestConfirmation:null};
const payloads={contractList,billing,opportunities,opportunity,quote,planList,planPreview,planPerformance,contractPerformance,costPreview,attempts,operationsPreview,split,reports};
function payloadFor(path){
 if(path==='/bms/reports/preview')return reports;
 if(path==='/bms/contracts')return contractList;
 if(/^\/bms\/contract-approvals\/contracts\/qa-grid-(contract|draft)$/.test(path))return make('BmsContractApprovalWorkspace',{source:null,sourceMessage:'QA presentation only',canRequest:false,pending:null,items:[],nextCursor:null});
 if(path==='/bms/contracts/monthly-performance')return contractPerformance;
 if(path==='/bms/contracts/billing-split-preview')return split;
 if(/^\/bms\/contracts\/qa-grid-(contract|draft)\/billing-actual$/.test(path))return billing;
 if(/^\/bms\/contracts\/qa-grid-(contract|draft)\/pms-handoff-preview$/.test(path))return make('BmsContractPmsHandoffPreview',{readiness:'blocked',blockedReasons:['QA presentation only']});
 if(/^\/bms\/contracts\/qa-grid-(contract|draft)\/dms-document-preview$/.test(path))return make('BmsContractDmsDocumentPreview',{readiness:'blocked',blockedReasons:['QA presentation only']});
 if(path==='/bms/operations/attempts')return attempts;
 if(path==='/bms/operations/preview')return operationsPreview;
 if(path==='/bms/cost-plan/preview')return costPreview;
 if(path==='/bms/business-plan/preview')return planPreview;
 if(path==='/bms/business-plan/plans')return planList;
 if(path==='/bms/business-plan/performance-preview')return planPerformance;
 if(path==='/bms/opportunities')return opportunities;
 if(path==='/bms/opportunities/qa-grid-opportunity-confirmed')return confirmedOpportunity;
 if(path==='/bms/opportunities/qa-grid-opportunity/contract-document-preview')return make('BmsOpportunityContractDocumentPreview',{opportunityId:opportunity.id,readiness:'blocked',blockedReasons:['QA presentation only']});
 if(path==='/bms/opportunities/qa-grid-opportunity-confirmed/quote-preview'){const q=copy(quote);q.workflow.sourceOpportunityId=confirmedOpportunity.id;return q;}
 if(path==='/bms/opportunities/qa-grid-opportunity-confirmed/versions')return {opportunityId:confirmedOpportunity.id,groupId:confirmedOpportunity.groupId,versions:[confirmedOpportunity]};
 if(path==='/bms/opportunities/qa-grid-opportunity-confirmed/history')return {opportunityId:confirmedOpportunity.id,groupId:confirmedOpportunity.groupId,items:[]};
 if(path==='/bms/opportunities/qa-grid-opportunity-confirmed/contract-document-preview')return make('BmsOpportunityContractDocumentPreview',{opportunityId:confirmedOpportunity.id,readiness:'blocked',blockedReasons:['QA presentation only']});
 if(path==='/bms/opportunities/qa-grid-opportunity-confirmed/access'){const a=make('BmsOpportunityAccessSnapshot',{opportunityId:confirmedOpportunity.id,groupId:confirmedOpportunity.groupId});Object.keys(a.features).forEach(k=>a.features[k]=true);return a;}
 if(/^\/bms\/opportunities\/qa-grid-opportunity(?:-v1)?$/.test(path))return opportunity;
 if(/^\/bms\/opportunities\/qa-grid-opportunity\/versions$/.test(path))return {opportunityId:opportunity.id,groupId:opportunity.groupId,versions:[opportunity,previousOpportunity]};
 if(/^\/bms\/opportunities\/qa-grid-opportunity\/history$/.test(path))return make('BmsOpportunityHistoryListResponse',{opportunityId:opportunity.id,items:[]});
 if(/^\/bms\/opportunities\/qa-grid-opportunity\/quote-preview$/.test(path))return quote;
 // Access for a synthetic row cannot exist in the DB: this only permits displaying
 // the synthetic row's editor. Real global domain access remains untouched.
 if(/^\/bms\/opportunities\/qa-grid-opportunity\/access$/.test(path)){const a=make('BmsOpportunityAccessSnapshot',{opportunityId:opportunity.id,groupId:opportunity.groupId});Object.keys(a.features).forEach(k=>a.features[k]=true);return a;}
 return undefined;
}
async function installBmsFixtures(page,{longOpportunityList=false}={}){
 if(longOpportunityList){opportunities.items=[opportunity,...Array.from({length:19},(_,i)=>({...opportunity,id:'qa-long-'+i,groupId:'qa-long-'+i,opportunityName:'QA 긴 목록 '+i,versionCount:1}))];opportunities.summary.totalCount=20;opportunities.summary.filteredCount=20;}

 const events=[];
 const handler=async route=>{const req=route.request(),url=new URL(req.url()),path=url.pathname.replace(/^\/api/,'');const data=payloadFor(path);
  if(!['GET','HEAD'].includes(req.method())&&path!=='/bms/contracts/billing-split-preview'){events.push({kind:'blocked-mutation',method:req.method(),path});return route.fulfill({status:409,contentType:'application/json',body:JSON.stringify({success:false,error:{code:'QA_WRITE_BLOCKED',message:'Presentation fixture: writes are blocked.'}})});}
  if(data===undefined)return route.continue();
  events.push({kind:'mocked-presentation',method:req.method(),path});return route.fulfill({status:200,contentType:'application/json',headers:{'x-ssoo-qa-fixture':'mocked-presentation'},body:JSON.stringify({success:true,data:copy(data)})});};
 await page.route(/\/api\/bms(?:\/|\?)/,handler);
 const mark=()=>{const apply=()=>{if(document.documentElement)document.documentElement.dataset.qaEvidence='mocked-presentation';};apply();document.addEventListener('DOMContentLoaded',apply,{once:true});};await page.addInitScript(mark);await page.evaluate(mark);
 return {events,dispose:()=>page.unroute(/\/api\/bms(?:\/|\?)/,handler)};
}
module.exports={installBmsFixtures,payloads,payloadFor,contractId:contract.id,draftContractId:draftContract.id,opportunityId:opportunity.id,planId:plan.id};
