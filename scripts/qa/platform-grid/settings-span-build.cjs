// Lightweight isolated build only. No application/server build or API access.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { createRequire } = require('node:module');
const root = process.cwd();
const out = process.argv[2];
if (!out || !path.resolve(out).startsWith(path.resolve('output/playwright') + path.sep)) throw Error('Use a new output/playwright directory');
fs.mkdirSync(out, { recursive: true });
if (fs.existsSync(path.join(out, 'fixture.js'))) throw Error('Preserve prior evidence');
const req = createRequire(path.join(root, 'apps/web/admin/package.json'));
const esbuild = require(path.join(root, 'node_modules/.pnpm/esbuild@0.27.2/node_modules/esbuild'));
(async () => {
  const built = await esbuild.build({ entryPoints: [path.join(__dirname, 'settings-span-fixture.tsx')], bundle: true, metafile: true, outfile: path.join(out, 'fixture.js'), platform: 'browser', format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' }, alias: { react: path.join(root, 'apps/web/admin/node_modules/react'), 'react-dom': path.join(root, 'apps/web/admin/node_modules/react-dom'), '@ssoo/web-ui': path.join(root, 'packages/web-ui') } });
  const cssPath = 'packages/web-shell/src/styles/ssoo-global.css';
  const css = await req('postcss')([req('tailwindcss')({ presets: [require(path.join(root, 'packages/web-ui/tailwind-preset.cjs'))], content: ['packages/web-shell/src/**/*.{ts,tsx}', 'packages/web-ui/src/**/*.{ts,tsx}', 'scripts/qa/platform-grid/settings-span-fixture.tsx'], plugins: [req('tailwindcss-animate')] })]).process(fs.readFileSync(cssPath, 'utf8'), { from: cssPath });
  fs.writeFileSync(path.join(out, 'fixture.css'), css.css);
  const paths = [...new Set([...Object.keys(built.metafile.inputs), cssPath, 'packages/web-ui/tailwind-preset.cjs', 'packages/web-shell/dist/settings-fields.js', 'packages/web-shell/dist/form-grid.js', 'scripts/qa/platform-grid/settings-span-build.cjs', 'scripts/qa/platform-grid/settings-span-test.js'])].sort();
  const files = paths.map(file => ({ file, sha256: crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') }));
  fs.writeFileSync(path.join(out, 'source.json'), JSON.stringify({ actualApplication: false, componentsFrom: 'current source', distRecordedForProvenanceOnly: true, files }, null, 2));
  console.log(JSON.stringify({ output: out, files: files.length }));
})().catch(error => { console.error(error.message); process.exitCode = 1; });
