const fs = require('node:fs');
const path = require('node:path');
const argv = process.argv.slice(2);
const options = {};
for (let i = 0; i < argv.length; i += 2) {
  if (!argv[i].startsWith('--') || !argv[i + 1]) throw new Error('Use --mode actual|fixture|journeys --width 1440|390 --start 0 --count 5 --run-dir output/playwright/...');
  options[argv[i].slice(2)] = argv[i + 1];
}
const mode = options.mode ?? 'actual';
const width = Number(options.width ?? 1440);
const start = Number(options.start ?? 0);
const count = Number(options.count ?? 5);
const runDir = options['run-dir'] ?? 'output/playwright/platform-grid-admin';
if (!['actual', 'fixture', 'journeys'].includes(mode) || ![1440, 390].includes(width) || !Number.isInteger(start) || start < 0 || !Number.isInteger(count) || count < 1) throw new Error('Invalid mode/width/start/count');
const root = path.resolve('output/playwright');
const destination = path.resolve(runDir);
if (!destination.startsWith(root + path.sep)) throw new Error('Evidence directory must be under output/playwright');
fs.mkdirSync(destination, { recursive: true });
const read = name => fs.readFileSync(path.join(__dirname, name), 'utf8');
let code;
if (mode === 'journeys') {
  code = `async page => (${read('admin-journeys.js')})(page, ${JSON.stringify({ runDir })})\n`;
} else {
  const cases = JSON.parse(read('admin-browser-cases.json'))[mode].slice(start, start + count);
  if (!cases.length) throw new Error('Selected case range is empty');
  const params = JSON.stringify({ cases, width, runDir, readResponseFixture: mode === 'fixture' });
  const invocation = `(${read('admin-browser-runner.js')})(page, ${params})`;
  code = mode === 'fixture'
    ? `async original => { const page = await original.context().newPage(); await page.bringToFront(); try { await (${read('admin-read-fixtures.js')})(page); return await ${invocation}; } finally { await page.close(); } }\n`
    : `async page => { await page.bringToFront(); return await ${invocation}; }\n`;
}
// Parse generated expression before publishing the CLI entry point; does not run it.
new Function(`return (${code.trim()});`);
const file = path.join(destination, `admin-${mode}-${mode === 'journeys' ? 'both' : width + '-' + start}.js`);
fs.writeFileSync(file, code);
console.log(path.relative(process.cwd(), file));
