// R5-W1: 업체 견적 품목을 원가 행으로 넘길 때 수량·단가가 비어도 0원이 되지 않고, 화면의 수량×단가 계산이 미리보기 금액과 같은지 확인한다.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const module = { exports: {} };
const source = fs.readFileSync(new URL('../apps/web/bms/src/lib/vendorQuoteLines.ts', import.meta.url), 'utf8');
vm.runInNewContext(`(function(module,exports){${ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText}\n})`, {})(module, module.exports);
const { toVendorQuoteCostLine } = module.exports;
const row = (quantity, unitPrice, amount) => ({ category: 'external', label: ' 품목 ', quantity, unitPrice, amount });

test('keeps quantity and unit price when both are present', () => {
  assert.deepEqual({ ...toVendorQuoteCostLine(row('3', '1000', '999'), 'm') }, { category: 'external', label: '품목', quantity: 3, unitPrice: 1000, amount: 3000, memo: 'm' });
});

for (const [name, values] of [['amount only', ['', '', '50000']], ['quantity only', ['4', '', '50000']], ['unit price only', ['', '20000', '50000']]]) {
  test(`${name} becomes 1 x quoted amount so neither screen saves 0`, () => {
    const line = toVendorQuoteCostLine(row(...values), 'm');
    assert.equal(line.quantity, 1);
    assert.equal(line.unitPrice, 50000);
    assert.equal(line.quantity * line.unitPrice, line.amount);
    assert.equal(line.amount, 50000);
  });
}
