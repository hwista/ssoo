import type {
  BmsBusinessPlan, BmsBusinessPlanCarryForwardRequest, BmsBusinessPlanListResponse, BmsBusinessPlanPerformanceActualInputRequest,
  BmsBusinessPlanPerformanceActualInputResult, BmsBusinessPlanPerformanceResponse, BmsBusinessPlanPreviewResponse,
  BmsBusinessPlanRowUpsertRequest, BmsBusinessPlanSnapshotRequest,
} from '@ssoo/types/bms';
import { bmsDownload, bmsRequest } from '../client';

const BASE = '/bms/business-plan';
const FALLBACK = '사업계획 조회 중 오류가 발생했습니다.';
const planPath = (planId: string) => `${BASE}/plans/${encodeURIComponent(planId)}`;

/** 사업계획 미리보기·차수 목록·실적 미리보기 조회 경로(`/api` 아래, 쿼리 포함). 화면의 범위 키로도 쓴다. */
export const businessPlanPreviewPath = (params: URLSearchParams) => `${BASE}/preview?${params.toString()}`;
export const businessPlanPlansPath = (params: URLSearchParams) => `${BASE}/plans?${params.toString()}`;
export const businessPlanPerformancePreviewPath = (params: URLSearchParams) => `${BASE}/performance-preview?${params.toString()}`;

export const businessPlanApi = {
  preview: (path: string, signal?: AbortSignal) => bmsRequest<BmsBusinessPlanPreviewResponse>({ url: path, method: 'GET', signal }, FALLBACK),
  plans: (path: string, signal?: AbortSignal) => bmsRequest<BmsBusinessPlanListResponse>({ url: path, method: 'GET', signal }, FALLBACK),
  snapshot: (body: BmsBusinessPlanSnapshotRequest) => bmsRequest<BmsBusinessPlan>({ url: `${BASE}/plans/snapshot`, method: 'POST', data: body }, FALLBACK),
  carryForward: (body: BmsBusinessPlanCarryForwardRequest) =>
    bmsRequest<BmsBusinessPlan>({ url: `${BASE}/plans/carry-forward`, method: 'POST', data: body }, FALLBACK),
  runWorkflow: (planId: string, action: 'confirm' | 'reopen') => bmsRequest<BmsBusinessPlan>({ url: `${planPath(planId)}/${action}`, method: 'POST' }, FALLBACK),
  /** 차수 추가는 새 차수(`id`, `version`)를, 삭제는 삭제 결과를 돌려준다. 화면은 추가 응답의 `id`만 확인해 쓴다. */
  addVersion: (planId: string) => bmsRequest<unknown>({ url: `${planPath(planId)}/versions`, method: 'POST' }, FALLBACK),
  remove: (planId: string) => bmsRequest<unknown>({ url: planPath(planId), method: 'DELETE' }, FALLBACK),
  saveRows: (planId: string, rows: Array<BmsBusinessPlanRowUpsertRequest & { rowCode?: string }>) =>
    bmsRequest<BmsBusinessPlan>({ url: `${planPath(planId)}/rows`, method: 'PUT', data: { rows } }, FALLBACK),
  removeRow: (planId: string, rowCode: string) =>
    bmsRequest<unknown>({ url: `${planPath(planId)}/rows/${encodeURIComponent(rowCode)}`, method: 'DELETE' }, FALLBACK),
  saveRowWbs: (planId: string, rowCode: string, wbsCode: string) =>
    bmsRequest<unknown>({ url: `${planPath(planId)}/rows/${encodeURIComponent(rowCode)}/wbs`, method: 'PUT', data: { wbsCode } }, FALLBACK),
  carryContracts: <T>(params: URLSearchParams, signal?: AbortSignal) =>
    bmsRequest<T>({ url: `${BASE}/carry-contracts?${params.toString()}`, method: 'GET', signal }, '계약을 불러오지 못했습니다.'),
  importTemplate: (planId: string, signal?: AbortSignal) => bmsDownload({ url: `${planPath(planId)}/import/template`, method: 'GET', signal }),
  /** 파일 검증(`validate`)과 등록(`import`). FormData는 공용 클라이언트가 multipart로 보낸다. */
  importFile: <T>(planId: string, action: 'validate' | 'import', form: FormData, signal?: AbortSignal) =>
    bmsRequest<T>({ url: `${planPath(planId)}/import${action === 'validate' ? '/validate' : ''}`, method: 'POST', data: form, signal },
      action === 'validate' ? '파일을 검증하지 못했습니다.' : '임포트 결과를 확인하지 못했습니다. 현재 계획을 다시 조회해 주세요.'),
  performancePreview: (path: string, signal?: AbortSignal) =>
    bmsRequest<BmsBusinessPlanPerformanceResponse>({ url: path, method: 'GET', signal }, '사업계획대비실적 preview 조회 중 오류가 발생했습니다.'),
  savePerformanceActual: (body: BmsBusinessPlanPerformanceActualInputRequest) =>
    bmsRequest<BmsBusinessPlanPerformanceActualInputResult>({ url: `${BASE}/performance-actual/monthly`, method: 'POST', data: body }, '사업계획대비실적 preview 조회 중 오류가 발생했습니다.'),
};
