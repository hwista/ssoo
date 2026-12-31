#!/usr/bin/env node
// CORE-GATE-06: every committed script test must run in the official gate.
// The gate is GitLab verify: `verify:gitlab-pipeline` then `verify:core`. Starting there, this
// follows package scripts (root and workspace), `:observed` wrappers and the shell/node files they
// call, then requires each test file to be named, or matched by a `<dir>/*.test.mjs` glob, in that
// reachable text. Server Jest specs are covered by `test:server` and are not listed here.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const repo = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(repo, file), 'utf8');

// Opt-in tests that need a real Docker engine or built images. They print a notice and exit 0
// unless `--run` is given, so wiring them into the gate would not execute them.
const OPT_IN = new Map([
  ['automation/tests/ci/db-init-docker.test.mjs', 'real db-init image and private PostgreSQL (--run --image)'],
  ['automation/tests/ci/release-docker.test.mjs', 'real Docker/Compose orchestration (--run)'],
]);
const RUNTIME_VERIFY = new Map([
  ['scripts/verify-access-admin.mjs', 'live servers and accounts: pnpm verify:access-admin'],
  ['scripts/verify-access-dms.mjs', 'live servers and accounts: pnpm verify:access-dms'],
  ['scripts/verify-access-smoke.mjs', 'live servers and accounts: pnpm verify:access-smoke'],
  ['scripts/verify-auth-user-lifecycle.mjs', 'live server and database: pnpm verify:auth-lifecycle'],
  ['scripts/verify-audit-baseline.mjs', 'package registry advisories change over time: pnpm security:audit:baseline'],
  ['scripts/verify-bms-source-preservation.mjs', 'needs a source baseline directory and classification file as arguments'],
  ['scripts/verify-dms-public-endpoints.mjs', 'deployment .env.production: pnpm verify:dms-public-endpoints'],
  ['scripts/verify-pms-ai-rag-provider-ready-bundle.mjs', 'external provider-ready evidence bundle'],
  ['scripts/verify-pms-launch-host-readiness.mjs', 'launch host: pnpm verify:pms-launch-host'],
  ['scripts/verify-pms-launch-readiness.mjs', 'live PMS project: pnpm verify:pms-launch'],
  ['scripts/verify-workspace-release-state.mjs', 'clean committed tree at release time: pnpm verify:workspace-release-state'],
  ['scripts/verify-ai-rag-runtime-report.mjs', 'AI/RAG runtime smoke report file: pnpm verify:ai-rag-runtime-report --path=<report.json>'],
  ['scripts/verify-ai-rag-runtime-smoke.mjs', 'live server, database and AI provider: pnpm verify:ai-rag-runtime'],
  ['scripts/verify-bms-accounting-payment-provider-report.mjs', 'accounting/payment provider execution report file: --path=<report.json>'],
  ['scripts/verify-bms-accounting-payment-provider.mjs', 'external accounting/payment provider endpoint: pnpm verify:bms-accounting-payment-provider'],
  ['scripts/verify-bms-ai-rag-runtime-evidence.mjs', 'live BMS server, database and AI provider: pnpm verify:bms-ai-rag-runtime'],
  ['scripts/verify-bms-ai-rag-runtime-report.mjs', 'BMS AI/RAG provider-ready report file: --path=<report.json>'],
  ['scripts/verify-bms-core-runtime.mjs', 'isolated ssoo_bms_ralph_* database and live server: pnpm verify:bms-core-runtime'],
  ['scripts/verify-bms-domain-access-runtime.mjs', 'isolated ssoo_bms_ralph_* database and live server: pnpm verify:bms-domain-access-runtime'],
  ['scripts/verify-bms-goal-contract.mjs', 'BMS source prototype, DDL and UI/UX manifests as environment inputs: pnpm verify:bms-goal-contract'],
  ['scripts/verify-bms-launch-operations-evidence.mjs', 'release evidence bundle that runs builds and local evidence: pnpm verify:bms-launch-operations'],
  ['scripts/verify-bms-local-evidence.mjs', 'local evidence bundle that runs builds: pnpm verify:bms-local'],
  ['scripts/verify-bms-migration-completion.mjs', 'migration evidence reports under output/: pnpm verify:bms-migration-completion'],
  ['scripts/verify-bms-migration-evidence-bundle.mjs', 'external input packet under output/bms-migration-evidence: pnpm verify:bms-migration-evidence-bundle'],
  ['scripts/verify-bms-operation-recovery.mjs', 'live server, database and browser: pnpm verify:bms-operation-recovery'],
  ['scripts/verify-bms-protected-source-reflection-report.mjs', 'protected source reflection report file: --path=<report.json>'],
  ['scripts/verify-bms-quote-parity.mjs', 'live server, database and browser: pnpm verify:bms-quote-parity'],
  ['scripts/verify-bms-readiness-consistency.mjs', 'live server and admin account: pnpm verify:bms-readiness-consistency'],
  ['scripts/verify-bms-secret-masking.mjs', 'live server and admin account: pnpm verify:bms-secret-masking'],
  ['scripts/verify-bms-source-sample.mjs', 'database with the BMS source sample: pnpm verify:bms-source-sample'],
  ['scripts/verify-bms-test-isolation.mjs', 'database audit of BMS test isolation: pnpm verify:bms-test-isolation'],
  ['scripts/verify-dms-backup-restore.mjs', 'database and DMS document store backup/restore drill: pnpm verify:dms-backup-restore'],
  ['scripts/verify-pms-ai-rag-runtime-evidence.mjs', 'live PMS server, database and AI provider: pnpm verify:pms-ai-rag-runtime'],
  ['scripts/verify-pms-ai-rag-runtime-report.mjs', 'PMS AI/RAG provider-ready report file: --path=<report.json>'],
]);
const GATE_ROOTS = ['verify:gitlab-pipeline', 'verify:core'];

const workspaces = new Map();
for (const file of execFileSync('git', ['ls-files', 'package.json', '*/package.json'], { cwd: repo, encoding: 'utf8' }).trim().split('\n')) {
  if (file.includes('node_modules')) continue;
  const pkg = JSON.parse(read(file));
  workspaces.set(file === 'package.json' ? '.' : path.dirname(file), { name: pkg.name, scripts: pkg.scripts || {} });
}
const byName = new Map([...workspaces].map(([dir, w]) => [w.name, dir]));

const texts = [];
const seenScripts = new Set();
const seenFiles = new Set();

function visitScript(dir, name) {
  const key = `${dir}:${name}`;
  const scripts = workspaces.get(dir)?.scripts;
  if (seenScripts.has(key) || !scripts?.[name]) return;
  seenScripts.add(key);
  const command = scripts[name];
  texts.push(command);
  if (name.endsWith(':observed')) visitScript(dir, `${name.slice(0, -':observed'.length)}:raw`);
  visitText(dir, command);
}

function visitFile(file) {
  const normalized = path.normalize(file);
  if (seenFiles.has(normalized) || !fs.existsSync(path.join(repo, normalized))) return;
  seenFiles.add(normalized);
  const text = read(normalized);
  texts.push(executable(text));
  // Only shell files are followed for further commands. A JS check that names another script in a
  // string (an assertion or a report table) does not run it.
  if (/\.sh$/.test(normalized)) visitText('.', text);
}

// Messages and comments that mention a command do not run it.
const executable = (text) => text.split('\n').filter((line) => !/^\s*(?:echo|printf|#|\/\/)/.test(line)).join('\n');

function visitText(dir, raw) {
  const text = executable(raw);
  for (const m of text.matchAll(/pnpm\s+(?:-s\s+|--silent\s+)?(?:--filter[= ](\S+)\s+)?(?:run\s+)?([\w:.-]+)/g)) {
    const target = m[1] ? byName.get(m[1].replace(/['"]/g, '')) : dir;
    if (target !== undefined) visitScript(target, m[2]);
  }
  for (const m of text.matchAll(/(?:bash|sh|node)\s+(?:--\S+\s+)*"?(?:\$repo_root\/|\$\{repo_root\}\/)?([\w./-]+\.(?:sh|mjs|js))/g)) {
    visitFile(dir === '.' ? m[1] : path.join(dir, m[1]));
  }
}

for (const root of GATE_ROOTS) visitScript('.', root);
const blob = texts.join('\n');
const globDirs = new Set([...blob.matchAll(/([\w./$"{}-]+)\/\*\.test\.mjs/g)]
  .map((m) => m[1].replace(/["{}]/g, '').replace(/^\$repo_root\/?/, '')));

const tests = execFileSync('git', ['ls-files', '*.test.mjs', '*.test.js', '*.test.ts'], { cwd: repo, encoding: 'utf8' })
  .trim().split('\n').filter((f) => f && !f.startsWith('apps/server/') && !f.includes('node_modules'));

const orphans = [];
for (const file of tests) {
  if (OPT_IN.has(file)) continue;
  const owner = [...workspaces.keys()].filter((d) => d !== '.' && file.startsWith(`${d}/`)).sort((a, b) => b.length - a.length)[0];
  const relative = owner ? file.slice(owner.length + 1) : file;
  const named = blob.includes(file) || (owner && blob.includes(relative));
  if (!named && !globDirs.has(path.dirname(file))) orphans.push(file);
}
for (const file of OPT_IN.keys()) if (!tests.includes(file)) orphans.push(`${file} (opt-in entry without a file)`);

// Verification scripts follow the same rule. Ones that need a running app, a browser, network,
// deployment files or a clean release tree are listed here with the command that runs them.
const verifyScripts = execFileSync('git', ['ls-files', 'scripts/verify-*.mjs'], { cwd: repo, encoding: 'utf8' })
  .trim().split('\n').filter((file) => file && !file.endsWith('.test.mjs'));
// A verify script counts only when a followed command runs it (`node <file>`), not when another check lists its name.
const unreachableVerify = verifyScripts.filter((file) => !RUNTIME_VERIFY.has(file) && !seenFiles.has(path.normalize(file)));
for (const file of RUNTIME_VERIFY.keys()) if (!verifyScripts.includes(file)) orphans.push(`${file} (runtime entry without a file)`);

if (unreachableVerify.length) {
  console.error('[test-gate-coverage] verify scripts that GitLab verify never runs (CORE-GATE-06):');
  for (const file of unreachableVerify) console.error(`  - ${file}`);
  console.error('Add static ones to verify:static-contracts; list ones that need a live runtime in RUNTIME_VERIFY with how they run.');
}
if (orphans.length) {
  console.error('[test-gate-coverage] tests that GitLab verify never runs (CORE-GATE-06):');
  for (const file of orphans) console.error(`  - ${file}`);
  console.error('Add them to a gate script (for example .codex/hooks/preflight.sh) or, for Docker opt-in tests, to OPT_IN.');
  process.exit(1);
}
if (unreachableVerify.length) process.exit(1);
console.log(`[test-gate-coverage] ${tests.length - OPT_IN.size} script tests and ${verifyScripts.length - RUNTIME_VERIFY.size} verify scripts run in the gate; ${OPT_IN.size} opt-in Docker tests and ${RUNTIME_VERIFY.size} runtime verify scripts excluded (${seenScripts.size} scripts, ${seenFiles.size} files followed)`);
