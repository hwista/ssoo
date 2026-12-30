import type {
  BmsDashboardResponse, BmsOpportunity, BmsOpportunityAccessSnapshot, BmsOpportunityContractConversionResponse,
  BmsOpportunityContractDocumentDraftResult, BmsOpportunityContractDocumentLifecycleExecutionResult, BmsOpportunityContractDocumentPreview,
  BmsOpportunityDeleteResult,
  BmsOpportunityGlobalAccessSnapshot, BmsOpportunityHistoryListResponse, BmsOpportunityListResponse, BmsOpportunityOwnerLookupItem,
  BmsOpportunityQuotePreview, BmsOpportunityUpsertRequest, BmsOpportunityVersionListResponse, BmsQuoteDmsDocumentDraft,
  BmsQuoteDmsDocumentLifecycleExecutionResult, BmsQuoteWorkflowUpdateRequest,
} from '@ssoo/types/bms';
import { bmsDownload, bmsRequest } from '../client';

const BASE = '/bms/opportunities';
// 기존 화면이 응답에 서버 문구가 없을 때 보이던 문구를 그대로 쓴다.
const FALLBACK = 'BMS 영업기회 저장 중 오류가 발생했습니다.';
const opportunityPath = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

export type OpportunityWorkflowAction = 'confirm' | 'reopen' | 'revoke-contract';

export const opportunitiesApi = {
  /** `listPath`는 `/bms/opportunities?...` 형태이며 화면이 늦은 응답을 거르는 키로도 쓴다. */
  list: (listPath: string, signal?: AbortSignal) => bmsRequest<BmsOpportunityListResponse>({ url: listPath, method: 'GET', signal }, FALLBACK),
  get: (id: string, signal?: AbortSignal) => bmsRequest<BmsOpportunity>({ url: opportunityPath(id), method: 'GET', signal }, FALLBACK),
  globalAccess: (signal?: AbortSignal) => bmsRequest<BmsOpportunityGlobalAccessSnapshot>({ url: `${BASE}/access`, method: 'GET', signal }, FALLBACK),
  access: (id: string, signal?: AbortSignal) =>
    bmsRequest<BmsOpportunityAccessSnapshot>({ url: `${opportunityPath(id)}/access`, method: 'GET', signal }, FALLBACK),
  versions: (id: string, signal?: AbortSignal) =>
    bmsRequest<BmsOpportunityVersionListResponse>({ url: `${opportunityPath(id)}/versions`, method: 'GET', signal }, FALLBACK),
  history: (id: string, signal?: AbortSignal) =>
    bmsRequest<BmsOpportunityHistoryListResponse>({ url: `${opportunityPath(id)}/history`, method: 'GET', signal }, FALLBACK),
  quotePreview: (id: string, signal?: AbortSignal) =>
    bmsRequest<BmsOpportunityQuotePreview>({ url: `${opportunityPath(id)}/quote-preview`, method: 'GET', signal }, FALLBACK),
  ownerCandidates: (search: string, signal?: AbortSignal) =>
    bmsRequest<BmsOpportunityOwnerLookupItem[]>({
      url: `${BASE}/owners/lookup`, method: 'GET', params: { limit: 50, ...(search ? { search } : {}) }, signal,
    }, 'BMS 담당자 후보 조회에 실패했습니다.'),
  create: (body: BmsOpportunityUpsertRequest) => bmsRequest<BmsOpportunity>({ url: BASE, method: 'POST', data: body }, FALLBACK),
  update: (id: string, body: BmsOpportunityUpsertRequest) => bmsRequest<BmsOpportunity>({ url: opportunityPath(id), method: 'PUT', data: body }, FALLBACK),
  runWorkflow: (id: string, action: OpportunityWorkflowAction) =>
    bmsRequest<BmsOpportunity>({ url: `${opportunityPath(id)}/${action}`, method: 'POST' }, FALLBACK),
  addVersion: (id: string) => bmsRequest<BmsOpportunity>({ url: `${opportunityPath(id)}/versions`, method: 'POST' }, FALLBACK),
  convertToContract: (id: string) =>
    bmsRequest<BmsOpportunityContractConversionResponse>({ url: `${opportunityPath(id)}/convert-contract`, method: 'POST', data: {} }, FALLBACK),
  remove: (id: string) => bmsRequest<BmsOpportunityDeleteResult>({ url: opportunityPath(id), method: 'DELETE' }, FALLBACK),
  saveQuoteWorkflow: (id: string, body: BmsQuoteWorkflowUpdateRequest) =>
    bmsRequest<BmsOpportunityQuotePreview>({ url: `${opportunityPath(id)}/quote-workflow`, method: 'PUT', data: body }, FALLBACK),
  createQuoteDmsDraft: (id: string, templateKey: string) =>
    bmsRequest<BmsQuoteDmsDocumentDraft>({
      url: `${opportunityPath(id)}/quote-dms-document-draft`, method: 'POST',
      data: { templateKey, memo: 'BMS 견적 후보 기반 DMS markdown 초안 저장' },
    }, FALLBACK),
  executeQuoteDmsLifecycle: (id: string) =>
    bmsRequest<BmsQuoteDmsDocumentLifecycleExecutionResult>({
      url: `${opportunityPath(id)}/quote-dms-document-lifecycle-execution`, method: 'POST',
      data: { memo: 'BMS 견적 handoff 기반 DMS artifact 실행' },
    }, FALLBACK),
};

const CONTRACT_DOCUMENT_FALLBACK = '요청 처리 중 오류가 발생했습니다.';

/** 영업기회 계약서(원천 22개 변수) 미리보기·초안·DOCX 생성과 파일 받기. */
export const opportunityContractDocumentApi = {
  preview: (id: string, templateKey: string, signal?: AbortSignal) =>
    bmsRequest<BmsOpportunityContractDocumentPreview>({
      url: `${opportunityPath(id)}/contract-document-preview`, method: 'GET', params: templateKey ? { templateKey } : undefined, signal,
    }, CONTRACT_DOCUMENT_FALLBACK),
  saveDraft: (id: string, templateKey: string) =>
    bmsRequest<BmsOpportunityContractDocumentDraftResult>({
      url: `${opportunityPath(id)}/contract-document-draft`, method: 'POST',
      data: { templateKey, memo: '원천 데모 22개 변수 계약서 DMS 초안 저장' },
    }, CONTRACT_DOCUMENT_FALLBACK),
  execute: (id: string) =>
    bmsRequest<BmsOpportunityContractDocumentLifecycleExecutionResult>({
      url: `${opportunityPath(id)}/contract-document-lifecycle-execution`, method: 'POST', data: { memo: '원천 데모 22개 변수 DOCX 생성' },
    }, CONTRACT_DOCUMENT_FALLBACK),
  download: (id: string, kind: 'artifact' | 'sample') => bmsDownload({ url: `${opportunityPath(id)}/contract-document-${kind}`, method: 'GET' }),
};

export const dashboardApi = {
  get: (signal?: AbortSignal) => bmsRequest<BmsDashboardResponse>({ url: '/bms/dashboard', method: 'GET', signal }, FALLBACK),
};
