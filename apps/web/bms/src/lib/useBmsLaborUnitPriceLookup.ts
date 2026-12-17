'use client';

import { useCallback, useEffect, useState } from 'react';
import type { BmsLaborUnitPrice } from '@ssoo/types/bms';
import { BMS_LABOR_UNIT_PRICES_CHANGED, laborUnitPricesApi } from '@/lib/laborUnitPrices';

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
  const [loaded, setLoaded] = useState<{ year: number; items: BmsLaborUnitPrice[] } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled || year === null) return;
    const controller = new AbortController();
    const load = () => {
      void laborUnitPricesApi.list(year, controller.signal)
        .then((items) => {
          if (controller.signal.aborted) return;
          setLoaded({ year, items });
          setError(null);
        })
        .catch((nextError: unknown) => {
          if (!controller.signal.aborted) setError(nextError instanceof Error ? nextError.message : '내부인력 단가를 불러오지 못했습니다.');
        });
    };
    load();
    window.addEventListener('focus', load);
    window.addEventListener(BMS_LABOR_UNIT_PRICES_CHANGED, load);
    return () => {
      controller.abort();
      window.removeEventListener('focus', load);
      window.removeEventListener(BMS_LABOR_UNIT_PRICES_CHANGED, load);
    };
  }, [enabled, year]);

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
