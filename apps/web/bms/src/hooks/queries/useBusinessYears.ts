'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BmsBusinessYearCreateInput, BmsBusinessYearUpdateInput } from '@ssoo/types/bms';
import { businessYearsApi } from '@/lib/api/endpoints/businessYears';

const BUSINESS_YEARS_ALL = ['bms', 'business-years'] as const;

export const businessYearsKeys = {
  all: BUSINESS_YEARS_ALL,
  list: () => [...BUSINESS_YEARS_ALL, 'list'] as const,
};

/**
 * 사업연도 목록. 전환 전 동작(화면 진입·창 포커스·변경 때마다 다시 조회, 다시 조회 중에도 isLoading)을 유지한다.
 * 변경은 같은 QueryClient를 쓰는 모든 탭에 무효화로 전파된다(이전의 window 변경 이벤트 대체).
 */
export function useBmsBusinessYears() {
  const query = useQuery({
    queryKey: businessYearsKeys.list(),
    queryFn: ({ signal }) => businessYearsApi.list(signal),
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  return {
    years: query.data ?? [],
    error: query.error ? (query.error instanceof Error ? query.error.message : '사업연도를 불러오지 못했습니다.') : null,
    isLoading: query.isFetching,
    hasLoaded: query.data !== undefined,
    reload: async () => { await query.refetch(); },
  };
}

export function useBmsBusinessYearOptions(currentYear: number, fallbackYears: number[]) {
  const query = useBmsBusinessYears();
  const configuredYears = query.years.filter((item) => item.isActive).map((item) => item.year);
  const source = query.hasLoaded ? configuredYears : fallbackYears;
  return { years: [...new Set([currentYear, ...source])].sort((a, b) => a - b), error: query.error, reload: query.reload };
}

export function useBusinessYearMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: businessYearsKeys.all });
  const create = useMutation({ mutationFn: (input: BmsBusinessYearCreateInput) => businessYearsApi.create(input), onSuccess: invalidate });
  const update = useMutation({ mutationFn: ({ id, input }: { id: string; input: BmsBusinessYearUpdateInput }) => businessYearsApi.update(id, input), onSuccess: invalidate });
  const remove = useMutation({ mutationFn: (id: string) => businessYearsApi.remove(id), onSuccess: invalidate });
  return { create: create.mutateAsync, update: update.mutateAsync, remove: remove.mutateAsync };
}
