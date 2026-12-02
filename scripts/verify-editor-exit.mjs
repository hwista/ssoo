import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';

// Exercise the actual asynchronous exit policy; browser checks cover React/dialog focus separately.
const source = fs.readFileSync(new URL('../packages/web-shell/src/editor-exit.tsx', import.meta.url), 'utf8');
const ast = ts.createSourceFile('editor-exit.tsx', source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const declaration = ast.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'createEditorExitGuard');
assert.ok(declaration, 'editor exit policy must remain covered');
const context = vm.createContext({});
vm.runInContext(ts.transpileModule(declaration.getText(ast), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None },
}).outputText, context);
function setup() {
  const state = { scopeKey: 'customer:1', dirty: true, busy: false, active: true, generation: 0 };
  const requests = [];
  const exit = context.createEditorExitGuard(() => state, options => new Promise(resolve => requests.push({ options, resolve })));
  let closed = 0;
  return { state, requests, exit, close: () => closed++, closed: () => closed };
}
const results = [];
async function check(name, run) { await run(setup()); results.push(name); }
await check('clean editor closes without confirmation', async ({ state, exit, close, closed, requests }) => {
  state.dirty = false;
  assert.equal(await exit(close), true);
  assert.equal(closed(), 1);
  assert.equal(requests.length, 0);
});
await check('cancel preserves editor and explicit discard closes once', async ({ exit, close, closed, requests }) => {
  const first = exit(close);
  requests.shift().resolve(false);
  assert.equal(await first, false);
  assert.equal(closed(), 0);
  const second = exit(close);
  requests.shift().resolve(true);
  assert.equal(await second, true);
  assert.equal(closed(), 1);
});
await check('duplicate Escape/close requests cannot run a second callback', async ({ exit, close, closed, requests }) => {
  const first = exit(close);
  assert.equal(await exit(close), false);
  assert.equal(requests.length, 1);
  requests.shift().resolve(true);
  assert.equal(await first, true);
  assert.equal(closed(), 1);
});
for (const change of ['target', 'close-reopen', 'unmount']) {
  await check(`${change} invalidates an outstanding discard decision`, async ({ state, exit, close, closed, requests }) => {
    const pending = exit(close);
    if (change === 'target') state.scopeKey = 'customer:2';
    if (change === 'close-reopen') state.generation += 2;
    if (change === 'unmount') state.active = false;
    requests.shift().resolve(true);
    assert.equal(await pending, false);
    assert.equal(closed(), 0);
  });
}
await check('busy editor offers acknowledgement only and requires a new exit request', async ({ state, exit, close, closed, requests }) => {
  state.busy = true;
  const pending = exit(close);
  const notice = requests.shift();
  assert.equal(notice.options.confirmLabel, undefined);
  state.busy = false;
  notice.resolve(false);
  assert.equal(await pending, false);
  assert.equal(closed(), 0);
  const retry = exit(close);
  requests.shift().resolve(true);
  assert.equal(await retry, true);
});
await check('save starting during discard confirmation is checked again', async ({ state, exit, close, closed, requests }) => {
  const pending = exit(close);
  state.busy = true;
  requests.shift().resolve(true);
  await new Promise(resolve => setImmediate(resolve));
  const notice = requests.shift();
  assert.ok(notice);
  assert.equal(notice.options.confirmLabel, undefined);
  notice.resolve(false);
  assert.equal(await pending, false);
  assert.equal(closed(), 0);
});
await check('closed editor rejects exit; a callback failure releases the request guard', async ({ state, exit, close, requests }) => {
  state.scopeKey = null;
  assert.equal(await exit(close), false);
  state.scopeKey = 'customer:1'; state.dirty = false;
  await assert.rejects(exit(() => { throw new Error('exit failed'); }), /exit failed/);
  assert.equal(await exit(close), true);
  assert.equal(requests.length, 0);
});
await check('target navigation uses caller action wording and never resets another draft', async ({ exit, requests, closed }) => {
  let navigated = false;
  const pending = exit(() => { navigated = true; }, { title: '고객 변경', description: '다른 고객으로 이동합니다.', confirmLabel: '변경 버리고 이동' });
  assert.equal(requests[0].options.confirmLabel, '변경 버리고 이동');
  requests.shift().resolve(true);
  assert.equal(await pending, true);
  assert.equal(navigated, true);
  assert.equal(closed(), 0);
});
await check('asynchronous navigation retains pending and propagates cancellation or failure', async ({ state, exit, close, requests }) => {
  state.dirty = false;
  let finish;
  const pending = exit(() => new Promise(resolve => { finish = resolve; }));
  assert.equal(await exit(close), false);
  finish(false);
  assert.equal(await pending, false);
  await assert.rejects(exit(async () => { throw new Error('navigation failed'); }), /navigation failed/);
  assert.equal(await exit(close), true);
  assert.equal(requests.length, 0);
});
console.log(`[editor-exit] ${results.length} local exit, race, target, busy and cancellation checks passed.`);
