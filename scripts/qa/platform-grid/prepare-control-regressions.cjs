// Prepare source-only, synthetic browser regressions. Does not launch a browser/server.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../../..');
const runDirArg = process.argv[2];
const emitOnly = process.argv[3] === '--emit-only';
if (!runDirArg || (process.argv[3] && !emitOnly)) {
  throw Error('Usage: node scripts/qa/platform-grid/prepare-control-regressions.cjs <new-run-dir> [--emit-only]');
}
const runDir = path.resolve(runDirArg);
if (fs.existsSync(runDir) && fs.readdirSync(runDir).length) throw Error('Use an empty runDir; preserve existing evidence');
fs.mkdirSync(runDir, { recursive: true });
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8').trim().replace(/;$/, '');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const bundles = {
  'fixture.js': 'filter-action-fixture.tsx',
  'form-fixture.js': 'filter-form-fixture.tsx',
  'collection-fixture.js': 'collection-filter-fixture.tsx',
  'grid-fixture.js': 'mobile-focus-fixture.tsx',
  'picker-height-fixture.js': 'picker-height-fixture.tsx',
  'row-minimum-fixture.js': 'row-minimum-fixture.tsx',
  'grid-pinning-fixture.js': 'grid-pinning-fixture.tsx',
  'mobile-row-reset-fixture.js': 'mobile-row-reset-fixture.tsx',
  'second-grid-fixture.js': 'second-grid-fixture.tsx',
};
const suites = [
  ['filter-action', 'filter-action-test.js', 'fixture.js'],
  ['filter-contracts', 'filter-action-contract-test.js', 'form-fixture.js'],
  ['decorative-keyboard', 'decorative-scroll-keyboard-test.js', 'grid-fixture.js'],
  ['decorative-helper', 'decorative-scroll-helper-test.js', 'grid-fixture.js'],
  ['decorative-wheel', 'decorative-scroll-wheel-test.js', 'grid-fixture.js'],
  ['decorative-pointer-diagnostic', 'decorative-scroll-pointer-diagnostic.js', 'grid-fixture.js'],
  ['picker-height', 'picker-height-test.js', 'picker-height-fixture.js'],
  ['row-minimum', 'row-minimum-test.js', 'row-minimum-fixture.js'],
  ['grid-pinning', 'grid-pinning-test.js', 'grid-pinning-fixture.js'],
  ['mobile-row-reset', 'mobile-row-reset-test.js', 'mobile-row-reset-fixture.js'],
  ['mobile-row-height-event', 'mobile-row-height-event-test.js', 'mobile-row-reset-fixture.js'],
  ['second-grid', 'second-grid-test.js', 'second-grid-fixture.js'],
];
const runnerFiles = [];
for (const [name, test, bundle] of suites) {
  const grid = bundle === 'grid-fixture.js';
  const diagnostic = name.endsWith('-diagnostic');
  const code = `async original => {
    const browser = original.context().browser();
    if (!browser) throw Error('A browser-backed dedicated CLI session is required');
    const context = await browser.newContext({ serviceWorkers: 'block' });
    let page;
    let result;
    try {
      page = await context.newPage();
      await (${read('isolated-control-setup.js')})(page, ${JSON.stringify({ runDir, bundle })});
      await page.goto('http://grid-qa.invalid/${grid ? '?regression=decorative-scroll' : ''}');
      await page.getByRole('heading', { name: ${JSON.stringify(grid ? '공용 그리드 검증' : name === 'picker-height' ? '선택기 높이 격리 검수' : name === 'row-minimum' ? '그리드 첫 행 최소 높이 검수' : name === 'grid-pinning' ? '그리드 고정 복귀 격리 검수' : (name === 'mobile-row-reset' || name === 'mobile-row-height-event') ? '모바일 행 재측정 검수' : name === 'second-grid' ? '보조 그리드 배치 검수' : name === 'filter-contracts' ? '공용 필터 form 검증' : '필터 작업 정렬 격리 검수')}, exact: true }).waitFor();
      result = await (${read(test)})(page, ${JSON.stringify({ runDir })});
    } catch (error) {
      result = { passed: false, failure: error.message, checks: [] };
    } finally {
      const cleanup = { aboutBlank: false, finitePending: null, contextClosed: false, errors: [] };
      try { await page.goto('about:blank'); await page.waitForTimeout(300); cleanup.aboutBlank = page.url() === 'about:blank'; cleanup.finitePending = page.__pending?.size ?? null; }
      catch (error) { cleanup.errors.push(error.message); }
      result ??= { passed: false, failure: 'result-missing', checks: [] };
      result.observation = page?.__qa;
      result.cleanup = cleanup;
      try { await context.close(); cleanup.contextClosed = true; }
      catch (error) { cleanup.errors.push(error.message); }
      const observation = result.observation;
      result.isolationPassed = Boolean(observation) && observation.blocked.length === 0 && observation.errors.length === 0 && observation.console.length === 0 && observation.failed.length === 0 && cleanup.aboutBlank && cleanup.finitePending === 0 && cleanup.contextClosed && cleanup.errors.length === 0;
      ${diagnostic ? "result.status = 'diagnostic-only'; // pointerProven remains independent of isolationPassed" : 'result.passed = result.passed === true && result.isolationPassed;'}
    }
    return result;
  }`;
  new Function(`return (${code})`);
  const file = path.join(runDir, `${name}.js`);
  fs.writeFileSync(file, code);
  runnerFiles.push(file);
}
(async () => {
  const sources = new Set([__filename, ...Object.values(bundles).map(file => path.join(__dirname, file)), ...suites.map(([, file]) => path.join(__dirname, file)), path.join(__dirname, 'isolated-control-setup.js')]);
  if (!emitOnly) {
    // Resolve the repository-installed dependency; do not install or fetch anything.
    const requireAdmin = createRequire(path.join(root, 'apps/web/admin/package.json'));
    const pnpmRoot = path.join(root, 'node_modules/.pnpm');
    const installed = fs.readdirSync(pnpmRoot).filter(name => /^esbuild@\d/.test(name))
      .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }));
    if (!installed.length) throw Error('Repository esbuild is not installed; install dependencies through the normal workflow first');
    const esbuildPath = path.join(pnpmRoot, installed[0], 'node_modules/esbuild');
    const esbuild = require(esbuildPath);
    sources.add(path.join(esbuildPath, 'package.json'));
    for (const [output, entry] of Object.entries(bundles)) {
      const build = await esbuild.build({
        absWorkingDir: root, entryPoints: [path.join(__dirname, entry)],
        outfile: path.join(runDir, output), bundle: true, metafile: true,
        platform: 'browser', format: 'iife', jsx: 'automatic',
        define: { 'process.env.NODE_ENV': JSON.stringify(output === 'grid-fixture.js' ? 'development' : 'production') },
        alias: {
          react: path.join(root, 'apps/web/admin/node_modules/react'),
          'react-dom': path.join(root, 'apps/web/admin/node_modules/react-dom'),
          '@ssoo/web-ui': path.join(root, 'packages/web-ui/src/index.ts'),
        },
      });
      const inputs = Object.keys(build.metafile.inputs);
      if (inputs.some(file => file.includes('packages/web-ui/dist/'))) throw Error('Mixed UI module identity');
      if (inputs.filter(file => file.endsWith('packages/web-ui/src/button.tsx')).length !== 1) throw Error('Expected one source Button module');
      for (const file of inputs) sources.add(path.resolve(root, file));
      fs.writeFileSync(path.join(runDir, output + '.meta.json'), JSON.stringify(build.metafile, null, 2));
    }
    const cssFile = path.join(root, 'packages/web-shell/src/styles/ssoo-global.css');
    const preset = path.join(root, 'packages/web-ui/tailwind-preset.cjs');
    sources.add(cssFile); sources.add(preset);
    const css = await requireAdmin('postcss')([requireAdmin('tailwindcss')({
      presets: [require(preset)],
      content: [path.join(root, 'packages/web-shell/src/**/*.{ts,tsx}'), path.join(root, 'packages/web-ui/src/**/*.{ts,tsx}'), ...Object.values(bundles).map(file => path.join(__dirname, file))],
      plugins: [requireAdmin('tailwindcss-animate')],
    })]).process(fs.readFileSync(cssFile, 'utf8'), { from: cssFile });
    fs.writeFileSync(path.join(runDir, 'fixture.css'), css.css);
  }
  fs.writeFileSync(path.join(runDir, 'source.json'), JSON.stringify({ emitOnly, actualApplication: false, browserExecuted: false, bundleModes: Object.fromEntries(Object.keys(bundles).map(file => [file, file === 'grid-fixture.js' ? 'development' : 'production'])), sources: [...sources].sort().map(file => ({ path: path.relative(root, file), sha256: hash(file) })), runners: runnerFiles.map(file => ({ path: path.basename(file), sha256: hash(file) })) }, null, 2));
  console.log(JSON.stringify({ runDir, emitOnly, runners: runnerFiles.length, browserExecuted: false }));
})().catch(error => { console.error(error.message); process.exitCode = 1; });
