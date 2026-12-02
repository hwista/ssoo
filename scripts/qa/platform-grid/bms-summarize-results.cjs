// Parse playwright-cli results; a CLI exit code alone is not a browser pass.
const fs = require('fs');
const path = require('path');
const actualCases = require('./bms-actual-cases.json');
const fixtureCases = require('./bms-fixture-cases.js').cases;
const runDir = process.argv[2] || 'output/playwright/platform-grid-standard-20261113/bms';
const suffix = process.argv[3] || 'final';
const results = [];
const parseErrors = [];

for (const name of fs.readdirSync(runDir).filter(name => name.endsWith(`-${suffix}.log`))) {
  const log = fs.readFileSync(path.join(runDir, name), 'utf8');
  const match = log.match(/### Result\s*\n([\s\S]*?)\n### Ran Playwright code/);
  try {
    if (!match) throw new Error('CLI did not return a result object');
    const parsed = JSON.parse(match[1].trim());
    if (!Array.isArray(parsed.results)) throw new Error('Missing results array');
    fs.writeFileSync(path.join(runDir, name.replace(/\.log$/, '.json')), JSON.stringify(parsed, null, 2));
    results.push(...parsed.results.map(result => ({ ...result, log: name })));
  } catch (error) {
    parseErrors.push({ log: name, error: error.message });
  }
}

// Owner-only follow-ups replace their previous case evidence without hiding raw runs.
const overrideDir = process.argv[4];
let overridesApplied = 0;
const overrideKeys = new Set();
if (overrideDir) for (const name of fs.readdirSync(overrideDir).filter(name => name.endsWith(`-${suffix}.log`))) {
  const log = fs.readFileSync(path.join(overrideDir, name), 'utf8');
  const match = log.match(/### Result\s*\n([\s\S]*?)\n### Ran Playwright code/);
  try {
    if (!match) throw new Error('Owner follow-up did not return a result object');
    const parsed = JSON.parse(match[1].trim());
    fs.writeFileSync(path.join(overrideDir, name.replace(/\.log$/, '.json')), JSON.stringify(parsed, null, 2));
    for (const result of parsed.results) {
      const key = `${result.phase}:${result.width}:${result.id}`;
      if (overrideKeys.has(key)) throw new Error('Duplicate owner follow-up: ' + key);
      overrideKeys.add(key);
      const index = results.findIndex(previous => previous.phase === result.phase && previous.width === result.width && previous.id === result.id);
      if (index < 0) throw new Error('Owner follow-up has no base case: ' + result.id);
      results[index] = { ...result, log: path.join(overrideDir, name), supersedes: results[index].log };
      overridesApplied++;
    }
  } catch (error) { parseErrors.push({ log: path.join(overrideDir, name), error: error.message }); }
}

if (overrideDir && overridesApplied !== 8) parseErrors.push({ log: overrideDir, error: `Expected 8 owner follow-ups, received ${overridesApplied}` });

const missing = [];
const duplicates = [];
for (const width of [1440, 390]) {
  for (const [phase, cases] of [['actual', actualCases], ['fixture', fixtureCases]]) {
    for (const item of cases) {
      const matches = results.filter(result => result.phase === phase && result.width === width && result.id === item.id);
      if (!matches.length) missing.push({ phase, width, id: item.id });
      if (matches.length > 1) duplicates.push({ phase, width, id: item.id, count: matches.length });
    }
  }
}

const tableContracts = [...new Set(fixtureCases.flatMap(item => item.tables || []))];
const tableEvidence = tableContracts.map(contract => ({
  contract,
  widths: [1440, 390].map(width => {
    const evidence = [];
    for (const item of fixtureCases.filter(item => (item.tables || []).includes(contract))) {
      const result = results.find(result => result.phase === 'fixture' && result.width === width && result.id === item.id);
      const index = item.tableIndices[contract];
      const table = result?.measure?.tables[index];
      if (table) evidence.push({ case: item.id, status: result.status, table: index, rows: table.nonemptyRows, screenshot: result.tableViewportScreenshots?.find(shot => shot.table === index)?.path || result.tableScreenshots?.find(shot => shot.table === index)?.path, endScreenshot: result.tableViewportScreenshots?.find(shot => shot.table === index)?.endPath, log: result.log });
    }
    return { width, covered: evidence.some(item => item.status === 'passed' && item.rows > 0), evidence };
  }),
}));

const gridEvidence = {};
for (const result of results) {
  for (const grid of result.measure?.grids || []) {
    (gridEvidence[grid.id] ||= []).push({ width: result.width, classification: result.classification, case: result.id, status: result.status, rows: grid.rowCount, cards: grid.cardCount, screenshot: result.gridScreenshots?.find(shot => shot.id === grid.id)?.path || result.screenshot });
  }
}

const requiredGridIds = actualCases.filter(item => item.kind === 'grid').map(item => item.id);
const gridCoverage = requiredGridIds.map(id => ({ id, widths: [1440, 390].map(width => ({ width, covered: (gridEvidence[id] || []).some(item => item.width === width && item.status === 'passed' && (item.rows > 0 || item.cards > 0)) })) }));

const summary = {
  classification: 'Actual API and mocked presentation are separate evidence classes.',
  expected: (actualCases.length + fixtureCases.length) * 2,
  overridesApplied,
  executed: results.length,
  passed: results.filter(result => result.status === 'passed').length,
  failed: results.filter(result => result.status === 'failed').length,
  blocked: results.filter(result => result.status === 'blocked').length,
  parseErrors,
  missing,
  duplicates,
  retainedTableContracts: tableContracts.length,
  retainedTableCoverage: tableEvidence.filter(item => item.widths.every(width => width.covered)).length,
  gridContracts: Object.keys(gridEvidence).length,
  expectedGridContracts: requiredGridIds.length,
  nonemptyGridCoverage: gridCoverage.filter(item => item.widths.every(width => width.covered)).length,
};
const output = { summary, cases: results.map(({ measure, snapshot, ...result }) => result), tableEvidence, gridEvidence, gridCoverage };
fs.writeFileSync(path.join(runDir, `bms-${suffix}-summary.json`), JSON.stringify(output, null, 2));
console.log(JSON.stringify(summary, null, 2));
if (summary.failed || summary.blocked || parseErrors.length || missing.length || duplicates.length || summary.retainedTableCoverage !== tableContracts.length || summary.nonemptyGridCoverage !== requiredGridIds.length) process.exitCode = 1;
