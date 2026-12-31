import type {
  BmsBillingSplitPreviewRequest, BmsBillingSplitPreviewResponse, BmsContract, BmsContractBillingActualUpsertLine,
  BmsContractBillingActualResponse, BmsContractDmsDocumentDraft, BmsContractDmsDocumentLifecycleExecutionResult, BmsContractDmsDocumentPreview,
  BmsContractListResponse, BmsContractPerformanceResponse, BmsContractPmsHandoffPreview, BmsContractUpsertRequest, BmsOpportunityOwnerLookupItem,
} from '@ssoo/types/bms';
import { bmsDownload, bmsRequest } from '../client';

const BASE = '/bms/contracts';
const FALLBACK = 'BMS 계약 처리 중 오류가 발생했습니다.';
const contractPath = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

/** 계약 목록 조회 경로(`/api` 아래, 쿼리 포함). 화면의 범위 키로도 쓴다. */
export function contractListPath(params: URLSearchParams): string {
  const suffix = params.toString();
  return suffix ? `${BASE}?${suffix}` : BASE;
}

export type ContractDmsArtifactKind = 'word-export' | 'pdf-export';

export const contractsApi = {
  list: (listPath: string, signal?: AbortSignal) => bmsRequest<BmsContractListResponse>({ url: listPath, method: 'GET', signal }, FALLBACK),
  get: (target: string, signal?: AbortSignal) => bmsRequest<BmsContract>({ url: contractPath(target), method: 'GET', signal }, FALLBACK),
  monthlyPerformance: (query: string, signal?: AbortSignal) =>
    bmsRequest<BmsContractPerformanceResponse>({ url: `${BASE}/monthly-performance?${query}`, method: 'GET', signal }, '계약대비실적 조회 중 오류가 발생했습니다.'),
  billingActual: (id: string, signal?: AbortSignal) =>
    bmsRequest<BmsContractBillingActualResponse>({ url: `${contractPath(id)}/billing-actual`, method: 'GET', signal }, FALLBACK),
  saveBillingActual: (id: string, lines: BmsContractBillingActualUpsertLine[]) =>
    bmsRequest<BmsContractBillingActualResponse>({ url: `${contractPath(id)}/billing-actual`, method: 'PUT', data: { lines } }, FALLBACK),
  pmsHandoffPreview: (id: string, signal?: AbortSignal) =>
    bmsRequest<BmsContractPmsHandoffPreview>({ url: `${contractPath(id)}/pms-handoff-preview`, method: 'GET', signal }, FALLBACK),
  dmsDocumentPreview: (id: string, signal?: AbortSignal) =>
    bmsRequest<BmsContractDmsDocumentPreview>({ url: `${contractPath(id)}/dms-document-preview`, method: 'GET', signal }, FALLBACK),
  createDmsDraft: (id: string, templateKey: string) =>
    bmsRequest<BmsContractDmsDocumentDraft>({
      url: `${contractPath(id)}/dms-document-draft`, method: 'POST', data: { templateKey, memo: 'BMS 계약 원장에서 생성한 DMS markdown 초안' },
    }, FALLBACK),
  executeDmsLifecycle: (id: string) =>
    bmsRequest<BmsContractDmsDocumentLifecycleExecutionResult>({
      url: `${contractPath(id)}/dms-document-lifecycle-execution`, method: 'POST', data: { memo: 'BMS 계약 handoff 기반 DMS lifecycle artifact 실행' },
    }, FALLBACK),
  downloadDmsArtifact: (id: string, kind: ContractDmsArtifactKind, signal?: AbortSignal) =>
    bmsDownload({ url: `${contractPath(id)}/dms-document-artifacts/${kind}`, method: 'GET', signal }),
  runWorkflow: (id: string, action: 'confirm' | 'reopen') => bmsRequest<BmsContract>({ url: `${contractPath(id)}/${action}`, method: 'POST' }, FALLBACK),
  ownerCandidates: (contractId: string | undefined, search: string, signal?: AbortSignal) =>
    bmsRequest<BmsOpportunityOwnerLookupItem[]>({
      url: contractId ? `${contractPath(contractId)}/owners/lookup` : `${BASE}/owners/lookup`, method: 'GET', params: { limit: 50, search }, signal,
    }, FALLBACK),
  billingSplitPreview: (body: BmsBillingSplitPreviewRequest) =>
    bmsRequest<BmsBillingSplitPreviewResponse>({ url: `${BASE}/billing-split-preview`, method: 'POST', data: body }, FALLBACK),
  create: (body: BmsContractUpsertRequest) => bmsRequest<BmsContract>({ url: BASE, method: 'POST', data: body }, FALLBACK),
  update: (id: string, body: BmsContractUpsertRequest) => bmsRequest<BmsContract>({ url: contractPath(id), method: 'PUT', data: body }, FALLBACK),
  remove: (id: string) => bmsRequest<{ id: string; deleted: true }>({ url: contractPath(id), method: 'DELETE' }, FALLBACK),
};

/** 계약 결재(승인 요청·대기함·결정). `path`는 `inbox`·`<contractCode>/<revision>` 등 결재 경로 아래 상대 경로다. */
export function contractApprovalRequest<T>(path: string, body?: unknown): Promise<T> {
  return bmsRequest<T>({ url: `/bms/contract-approvals/${path}`, method: body ? 'POST' : 'GET', ...(body ? { data: body } : {}) },
    '승인 정보를 처리하지 못했습니다. 다시 시도해 주세요.');
}
