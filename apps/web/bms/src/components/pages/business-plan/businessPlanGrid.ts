import type {
  BmsBusinessPlanRow,
  BmsBusinessPlanRowUpsertRequest,
  BmsBusinessPlanPreviewRegion,
} from '@ssoo/types/bms';
import type { BmsCommonCodeOption } from '@/hooks/queries/useCommonCodes';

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

/**
 * 정수 원 금액의 그리드 표시 문자열. 부동소수 나눗셈 없이 BigInt 문자열로 만든다.
 * grouped면 천 단위 구분 기호를 넣는다(원천 호환 그리드).
 */
export function formatBusinessPlanAmount(value: number | bigint, grouped = false): string {
  const text = (typeof value === 'bigint' ? value : BigInt(Math.round(value))).toString();
  return grouped ? text.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : text;
}

export function toBusinessPlanGridDraft(row: BmsBusinessPlanRow, baseYear: number, grouped = false): BusinessPlanGridDraft {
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
    amounts: amounts.map((value) => formatBusinessPlanAmount(Number(value), grouped)),
  };
}

type BusinessPlanAmountReading = { amount: number } | { error: 'not-number' | 'too-large' };

function readBusinessPlanAmount(value: string): BusinessPlanAmountReading {
  // 엑셀 복사 텍스트: 폭 없는 문자, 감싼 따옴표, 유니코드 마이너스(−)를 정리한다.
  const trimmed = value
    .replace(/[\u200b-\u200d\ufeff]/g, '')
    .trim()
    .replace(/^"(.*)"$/, '$1')
    .replace(/[\u2212\u2012\u2013\uff0d]/g, '-')
    .trim();
  const isParenthesized = /^\(.*\)$/.test(trimmed);
  const isTriangleNegative = /^[△▲]/.test(trimmed);
  const normalized = trimmed
    .replace(/[₩￦$€£¥원,\s]/g, '')
    .replace(/^[△▲]/, '')
    .replace(/^\((.*)\)$/, '$1');
  // 빈 칸, '-', 엑셀 회계 서식 0(`₩ -`)은 0이다.
  if (!normalized || normalized === '-') {
    return { amount: 0 };
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed)) {
    return { error: 'not-number' };
  }
  const decimal = /^([+-]?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i.exec(normalized);
  if (!decimal || !(decimal[2] || decimal[3])) {
    // Preserve the existing Number-compatible nondecimal notation.
    const amount = Math.round((isParenthesized || isTriangleNegative) ? -Math.abs(parsed) : parsed);
    return Number.isSafeInteger(amount) ? { amount } : { error: 'too-large' };
  }
  const coefficient = `${decimal[2]}${decimal[3] ?? ''}`.replace(/^0+/, '') || '0';
  if (coefficient === '0') return { amount: 0 };
  const negative = isParenthesized || isTriangleNegative || decimal[1] === '-';
  const scale = Number(decimal[4] ?? 0) - (decimal[3]?.length ?? 0);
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

/** 원 단위 금액 문자열을 정수 원으로 읽는다. 소수는 정확한 십진 연산으로 반올림한다. */
export function parseBusinessPlanAmount(value: string): number | null {
  const reading = readBusinessPlanAmount(value);
  return 'amount' in reading ? reading.amount : null;
}

/** 금액 칸 번호(0–27)를 화면 이름으로 바꾼다. 예: `3월 매출`, `2027년 외부원가` */
function describeBusinessPlanAmountCell(index: number, baseYear?: number): string {
  const kind = index % 2 === 0 ? '매출' : '외부원가';
  if (index < 24) return `${Math.floor(index / 2) + 1}월 ${kind}`;
  const yearOffset = index < 26 ? 1 : 2;
  return baseYear ? `${baseYear + yearOffset}년 ${kind}` : `${yearOffset}년 후 ${kind}`;
}

/** Exact integer-won sum of grid strings; unreadable cells count as 0 like the readonly totals. */
export function sumBusinessPlanAmounts(values: readonly string[]): bigint {
  return values.reduce((sum, value) => sum + BigInt(parseBusinessPlanAmount(value) ?? 0), BigInt(0));
}

/** Display totals and save parsing share the same exact integer-won precision. */
export function formatBusinessPlanAmountTotal(values: readonly string[], grouped = false): string {
  return formatBusinessPlanAmount(sumBusinessPlanAmounts(values), grouped);
}

/** 원천 호환 그리드의 앞쪽 텍스트 열. 화면 열 순서와 같고, 그 뒤로 금액 28칸이 이어진다. */
export const BUSINESS_PLAN_TEXT_COLUMNS = ['businessType', 'industryLine', 'customerName', 'region', 'businessName', 'wbsCode'] as const;
type BusinessPlanTextColumn = typeof BUSINESS_PLAN_TEXT_COLUMNS[number];

const BUSINESS_PLAN_TEXT_COLUMN_LABELS: Record<BusinessPlanTextColumn, string> = {
  businessType: '사업구분',
  industryLine: '계열구분',
  customerName: '고객사',
  region: '국내/해외',
  businessName: '사업명',
  wbsCode: 'WBS코드',
};

const BUSINESS_PLAN_REGIONS: Record<string, BusinessPlanGridDraft['region']> = {
  '': 'unspecified',
  미선택: 'unspecified',
  국내: 'domestic',
  해외: 'overseas',
  domestic: 'domestic',
  overseas: 'overseas',
};

const BUSINESS_PLAN_CUSTOMER_NAME_MAX_LENGTH = 200;

/** 금액 칸 번호(0–27)를 붙여넣기 열 번호로 바꾼다. */
export function businessPlanAmountColumn(amountIndex: number): number {
  return BUSINESS_PLAN_TEXT_COLUMNS.length + amountIndex;
}

export interface BusinessPlanGridPasteOptions {
  /** 사업구분(biz_type)·계열구분(group_type) 코드 목록. 코드값이나 코드명으로 붙여 넣은 값을 코드값으로 바꾼다. */
  codeOptions?: { businessType: readonly BmsCommonCodeOption[]; industryLine: readonly BmsCommonCodeOption[] };
  /** WBS코드 칸을 채울 수 있는지(권한). 없으면 WBS코드 칸은 건너뛰고 안내한다. */
  canWriteWbs?: boolean;
  /** 금액을 천 단위 구분 기호로 표시한다. */
  grouped?: boolean;
  /** 안내 문구의 연간 칸 이름(예: 2027년 매출)에 쓰는 기준 연도. */
  baseYear?: number;
}

export interface BusinessPlanGridPasteResult {
  drafts: BusinessPlanGridDraft[];
  /** 반영하지 못한 셀 설명. 예: `3행 1월 매출("#N/A"): 숫자 아님` */
  issues: string[];
  addedRowCount: number;
}

function normalizeCodeText(value: string): string {
  return value.replace(/\s+/g, '').toLowerCase();
}

function resolveCodeValue(options: readonly BmsCommonCodeOption[], text: string): string | null {
  if (!text) return '';
  const exact = options.find((option) => option.value === text || option.label === text);
  if (exact) return exact.value;
  const normalized = normalizeCodeText(text);
  return options.find((option) => normalizeCodeText(option.value) === normalized || normalizeCodeText(option.label) === normalized)?.value ?? null;
}

function applyTextCell(
  target: BusinessPlanGridDraft,
  column: BusinessPlanTextColumn,
  text: string,
  options: BusinessPlanGridPasteOptions,
): string | null {
  switch (column) {
    case 'businessType':
    case 'industryLine': {
      const codes = options.codeOptions?.[column] ?? [];
      if (text && codes.length === 0) return '코드 목록을 아직 불러오지 못함, 잠시 후 다시 붙여 넣기';
      const code = resolveCodeValue(codes, text);
      if (code === null) return '없는 코드';
      target[column] = code;
      return null;
    }
    case 'region': {
      const region = BUSINESS_PLAN_REGIONS[text];
      if (!region) return '국내/해외/빈칸만 가능';
      target.region = region;
      return null;
    }
    case 'wbsCode':
      if (!options.canWriteWbs) return text ? 'WBS 입력 권한 없음' : null;
      target.wbsCode = text;
      return null;
    case 'customerName':
      if (text.length > BUSINESS_PLAN_CUSTOMER_NAME_MAX_LENGTH) return `${BUSINESS_PLAN_CUSTOMER_NAME_MAX_LENGTH}자 초과`;
      target.customerName = text;
      return null;
    default:
      target[column] = text;
      return null;
  }
}

/**
 * 엑셀 범위를 (startRowIndex, startColumnIndex) 셀부터 화면 열 순서대로 채운다.
 * 열 번호는 텍스트 6열 뒤에 금액 28칸이 이어지며, 붙여 넣은 행이 모자라면 빈 행을 추가한다.
 */
export function applyBusinessPlanGridPaste(
  drafts: BusinessPlanGridDraft[],
  startRowIndex: number,
  startColumnIndex: number,
  clipboardText: string,
  options: BusinessPlanGridPasteOptions = {},
): BusinessPlanGridPasteResult {
  const rows = clipboardText.replace(/\r\n?/g, '\n').split('\n');
  if (rows.at(-1) === '') rows.pop();
  const next = drafts.map((draft) => ({ ...draft, amounts: [...draft.amounts] }));
  const issues: string[] = [];
  let addedRowCount = 0;
  rows.forEach((rowText, rowOffset) => {
    const rowIndex = startRowIndex + rowOffset;
    while (next.length <= rowIndex) {
      next.push(createEmptyBusinessPlanGridDraft());
      addedRowCount += 1;
    }
    const target = next[rowIndex]!;
    rowText.split('\t').forEach((cell, columnOffset) => {
      const columnIndex = startColumnIndex + columnOffset;
      const text = cell.trim();
      const textColumn = BUSINESS_PLAN_TEXT_COLUMNS[columnIndex];
      if (textColumn) {
        const problem = applyTextCell(target, textColumn, text, options);
        if (problem) issues.push(`${rowIndex + 1}행 ${BUSINESS_PLAN_TEXT_COLUMN_LABELS[textColumn]}(${JSON.stringify(text)}): ${problem}`);
        return;
      }
      const amountIndex = columnIndex - BUSINESS_PLAN_TEXT_COLUMNS.length;
      if (amountIndex >= BUSINESS_PLAN_AMOUNT_CELL_COUNT) return;
      const reading = readBusinessPlanAmount(cell);
      if (!('amount' in reading)) {
        issues.push(`${rowIndex + 1}행 ${describeBusinessPlanAmountCell(amountIndex, options.baseYear)}(${JSON.stringify(text)}): ${reading.error === 'too-large' ? '값이 너무 큼' : '숫자 아님'}`);
        return;
      }
      target.amounts[amountIndex] = formatBusinessPlanAmount(reading.amount, options.grouped);
    });
  });
  return { drafts: next, issues, addedRowCount };
}

export function describeBusinessPlanGridPasteError(result: BusinessPlanGridPasteResult): string | null {
  return result.issues.length > 0 ? `반영하지 못한 셀: ${result.issues.join(', ')}` : null;
}

export function describeBusinessPlanGridPasteNotice(result: BusinessPlanGridPasteResult): string | null {
  if (result.issues.length > 0) return null;
  const added = result.addedRowCount > 0 ? ` 행 ${result.addedRowCount}개를 추가했습니다.` : '';
  return `붙여넣기 값을 그리드에 반영했습니다.${added} 저장 전 검토해 주세요.`;
}

export function toBusinessPlanRowRequest(draft: BusinessPlanGridDraft, baseYear?: number): BmsBusinessPlanRowUpsertRequest {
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
    const reading = readBusinessPlanAmount(value);
    if ('amount' in reading) {
      return reading.amount;
    }
    const cell = describeBusinessPlanAmountCell(index, baseYear);
    if (reading.error === 'not-number') {
      throw new Error(`${cell}: 숫자로 입력해 주세요.`);
    }
    throw new Error(`${cell}: 값이 너무 큽니다.`);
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
