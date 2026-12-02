import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Run the actual domain hook with a minimal hook scheduler. Browser QA covers
// React integration, focus, responsive consumers and the real mutation transport.
const slots = []; let cursor = 0, effects = [], registration;
const react = {
  useState(initial) {
    const index = cursor++;
    if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial;
    return [slots[index], next => { slots[index] = typeof next === 'function' ? next(slots[index]) : next; }];
  },
  useRef(initial) { const index = cursor++; return slots[index] ??= { current: initial }; },
  useEffect(effect, deps) {
    const index = cursor++, previous = slots[index];
    if (!previous || deps.some((value, i) => !Object.is(value, previous[i]))) { slots[index] = deps; effects.push(effect); }
  },
};
const module = { exports: {} };
const source = fs.readFileSync(new URL('../apps/web/pms/src/hooks/useTaskNumberDrafts.ts', import.meta.url), 'utf8');
const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
vm.runInNewContext(`(function(require,module,exports){${code}\n})`)(name => {
  if (name === 'react') return react;
  if (name === '@ssoo/web-shell') return { useSsooUnsavedChanges: (dirty, busy) => { registration = { dirty, busy }; } };
  throw Error(`Unexpected import ${name}`);
}, module, module.exports);
const render = (tasks, busy = false) => {
  cursor = 0; effects = [];
  const result = module.exports.useTaskNumberDrafts(tasks, busy);
  for (const effect of effects) effect();
  return result;
};
const a = { id: 'a', progressRate: 0, estimatedHours: 16, actualHours: 2 };
const b = { id: 'b', progressRate: 10, estimatedHours: null, actualHours: null };
let rows = [a, b], editor = render(rows);
assert.equal(registration.dirty, false);
editor.change(a, 'progressRate', '25'); editor.change(b, 'estimatedHours', '1.5');
editor = render(rows);
assert.equal(editor.values(a).progressRate, '25');
assert.equal(editor.values(b).estimatedHours, '1.5');
assert.equal(registration.dirty, true);
assert.deepEqual(JSON.parse(JSON.stringify(editor.payload(a, false))), { progressRate: 25 });
assert.deepEqual(JSON.parse(JSON.stringify(editor.payload(b, false))), { estimatedHours: 1.5 });
rows = [{ ...a, progressRate: 12, estimatedHours: 24 }, b];
editor = render(rows, true);
assert.equal(editor.values(rows[0]).progressRate, '25', 'refresh must preserve the draft');
assert.equal(editor.changedRemotely(rows[0]), true);
assert.equal(registration.busy, true);
assert.deepEqual(JSON.parse(JSON.stringify(editor.payload(rows[0], false))), { progressRate: 25 }, 'unchanged fields must not overwrite a concurrent update');
editor = render(rows); // A failed save does not call accept.
assert.equal(editor.values(rows[0]).progressRate, '25');
const saved = { ...rows[0], progressRate: 25 };
editor.accept(rows[0], saved);
editor = render(rows);
assert.equal(editor.values(rows[0]).progressRate, '25', 'successful response must not flash the old cached value');
assert.equal(editor.dirty(rows[0]), false);
rows = [saved, b]; editor = render(rows); editor = render(rows);
assert.equal(editor.values(saved).estimatedHours, '24');
editor.change(saved, 'progressRate', ''); editor = render(rows);
assert.equal(typeof editor.payload(saved, false), 'string');
editor.change(saved, 'progressRate', '101'); editor = render(rows);
assert.equal(typeof editor.payload(saved, false), 'string');
editor.discard(saved); editor.change(saved, 'actualHours', '3'); editor = render(rows);
assert.equal(typeof editor.payload(saved, true), 'string', 'effort logs forbid direct actual-hour writes');
editor.discard(saved); editor.change(b, 'estimatedHours', '-1'); editor = render(rows);
assert.equal(typeof editor.payload(b, false), 'string');
editor.discard(b); editor = render(rows);
assert.equal(registration.dirty, false);
editor.change(b, 'estimatedHours', '12'); editor = render([saved]);
assert.equal(editor.missing.length, 1, 'a removed record must retain an accessible draft');
assert.equal(editor.missing[0].values.estimatedHours, '12');
assert.equal(registration.dirty, true);
editor = render(rows);
assert.equal(editor.missing.length, 0);
assert.equal(editor.values(b).estimatedHours, '12', 'retrying the query restores the same draft');
editor = render([saved]); editor.discard(editor.missing[0].task); editor = render([saved]);
assert.equal(registration.dirty, false, 'explicitly discarding a missing record must clear dirty registration');
console.log('[pms-task-drafts] independent rows, refresh, payload ownership, failed/successful save, busy registration and numeric validation passed');
