import * as XLSX from 'xlsx';
import { createPlanImportTemplate, parsePlanImport, PLAN_XLSX_HEADERS, PLAN_XLSX_MAX_BYTES, summarizePlanImport, sumPlanWon } from './business-plan-xlsx.js';

const target = { planId: '123', organizationId: '4', baseYear: 2026 };
const values = Array.from({ length: 28 }, (_, index) => (index + 1) * (index % 2 ? -1 : 1));
function file(change?: (book: XLSX.WorkBook) => void) {
  const book = XLSX.read(createPlanImportTemplate(target), { type: 'buffer' });
  XLSX.utils.sheet_add_aoa(book.Sheets['사업계획'], [['SI', '제조', '김담당', '국내', '첫 계획', 'WBS-1', '메모', ...values]], { origin: 'A2' });
  change?.(book);
  return { originalname: 'plan.xlsx', buffer: XLSX.write(book, { type: 'buffer', bookType: 'xlsx', compression: true }) as Buffer };
}
describe('standard business plan XLSX', () => {
  it('round trips all 35 columns/28 signed won values and target metadata', () => {
    expect(PLAN_XLSX_HEADERS).toHaveLength(35);
    const rows = parsePlanImport(file(), target);
    expect(rows).toHaveLength(1);
    expect(rows[0].monthlyRevenueAmounts).toEqual(values.slice(0, 24).filter((_, i) => i % 2 === 0));
    expect(rows[0].monthlyExternalCostAmounts).toEqual(values.slice(0, 24).filter((_, i) => i % 2 === 1));
    expect([rows[0].nextYearRevenueAmount, rows[0].nextYearExternalCostAmount, rows[0].followingYearRevenueAmount, rows[0].followingYearExternalCostAmount]).toEqual(values.slice(24));
    expect(summarizePlanImport(rows, target)).toEqual({ ...target, rowCount: 1, totals: [{ year: 2026, revenue: 144, externalCost: -156 }, { year: 2027, revenue: 25, externalCost: -26 }, { year: 2028, revenue: 27, externalCost: -28 }] });
  });
  it.each(['planId', 'organizationId', 'baseYear'] as const)('rejects another %s', key => {
    expect(() => parsePlanImport(file(), { ...target, [key]: key === 'baseYear' ? 2027 : '999' })).toThrow('표준 양식');
  });
  it('preserves leading-zero text and treats blank amounts as zero', () => {
    const rows = parsePlanImport(file(book => { book.Sheets['사업계획'].F2 = { t: 's', v: '00123' }; delete book.Sheets['사업계획'].H2; }), target);
    expect(rows[0].wbsCode).toBe('00123'); expect(rows[0].monthlyRevenueAmounts[0]).toBe(0);
  });
  it.each([
    ['header', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].A1.v = '임의 열'; }, '제목'],
    ['formula cached value', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].H2 = { t: 'n', v: 1, f: '1+0' }; }, '수식'],
    ['required text', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].E2.v = ' '; }, '필수'],
    ['long text', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].E2.v = '가'.repeat(201); }, '200자'],
    ['numeric name', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].C2 = { t: 'n', v: 123 }; }, '문자'],
    ['fraction', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].H2.v = 0.5; }, '정수'],
    ['numeric string', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].H2 = { t: 's', v: '1,000' }; }, '정수'],
    ['region', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].D2.v = '국외'; }, '국내 / 해외'],
    ['extra column', (book: XLSX.WorkBook) => { XLSX.utils.sheet_add_aoa(book.Sheets['사업계획'], [['extra']], { origin: 'AJ2' }); }, '35열'],
    ['501st data row', (book: XLSX.WorkBook) => { XLSX.utils.sheet_add_aoa(book.Sheets['사업계획'], [['extra']], { origin: 'A502' }); }, '500행'],
    ['sum overflow', (book: XLSX.WorkBook) => { book.Sheets['사업계획'].H2.v = Number.MAX_SAFE_INTEGER; }, '합계'],
  ] as const)('rejects %s without silently normalizing', (_label, change, message) => {
    expect(() => parsePlanImport(file(change), target)).toThrow(message);
  });
  it.each([1, -1])('sums overflowing intermediate monthly values exactly (sign %s)', sign => {
    const max = Number.MAX_SAFE_INTEGER;
    const input = file(book => {
      XLSX.utils.sheet_add_aoa(book.Sheets['사업계획'], [['SI', '제조', '담당', '국내', '정확 합계', '', '', ...Array(28).fill(0)]], { origin: 'A2' });
      book.Sheets['사업계획'].H2.v = sign * max;
      book.Sheets['사업계획'].J2.v = sign * 2;
      book.Sheets['사업계획'].L2.v = -sign * max;
    });
    const rows = parsePlanImport(input, target);
    expect(sumPlanWon(rows[0].monthlyRevenueAmounts)).toBe(sign * 2);
    expect(summarizePlanImport(rows, target).totals[0].revenue).toBe(sign * 2);
  });
  it('uses exact multi-row/year totals and rejects unsafe final total or margin', () => {
    const zero = { ...parsePlanImport(file(), target)[0], monthlyRevenueAmounts: Array(12).fill(0) as number[], monthlyExternalCostAmounts: Array(12).fill(0) as number[], nextYearRevenueAmount: 0, nextYearExternalCostAmount: 0, followingYearRevenueAmount: 0, followingYearExternalCostAmount: 0 };
    const max = Number.MAX_SAFE_INTEGER;
    const rows = [max, 2, -max].map(value => ({ ...zero, nextYearRevenueAmount: value, nextYearExternalCostAmount: value }));
    expect(summarizePlanImport(rows, target).totals[1]).toEqual({ year: 2027, revenue: 2, externalCost: 2 });
    expect(() => summarizePlanImport([{ ...zero, nextYearRevenueAmount: max, followingYearRevenueAmount: 1 }], target)).toThrow('차수 매출');
    expect(() => summarizePlanImport([{ ...zero, nextYearRevenueAmount: max, nextYearExternalCostAmount: -1 }], target)).toThrow('손익');
    expect(() => sumPlanWon([max, 1])).toThrow('안전');
    expect(sumPlanWon([max, 1, -max])).toBe(1);
  });
  it('rejects empty template and wrong extension, oversized and corrupted files', () => {
    expect(() => parsePlanImport({ buffer: createPlanImportTemplate(target), originalname: 'plan.xlsx' }, target)).toThrow('등록할 행');
    expect(() => parsePlanImport({ ...file(), originalname: 'plan.xls' }, target)).toThrow('.xlsx');
    expect(() => parsePlanImport({ buffer: Buffer.alloc(PLAN_XLSX_MAX_BYTES + 1), originalname: 'plan.xlsx' }, target)).toThrow('5MiB');
    expect(() => parsePlanImport({ buffer: Buffer.from('not a workbook'), originalname: 'plan.xlsx' }, target)).toThrow();
  });
  it('allows 500 rows and rejects combined totals overflow', () => {
    const input = file(book => { for (let i = 2; i <= 500; i++) XLSX.utils.sheet_add_aoa(book.Sheets['사업계획'], [['SI', '제조', '담당', '미선택', `계획${i}`]], { origin: `A${i + 1}` }); });
    expect(parsePlanImport(input, target)).toHaveLength(500);
    const row = parsePlanImport(file(), target)[0];
    expect(() => summarizePlanImport([{ ...row, nextYearRevenueAmount: Number.MAX_SAFE_INTEGER }, row], target)).toThrow('합계');
  });
});
