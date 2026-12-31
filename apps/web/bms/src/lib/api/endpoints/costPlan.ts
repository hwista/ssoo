import type {
  BmsCostPlanAccountingPaymentExecutionRequest, BmsCostPlanAccountingPaymentExecutionResult, BmsCostPlanAccountingPaymentHandoffRequest,
  BmsCostPlanAccountingPaymentHandoffResult, BmsCostPlanAccountingPaymentPreview, BmsCostPlanAmsExternalMonthlyInputRequest,
  BmsCostPlanAmsExternalMonthlyInputResult, BmsCostPlanAmsExternalMonthlyWorkflowResult, BmsCostPlanAmsSourceExternalCostRequest,
  BmsCostPlanAmsSourceVendorCreateRequest, BmsCostPlanAmsSourceVendorWbsRequest, BmsCostPlanAmsSourceWorkspaceResult,
  BmsCostPlanAmsVendorWbsMappingRequest, BmsCostPlanAmsVendorWbsMappingResult, BmsCostPlanInternalMonthlyInputRequest,
  BmsCostPlanInternalMonthlyInputResult, BmsCostPlanInternalMonthlyWorkflowResult, BmsCostPlanInternalSourceGridRequest,
  BmsCostPlanInternalSourceGridResult, BmsCostPlanPreviewRegion, BmsCostPlanPreviewResponse,
} from '@ssoo/types/bms';
import { bmsRequest } from '../client';

const BASE = '/bms/cost-plan';
const FALLBACK = '원가/AMS preview 조회 중 오류가 발생했습니다.';

/** 원가계획 미리보기·회계 지급 미리보기 조회 경로(`/api` 아래, 쿼리 포함). 화면의 범위 키로도 쓴다. */
export const costPlanPreviewPath = (params: URLSearchParams) => `${BASE}/preview?${params.toString()}`;
export const costPlanAccountingPaymentPreviewPath = (params: URLSearchParams) => `${BASE}/accounting-payment-preview?${params.toString()}`;

/** 원본 호환 AMS 원천 작업공간 변경. 응답은 모두 갱신된 작업공간이다. */
export type CostPlanAmsSourceChange =
  | { kind: 'create-vendor'; body: BmsCostPlanAmsSourceVendorCreateRequest }
  | { kind: 'delete-vendor'; vendorId: string; year: number }
  | { kind: 'vendor-wbs'; vendorId: string; body: BmsCostPlanAmsSourceVendorWbsRequest }
  | { kind: 'external-cost'; body: BmsCostPlanAmsSourceExternalCostRequest };

function amsSourceConfig(change: CostPlanAmsSourceChange) {
  switch (change.kind) {
    case 'create-vendor': return { url: `${BASE}/ams/source/vendors`, method: 'POST', data: change.body };
    case 'delete-vendor': return { url: `${BASE}/ams/source/vendors/${encodeURIComponent(change.vendorId)}`, method: 'DELETE', params: { year: change.year } };
    case 'vendor-wbs': return { url: `${BASE}/ams/source/vendors/${encodeURIComponent(change.vendorId)}/wbs`, method: 'PUT', data: change.body };
    case 'external-cost': return { url: `${BASE}/ams/source/external-cost`, method: 'POST', data: change.body };
  }
}

/** 화면은 선택 행의 지역을 그대로 보낸다(전환 전과 같음). 허용 값 검증은 서버가 한다. */
type InternalMonthlyInputBody = Omit<BmsCostPlanInternalMonthlyInputRequest, 'region'> & { region: BmsCostPlanPreviewRegion };

export const costPlanApi = {
  preview: (path: string, signal?: AbortSignal) => bmsRequest<BmsCostPlanPreviewResponse>({ url: path, method: 'GET', signal }, FALLBACK),
  accountingPaymentPreview: (path: string, signal?: AbortSignal) =>
    bmsRequest<BmsCostPlanAccountingPaymentPreview>({ url: path, method: 'GET', signal }, FALLBACK),
  saveInternalSourceGrid: (body: BmsCostPlanInternalSourceGridRequest) =>
    bmsRequest<BmsCostPlanInternalSourceGridResult>({ url: `${BASE}/internal-cost/source-grid`, method: 'POST', data: body }, FALLBACK),
  changeAmsSource: (change: CostPlanAmsSourceChange) => bmsRequest<BmsCostPlanAmsSourceWorkspaceResult>(amsSourceConfig(change), FALLBACK),
  saveInternalMonthly: (body: InternalMonthlyInputBody) =>
    bmsRequest<BmsCostPlanInternalMonthlyInputResult>({ url: `${BASE}/internal-cost/monthly`, method: 'POST', data: body }, FALLBACK),
  runInternalMonthlyWorkflow: (inputId: string, action: 'confirm' | 'reopen') =>
    bmsRequest<BmsCostPlanInternalMonthlyWorkflowResult>({ url: `${BASE}/internal-cost/monthly/${encodeURIComponent(inputId)}/${action}`, method: 'POST' }, FALLBACK),
  saveAmsVendorWbs: (body: BmsCostPlanAmsVendorWbsMappingRequest) =>
    bmsRequest<BmsCostPlanAmsVendorWbsMappingResult>({ url: `${BASE}/ams/vendor-wbs`, method: 'POST', data: body }, FALLBACK),
  saveAmsExternalMonthly: (body: BmsCostPlanAmsExternalMonthlyInputRequest) =>
    bmsRequest<BmsCostPlanAmsExternalMonthlyInputResult>({ url: `${BASE}/ams/external-cost/monthly`, method: 'POST', data: body }, FALLBACK),
  runAmsExternalMonthlyWorkflow: (inputId: string, action: 'confirm' | 'reopen') =>
    bmsRequest<BmsCostPlanAmsExternalMonthlyWorkflowResult>({ url: `${BASE}/ams/external-cost/monthly/${encodeURIComponent(inputId)}/${action}`, method: 'POST' }, FALLBACK),
  createAccountingPaymentHandoff: (body: BmsCostPlanAccountingPaymentHandoffRequest) =>
    bmsRequest<BmsCostPlanAccountingPaymentHandoffResult>({ url: `${BASE}/accounting-payment-handoff`, method: 'POST', data: body }, FALLBACK),
  executeAccountingPaymentHandoff: (handoffId: string, body: BmsCostPlanAccountingPaymentExecutionRequest) =>
    bmsRequest<BmsCostPlanAccountingPaymentExecutionResult>({
      url: `${BASE}/accounting-payment-handoffs/${encodeURIComponent(handoffId)}/execute`, method: 'POST', data: body,
    }, FALLBACK),
};
