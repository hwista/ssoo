import type { BmsVendorQuoteCostCategory } from '@ssoo/types/bms';

/** 업체 견적서 미리보기에서 사용자가 고친 한 행(입력값은 문자열). */
export interface VendorQuotePreviewValues {
  category: BmsVendorQuoteCostCategory;
  label: string;
  quantity: string;
  unitPrice: string;
  amount: string;
}

export interface VendorQuoteCostLine {
  category: BmsVendorQuoteCostCategory;
  label: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  /** 출처 견적서 (원가 라인 메모로 저장) */
  memo: string;
}

function toOptionalNumber(value: string) {
  if (!value.trim()) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

/** 수량과 단가가 모두 숫자로 입력됐는지(금액을 계산값으로 보여 줄지). */
export function hasVendorQuoteQuantityAndUnitPrice(row: Pick<VendorQuotePreviewValues, 'quantity' | 'unitPrice'>): boolean {
  return toOptionalNumber(row.quantity) !== undefined && toOptionalNumber(row.unitPrice) !== undefined;
}

/** 미리보기 금액: 수량·단가가 모두 있으면 그 곱, 아니면 견적 금액. */
export function vendorQuoteRowAmount(row: VendorQuotePreviewValues): number {
  const quantity = toOptionalNumber(row.quantity);
  const unitPrice = toOptionalNumber(row.unitPrice);
  if (quantity !== undefined && unitPrice !== undefined) return Math.round(quantity * unitPrice);
  return toOptionalNumber(row.amount) ?? 0;
}

/**
 * R5-W1: 원가 행으로 넘길 값. 수량·단가가 모두 있으면 그대로, 하나라도 없으면 "수량 1 × 단가 = 견적 금액"으로 넘긴다.
 * 영업기회·계약 화면은 수량×단가로 금액을 계산하므로 두 화면 모두 미리보기와 같은 금액이 된다.
 */
export function toVendorQuoteCostLine(row: VendorQuotePreviewValues, memo: string): VendorQuoteCostLine {
  const quantity = toOptionalNumber(row.quantity);
  const unitPrice = toOptionalNumber(row.unitPrice);
  const amount = vendorQuoteRowAmount(row);
  const complete = quantity !== undefined && unitPrice !== undefined;
  return {
    category: row.category,
    label: row.label.trim(),
    quantity: complete ? quantity : 1,
    unitPrice: complete ? unitPrice : amount,
    amount,
    memo,
  };
}
