import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

// Run the production tab bar effect, not a copy of its scroll-state logic.
// A React state update inside ResizeObserver delivery lets React flush unrelated
// pending synchronous work (for example a lazily loaded MDI page) during the
// delivery. That commit resizes shallower observed targets and the browser
// reports "ResizeObserver loop completed with undelivered notifications".
const sourcePath = process.env.SSOO_TABBAR_SOURCE ||
  new URL('../packages/web-shell/src/tabbar.tsx', import.meta.url);
const compiled = ts.transpileModule(fs.readFileSync(sourcePath, 'utf8'), {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
}).outputText;

function mount({ scrollLeft = 0, scrollWidth = 600, clientWidth = 300, frameWidth = 320 } = {}) {
  const effects = [], frames = new Map(), stateWrites = [], reveals = [];
  let frameId = 0, refIndex = 0, stateIndex = 0, observer;
  const frameElement = { clientWidth: frameWidth };
  const selected = { parentElement: { scrollIntoView: options => reveals.push({ ...options }) } };
  const element = { scrollLeft, scrollWidth, clientWidth, parentElement: frameElement, children: [], querySelector: () => selected };
  const react = {
    cloneElement: value => value, isValidElement: () => false,
    useCallback: callback => callback,
    useEffect: effect => effects.push(effect),
    // First ref is the scroll area; the remaining refs keep their initial value.
    useRef: initial => (refIndex++ === 0 ? { current: element } : { current: initial }),
    useState: initial => {
      const name = ['showLeftArrow', 'showRightArrow', 'draggedIndex', 'dragOverIndex'][stateIndex++] ?? 'other';
      return [initial, value => stateWrites.push([name, value])];
    },
  };
  const component = () => null;
  const imports = {
    react,
    'react/jsx-runtime': { jsx: () => null, jsxs: () => null, Fragment: 'fragment' },
    './cn': { cn: () => '' },
    './shell-metrics': { SSOO_SHELL_METRICS: new Proxy({}, { get: () => '' }) },
    '@ssoo/web-ui': { Button: component },
    'lucide-react': { ChevronLeft: component, ChevronRight: component, Pin: component, X: component },
    './mdi-lifecycle': { canReorderSsooMdiTabs: () => false },
    './mdi-tools': { SsooMdiTools: component, getSsooMdiTabLabel: () => '' },
    './mdi-tab-menu': { SsooMdiTabMenu: component },
    './error-recovery': { SsooErrorNotice: component },
    './mdi-prompt': { SsooMdiPromptDialog: component },
  };
  const module = { exports: {} };
  vm.runInNewContext(compiled, {
    module, exports: module.exports,
    require: name => { assert.ok(name in imports, `Unexpected tab bar dependency: ${name}`); return imports[name]; },
    requestAnimationFrame: callback => { frames.set(++frameId, callback); return frameId; },
    cancelAnimationFrame: id => frames.delete(id),
    ResizeObserver: class {
      constructor(callback) { this.callback = callback; observer = this; }
      observe() {}
      disconnect() { this.disconnected = true; }
    },
  });
  const lifecycle = { registerTabNavigation: () => undefined, registerTabRefresh: () => undefined, registerModifiedTabs: () => undefined, reorderTabs() {} };
  module.exports.SsooMdiTabBar({ tabs: [], lifecycle, activeTabId: 'detail' });
  const cleanups = effects.map(effect => effect());
  function flush() {
    for (let turns = 0; frames.size; turns++) {
      assert.ok(turns < 6, 'Tab bar scroll state must settle without an animation-frame loop');
      const batch = [...frames.values()]; frames.clear(); for (const callback of batch) callback();
    }
  }
  // Settle the initial reveal frame, then observe later deliveries only.
  flush(); stateWrites.length = 0; reveals.length = 0;
  return { element, frameElement, stateWrites, reveals, frames, flush, deliver: () => observer.callback([]), observer: () => observer,
    cleanup: () => cleanups.forEach(cleanup => cleanup?.()) };
}

test('ResizeObserver delivery performs no React state update or reveal synchronously', () => {
  const mounted = mount();
  mounted.element.scrollLeft = 40;
  mounted.deliver();
  assert.deepEqual(mounted.stateWrites, [], 'arrow state must not change inside observer delivery');
  assert.deepEqual(mounted.reveals, [], 'active tab reveal must not run inside observer delivery');
  mounted.flush();
  assert.deepEqual(mounted.stateWrites, [['showLeftArrow', true], ['showRightArrow', true]], 'arrow state still follows the observed scroll area');
  assert.deepEqual(mounted.reveals, [], 'an inner-only resize keeps the user browsing position');
  mounted.cleanup();
});

test('an outer frame resize still reveals the active tab after delivery', () => {
  const mounted = mount();
  mounted.frameElement.clientWidth = 280;
  mounted.deliver();
  assert.deepEqual(mounted.reveals, []);
  mounted.flush();
  assert.deepEqual(mounted.reveals, [{ block: 'nearest', inline: 'nearest' }]);
  assert.ok(mounted.stateWrites.some(([name]) => name === 'showRightArrow'), 'reveal re-evaluates arrow visibility');
  mounted.cleanup();
});

test('deliveries within one frame coalesce and cleanup cancels the pending update', () => {
  const mounted = mount();
  mounted.deliver(); mounted.deliver(); mounted.deliver();
  assert.equal(mounted.frames.size, 1, 'one scheduled frame per burst of deliveries');
  mounted.cleanup();
  assert.equal(mounted.frames.size, 0, 'unmounted tab bar schedules no late state update');
  assert.ok(mounted.observer().disconnected);
  assert.deepEqual(mounted.stateWrites, []);
});
