import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function loadSource(relativePath, dependencies = {}) {
  const path = new URL(relativePath, import.meta.url);
  const loadedModule = { exports: {} };
  const code = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module: loadedModule, exports: loadedModule.exports,
    require(name) {
      assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`);
      return dependencies[name];
    },
  }, { filename: path.pathname });
  return loadedModule.exports;
}

const { resolveJsonInputValue } = loadSource('../src/components/common/json/inputValue.ts');
const objectPath = loadSource('../src/lib/utils/objectPath.ts');
const { getModifiedKeys, buildSettingsUpdatePayload } = loadSource(
  '../src/components/pages/settings/_utils/settingsPageUtils.ts',
  { '@/lib/utils/objectPath': objectPath },
);

for (const original of [20, 0, -0, -3, 0.5, 1e21]) {
  test(`exact displayed numeric value restores original type: ${String(original)} (${Object.is(original, -0) ? '-0' : 'number'})`, () => {
    const restored = resolveJsonInputValue(String(original), original);
    assert.equal(typeof restored, 'number');
    assert.ok(Object.is(restored, original));
  });
}

for (const draft of ['', '20x', '020', '20.0', ' 20', '20 ', '2e1', '21', '-', '.', '0.']) {
  test(`preserve draft spelling without coercion: ${JSON.stringify(draft)}`, () => {
    assert.equal(resolveJsonInputValue(draft, 20), draft);
    assert.equal(typeof resolveJsonInputValue(draft, 20), 'string');
  });
}

for (const [original, input] of [['20', '20'], [true, 'true'], [null, ''], [undefined, ''], [NaN, 'NaN'], [Infinity, 'Infinity'], [-Infinity, '-Infinity']]) {
  test(`do not restore a non-finite or nonnumeric original: ${String(original)}`, () => {
    assert.equal(resolveJsonInputValue(input, original), input);
    assert.equal(typeof resolveJsonInputValue(input, original), 'string');
  });
}

test('numeric edit and exact undo clear the actual settings dirty-key calculation', () => {
  const key = 'system.uploads.attachmentMaxSizeMb';
  const sections = [{ items: [{ key, coerce: Number }] }];
  const original = { system: { uploads: { attachmentMaxSizeMb: 20 } } };
  const draft = objectPath.setNestedValue(original, key, resolveJsonInputValue('21', 20));
  assert.equal(getModifiedKeys(sections, draft, original).length, 1);
  assert.equal(objectPath.getNestedValue(draft, key), '21');
  const restored = objectPath.setNestedValue(draft, key, resolveJsonInputValue('20', 20));
  assert.equal(getModifiedKeys(sections, restored, original).length, 0);
  assert.equal(objectPath.getNestedValue(original, key), 20);
  assert.equal(objectPath.getNestedValue(buildSettingsUpdatePayload([key], draft, sections), key), 21);
});

test('incomplete numeric draft remains dirty and is not silently changed back', () => {
  const key = 'system.search.maxResults';
  const sections = [{ items: [{ key }] }];
  const original = { system: { search: { maxResults: 100 } } };
  const draft = objectPath.setNestedValue(original, key, resolveJsonInputValue('100x', 100));
  assert.equal(objectPath.getNestedValue(draft, key), '100x');
  assert.equal(getModifiedKeys(sections, draft, original).length, 1);
});
