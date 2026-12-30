'use client';

import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { accessApi } from '@/lib/api/endpoints/access';

const DOMAIN_ACCESS_ALL = ['bms', 'domain-access'] as const;

export const domainAccessKeys = {
  all: DOMAIN_ACCESS_ALL,
  detail: (ownerOrganizationId?: string) => [...DOMAIN_ACCESS_ALL, ownerOrganizationId ?? ''] as const,
};

const ACCESS_ERROR = 'BMS 권한을 확인할 수 없습니다.';

/**
 * BMS 도메인 접근 스냅샷. `accessToken`은 로그인 여부(조회 시작 조건)로만 쓴다. 토큰 주입은 공용 클라이언트가 한다.
 * 화면 진입마다 다시 확인하고(이전 동작), 다시 확인 중에는 이전 결과를 보여 준다. 오류 문구는 기존처럼 고정이다.
 */
export function useBmsDomainAccess(accessToken?: string | null, ownerOrganizationId?: string, active = true) {
  const query = useQuery({
    queryKey: domainAccessKeys.detail(ownerOrganizationId),
    queryFn: ({ signal }) => accessApi.get(ownerOrganizationId, signal),
    enabled: Boolean(accessToken) && active,
    staleTime: 0,
  });
  const { refetch } = query;
  const retry = useCallback(() => { void refetch(); }, [refetch]);
  const errorVisible = active && query.isError && !query.isFetching;
  const access = active && !errorVisible ? query.data ?? null : null;
  return {
    access,
    error: errorVisible ? ACCESS_ERROR : null,
    retry,
    isLoading: active && access === null && !errorVisible,
  };
}
