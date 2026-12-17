import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import ts from 'typescript';
const file = 'apps/web/bms/src/components/pages/business-plan/businessPlanGrid.ts';
const module = { exports: {} };
const js = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
vm.runInNewContext(`(function(module,exports){${js}})`)(module, module.exports);
const api = module.exports;
// The register grid takes won (2026-12-17); the former 억원 unit cases are expressed in won.
for (const grouped of [false, true]) test(`exact won roundtrip and cancellation: grouped ${grouped}`, () => {
  for (const value of [0, 1, -1, 156312, -156312, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1, Number.MIN_SAFE_INTEGER, Number.MIN_SAFE_INTEGER + 1]) {
    assert.equal(api.parseBusinessPlanAmount(api.formatBusinessPlanAmount(value, grouped)), value);
    const pasted = api.applyBusinessPlanGridPaste([api.createEmptyBusinessPlanGridDraft()], 0, api.businessPlanAmountColumn(0), api.formatBusinessPlanAmount(value, grouped), { grouped });
    assert.equal(pasted.issues.length, 0);
    assert.equal(api.parseBusinessPlanAmount(pasted.drafts[0].amounts[0]), value);
  }
  const values = [Number.MAX_SAFE_INTEGER, 2, -Number.MAX_SAFE_INTEGER].map(value => api.formatBusinessPlanAmount(value, grouped));
  assert.equal(api.parseBusinessPlanAmount(api.formatBusinessPlanAmountTotal(values, grouped)), 2);
});
test('grouped display uses thousands separators without changing the value', () => {
  assert.equal(api.formatBusinessPlanAmount(1234567890, true), '1,234,567,890');
  assert.equal(api.formatBusinessPlanAmount(-1234567, true), '-1,234,567');
  assert.equal(api.formatBusinessPlanAmount(999, true), '999');
  assert.equal(api.formatBusinessPlanAmount(1234567890), '1234567890');
});
test('preserves signs, parentheses, triangle, currency, separators and ties toward positive infinity', () => {
  for (const [input, expected] of [
    ['(125,000,000)', -125000000], ['△1,234', -1234], ['▲-3', -3], ['₩ 1,234원', 1234], ['', 0], ['-', 0],
    ['1.5', 2], ['-1.5', -1], ['-1.5001', -2], ['-0.5', 0], ['.5', 1], ['.49', 0], ['0.5', 1],
    ['1e0', 1], ['-1e-100000', 0], ['0xFF', 255], ['1.', 1], ['0100000001.0', 100000001],
  ]) assert.equal(api.parseBusinessPlanAmount(input), expected, input);
  for (const input of ['abc', 'NaN', 'Infinity', '1e1000', '9007199254740992', '#N/A']) assert.equal(api.parseBusinessPlanAmount(input), null, input);
});
test('Excel clipboard noise is read as the intended won amount', () => {
  for (const [input, expected] of [
    ['₩ -', 0], [' ₩ -   ', 0], ['−1,234', -1234], ['"1,234,567"', 1234567], ['​123﻿', 123], ['－5', -5], ['"(1,000)"', -1000],
  ]) assert.equal(api.parseBusinessPlanAmount(input), expected, JSON.stringify(input));
});
for (const grouped of [false, true]) test(`all 28 accepted values survive grid edits and save: grouped ${grouped}`, () => {
  const amounts = Array.from({ length: 28 }, (_, index) => index < 4 ? [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1, Number.MIN_SAFE_INTEGER, Number.MIN_SAFE_INTEGER + 1][index] : index - 10);
  const row = { rowCode: 'row-1', businessType: 'SI', industryLine: 'IT', customerName: '고객', ownerName: '담당', region: 'domestic', businessName: '정확 입력', years: [
    { targetYear: 2026, monthlyRevenueAmounts: amounts.slice(0, 24).filter((_, i) => i % 2 === 0), monthlyExternalCostAmounts: amounts.slice(0, 24).filter((_, i) => i % 2 === 1) },
    { targetYear: 2027, revenueAmount: amounts[24], externalCostAmount: amounts[25] }, { targetYear: 2028, revenueAmount: amounts[26], externalCostAmount: amounts[27] },
  ] };
  const draft = api.toBusinessPlanGridDraft(row, 2026, grouped);
  draft.businessName = '사업명만 수정';
  const saved = api.toBusinessPlanRowRequest(draft, 2026);
  assert.equal(saved.customerName, '고객');
  assert.deepEqual(Array.from(saved.monthlyRevenueAmounts), row.years[0].monthlyRevenueAmounts);
  assert.deepEqual(Array.from(saved.monthlyExternalCostAmounts), row.years[0].monthlyExternalCostAmounts);
  assert.deepEqual([saved.nextYearRevenueAmount, saved.nextYearExternalCostAmount, saved.followingYearRevenueAmount, saved.followingYearExternalCostAmount], amounts.slice(24));
});
test('save errors name the cell and tell not-a-number from too large', () => {
  const draft = { ...api.createEmptyBusinessPlanGridDraft(), businessType: 'SI', industryLine: 'A', businessName: '검증' };
  draft.amounts[4] = 'abc';
  assert.throws(() => api.toBusinessPlanRowRequest(draft, 2026), { message: '3월 매출: 숫자로 입력해 주세요.' });
  draft.amounts[4] = '0';
  draft.amounts[25] = '99999999999999999';
  assert.throws(() => api.toBusinessPlanRowRequest(draft, 2026), { message: '2027년 외부원가: 값이 너무 큽니다.' });
});
test('full-row paste fills text columns, matches codes by value or name and adds rows', () => {
  const codeOptions = { businessType: [{ value: 'SI', label: 'SI/대내' }, { value: 'A', label: 'AMS' }], industryLine: [{ value: 'A', label: '전선계열' }] };
  const amounts = Array.from({ length: 28 }, (_, index) => String((index + 1) * 1000));
  const text = [
    ['SI', '전선 계열', '고객사1', '국내', '사업1', 'WBS-1', ...amounts].join('\t'),
    ['ams', 'A', '', '해외', '사업2', '', '₩ -', '"1,000"'].join('\t'),
  ].join('\r\n');
  const result = api.applyBusinessPlanGridPaste([], 0, 0, text, { codeOptions, canWriteWbs: true, grouped: true, baseYear: 2026 });
  assert.deepEqual(Array.from(result.issues), []);
  assert.equal(result.addedRowCount, 2);
  const [first, second] = result.drafts;
  assert.deepEqual([first.businessType, first.industryLine, first.customerName, first.region, first.businessName, first.wbsCode], ['SI', 'A', '고객사1', 'domestic', '사업1', 'WBS-1']);
  assert.equal(first.amounts[27], '28,000');
  assert.deepEqual([second.businessType, second.industryLine, second.region, second.amounts[0], second.amounts[1]], ['A', 'A', 'overseas', '0', '1,000']);
  assert.match(api.describeBusinessPlanGridPasteNotice(result), /행 2개를 추가했습니다/);
});
test('paste issues name the row, cell and original value', () => {
  const codeOptions = { businessType: [{ value: 'SI', label: 'SI/대내' }], industryLine: [{ value: 'A', label: '전선계열' }] };
  const result = api.applyBusinessPlanGridPaste([api.createEmptyBusinessPlanGridDraft(), api.createEmptyBusinessPlanGridDraft()], 2, 0,
    ['SI구축', 'A', '', '미국', '사업', 'WBS-9', '#N/A', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '14', '15', '16', '17', '18', '19', '20', '21', '22', '23', '24', '99999999999999999'].join('\t'),
    { codeOptions, canWriteWbs: false, baseYear: 2026 });
  assert.deepEqual(Array.from(result.issues), [
    '3행 사업구분("SI구축"): 없는 코드',
    '3행 국내/해외("미국"): 국내/해외/빈칸만 가능',
    '3행 WBS코드("WBS-9"): WBS 입력 권한 없음',
    '3행 1월 매출("#N/A"): 숫자 아님',
    '3행 2027년 외부원가("99999999999999999"): 값이 너무 큼',
  ]);
  assert.equal(result.drafts[2].wbsCode, '');
  assert.equal(result.drafts[2].industryLine, 'A');
  assert.equal(api.describeBusinessPlanGridPasteNotice(result), null);
  assert.match(api.describeBusinessPlanGridPasteError(result), /^반영하지 못한 셀: 3행 사업구분/);
});
