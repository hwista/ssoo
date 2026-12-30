import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const repo = path.resolve(import.meta.dirname, '../../..');
const fixtureScript = `#!/usr/bin/env node
const fs = require('node:fs');
const a = process.argv.slice(2), root = process.env.FIXTURE_ROOT, scenario = process.env.FIXTURE_SCENARIO;
fs.appendFileSync(root + '/calls.jsonl', JSON.stringify(a) + '\\n');
const services = ['server','db-init','admin','bms','pms','dms','sns'];
if (a[0] === 'info') console.log('fixture-engine');
else if (a[0] === 'compose' && a.includes('config')) console.log(JSON.stringify({ name: 'ssoo', services: { server: { image: 'fixture-server:latest' } } }));
else if (a[0] === 'compose') { if (scenario === 'build-fail') process.exit(1); }
else if (a[0] === 'system') console.log('fixture disk usage');
else if (a[0] === 'ps') console.log(services.join('\\n'));
else if (a[0] === 'inspect') console.log(JSON.stringify(services.map((s,i) => ({ Image: 'sha256:'+String(i).repeat(64), Config: { Labels: { 'com.docker.compose.project': 'ssoo', 'com.docker.compose.service': s } }, State: { Status: s === 'db-init' ? 'exited' : 'running', ExitCode: 0, Running: s !== 'db-init', Health: { Status: scenario === 'unhealthy' && s === 'server' ? 'unhealthy' : 'healthy' } } }))));
else if (a[0] === 'image' && a[1] === 'ls') console.log('fixture-server:latest');
else if (a[0] === 'image' && a[1] === 'tag') {}
else if (a[0] === 'builder') { if (scenario === 'cleanup-fail') process.exit(1); }
else if (a[0] === 'run') console.log('Filesystem 1024-blocks Used Available Capacity Mounted on\\nfixture 99999999 0 '+(scenario==='disk-full'?1:99999999)+' 1% /');
else { console.error('Unexpected command', a); process.exit(90); }
`;
for (const scenario of ['success', 'no-build', 'build-fail', 'unhealthy', 'cleanup-fail', 'disk-full']) test(`local mandatory storage lifecycle: ${scenario}`, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-job-'));
  try {
    fs.cpSync(path.join(repo, 'scripts/storage'), path.join(root, 'scripts/storage'), { recursive: true });
    const script = path.join(root, 'scripts/storage/docker-job.mjs');
    fs.writeFileSync(script, fs.readFileSync(script, 'utf8').replace('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', '/nonexistent-fixture-windows'));
    fs.mkdirSync(path.join(root, 'bin'));
    fs.writeFileSync(path.join(root, 'bin/docker'), fixtureScript, { mode: 0o755 });
    const state = path.join(root, 'state');
    const result = spawnSync(process.execPath, [script, 'local', 'up', ...(scenario === 'no-build' ? ['--no-build', '--no-deps', 'server'] : [])], { cwd: root, encoding: 'utf8', timeout: 20_000,
      env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, FIXTURE_ROOT: root, FIXTURE_SCENARIO: scenario, SSOO_STORAGE_STATE_DIR: state } });
    const report = JSON.parse(fs.readFileSync(path.join(state, fs.readdirSync(state)[0], 'latest-report.json')));
    const calls = fs.readFileSync(path.join(root, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
    const success = ['success', 'no-build'].includes(scenario);
    assert.equal(result.status, success ? 0 : 1, result.stderr);
    assert.equal(report.status, success ? 'passed' : 'failed');
    assert.ok(report.after);
    assert.ok(!calls.some((a) => ['rm', 'volume'].includes(a[0]) || a.includes('--force') && a[0] !== 'builder'), 'no container/volume/forced image deletion');
    if (success) {
      assert.equal(report.deployment, 'verified');
      const up = calls.findIndex((a) => a[0] === 'compose' && a.includes('up'));
      assert.ok(calls.slice(0, up).some((a) => a[0] === 'builder'));
      assert.ok(calls.slice(up + 1).some((a) => a[0] === 'builder'));
      assert.equal(calls[up].includes('--build'), scenario !== 'no-build');
    }
    if (['disk-full', 'cleanup-fail'].includes(scenario)) assert.ok(!calls.some((a) => a.includes('up')), 'precheck failure must block deployment');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test('all six public build/up commands use the shared locked wrapper', () => {
  const { scripts } = JSON.parse(fs.readFileSync(path.join(repo, 'package.json')));
  for (const prefix of ['docker', 'docker:local-test', 'docker:production']) {
    for (const op of ['build', 'up']) assert.match(scripts[`${prefix}:${op}`], /scripts\/storage\/docker-job\.sh/);
  }
  const ci = fs.readFileSync(path.join(repo, 'scripts/ci/release-job.sh'), 'utf8');
  assert.match(ci, /state state committed\s+[^]*deploy_started=false\s+storage_cleanup/);
});

for (const [profile, kept, legacyIdentity] of [['local', 1, false], ['local', 1, true], ['production', 4, false]]) test(`six repeated ${profile} deployments converge to ${kept} image set(s) (legacy CRM: ${legacyIdentity})`, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-repeat-'));
  try {
    fs.cpSync(path.join(repo, 'scripts/storage'), path.join(root, 'scripts/storage'), { recursive: true });
    const script = path.join(root, 'scripts/storage/docker-job.mjs');
    fs.writeFileSync(script, fs.readFileSync(script, 'utf8').replace('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', '/nonexistent-fixture-windows'));
    fs.mkdirSync(path.join(root, 'bin'));
    const fake = fixtureScript
      .replace("'admin','bms','pms'", legacyIdentity ? "'admin',Number(fs.readFileSync(root+'/version')) <= 2 ? 'crm' : 'bms','pms'" : "'admin','bms','pms'")
      .replace("const services =", "const version = Number(fs.readFileSync(root+'/version')); const tags = JSON.parse(fs.readFileSync(root+'/tags')); const services =")
      .replace("String(i).repeat(64)", "(i+version*10).toString(16).padStart(64,'0')")
      .replace("if (scenario === 'build-fail') process.exit(1);", "if (a.includes('up')) fs.writeFileSync(root+'/version', String(version+1));")
      .replace("console.log('fixture-server:latest');", "console.log(a.includes('--no-trunc') ? (tags[a.at(-1)] || '') : 'fixture-server:latest');")
      .replace("else if (a[0] === 'image' && a[1] === 'tag') {}", "else if(a[0]==='image' && a[1]==='tag'){ tags[a[3]]=a[2]; fs.writeFileSync(root+'/tags',JSON.stringify(tags)); }\nelse if(a[0]==='image' && a[1]==='rm'){ delete tags[a[2]]; fs.writeFileSync(root+'/tags',JSON.stringify(tags)); }");
    fs.writeFileSync(path.join(root, 'bin/docker'), fake, { mode: 0o755 });
    fs.writeFileSync(path.join(root, 'version'), '1');
    fs.writeFileSync(path.join(root, 'tags'), '{}');
    if (profile === 'production') fs.writeFileSync(path.join(root, '.env.production'), '');
    const currentScript = fs.readFileSync(script, 'utf8');
    for (let n = 0; n < 6; n++) {
      fs.writeFileSync(script, legacyIdentity && n === 0 ? currentScript.replace("'admin', 'bms', 'pms'", "'admin', 'crm', 'pms'") : currentScript);
      const r = spawnSync(process.execPath, [script, profile, 'up'], { cwd: root, encoding: 'utf8', timeout: 20_000,
        env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, FIXTURE_ROOT: root, FIXTURE_SCENARIO: 'success', SSOO_STORAGE_STATE_DIR: path.join(root, 'state') } });
      assert.equal(r.status, 0, r.stderr);
    }
    const historyDir = path.join(root, 'state', fs.readdirSync(path.join(root, 'state'))[0]);
    const history = JSON.parse(fs.readFileSync(path.join(historyDir, 'history.json')));
    assert.equal(history.length, kept);
    const tags = JSON.parse(fs.readFileSync(path.join(root, 'tags')));
    assert.equal(Object.keys(tags).length, kept * 7);
    assert.ok(Object.keys(tags).every((tag) => tag.startsWith('ssoo-retained-')));
    const generations = Object.values(tags).map((id) => Math.floor(parseInt(id.slice(7), 16) / 10));
    const newest = Math.max(...generations);
    assert.ok(generations.every((generation) => generation > newest - kept), `only the newest ${kept} generation(s) remain`);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

for (const scenario of ['backup-ok', 'backup-fail', 'backup-unrestorable']) test(`local up backs up the running database before db-init can change it: ${scenario}`, () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-backup-'));
  try {
    fs.cpSync(path.join(repo, 'scripts/storage'), path.join(root, 'scripts/storage'), { recursive: true });
    const script = path.join(root, 'scripts/storage/docker-job.mjs');
    fs.writeFileSync(script, fs.readFileSync(script, 'utf8').replace('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', '/nonexistent-fixture-windows'));
    fs.mkdirSync(path.join(root, 'bin'));
    const fake = fixtureScript
      .replace("services: { server: { image: 'fixture-server:latest' } }", "services: { server: { image: 'fixture-server:latest' }, postgres: { environment: { POSTGRES_DB: 'fixture_db', POSTGRES_USER: 'fixture' } } }")
      .replace("console.log(JSON.stringify(services.map((s,i) => ({ Image:", "console.log(JSON.stringify([{ Id: 'pg-container', Image: 'sha256:'+'f'.repeat(64), Config: { Labels: { 'com.docker.compose.project': 'ssoo', 'com.docker.compose.service': 'postgres' } }, State: { Status: 'running', Running: true, ExitCode: 0 } }, ...services.map((s,i) => ({ Image:")
      .replace("Health: { Status: scenario === 'unhealthy' && s === 'server' ? 'unhealthy' : 'healthy' } } }))));", "Health: { Status: 'healthy' } } }))]));")
      .replace("else if (a[0] === 'run')", "else if (a[0] === 'exec' && a.includes('pg_dump')) { if (scenario === 'backup-fail') process.exit(1); process.stdout.write('PGDMP-fixture'); }\nelse if (a[0] === 'exec' && a.includes('pg_restore')) { if (scenario !== 'backup-unrestorable') console.log('; Archive created'); }\nelse if (a[0] === 'run')");
    fs.writeFileSync(path.join(root, 'bin/docker'), fake, { mode: 0o755 });
    const state = path.join(root, 'state');
    const backups = path.join(root, 'backups');
    const result = spawnSync(process.execPath, [script, 'local', 'up'], { cwd: root, encoding: 'utf8', timeout: 20_000,
      env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, FIXTURE_ROOT: root, FIXTURE_SCENARIO: scenario, SSOO_STORAGE_STATE_DIR: state, SSOO_DB_BACKUP_DIR: backups } });
    const report = JSON.parse(fs.readFileSync(path.join(state, fs.readdirSync(state)[0], 'latest-report.json')));
    const calls = fs.readFileSync(path.join(root, 'calls.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
    const dump = calls.findIndex((a) => a[0] === 'exec' && a.includes('pg_dump'));
    const up = calls.findIndex((a) => a[0] === 'compose' && a.includes('up'));
    assert.ok(dump >= 0, 'pg_dump must run');
    assert.deepEqual(calls[dump], ['exec', 'pg-container', 'pg_dump', '-U', 'fixture', '-d', 'fixture_db', '-Fc']);
    if (scenario === 'backup-ok') {
      assert.equal(result.status, 0, result.stderr);
      assert.ok(up > dump, 'backup precedes compose up');
      assert.equal(report.databaseBackup.status, 'passed');
      assert.equal(fs.readFileSync(report.databaseBackup.file, 'utf8'), 'PGDMP-fixture');
      assert.equal(fs.statSync(report.databaseBackup.file).mode & 0o777, 0o600);
    } else {
      assert.equal(result.status, 1);
      assert.equal(up, -1, 'a failed or unrestorable backup must block deployment');
      assert.equal(report.status, 'failed');
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
