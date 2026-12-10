import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

// Shared shell components other than the tab bar (covered by
// verify-tabbar-resize-delivery.test.mjs) must not update React state inside
// ResizeObserver delivery either: React can flush unrelated pending sync work
// in that microtask and resize shallower observed targets ("ResizeObserver
// loop completed with undelivered notifications"). Runs the production
// component bodies with stubbed dependencies and drives only their observers.
const root = new URL('../packages/web-shell/src/', import.meta.url);

// Callable, iterable stand-in for every non-React dependency and value.
const stub = new Proxy(function stub() {}, {
  get(_target, key) {
    if (key === Symbol.toPrimitive) return () => 0;
    if (key === Symbol.iterator) return function* iterate() { yield stub; yield stub; };
    if (key === 'then' || key === '__esModule') return undefined;
    return stub;
  },
  apply: () => stub,
  construct: () => stub,
});

function mount(file, exportName, props, stateOverrides = {}) {
  const compiled = ts.transpileModule(fs.readFileSync(new URL(file, root), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const effects = [], frames = new Map(), stateWrites = [], observers = [];
  let frameId = 0, stateIndex = 0, width = 400;
  const element = {
    get clientWidth() { return width; },
    getBoundingClientRect: () => ({ width, bottom: 56, top: 0, left: 0, right: width, height: 56 }),
    closest: () => element, querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {}, contains: () => false,
  };
  const react = {
    __esModule: true,
    forwardRef: render => render, memo: component => component, createContext: () => stub,
    isValidElement: () => false, cloneElement: value => value, Children: stub, Fragment: 'fragment',
    useCallback: callback => callback, useMemo: factory => factory(), useId: () => 'id',
    useContext: () => undefined, useSyncExternalStore: (_subscribe, snapshot) => snapshot(),
    useEffect: effect => effects.push(effect), useLayoutEffect: effect => effects.push(effect),
    useRef: initial => ({ current: initial === null || initial === undefined ? element : initial }),
    useState: initial => {
      const index = stateIndex++;
      const value = index in stateOverrides ? stateOverrides[index] : (typeof initial === 'function' ? initial() : initial);
      return [value, next => stateWrites.push([index, next])];
    },
    useReducer: (_reducer, initial) => [initial, () => {}],
  };
  react.default = react;
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports, console,
    require: name => (name === 'react' ? react : name === 'react/jsx-runtime' ? { jsx: () => null, jsxs: () => null, Fragment: 'fragment' } : stub),
    document: { addEventListener() {}, removeEventListener() {} },
    window: { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} },
    requestAnimationFrame: callback => { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: id => frames.delete(id),
    ResizeObserver: class {
      constructor(callback) { this.callback = callback; observers.push(this); }
      observe() {}
      disconnect() { this.disconnected = true; }
    },
  });
  module.exports[exportName](props);
  // Only the observer-owning effect matters; unrelated effects on stubbed
  // dependencies may legitimately fail outside a browser.
  const cleanups = effects.map(effect => { try { return effect(); } catch { return undefined; } });
  assert.equal(observers.length, 1, `${exportName} must create exactly one ResizeObserver`);
  const flush = () => { const batch = [...frames.values()]; frames.clear(); for (const callback of batch) callback(); };
  flush(); stateWrites.length = 0;
  return {
    stateWrites, frames, flush, observer: observers[0],
    resize: next => { width = next; observers[0].callback([]); },
    cleanup: () => cleanups.forEach(cleanup => { if (typeof cleanup === 'function') cleanup(); }),
  };
}

const cases = [
  ['header.tsx', 'SsooAppHeader', {}],
  ['header-notification-center.tsx', 'SsooHeaderNotificationCenter', { items: [] }, { 0: true }],
  ['content-page-template.tsx', 'SsooContentPageTemplate', { children: null }],
  ['data-grid/grid.tsx', 'SsooDataGrid', { columns: [], data: [] }],
];

for (const [file, exportName, props, overrides] of cases) {
  test(`${exportName}: observer delivery defers its state update to the next frame`, () => {
    const mounted = mount(file, exportName, props, overrides);
    mounted.resize(320);
    assert.deepEqual(mounted.stateWrites, [], 'no React state update inside observer delivery');
    mounted.flush();
    assert.ok(mounted.stateWrites.length > 0, 'the measured value still follows the observed element');
    mounted.cleanup();
  });

  test(`${exportName}: deliveries in one frame coalesce and cleanup cancels the update`, () => {
    const mounted = mount(file, exportName, props, overrides);
    mounted.resize(300); mounted.resize(280); mounted.resize(260);
    assert.equal(mounted.frames.size, 1, 'one scheduled frame per burst of deliveries');
    mounted.cleanup();
    assert.equal(mounted.frames.size, 0, 'unmounted component schedules no late state update');
    assert.ok(mounted.observer.disconnected);
    assert.deepEqual(mounted.stateWrites, []);
  });
}
