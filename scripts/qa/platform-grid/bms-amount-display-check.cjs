// Regression for readonly source-plan totals. Never sends data to an API.
// The register grid takes won since 2026-12-17; the former 억원 cases are the same amounts in won.
const assert = require('assert/strict');
const fs = require('fs');
const ts = require('typescript');
const source = fs.readFileSync('apps/web/bms/src/components/pages/business-plan/businessPlanGrid.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const api = {};
new Function('exports', compiled.outputText)(api);

const cases = [
  { name: 'carry', values: ['10,000,000', '20,000,000'], expected: '30,000,000' },
  { name: 'negative', values: ['-10,000,000', '-20,000,000'], expected: '-30,000,000' },
  { name: 'zero', values: ['10,000,000', '-10,000,000'], expected: '0' },
  { name: 'one won', values: ['1'], expected: '1' },
  { name: 'negative one won', values: ['-1'], expected: '-1' },
  { name: 'large total', values: ['12,345,678,901', '98,765,432,109'], expected: '111,111,111,010' },
  { name: 'existing sub-won save precision', values: ['0.4', '0.6'], expected: '1' },
  { name: 'KRW without separators', values: ['1234567890', '-123456789'], expected: '1,111,111,101' },
  { name: '12 month browser regression', values: Array.from({ length: 12 }, (_, index) => String(index === 0 ? 1234567890 : index === 1 ? -123456789 : 10000000 + index)), expected: '1,211,111,166' },
];

for (const item of cases) {
  const draft = { ...api.createEmptyBusinessPlanGridDraft(), businessType: 'SI', industryLine: '제조', ownerName: 'QA', businessName: 'QA 표시 정밀도' };
  item.values.forEach((value, index) => draft.amounts[index * 2] = value);
  const before = JSON.stringify(draft);
  const displayed = api.formatBusinessPlanAmountTotal(item.values, true);
  assert.equal(displayed, item.expected, item.name);
  const saved = api.toBusinessPlanRowRequest(draft);
  const savedWonTotal = saved.monthlyRevenueAmounts.reduce((sum, amount) => sum + amount, 0);
  assert.equal(api.parseBusinessPlanAmount(displayed), savedWonTotal, `${item.name}: display retains the existing saved KRW total`);
  assert.equal(JSON.stringify(draft), before, `${item.name}: draft unchanged`);
}

console.log(JSON.stringify({ cases: cases.length, passed: cases.length, scope: 'Readonly total formatting; existing parser/save payload unchanged.' }));
