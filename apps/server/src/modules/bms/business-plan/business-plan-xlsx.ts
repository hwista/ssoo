import { BadRequestException } from '@nestjs/common';
import { inflateRawSync } from 'node:zlib';
import * as XLSX from 'xlsx';
import type { BmsBusinessPlanRowUpsertRequest } from '@ssoo/types/bms';

export const PLAN_XLSX_MAX_BYTES = 5 * 1024 * 1024;
export const PLAN_XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const PLAN_XLSX_VERSION = 'BMS-PLAN-IMPORT-1';
export const PLAN_XLSX_HEADERS = [
  '사업구분', '계열/산업', '담당자', '국내외', '사업명', 'WBS', '메모',
  ...Array.from({ length: 12 }, (_, month) => [`${month + 1}월 매출(원)`, `${month + 1}월 외부원가(원)`]).flat(),
  '차년도 매출(원)', '차년도 외부원가(원)', '차차년도 매출(원)', '차차년도 외부원가(원)',
];
export interface PlanImportTarget { planId: string; organizationId: string; baseYear: number }
export interface PlanImportFile { buffer: Buffer; originalname: string }

const invalid = (message: string): never => { throw new BadRequestException(message); };

/** Bound decompression before handing an untrusted ZIP to the workbook reader. ZIP64/encryption are not part of this template. */
function checkWorkbookArchive(buffer: Buffer): void {
  if (buffer.length > PLAN_XLSX_MAX_BYTES || buffer.length < 22) invalid('XLSX 파일은 5MiB 이하여야 합니다.');
  let end = buffer.length - 22;
  for (; end >= Math.max(0, buffer.length - 65557); end--) {
    if (buffer.readUInt32LE(end) === 0x06054b50 && end + 22 + buffer.readUInt16LE(end + 20) === buffer.length) break;
  }
  if (end < 0 || buffer.readUInt32LE(end) !== 0x06054b50) invalid('표준 XLSX 파일을 선택해 주세요.');
  const count = buffer.readUInt16LE(end + 10);
  let offset = buffer.readUInt32LE(end + 16);
  const centralEnd = offset + buffer.readUInt32LE(end + 12);
  if (buffer.readUInt32LE(end + 4) !== 0 || count < 1 || count > 128 || centralEnd !== end) invalid('지원하지 않는 XLSX 압축 구조입니다.');
  let total = 0;
  const names = new Set<string>();
  const spans: Array<{ start: number; end: number }> = [];
  for (let i = 0; i < count; i++) {
    if (offset + 46 > centralEnd || buffer.readUInt32LE(offset) !== 0x02014b50) invalid('손상된 XLSX 파일입니다.');
    const flags = buffer.readUInt16LE(offset + 8);
    const method = buffer.readUInt16LE(offset + 10);
    const compressed = buffer.readUInt32LE(offset + 20);
    const size = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const next = offset + 46 + nameLength + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
    const local = buffer.readUInt32LE(offset + 42);
    total += size;
    if (next > centralEnd || total > 20 * 1024 * 1024 || (flags & 1) || ![0, 8].includes(method) || local + 30 > offset) invalid('XLSX 파일의 압축 크기 또는 형식을 확인해 주세요.');
    const name = buffer.toString('utf8', offset + 46, offset + 46 + nameLength);
    if (names.has(name) || /vbaProject|externalLinks/i.test(name)) invalid('매크로·외부 연결이 없는 표준 양식을 사용해 주세요.');
    names.add(name);
    if (buffer.readUInt32LE(local) !== 0x04034b50 || buffer.readUInt16LE(local + 8) !== method) invalid('손상된 XLSX 파일입니다.');
    if (buffer.readUInt16LE(local + 6) !== flags || buffer.toString('utf8', local + 30, local + 30 + buffer.readUInt16LE(local + 26)) !== name) invalid('손상된 XLSX 파일입니다.');
    if (!(flags & 8) && (buffer.readUInt32LE(local + 18) !== compressed || buffer.readUInt32LE(local + 22) !== size)) invalid('XLSX 파일의 압축 크기가 일치하지 않습니다.');
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    if (start + compressed > buffer.readUInt32LE(end + 16)) invalid('손상된 XLSX 파일입니다.');
    const contents = buffer.subarray(start, start + compressed);
    const unpacked = method === 8 ? inflateRawSync(contents, { maxOutputLength: Math.max(1, size) }) : contents;
    if (unpacked.length !== size) invalid('XLSX 파일의 압축 크기가 일치하지 않습니다.');
    let dataEnd = start + compressed;
    if (flags & 8) {
      const descriptor = buffer.readUInt32LE(dataEnd) === 0x08074b50 ? dataEnd + 4 : dataEnd;
      if (descriptor + 12 > buffer.readUInt32LE(end + 16) || buffer.readUInt32LE(descriptor + 4) !== compressed || buffer.readUInt32LE(descriptor + 8) !== size) invalid('손상된 XLSX 압축 정보입니다.');
      dataEnd = descriptor + 12;
    }
    spans.push({ start: local, end: dataEnd });
    offset = next;
  }
  spans.sort((a, b) => a.start - b.start);
  if (spans.some((span, i) => span.start !== (i ? spans[i - 1].end : 0)) || spans[spans.length - 1].end !== buffer.readUInt32LE(end + 16)) invalid('지원하지 않는 XLSX 압축 구조입니다.');
  if (offset !== centralEnd || !names.has('xl/workbook.xml')) invalid('표준 XLSX 파일을 선택해 주세요.');
}

export function createPlanImportTemplate(target: PlanImportTarget): Buffer {
  const book = XLSX.utils.book_new();
  const notes = XLSX.utils.aoa_to_sheet([
    ['양식 버전', PLAN_XLSX_VERSION], ['사업계획 ID', target.planId], ['사업부 ID', target.organizationId], ['기준 연도', target.baseYear],
    ['작성 방법', '사업계획 시트의 제목 아래에 입력합니다. 사업구분·계열/산업·담당자·국내외·사업명은 필수입니다.'],
    ['금액', '모든 금액은 원 단위 정수입니다. 음수 허용, 빈 금액은 0입니다. 수식 대신 값을 입력하세요.'],
    ['국내외', '국내 / 해외 / 미선택 중 하나를 입력하세요.'],
    ['범위', '최대 500행. 이 양식을 받은 사업부·연도·차수의 빈 미확정 계획에만 등록할 수 있습니다.'],
    ['후속 연도', `차년도: ${target.baseYear + 1}년 / 차차년도: ${target.baseYear + 2}년. 연간 금액은 기존 사업계획 규칙으로 월별 배분됩니다.`],
    ['선택 정보', 'WBS·메모는 선택입니다. 담당자는 이름으로 저장합니다. 안내의 식별값과 열 제목은 변경하지 마세요.'],
  ]);
  notes['!cols'] = [{ wch: 20 }, { wch: 105 }];
  XLSX.utils.book_append_sheet(book, notes, '안내');
  const rows = XLSX.utils.aoa_to_sheet([PLAN_XLSX_HEADERS]);
  rows['!cols'] = PLAN_XLSX_HEADERS.map((_, index) => ({ wch: index < 7 ? 22 : 20 }));
  XLSX.utils.book_append_sheet(book, rows, '사업계획');
  return XLSX.write(book, { type: 'buffer', bookType: 'xlsx', compression: true }) as Buffer;
}

export function parsePlanImport(file: PlanImportFile, target: PlanImportTarget): BmsBusinessPlanRowUpsertRequest[] {
  if (!/\.xlsx$/i.test(file.originalname)) invalid('표준 .xlsx 파일을 선택해 주세요.');
  try {
    checkWorkbookArchive(file.buffer);
    const book = XLSX.read(file.buffer, { type: 'buffer', cellFormula: true, cellDates: true, sheetRows: 502 });
    if (book.SheetNames.join('|') !== '안내|사업계획') invalid('안내·사업계획 시트가 있는 표준 양식을 사용해 주세요.');
    for (const name of book.SheetNames) {
      const sheet = book.Sheets[name];
      const range = XLSX.utils.decode_range(sheet['!fullref'] ?? sheet['!ref'] ?? 'A1');
      if (range.e.r > (name === '사업계획' ? 500 : 30) || range.e.c > (name === '사업계획' ? 34 : 1)) invalid('양식은 최대 500행·35열입니다. 불필요한 행과 열을 제거해 주세요.');
      for (const key of Object.keys(sheet)) if (!key.startsWith('!') && (sheet[key].f || sheet[key].F)) invalid(`${name}!${key}: 수식 대신 계산된 값을 입력해 주세요.`);
    }
    const info = book.Sheets['안내'];
    const metadata = [['양식 버전', PLAN_XLSX_VERSION], ['사업계획 ID', target.planId], ['사업부 ID', target.organizationId], ['기준 연도', String(target.baseYear)]];
    metadata.forEach(([label, value], index) => {
      if (info[`A${index + 1}`]?.v !== label || String(info[`B${index + 1}`]?.v ?? '') !== value) invalid('선택한 사업부·연도·차수의 표준 양식이 아닙니다. 이 계획의 양식을 다시 받아 주세요.');
    });
    const sheet = book.Sheets['사업계획'];
    PLAN_XLSX_HEADERS.forEach((header, col) => {
      if (sheet[XLSX.utils.encode_cell({ r: 0, c: col })]?.v !== header) invalid(`${col + 1}열 제목이 표준 양식과 다릅니다: ${header}`);
    });
    const rows: BmsBusinessPlanRowUpsertRequest[] = [];
    const range = XLSX.utils.decode_range(sheet['!ref'] ?? 'A1');
    for (let r = 1; r <= range.e.r; r++) {
      const cells = PLAN_XLSX_HEADERS.map((_, c) => sheet[XLSX.utils.encode_cell({ r, c })] as XLSX.CellObject | undefined);
      if (cells.every(cell => cell?.v === undefined || cell.v === null || cell.v === '')) continue;
      const fail = (c: number, message: string): never => invalid(`${r + 1}행 ${PLAN_XLSX_HEADERS[c]}: ${message}`);
      const text = (c: number, limit: number, required = true): string => {
        const cell = cells[c];
        if (cell && cell.v !== undefined && cell.t !== 's' && cell.t !== 'z') fail(c, '문자로 입력해 주세요.');
        const value = String(cell?.v ?? '').trim();
        if (required && !value) fail(c, '필수 값입니다.');
        if (value.length > limit) fail(c, `${limit}자 이내로 입력해 주세요.`);
        return value;
      };
      const amount = (c: number): number => {
        const cell = cells[c];
        if (!cell || cell.v === undefined || cell.v === null || cell.v === '') return 0;
        if (cell.t !== 'n' || !Number.isSafeInteger(cell.v)) fail(c, '원 단위 정수를 숫자 셀로 입력해 주세요.');
        return cell.v as number;
      };
      const region = text(3, 10);
      if (!['국내', '해외', '미선택'].includes(region)) fail(3, '국내 / 해외 / 미선택 중 하나를 입력해 주세요.');
      const row: BmsBusinessPlanRowUpsertRequest = {
        businessType: text(0, 120), industryLine: text(1, 120), ownerName: text(2, 100), region: region === '국내' ? 'domestic' : region === '해외' ? 'overseas' : 'unspecified',
        businessName: text(4, 200), wbsCode: text(5, 120, false), memo: text(6, 1000, false) || undefined,
        monthlyRevenueAmounts: Array.from({ length: 12 }, (_, m) => amount(7 + m * 2)),
        monthlyExternalCostAmounts: Array.from({ length: 12 }, (_, m) => amount(8 + m * 2)),
        nextYearRevenueAmount: amount(31), nextYearExternalCostAmount: amount(32), followingYearRevenueAmount: amount(33), followingYearExternalCostAmount: amount(34),
      };
      for (const values of [row.monthlyRevenueAmounts, row.monthlyExternalCostAmounts]) sumPlanWon(values, `${r + 1}행 연간`);
      rows.push(row);
    }
    if (!rows.length) invalid('사업계획 시트에 등록할 행을 입력해 주세요.');
    summarizePlanImport(rows, target);
    return rows;
  } catch (error) {
    if (error instanceof BadRequestException) throw error;
    return invalid('XLSX 파일을 읽을 수 없습니다. 표준 양식으로 다시 저장해 주세요.');
  }
}

/** Sum integer won without rounding an overflowing intermediate Number back into range. */
export function sumPlanWon(values: readonly number[], label = '금액'): number {
  if (!values.every(Number.isSafeInteger)) invalid(`${label}은 안전한 원 단위 정수여야 합니다.`);
  return safeWon(values.reduce((sum, value) => sum + BigInt(value), 0n), label);
}

function safeWon(value: bigint, label: string): number {
  if (value > BigInt(Number.MAX_SAFE_INTEGER) || value < BigInt(Number.MIN_SAFE_INTEGER)) invalid(`${label} 합계가 안전한 금액 범위를 벗어났습니다.`);
  return Number(value);
}

export function summarizePlanImport(rows: BmsBusinessPlanRowUpsertRequest[], target: PlanImportTarget) {
  const totals = [0, 1, 2].map(offset => ({ year: target.baseYear + offset, revenue: 0n, externalCost: 0n }));
  for (const row of rows) {
    const revenue = [sumPlanWon(row.monthlyRevenueAmounts, '월별 매출'), row.nextYearRevenueAmount, row.followingYearRevenueAmount].map(BigInt);
    const cost = [sumPlanWon(row.monthlyExternalCostAmounts, '월별 외부원가'), row.nextYearExternalCostAmount, row.followingYearExternalCostAmount].map(BigInt);
    for (let month = 0; month < 12; month++) safeWon(BigInt(row.monthlyRevenueAmounts[month]) - BigInt(row.monthlyExternalCostAmounts[month]), '월별 손익');
    totals.forEach((total, i) => {
      safeWon(revenue[i] - cost[i], '행 연간 손익');
      total.revenue += revenue[i]; total.externalCost += cost[i];
    });
  }
  const revenue = totals.reduce((sum, total) => sum + total.revenue, 0n);
  const cost = totals.reduce((sum, total) => sum + total.externalCost, 0n);
  safeWon(revenue, '차수 매출'); safeWon(cost, '차수 외부원가'); safeWon(revenue - cost, '차수 손익');
  return { ...target, rowCount: rows.length, totals: totals.map(total => {
    safeWon(total.revenue - total.externalCost, '연도별 손익');
    return { year: total.year, revenue: safeWon(total.revenue, '연도별 매출'), externalCost: safeWon(total.externalCost, '연도별 외부원가') };
  }) };
}
