'use client';

import { useCallback, useMemo } from 'react';
import { useQueries, useQueryClient } from '@tanstack/react-query';
import { codesApi } from '@/lib/api/endpoints/codes';

export type BmsSourceCodeGroup = 'payment_term' | 'biz_type' | 'group_type' | 'labor_grade';

export interface BmsCommonCodeOption {
  value: string;
  label: string;
  active?: boolean;
}

const COMMON_CODES_ALL = ['bms', 'common-codes'] as const;

export const commonCodeKeys = {
  all: COMMON_CODES_ALL,
  group: (group: BmsSourceCodeGroup) => [...COMMON_CODES_ALL, group] as const,
};

const LOAD_ERROR = '공통코드를 불러오지 못했습니다.';

async function fetchGroup(group: BmsSourceCodeGroup, signal?: AbortSignal): Promise<BmsCommonCodeOption[]> {
  const items = await codesApi.listGroup(group, signal);
  return [...items]
    .sort((a, b) => a.sortOrder - b.sortOrder || a.codeValue.localeCompare(b.codeValue))
    .map((item) => ({ value: item.codeValue, label: item.displayNameKo, active: item.isActive }));
}

/**
 * 공통코드 선택지. 화면 진입·창 포커스·코드 변경(무효화) 때 다시 읽는 기존 동작을 유지한다.
 * 같은 그룹은 화면 여러 곳이 한 번만 요청해 나눠 쓴다.
 */
export function useBmsCommonCodeOptions(groups: BmsSourceCodeGroup[]) {
  const queryClient = useQueryClient();
  const groupKey = groups.join(',');
  const results = useQueries({
    queries: groups.map((group) => ({
      queryKey: commonCodeKeys.group(group),
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchGroup(group, signal),
      staleTime: 0,
      refetchOnWindowFocus: true,
    })),
  });
  const dataKey = results.map((result) => result.dataUpdatedAt).join(',');
  const hasError = results.some((result) => result.isError && !result.isFetching);
  const { options, allOptions } = useMemo(() => {
    const loaded = groups.flatMap((group, index) => {
      const data = results[index]?.data;
      return data ? [[group, data] as const] : [];
    });
    return {
      allOptions: Object.fromEntries(loaded) as Partial<Record<BmsSourceCodeGroup, BmsCommonCodeOption[]>>,
      options: Object.fromEntries(loaded.map(([group, items]) => [group, items.filter((item) => item.active)])) as Partial<Record<BmsSourceCodeGroup, BmsCommonCodeOption[]>>,
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- results 배열은 매 렌더 새로 만들어지므로 그룹과 갱신 시각으로 비교한다
  }, [groupKey, dataKey]);
  const reload = useCallback(async () => {
    await Promise.all(groupKey.split(',').filter(Boolean).map((group) =>
      queryClient.refetchQueries({ queryKey: commonCodeKeys.group(group as BmsSourceCodeGroup), exact: true })));
  }, [groupKey, queryClient]);
  return { options, allOptions, error: hasError ? LOAD_ERROR : null, reload };
}

export type BmsCodeLabel = (group: BmsSourceCodeGroup, value: string | null | undefined) => string;

/**
 * 저장된 코드값을 코드명으로 바꾼다. 비활성 코드도 이름을 찾고, 코드에 없는 값(이전 자료)은 그대로 보여 준다.
 * 창 포커스마다 코드를 다시 읽으므로 행 컴포넌트가 아니라 표·화면 단위에서 한 번 부르고 함수를 내려 준다.
 */
export function useBmsCodeLabel(groups: BmsSourceCodeGroup[] = ['biz_type', 'group_type']): BmsCodeLabel {
  const { allOptions } = useBmsCommonCodeOptions(groups);
  return useCallback((group: BmsSourceCodeGroup, value: string | null | undefined) => {
    if (!value) return '';
    return allOptions[group]?.find((option) => option.value === value)?.label ?? value;
  }, [allOptions]);
}

export function withCurrentCodeOption(
  options: BmsCommonCodeOption[],
  value: string,
  fallbackLabel?: string,
): BmsCommonCodeOption[] {
  if (!value || options.some((option) => option.value === value)) return options;
  return [{ value, label: fallbackLabel ?? value }, ...options];
}
