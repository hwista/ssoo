import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

// Run the production component's effect, not a copy of its height formula.
const sourcePath = process.env.SSOO_MOBILE_HEIGHT_SOURCE ||
  new URL('../packages/web-shell/src/data-grid/mobile.tsx', import.meta.url);
const compiled = ts.transpileModule(fs.readFileSync(sourcePath, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function mount({ height = '237px', rectHeight = 237, boxSizing = 'border-box', zoom = '1' } = {}) {
  const effects = [], frames = new Map(), listeners = new Map(), writes = [];
  let frameId = 0, observer, view = 'cards';
  const style = { height, boxSizing, zoom, paddingTop: '12px', paddingBottom: '12px', borderTopWidth: '0px', borderBottomWidth: '1px' };
  const rect = { width: 304, height: rectHeight };
  const element = { isConnected: true, getBoundingClientRect: () => rect, closest: () => ({ getAttribute: () => view }) };
  const node = {
    id: 'observed-row', rowHeight: 240, isSelected: () => false,
    addEventListener: (event, callback) => listeners.set(event, callback),
    removeEventListener: (event, callback) => { if (listeners.get(event) === callback) listeners.delete(event); },
    setRowHeight: height => { node.rowHeight = height; writes.push(height); listeners.get('heightChanged')?.(); },
  };
  const api = { isDestroyed: () => false, addEventListener() {}, removeEventListener() {}, onRowHeightChanged() {}, getAllDisplayedColumns: () => [] };
  const react = {
    createContext: () => ({}), useContext: () => null, useRef: () => ({ current: element }), useId: () => 'owned-id',
    useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}],
    useEffect: effect => effects.push(effect), useMemo: compute => compute(),
  };
  const imports = {
    react,
    'react/jsx-runtime': { jsx: () => null, jsxs: () => null },
    '@ssoo/web-ui': { Button() {}, Checkbox() {}, cn: () => '' },
    './cell': { SsooGridCellContent() {} },
  };
  const module = { exports: {} };
  const environment = {
    module, exports: module.exports,
    require: name => { assert.ok(name in imports, `Unexpected component dependency: ${name}`); return imports[name]; },
    window: { getComputedStyle: () => style },
    requestAnimationFrame: callback => { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: id => frames.delete(id),
    ResizeObserver: class {
      constructor(callback) { this.callback = callback; observer = this; }
      observe() {}
      disconnect() { this.disconnected = true; }
    },
  };
  vm.runInNewContext(compiled, environment);
  module.exports.SsooGridMobileRecord({ data: {}, node, api, context: { columns: [], expandedRowIds: new Set(), onExpansionChange() {} } });
  const cleanups = effects.map(effect => effect());
  function flush() {
    for (let turns = 0; frames.size; turns++) {
      assert.ok(turns < 12, 'Height measurement must converge without an animation-frame write loop');
      const batch = [...frames.values()]; frames.clear(); for (const callback of batch) callback();
    }
  }
  return { node, writes, style, rect, element, flush, resize: () => observer.callback(), setView: value => { view = value; },
    reset: height => { node.rowHeight = height; listeners.get('heightChanged')?.(); },
    cleanup: () => cleanups.forEach(cleanup => cleanup?.()), observer: () => observer, frames };
}

test('translated row precision cannot inflate a 237px layout box to 238px', () => {
  const mounted = mount({ rectHeight: 237.00006103515625 });
  mounted.flush(); assert.equal(mounted.node.rowHeight, 237);
  mounted.rect.height = 237; mounted.resize(); mounted.flush();
  assert.deepEqual(mounted.writes, [237]); mounted.cleanup();
});

test('real fractional border-box height is rounded upward, not truncated like offsetHeight', () => {
  const mounted = mount({ height: '237.125px', rectHeight: 237.125 });
  mounted.flush(); assert.equal(mounted.node.rowHeight, 238); mounted.cleanup();
});

test('content-box padding and borders contribute to the row footprint', () => {
  const mounted = mount({ height: '212.125px', rectHeight: 237.125, boxSizing: 'content-box' });
  mounted.flush(); assert.equal(mounted.node.rowHeight, 238); mounted.cleanup();
});

test('ancestor zoom is not applied twice; card-local zoom changes its row footprint', () => {
  const ancestor = mount({ rectHeight: 296.25 }); ancestor.flush(); assert.equal(ancestor.node.rowHeight, 237); ancestor.cleanup();
  const own = mount({ rectHeight: 296.25, zoom: '1.25' }); own.flush(); assert.equal(own.node.rowHeight, 297); own.cleanup();
});

test('existing minimum, hidden, table and unmounted ownership guards remain effective', () => {
  const mounted = mount({ height: '40.125px', rectHeight: 40.125 }); mounted.flush(); assert.equal(mounted.node.rowHeight, 48);
  mounted.rect.width = 0; mounted.reset(240); mounted.flush(); assert.equal(mounted.node.rowHeight, 240);
  mounted.rect.width = 304; mounted.setView('table'); mounted.reset(77); mounted.flush(); assert.equal(mounted.node.rowHeight, 77);
  mounted.setView('cards'); mounted.reset(240); mounted.element.isConnected = false; mounted.flush(); assert.equal(mounted.node.rowHeight, 240);
  mounted.element.isConnected = true; mounted.reset(240); mounted.cleanup(); mounted.flush();
  assert.equal(mounted.node.rowHeight, 240); assert.equal(mounted.observer().disconnected, true); assert.equal(mounted.frames.size, 0);
});

test('heightChanged still repairs a late model reset without requiring a card resize', () => {
  const mounted = mount(); mounted.flush(); assert.equal(mounted.node.rowHeight, 237);
  mounted.reset(240); mounted.flush(); assert.equal(mounted.node.rowHeight, 237);
  const writes = mounted.writes.length; mounted.resize(); mounted.flush(); assert.equal(mounted.writes.length, writes);
  mounted.style.height = '257.5px'; mounted.rect.height = 257.50006103515625; mounted.resize(); mounted.flush();
  assert.equal(mounted.node.rowHeight, 258); mounted.cleanup();
});

test('unresolved or invalid computed layout height does not publish a bogus row size', () => {
  for (const height of ['auto', 'NaN', 'Infinity', '-5px']) {
    const mounted = mount({ height }); mounted.flush(); assert.equal(mounted.node.rowHeight, 240); mounted.cleanup();
  }
});
