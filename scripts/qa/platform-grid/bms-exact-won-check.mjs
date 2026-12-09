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
for (const unit of [1, 1e8]) test(`exact won roundtrip and cancellation: unit ${unit}`, () => {
  for (const value of [0, 1, -1, 156312, -156312, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1, Number.MIN_SAFE_INTEGER, Number.MIN_SAFE_INTEGER + 1]) {
    assert.equal(api.parseBusinessPlanAmount(api.formatBusinessPlanWon(value, unit), unit), value);
    const pasted = api.applyBusinessPlanGridPaste([api.createEmptyBusinessPlanGridDraft()], 0, 0, api.formatBusinessPlanWon(value, unit), unit);
    assert.equal(pasted.invalidCells.length, 0);
    assert.equal(api.parseBusinessPlanAmount(pasted.drafts[0].amounts[0], unit), value);
  }
  const values = [Number.MAX_SAFE_INTEGER, 2, -Number.MAX_SAFE_INTEGER].map(value => api.formatBusinessPlanWon(value, unit));
  assert.equal(api.parseBusinessPlanAmount(api.formatBusinessPlanAmountTotal(values, unit), unit), 2);
});
test('preserves signs, parentheses, triangle, currency, separators and ties toward positive infinity', () => {
  for (const [input, unit, expected] of [
    ['(1.25)', 1e8, -125000000], ['△1,234', 1, -1234], ['▲-3', 1, -3], ['₩ 1,234원', 1, 1234], ['', 1, 0], ['-', 1, 0],
    ['1.5', 1, 2], ['-1.5', 1, -1], ['-1.5001', 1, -2], ['-0.5', 1, 0], ['.5', 1, 1], ['.49', 1, 0], ['0.000000005', 1e8, 1], ['-0.000000005', 1e8, 0],
    ['1e-8', 1e8, 1], ['-1e-100000', 1e8, 0], ['0xFF', 1, 255], ['1.', 1e8, 100000000], ['01.00000001', 1e8, 100000001],
  ]) assert.equal(api.parseBusinessPlanAmount(input, unit), expected, input);
  for (const input of ['abc', 'NaN', 'Infinity', '1e1000', '9007199254740992']) assert.equal(api.parseBusinessPlanAmount(input), null, input);
});
for (const unit of [1, 1e8]) test(`all 28 accepted values survive grid edits and save: unit ${unit}`, () => {
  const amounts = Array.from({ length: 28 }, (_, index) => index < 4 ? [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER - 1, Number.MIN_SAFE_INTEGER, Number.MIN_SAFE_INTEGER + 1][index] : index - 10);
  const row = { rowCode: 'row-1', businessType: 'SI', industryLine: 'IT', ownerName: '담당', region: 'domestic', businessName: '정확 입력', years: [
    { targetYear: 2026, monthlyRevenueAmounts: amounts.slice(0, 24).filter((_, i) => i % 2 === 0), monthlyExternalCostAmounts: amounts.slice(0, 24).filter((_, i) => i % 2 === 1) },
    { targetYear: 2027, revenueAmount: amounts[24], externalCostAmount: amounts[25] }, { targetYear: 2028, revenueAmount: amounts[26], externalCostAmount: amounts[27] },
  ] };
  const draft = api.toBusinessPlanGridDraft(row, 2026, unit);
  draft.businessName = '사업명만 수정';
  const saved = api.toBusinessPlanRowRequest(draft, unit);
  assert.deepEqual(Array.from(saved.monthlyRevenueAmounts), row.years[0].monthlyRevenueAmounts);
  assert.deepEqual(Array.from(saved.monthlyExternalCostAmounts), row.years[0].monthlyExternalCostAmounts);
  assert.deepEqual([saved.nextYearRevenueAmount, saved.nextYearExternalCostAmount, saved.followingYearRevenueAmount, saved.followingYearExternalCostAmount], amounts.slice(24));
});
