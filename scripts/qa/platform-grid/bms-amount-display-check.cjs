// Regression for readonly source-plan totals. Never sends data to an API.
const assert = require('assert/strict');
const fs = require('fs');
const ts = require('typescript');
const source = fs.readFileSync('apps/web/bms/src/components/pages/business-plan/businessPlanGrid.ts', 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } });
const api = {};
new Function('exports', compiled.outputText)(api);

const cases = [
  { name: 'decimal carry', values: ['0.1', '0.2'], unit: 100000000, expected: '0.3' },
  { name: 'negative', values: ['-0.1', '-0.2'], unit: 100000000, expected: '-0.3' },
  { name: 'zero', values: ['0.1', '-0.1'], unit: 100000000, expected: '0' },
  { name: 'one won', values: ['0.00000001'], unit: 100000000, expected: '0.00000001' },
  { name: 'negative one won', values: ['-0.00000001'], unit: 100000000, expected: '-0.00000001' },
  { name: 'large total', values: ['123.45678901', '987.65432109'], unit: 100000000, expected: '1111.1111101' },
  { name: 'existing sub-won save precision', values: ['0.000000004', '0.000000006'], unit: 100000000, expected: '0.00000001' },
  { name: 'KRW unit and commas', values: ['1,234,567,890', '-123,456,789'], unit: 1, expected: '1111111101' },
  { name: '12 month browser regression', values: Array.from({ length: 12 }, (_, index) => String((index === 0 ? 1234567890 : index === 1 ? -123456789 : 10000000 + index) / 100000000)), unit: 100000000, expected: '12.11111166' },
];

for (const item of cases) {
  const draft = { ...api.createEmptyBusinessPlanGridDraft(), businessType: 'SI', industryLine: '제조', ownerName: 'QA', businessName: 'QA 표시 정밀도' };
  item.values.forEach((value, index) => draft.amounts[index * 2] = value);
  const before = JSON.stringify(draft);
  const displayed = api.formatBusinessPlanAmountTotal(item.values, item.unit);
  assert.equal(displayed, item.expected, item.name);
  const saved = api.toBusinessPlanRowRequest(draft, item.unit);
  const savedWonTotal = saved.monthlyRevenueAmounts.reduce((sum, amount) => sum + amount, 0);
  assert.equal(api.parseBusinessPlanAmount(displayed, item.unit), savedWonTotal, `${item.name}: display retains the existing saved KRW total`);
  assert.equal(JSON.stringify(draft), before, `${item.name}: draft unchanged`);
}

console.log(JSON.stringify({ cases: cases.length, passed: cases.length, scope: 'Readonly total formatting; existing parser/save payload unchanged.' }));
