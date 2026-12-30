'use client';

import { useCallback, useMemo } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BmsLaborUnitPrice, BmsLaborUnitPriceCreateInput, BmsLaborUnitPriceUpdateInput } from '@ssoo/types/bms';
import { laborUnitPricesApi } from '@/lib/api/endpoints/laborUnitPrices';

const LABOR_UNIT_PRICES_ALL = ['bms', 'labor-unit-prices'] as const;

export const laborUnitPriceKeys = {
  all: LABOR_UNIT_PRICES_ALL,
  list: (year: number) => [...LABOR_UNIT_PRICES_ALL, 'list', year] as const,
};

const errorText = (cause: unknown) => cause instanceof Error ? cause.message : '내부인력 단가를 불러오지 못했습니다.';

/**
 * 연도별 내부인력 단가. 화면 진입·창 포커스·단가 변경(무효화) 때 다시 읽는다.
 * 연도를 바꾸는 동안에는 이전 연도 목록을 보여 준다(`keepPrevious`, 관리 화면의 기존 동작).
 */
export function useLaborUnitPrices(year: number | null, enabled = true, keepPrevious = false) {
  const query = useQuery({
    queryKey: laborUnitPriceKeys.list(year ?? 0),
    queryFn: ({ signal }) => laborUnitPricesApi.list(year as number, signal),
    enabled: enabled && year !== null,
    staleTime: 0,
    refetchOnWindowFocus: true,
    placeholderData: keepPrevious ? keepPreviousData : undefined,
  });
  const errorVisible = query.isError && !query.isFetching;
  return {
    items: query.data,
    isPlaceholder: query.isPlaceholderData,
    isFetching: query.isFetching,
    error: errorVisible ? errorText(query.error) : null,
    reload: async () => { await query.refetch(); },
  };
}

/** 단가 등록·수정·삭제. 성공하면 열려 있는 영업기회·계약 입력과 관리 화면이 단가를 다시 읽는다. */
export function useLaborUnitPriceMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: laborUnitPriceKeys.all });
  const create = useMutation({ mutationFn: (input: BmsLaborUnitPriceCreateInput) => laborUnitPricesApi.create(input), onSuccess: invalidate });
  const update = useMutation({ mutationFn: ({ id, input }: { id: string; input: BmsLaborUnitPriceUpdateInput }) => laborUnitPricesApi.update(id, input), onSuccess: invalidate });
  const remove = useMutation({ mutationFn: (id: string) => laborUnitPricesApi.remove(id), onSuccess: invalidate });
  return { create: create.mutateAsync, update: update.mutateAsync, remove: remove.mutateAsync };
}

/** 등급 선택 시 행에 넣을 단가. 원가 행은 매출단가(원가 연동 매출용)도 함께 채운다. */
export interface BmsLaborUnitPricePatch {
  unitPrice?: string;
  revenueUnitPrice?: string;
}

interface LaborPricedLine {
  category: string;
  serviceType: string;
}

/**
 * 내부인력 단가 적용 대상.
 * - 내부용역원가: 단가 ← 표준원가, 매출단가 ← SI판가(원가 연동 매출에 반영)
 * - 용역매출 중 내부 인력: 단가 ← SI판가
 * - 외부용역원가·외부 용역매출·상품: 적용하지 않음
 */
function isLaborPricedLine(kind: 'revenue' | 'cost', line: LaborPricedLine) {
  return kind === 'cost'
    ? line.category === 'internal-cost'
    : line.category === 'service' && line.serviceType === 'internal';
}

function buildPricePatch(kind: 'revenue' | 'cost', price: BmsLaborUnitPrice): BmsLaborUnitPricePatch {
  return kind === 'cost'
    ? { unitPrice: String(price.standardCostAmount), revenueUnitPrice: String(price.siPriceAmount) }
    : { unitPrice: String(price.siPriceAmount) };
}

/**
 * 기준일(YYYY-MM-DD) 연도의 내부인력 단가를 불러와, 등급을 고를 때 넣을 단가를 돌려준다.
 * `dateLabel`은 기준일 필드 이름이며 안내 문구에 쓴다(예: '계약일자').
 */
export function useBmsLaborUnitPriceLookup(baseDate: string, dateLabel: string, enabled = true) {
  const year = /^\d{4}-\d{2}-\d{2}$/.test(baseDate) ? Number(baseDate.slice(0, 4)) : null;
  const prices = useLaborUnitPrices(year, enabled);
  const { items, isPlaceholder } = prices;
  const loaded = useMemo(() => (year !== null && items && !isPlaceholder ? { year, items } : null), [year, items, isPlaceholder]);
  const error = prices.error;

  /** 기준일이 입력되어 단가 연도를 정할 수 있는지. 행 추가 전 안내 판단에 쓴다. */
  const hasBaseDate = year !== null;

  /** 등급을 바꿀 때 넣을 단가와 안내 문구. 적용 대상이 아니거나 등급을 비우면 빈 patch와 null 안내. */
  const resolveGradePrice = useCallback((
    kind: 'revenue' | 'cost',
    line: LaborPricedLine,
    gradeCode: string,
    gradeLabel: string,
  ): { patch: BmsLaborUnitPricePatch; notice: string | null } => {
    if (!gradeCode || !isLaborPricedLine(kind, line)) return { patch: {}, notice: null };
    if (year === null) return { patch: {}, notice: `${dateLabel}를 먼저 작성해야 단가가 적용됩니다.` };
    if (loaded?.year !== year) return { patch: {}, notice: error ?? '내부인력 단가를 불러오는 중입니다. 잠시 후 등급을 다시 선택해 주세요.' };
    const price = loaded.items.find((item) => item.laborGradeCode === gradeCode);
    if (!price) return { patch: {}, notice: `${year}년 ${gradeLabel} 단가가 등록되어 있지 않습니다.` };
    return { patch: buildPricePatch(kind, price), notice: null };
  }, [dateLabel, error, loaded, year]);

  return { hasBaseDate, resolveGradePrice };
}
