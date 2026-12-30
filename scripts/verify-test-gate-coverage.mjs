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
  visitText('.', text);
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

if (orphans.length) {
  console.error('[test-gate-coverage] tests that GitLab verify never runs (CORE-GATE-06):');
  for (const file of orphans) console.error(`  - ${file}`);
  console.error('Add them to a gate script (for example .codex/hooks/preflight.sh) or, for Docker opt-in tests, to OPT_IN.');
  process.exit(1);
}
console.log(`[test-gate-coverage] ${tests.length - OPT_IN.size} script tests run in the gate; ${OPT_IN.size} opt-in Docker tests excluded (${seenScripts.size} scripts, ${seenFiles.size} files followed)`);
