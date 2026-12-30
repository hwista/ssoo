'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BmsRecordAccessList, BmsRecordAccessTargetType } from '@ssoo/types/bms';
import { recordAccessApi, type RecordAccessShareRequest } from '@/lib/api/endpoints/recordAccess';

const RECORD_ACCESS_ALL = ['bms', 'record-access'] as const;

export const recordAccessKeys = {
  all: RECORD_ACCESS_ALL,
  detail: (targetType: BmsRecordAccessTargetType, targetKey: string) => [...RECORD_ACCESS_ALL, 'detail', targetType, targetKey] as const,
  participantOrganizations: () => [...RECORD_ACCESS_ALL, 'participant-organizations'] as const,
  userCandidates: (search: string) => [...RECORD_ACCESS_ALL, 'user-candidates', search] as const,
};

/** 자료 하나의 공유 대상. 패널이 열릴 때마다 다시 확인한다(이전 동작). */
export function useRecordAccess(targetType: BmsRecordAccessTargetType, targetKey: string, enabled: boolean) {
  return useQuery({
    queryKey: recordAccessKeys.detail(targetType, targetKey),
    queryFn: ({ signal }) => recordAccessApi.get(targetType, targetKey, signal),
    enabled,
    staleTime: 0,
  });
}

/** 실행 팀·공유 변경. 응답(갱신된 공유 목록)을 조회 캐시에 바로 넣는다. */
export function useRecordAccessMutations(targetType: BmsRecordAccessTargetType, targetKey: string) {
  const queryClient = useQueryClient();
  const onSuccess = (value: BmsRecordAccessList) => { queryClient.setQueryData(recordAccessKeys.detail(targetType, targetKey), value); };
  const setExecutionTeam = useMutation({ mutationFn: (orgId: string | null) => recordAccessApi.setExecutionTeam(targetType, targetKey, orgId), onSuccess });
  const addShare = useMutation({ mutationFn: (request: RecordAccessShareRequest) => recordAccessApi.addShare(targetType, targetKey, request), onSuccess });
  const removeShare = useMutation({ mutationFn: (shareId: string) => recordAccessApi.removeShare(targetType, targetKey, shareId), onSuccess });
  return { setExecutionTeam: setExecutionTeam.mutateAsync, addShare: addShare.mutateAsync, removeShare: removeShare.mutateAsync };
}

export function useParticipantOrganizations(enabled: boolean) {
  return useQuery({
    queryKey: recordAccessKeys.participantOrganizations(),
    queryFn: ({ signal }) => recordAccessApi.participantOrganizations(signal),
    enabled,
  });
}

export function useRecordAccessUserCandidates(search: string, enabled: boolean) {
  return useQuery({
    queryKey: recordAccessKeys.userCandidates(search),
    queryFn: ({ signal }) => recordAccessApi.userCandidates(search, signal),
    enabled,
    staleTime: 0,
  });
}
