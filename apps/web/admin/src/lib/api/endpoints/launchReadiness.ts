import type { LaunchReadinessSnapshot } from '@ssoo/types/common';
import { appRouteClient, ApiError } from '../client';
import type { ApiResponse } from '../types';

export interface LaunchService extends LaunchReadinessSnapshot {
  label: string;
}

export interface LaunchReadinessResponse {
  generatedAt: string;
  services: LaunchService[];
}

const FALLBACK = '서비스 런칭 상태를 불러오지 못했습니다.';

/** BMS·DMS 출시 준비 상태 묶음(Admin route가 두 서버 조회를 모은다). */
export async function fetchLaunchReadiness(): Promise<LaunchReadinessResponse> {
  const { data: payload } = await appRouteClient.get<ApiResponse<LaunchReadinessResponse>>('/launch-readiness');
  if (payload?.success !== true || !payload.data) throw new ApiError(payload?.error?.message || FALLBACK, 200);
  return payload.data;
}
