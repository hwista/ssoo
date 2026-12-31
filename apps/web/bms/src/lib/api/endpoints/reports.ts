import type { BmsReportsConfirmRequest, BmsReportsConfirmationResult, BmsReportsPreviewResponse } from '@ssoo/types/bms';
import { bmsRequest } from '../client';

const BASE = '/bms/reports';
const FALLBACK = '사업 보고 조회 중 오류가 발생했습니다.';

/** 사업 보고 미리보기 조회 경로(`/api` 아래, 쿼리 포함). 화면의 범위 키로도 쓴다. */
export const reportsPreviewPath = (params: URLSearchParams) => `${BASE}/preview?${params.toString()}`;

export const reportsApi = {
  preview: (path: string, signal?: AbortSignal) => bmsRequest<BmsReportsPreviewResponse>({ url: path, method: 'GET', signal }, FALLBACK),
  confirm: (body: BmsReportsConfirmRequest) => bmsRequest<BmsReportsConfirmationResult>({ url: `${BASE}/confirm`, method: 'POST', data: body }, FALLBACK),
  reopen: (confirmationId: string) =>
    bmsRequest<BmsReportsConfirmationResult>({ url: `${BASE}/confirmations/${encodeURIComponent(confirmationId)}/reopen`, method: 'POST' }, FALLBACK),
};
