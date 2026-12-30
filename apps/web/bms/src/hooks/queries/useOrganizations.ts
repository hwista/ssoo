'use client';

import { useQuery } from '@tanstack/react-query';
import { organizationsApi } from '@/lib/api/endpoints/organizations';

const ORGANIZATIONS_ALL = ['bms', 'organizations'] as const;

export const organizationKeys = {
  all: ORGANIZATIONS_ALL,
  businessDivision: () => [...ORGANIZATIONS_ALL, 'business-division'] as const,
  divisionOptions: () => [...ORGANIZATIONS_ALL, 'division-options'] as const,
  executionTeams: (divisionId: string) => [...ORGANIZATIONS_ALL, 'execution-teams', divisionId] as const,
};

// 사업부·실행 팀 후보는 필드가 열릴 때마다 다시 확인한다(이전 동작). 확인 중에는 이전 결과를 보여 준다.

/** 로그인 계정의 소속 사업부. */
export function useBusinessDivision(enabled: boolean) {
  return useQuery({ queryKey: organizationKeys.businessDivision(), queryFn: ({ signal }) => organizationsApi.businessDivision(signal), enabled, staleTime: 0 });
}

/** 볼 수 있는 사업부 목록. */
export function useDivisionOptions(enabled: boolean) {
  return useQuery({ queryKey: organizationKeys.divisionOptions(), queryFn: ({ signal }) => organizationsApi.divisionOptions(signal), enabled, staleTime: 0 });
}

/** 사업부의 실행 팀 후보. */
export function useExecutionTeams(divisionId: string, enabled: boolean) {
  return useQuery({
    queryKey: organizationKeys.executionTeams(divisionId),
    queryFn: ({ signal }) => organizationsApi.executionTeams(divisionId, signal),
    enabled: enabled && Boolean(divisionId),
    staleTime: 0,
  });
}
