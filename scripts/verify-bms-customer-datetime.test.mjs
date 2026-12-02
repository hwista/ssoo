import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import test from 'node:test';
import ts from 'typescript';

// Execute the page's actual private conversion functions, without loading React
// or issuing requests. Each child starts with an independent local timezone.
const file = new URL('../apps/web/bms/src/components/pages/customers/CustomerWorkspaceClient.tsx', import.meta.url);
const source = ts.createSourceFile(file.pathname, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const names = ['optionalText', 'toDateTimeInputValue', 'toDateTimeRequestValue'];
const functions = names.map((name) => {
  const node = source.statements.find((statement) => ts.isFunctionDeclaration(statement) && statement.name?.text === name);
  assert.ok(node, `Missing actual conversion function: ${name}`);
  return node.getText(source);
}).join('\n');
const executable = ts.transpileModule(functions, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText;
const localValues = ['2026-11-30T12:00', '2026-07-15T12:00', '2026-11-30T00:30'];
const expectations = {
  UTC: ['2026-11-30T12:00:00.000Z', '2026-07-15T12:00:00.000Z', '2026-11-30T00:30:00.000Z'],
  'Asia/Seoul': ['2026-11-30T03:00:00.000Z', '2026-07-15T03:00:00.000Z', '2026-11-29T15:30:00.000Z'],
  'America/New_York': ['2026-11-30T17:00:00.000Z', '2026-07-15T16:00:00.000Z', '2026-11-30T05:30:00.000Z'],
};
for (const [timezone, expected] of Object.entries(expectations)) {
  test(`${timezone}: local input becomes the expected instant and round-trips`, () => {
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import assert from 'node:assert/strict';
      ${executable}
      const values = ${JSON.stringify(localValues)};
      const expected = ${JSON.stringify(expected)};
      for (let i = 0; i < values.length; i++) {
        const result = toDateTimeRequestValue(values[i]);
        assert.equal(result, expected[i]);
        assert.equal(toDateTimeInputValue(result), values[i]);
        assert.equal(toDateTimeRequestValue('  ' + values[i] + '  '), result);
      }
      const occurred = toDateTimeRequestValue('2026-11-30T23:30');
      const due = toDateTimeRequestValue('2026-12-01T00:30');
      assert.equal(new Date(due).getTime() - new Date(occurred).getTime(), 3600000);
      assert.equal(toDateTimeRequestValue(''), undefined);
      assert.equal(toDateTimeRequestValue('   '), undefined);
      assert.equal(JSON.stringify({ dueAt: toDateTimeRequestValue('') }), '{}');
      assert.equal(toDateTimeRequestValue('  not-a-date  '), 'not-a-date');
      assert.equal(toDateTimeRequestValue('2026-99-99T12:00'), '2026-99-99T12:00');
      assert.equal(toDateTimeInputValue('not-a-date'), '');
    `], { env: { ...process.env, TZ: timezone }, encoding: 'utf8' });
    assert.equal(child.status, 0, child.stderr || child.stdout);
  });
}
