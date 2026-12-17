import type {
  BmsBusinessPlanRow,
  BmsBusinessPlanRowUpsertRequest,
  BmsBusinessPlanPreviewRegion,
} from '@ssoo/types/bms';

export const BUSINESS_PLAN_AMOUNT_CELL_COUNT = 28;

export interface BusinessPlanGridDraft {
  rowCode?: string;
  carriedContractId?: string;
  businessType: string;
  industryLine: string;
  customerName: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  businessName: string;
  wbsCode: string;
  amounts: string[];
}

export function createEmptyBusinessPlanGridDraft(): BusinessPlanGridDraft {
  return {
    businessType: '',
    industryLine: '',
    customerName: '',
    ownerName: '담당 미지정',
    region: 'unspecified',
    businessName: '',
    wbsCode: '',
    amounts: Array.from({ length: BUSINESS_PLAN_AMOUNT_CELL_COUNT }, () => '0'),
  };
}

export function toBusinessPlanGridDraft(row: BmsBusinessPlanRow, baseYear: number, unit = 1): BusinessPlanGridDraft {
  const base = row.years.find((year) => year.targetYear === baseYear);
  const next = row.years.find((year) => year.targetYear === baseYear + 1);
  const following = row.years.find((year) => year.targetYear === baseYear + 2);
  const amounts = Array.from({ length: BUSINESS_PLAN_AMOUNT_CELL_COUNT }, () => '0');
  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    amounts[monthIndex * 2] = String(base?.monthlyRevenueAmounts[monthIndex] ?? 0);
    amounts[(monthIndex * 2) + 1] = String(base?.monthlyExternalCostAmounts[monthIndex] ?? 0);
  }
  amounts[24] = String(next?.revenueAmount ?? 0);
  amounts[25] = String(next?.externalCostAmount ?? 0);
  amounts[26] = String(following?.revenueAmount ?? 0);
  amounts[27] = String(following?.externalCostAmount ?? 0);
  return {
    rowCode: row.rowCode,
    businessType: row.businessType,
    industryLine: row.industryLine,
    customerName: row.customerName ?? '',
    ownerName: row.ownerName,
    region: row.region,
    businessName: row.businessName,
    wbsCode: row.wbsCode ?? '',
    amounts: amounts.map((value) => formatBusinessPlanWon(Number(value), unit)),
  };
}

type BusinessPlanAmountReading = { amount: number } | { error: 'not-number' | 'too-large' };

function readBusinessPlanAmount(value: string, unit: number): BusinessPlanAmountReading {
  const trimmed = value.trim();
  if (!trimmed || trimmed === '-') {
    return { amount: 0 };
  }
  const isParenthesized = /^\(.*\)$/.test(trimmed);
  const isTriangleNegative = /^[△▲]/.test(trimmed);
  const normalized = trimmed
    .replace(/[₩￦$€£¥원,\s]/g, '')
    .replace(/^[△▲]/, '')
    .replace(/^\((.*)\)$/, '$1');
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { error: 'not-number' };
  }
  const digits = Math.log10(unit);
  const decimal = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(normalized);
  if (!Number.isInteger(digits) || digits < 0 || !Number.isSafeInteger(unit) || !decimal || !(decimal[2] || decimal[3])) {
    // Preserve the existing Number-compatible nondecimal notation and other units.
    const amount = Math.round(((isParenthesized || isTriangleNegative) ? -Math.abs(parsed) : parsed) * unit);
    return Number.isSafeInteger(amount) ? { amount } : { error: 'too-large' };
  }
  const coefficient = `${decimal[2]}${decimal[3] ?? ''}`.replace(/^0+/, '') || '0';
  if (coefficient === '0') return { amount: 0 };
  const negative = isParenthesized || isTriangleNegative || decimal[1] === '-';
  const scale = Number(decimal[4] ?? 0) - (decimal[3]?.length ?? 0) + digits;
  const integerLength = coefficient.length + scale;
  if (integerLength > 16) return { error: 'too-large' };
  if (integerLength < 0) return { amount: 0 };
  const integer = scale >= 0 ? `${coefficient}${'0'.repeat(scale)}` : coefficient.slice(0, Math.max(0, integerLength)) || '0';
  const fraction = scale >= 0 ? '' : coefficient.slice(Math.max(0, integerLength));
  // Math.round ties go toward +Infinity, including negative half-won inputs.
  const roundUp = fraction.length > 0 && (fraction[0] > '5' || (fraction[0] === '5' && (!negative || /[1-9]/.test(fraction.slice(1)))));
  const magnitude = BigInt(integer) + (roundUp ? BigInt(1) : BigInt(0));
  const amount = Number(negative ? -magnitude : magnitude);
  return Number.isSafeInteger(amount) ? { amount } : { error: 'too-large' };
}

export function parseBusinessPlanAmount(value: string, unit = 1): number | null {
  const reading = readBusinessPlanAmount(value, unit);
  return 'amount' in reading ? reading.amount : null;
}

/** 금액 칸 번호(0–27)를 화면 이름으로 바꾼다. 예: `3월 매출`, `2027년 외부원가` */
function describeBusinessPlanAmountCell(index: number, baseYear?: number): string {
  const kind = index % 2 === 0 ? '매출' : '외부원가';
  if (index < 24) return `${Math.floor(index / 2) + 1}월 ${kind}`;
  const yearOffset = index < 26 ? 1 : 2;
  return baseYear ? `${baseYear + yearOffset}년 ${kind}` : `${yearOffset}년 후 ${kind}`;
}

/** Integer won to an exact power-of-ten display string, without floating-point division. */
export function formatBusinessPlanWon(value: number | bigint, unit = 1): string {
  const digits = Math.log10(unit);
  if (!Number.isInteger(digits) || digits < 0 || !Number.isSafeInteger(unit)) return String(Number(value) / unit);
  const amount = typeof value === 'bigint' ? value : BigInt(Math.round(value));
  const absolute = amount < BigInt(0) ? -amount : amount;
  const divisor = BigInt(unit);
  const fraction = digits ? (absolute % divisor).toString().padStart(digits, '0').replace(/0+$/, '') : '';
  return `${amount < BigInt(0) ? '-' : ''}${absolute / divisor}${fraction ? `.${fraction}` : ''}`;
}

/** Display totals and save parsing share the same exact integer-won precision. */
export function formatBusinessPlanAmountTotal(values: readonly string[], unit = 1): string {
  const totalWon = values.reduce((sum, value) => sum + BigInt(parseBusinessPlanAmount(value, unit) ?? 0), BigInt(0));
  return formatBusinessPlanWon(totalWon, unit);
}

export function applyBusinessPlanGridPaste(
  drafts: BusinessPlanGridDraft[],
  startRowIndex: number,
  startCellIndex: number,
  clipboardText: string,
  unit = 1,
): { drafts: BusinessPlanGridDraft[]; invalidCells: string[] } {
  const rows = clipboardText.replace(/\r\n?/g, '\n').split('\n');
  if (rows.at(-1) === '') rows.pop();
  const next = drafts.map((draft) => ({ ...draft, amounts: [...draft.amounts] }));
  const invalidCells: string[] = [];
  rows.forEach((rowText, rowOffset) => {
    const target = next[startRowIndex + rowOffset];
    if (!target) return;
    rowText.split('\t').forEach((cell, columnOffset) => {
      const targetCell = startCellIndex + columnOffset;
      if (targetCell >= BUSINESS_PLAN_AMOUNT_CELL_COUNT) return;
      const parsed = parseBusinessPlanAmount(cell, unit);
      if (parsed === null) {
        invalidCells.push(`${startRowIndex + rowOffset + 1}행 ${targetCell + 1}열`);
        return;
      }
      target.amounts[targetCell] = formatBusinessPlanWon(parsed, unit);
    });
  });
  return { drafts: next, invalidCells };
}

export function toBusinessPlanRowRequest(draft: BusinessPlanGridDraft, unit = 1, baseYear?: number): BmsBusinessPlanRowUpsertRequest {
  const required = [
    ['사업구분', draft.businessType],
    ['계열/산업', draft.industryLine],
    ['담당자', draft.ownerName],
    ['사업명', draft.businessName],
  ] as const;
  const missing = required.find(([, value]) => !value.trim());
  if (missing) {
    throw new Error(`${missing[0]}을 입력해 주세요.`);
  }
  const amounts = draft.amounts.map((value, index) => {
    const reading = readBusinessPlanAmount(value, unit);
    if ('amount' in reading) {
      return reading.amount;
    }
    const cell = describeBusinessPlanAmountCell(index, baseYear);
    if (reading.error === 'not-number') {
      throw new Error(`${cell}: 숫자로 입력해 주세요.`);
    }
    throw new Error(unit === 100000000
      ? `${cell}: 값이 너무 큽니다. 금액 단위는 억원입니다(예: 1억 1천만 원 → 1.1).`
      : `${cell}: 값이 너무 큽니다.`);
  });
  return {
    businessType: draft.businessType.trim(),
    industryLine: draft.industryLine.trim(),
    ownerName: draft.ownerName.trim(),
    region: draft.region,
    businessName: draft.businessName.trim(),
    customerName: draft.customerName.trim(),
    ...(draft.wbsCode.trim() ? { wbsCode: draft.wbsCode.trim() } : {}),
    monthlyRevenueAmounts: Array.from({ length: 12 }, (_, index) => amounts[index * 2] ?? 0),
    monthlyExternalCostAmounts: Array.from({ length: 12 }, (_, index) => amounts[(index * 2) + 1] ?? 0),
    nextYearRevenueAmount: amounts[24] ?? 0,
    nextYearExternalCostAmount: amounts[25] ?? 0,
    followingYearRevenueAmount: amounts[26] ?? 0,
    followingYearExternalCostAmount: amounts[27] ?? 0,
  };
}
