import type {
  BmsDataQualityReport, BmsLaunchReadinessSnapshot, BmsOperationAttemptListResponse, BmsOperationsAccessSnapshot, BmsOperationsPreviewResponse,
  BmsOrganizationUnit, BmsReadiness, BmsSettings, BmsSettingsHistoryItem, BmsSettingsUpdateRequest,
} from '@ssoo/types/bms';
import { bmsRequest } from '../client';

const BASE = '/bms/operations';

/** `/bms/operations/overview` 응답. 운영 화면과 설정 화면이 함께 쓴다. */
export interface BmsOperationsOverview {
  access: BmsOperationsAccessSnapshot;
  preview: BmsOperationsPreviewResponse;
  settings: BmsSettings;
  readiness: BmsReadiness;
  dataQuality: BmsDataQualityReport;
}

/** 운영 기준 미리보기 조회 경로(`/api` 아래, 쿼리 포함). 화면의 범위 키로도 쓴다. */
export const operationsPreviewPath = (params: URLSearchParams) => `${BASE}/preview?${params.toString()}`;

export const operationsApi = {
  preview: (path: string, signal?: AbortSignal) =>
    bmsRequest<BmsOperationsPreviewResponse>({ url: path, method: 'GET', signal }, '운영 기준 preview 조회 중 오류가 발생했습니다.'),
  access: () => bmsRequest<BmsOperationsAccessSnapshot>({ url: `${BASE}/access`, method: 'GET' }, 'BMS 운영 권한을 확인하지 못했습니다.'),
  overview: (fallback = 'BMS 운영 readiness를 불러오지 못했습니다.') => bmsRequest<BmsOperationsOverview>({ url: `${BASE}/overview`, method: 'GET' }, fallback),
  attempts: (limit: number) =>
    bmsRequest<BmsOperationAttemptListResponse>({ url: `${BASE}/attempts`, method: 'GET', params: { limit } }, 'BMS 운영 attempt를 불러오지 못했습니다.'),
  launchReadiness: () => bmsRequest<BmsLaunchReadinessSnapshot>({ url: `${BASE}/launch-readiness`, method: 'GET' }, 'BMS launch snapshot을 불러오지 못했습니다.'),
  retryAttempt: (attemptId: string) =>
    bmsRequest<unknown>({ url: `${BASE}/attempts/${encodeURIComponent(attemptId)}/retry`, method: 'POST' }, '운영 attempt 재시도에 실패했습니다.'),
};

export const settingsApi = {
  history: (limit: number) =>
    bmsRequest<BmsSettingsHistoryItem[]>({ url: '/bms/settings/history', method: 'GET', params: { limit } }, 'BMS 설정 이력을 불러오지 못했습니다.'),
  save: (body: BmsSettingsUpdateRequest) => bmsRequest<BmsSettings>({ url: '/bms/settings', method: 'PUT', data: body }, 'BMS 설정 저장에 실패했습니다.'),
};

/** BMS 조직 매핑. 목록 조회와 조직별 사업부 지정(PUT). 응답은 갱신된 전체 목록이다. */
export const organizationUnitsApi = {
  list: () => bmsRequest<BmsOrganizationUnit[]>({ url: '/bms/organization-units', method: 'GET' }, 'BMS 조직 매핑을 처리하지 못했습니다.'),
  assign: (orgId: string, divisionOrgId: string | null) =>
    bmsRequest<BmsOrganizationUnit[]>({ url: `/bms/organization-units/${encodeURIComponent(orgId)}`, method: 'PUT', data: { divisionOrgId } },
      'BMS 조직 매핑을 처리하지 못했습니다.'),
};
