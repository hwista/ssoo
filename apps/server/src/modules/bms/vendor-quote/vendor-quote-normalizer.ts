import type { BmsVendorQuoteCostCategory, BmsVendorQuoteExtractResult, BmsVendorQuoteItem } from '@ssoo/types/bms';

export const VENDOR_QUOTE_MAX_ITEMS = 100;

/** AI 응답 문자열에서 JSON 객체를 꺼낸다. 코드 펜스나 앞뒤 설명이 붙어도 첫 { ~ 마지막 } 구간만 읽는다. */
export function parseVendorQuoteJson(text: string): unknown {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('JSON object not found');
  }
  return JSON.parse(text.slice(start, end + 1));
}

/** "1,200,000원" 같은 문자열도 숫자로 읽는다. 읽을 수 없으면 undefined. */
function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }
  if (typeof value !== 'string') {
    return undefined;
  }
  const cleaned = value.replace(/[,\s원₩]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return undefined;
  }
  return Number(cleaned);
}

function toText(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed ? trimmed.slice(0, maxLength) : undefined;
}

function toCategory(value: unknown): BmsVendorQuoteCostCategory {
  return value === 'product' ? 'product' : 'external-cost';
}

function toQuoteDate(value: unknown): string | undefined {
  const text = toText(value, 10);
  return text && /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : undefined;
}

function formatWon(value: number): string {
  return `${value.toLocaleString('ko-KR')}원`;
}

/**
 * AI가 정리한 견적서 JSON을 원가 라인으로 옮길 수 있는 모양으로 검증·정리한다.
 * 금액은 원 단위 정수로 맞추고, 음수(할인)·빈 품목은 빼고 안내 문구를 남긴다.
 */
export function normalizeVendorQuoteResponse(raw: unknown, fileName: string): BmsVendorQuoteExtractResult {
  const source = raw && typeof raw === 'object' ? raw as Record<string, unknown> : {};
  const rawItems = Array.isArray(source.items) ? source.items : [];
  const warnings: string[] = [];
  const items: BmsVendorQuoteItem[] = [];
  let negativeCount = 0;

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') {
      continue;
    }
    const item = entry as Record<string, unknown>;
    const label = toText(item.label, 300);
    if (!label) {
      continue;
    }
    const quantityValue = toNumber(item.quantity);
    const quantity = quantityValue !== undefined && quantityValue > 0 ? Math.round(quantityValue * 100) / 100 : undefined;
    const unitPriceValue = toNumber(item.unitPrice);
    const unitPrice = unitPriceValue !== undefined && unitPriceValue >= 0 ? Math.round(unitPriceValue) : undefined;
    const amountValue = toNumber(item.amount);
    const amount = amountValue !== undefined
      ? Math.round(amountValue)
      : unitPrice !== undefined
        ? Math.round(unitPrice * (quantity ?? 1))
        : undefined;
    if (amount === undefined) {
      continue;
    }
    if (amount < 0) {
      negativeCount += 1;
      continue;
    }
    if (amount === 0 && unitPrice === undefined) {
      continue;
    }
    items.push({ label, quantity, unitPrice, amount, category: toCategory(item.category) });
  }

  if (negativeCount > 0) {
    warnings.push(`할인 등 음수 금액 ${negativeCount}건은 뺐습니다. 필요하면 원가에 직접 반영해 주세요.`);
  }
  if (items.length > VENDOR_QUOTE_MAX_ITEMS) {
    warnings.push(`품목이 많아 앞의 ${VENDOR_QUOTE_MAX_ITEMS}건만 가져왔습니다.`);
    items.length = VENDOR_QUOTE_MAX_ITEMS;
  }

  const itemsAmount = items.reduce((sum, item) => sum + item.amount, 0);
  const totalValue = toNumber(source.totalAmount);
  const totalAmount = totalValue !== undefined && totalValue > 0 ? Math.round(totalValue) : undefined;
  if (totalAmount !== undefined && totalAmount !== itemsAmount) {
    warnings.push(`품목 금액 합계(${formatWon(itemsAmount)})가 견적서 합계(${formatWon(totalAmount)})와 다릅니다. VAT·할인 포함 여부와 빠진 품목을 확인해 주세요.`);
  }

  return {
    fileName,
    vendorName: toText(source.vendorName, 200),
    quoteDate: toQuoteDate(source.quoteDate),
    totalAmount,
    itemsAmount,
    items,
    warnings,
  };
}
