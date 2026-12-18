import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { prepareLocalRelease, cleanupLocalRollback } from '../../../scripts/storage/local-release.mjs';

const services = ['server', 'db-init', 'admin', 'bms', 'pms', 'dms', 'sns'];
const id = n => n.toString(16).padStart(64, '0');
const image = n => `sha256:${id(n)}`;
function fixture(generation = 2, root = '/repo') {
  const project = 'ssoo', releaseId = `test-${generation}`, calls = [], tags = {};
  const container = (service, number, stopped = false) => ({
    Id: id(number), Image: image(number), Name: `/ssoo-${service}${stopped ? `-before-${releaseId}` : ''}`,
    Config: { Labels: { 'com.docker.compose.project': project, 'com.docker.compose.service': service,
      'com.docker.compose.project.working_dir': root }, Env: ['SECRET=not-written-to-history'] },
    HostConfig: { RestartPolicy: { Name: 'unless-stopped' } }, Mounts: [],
    State: { Running: !stopped && service !== 'db-init', Status: stopped || service === 'db-init' ? 'exited' : 'running', ExitCode: 0, Health: { Status: 'healthy' } },
  });
  const current = services.map((s, i) => container(s, i < 2 ? i + 1 : generation * 10 + i));
  const previous = services.map((s, i) => i < 2 ? current[i] : container(s, (generation - 1) * 10 + i, true));
  let containers = [...current, ...previous.slice(2)];
  const receipt = { schemaVersion: 1, status: 'verified', engine: 'engine', profile: 'local', project, releaseId,
    services: Object.fromEntries(services.map((s, i) => [s, { current: { id: current[i].Id, image: current[i].Image },
      previous: { id: previous[i].Id, image: previous[i].Image }, ...(i < 2 ? {} : { rollback: {
        name: previous[i].Name.slice(1), tags: [`ssoo-${s}:before-${releaseId}`, `ssoo-release-test-${generation - 1}-${s}:latest`],
      } }) }])) };
  for (const entry of Object.values(receipt.services)) for (const tag of entry.rollback?.tags || []) tags[tag] = entry.previous.image;
  const config = { name: project, services: Object.fromEntries(services.map(s => [s, { container_name: `ssoo-${s}` }])) };
  const docker = (...args) => {
    calls.push(args);
    if (args[0] === 'diff') return '';
    if (args[0] === 'inspect') return JSON.stringify(containers.filter(c => args.includes(c.Id)));
    if (args[0] === 'image' && args[1] === 'ls') return tags[args.at(-1)] || '';
    if (args[0] === 'image' && args[1] === 'rm') { delete tags[args[2]]; return ''; }
    if (args[0] === 'container' && args[1] === 'rm') { containers = containers.filter(c => c.Id !== args[2]); return ''; }
    throw new Error(`Unexpected Docker operation: ${args.join(' ')}`);
  };
  return { receipt, current, previous, config, calls, tags, docker, containers: () => containers,
    options: () => ({ receipt, config, engine: 'engine', profile: 'local', root, containers, docker }) };
}

test('exact seven-service registration keeps shared server/db and owns only five disposable rollbacks', () => {
  const f = fixture(), result = prepareLocalRelease(f.options());
  assert.equal(result.rollbackContainers.length, 5);
  assert.equal(result.aliases.length, 10);
  assert.equal(result.currentImages.server, result.previousImages.server);
  assert.ok(!JSON.stringify(result).includes('not-written-to-history'));
  assert.ok(!f.calls.some(a => a.includes('rm')));
  cleanupLocalRollback(result, { docker: f.docker, containers: f.containers });
  assert.equal(f.containers().length, 7);
  assert.equal(Object.keys(f.tags).length, 0);
  assert.equal(f.calls.filter(a => a[0] === 'container' && a[1] === 'rm').length, 5);
  assert.ok(f.calls.every(a => !a.includes('--force') && !a.includes('-v') && a[0] !== 'volume'));
  cleanupLocalRollback(result, { docker: f.docker, containers: f.containers }); // Interrupted-cleanup retry.
});

for (const [name, mutate] of [
  ['wrong engine', f => { f.receipt.engine = 'other'; }],
  ['unverified receipt', f => { f.receipt.status = 'pending'; }],
  ['missing service', f => { delete f.receipt.services.sns; }],
  ['wrong current image', f => { f.receipt.services.admin.current.image = image(999); }],
  ['unhealthy current', f => { f.current[2].State.Health.Status = 'unhealthy'; }],
  ['foreign owner', f => { f.previous[2].Config.Labels['com.docker.compose.project'] = 'other'; }],
  ['running rollback', f => { f.previous[2].State.Running = true; }],
  ['mounted data', f => { f.previous[2].Mounts = [{ Type: 'volume', Destination: '/data' }]; }],
  ['volume declaration', f => { f.previous[2].Config.Volumes = { '/data': {} }; }],
  ['canonical tag deletion', f => { f.receipt.services.admin.rollback.tags = ['ssoo-admin:latest']; }],
  ['retargeted tag', f => { f.tags[f.receipt.services.admin.rollback.tags[0]] = image(999); }],
]) test(`registration rejects ${name} without mutation`, () => {
  const f = fixture(); mutate(f);
  assert.throws(() => prepareLocalRelease(f.options()));
  assert.ok(!f.calls.some(a => a.includes('rm') || a.includes('tag')));
});

for (const [name, mutate] of [
  ['restart', f => { f.previous[2].State.Running = true; }],
  ['renamed container', f => { f.previous[2].Name = '/ssoo-admin'; }],
  ['changed configuration', f => { f.previous[2].HostConfig.RestartPolicy.Name = 'always'; }],
  ['new data mount', f => { f.previous[2].Mounts = [{ Type: 'bind', Destination: '/data' }]; }],
]) test(`expiry preserves ${name} and fails closed`, () => {
  const f = fixture(), registered = prepareLocalRelease(f.options()); mutate(f);
  assert.throws(() => cleanupLocalRollback(registered, { docker: f.docker, containers: f.containers }));
  assert.equal(f.containers().length, 12);
  assert.ok(!f.calls.some(a => a.includes('rm')));
});

test('expiry treats only unset DNS lists re-reported as null/[] after an engine restart as unchanged', () => {
  for (const [before, after] of [[null, []], [[], null]]) {
    const f = fixture();
    for (const c of f.previous.slice(2)) Object.assign(c.HostConfig, { Dns: before, DnsOptions: before, DnsSearch: before });
    const registered = prepareLocalRelease(f.options());
    for (const c of f.previous.slice(2)) Object.assign(c.HostConfig, { Dns: after, DnsOptions: after, DnsSearch: after });
    cleanupLocalRollback(registered, { docker: f.docker, containers: f.containers });
    assert.equal(f.containers().length, 7);
  }
});

for (const [name, mutate] of [
  ['added DNS server', c => { c.HostConfig.Dns = ['8.8.8.8']; }],
  ['DNS key introduced', c => { delete c.HostConfig.DnsSearch; }],
  ['other null field', c => { c.HostConfig.ExtraHosts = []; }],
]) test(`expiry still fails closed for ${name}`, () => {
  const f = fixture();
  for (const c of f.previous.slice(2)) Object.assign(c.HostConfig, { Dns: null, DnsOptions: null, DnsSearch: null, ExtraHosts: null });
  const registered = prepareLocalRelease(f.options());
  mutate(f.previous[2]);
  assert.throws(() => cleanupLocalRollback(registered, { docker: f.docker, containers: f.containers }), /changed; retained/);
  assert.ok(!f.calls.some(a => a[0] === 'container' && a[1] === 'rm' && a[2] === f.previous[2].Id));
});

test('new writable data blocks expiry even though image and configuration are unchanged', () => {
  const f = fixture(), registered = prepareLocalRelease(f.options());
  assert.throws(() => cleanupLocalRollback(registered, { containers: f.containers,
    docker: (...args) => args[0] === 'diff' ? 'A /app/important.json' : f.docker(...args) }), /changed; retained/);
  assert.ok(!f.calls.some(a => a.includes('rm')));
});

// Local development PCs fix forward instead of rolling back (localPreviousSuccessfulReleases: 0),
// so six activations converge to the current image set with no stopped rollback containers left.
test('six separate local activations register into one history and keep only the current release', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'local-release-lifecycle-'));
  try {
    fs.cpSync(path.resolve('scripts/storage'), path.join(root, 'scripts/storage'), { recursive: true });
    const script = path.join(root, 'scripts/storage/docker-job.mjs');
    fs.writeFileSync(script, fs.readFileSync(script, 'utf8').replace('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', '/not-windows'));
    fs.mkdirSync(path.join(root, 'bin'));
    fs.writeFileSync(path.join(root, 'bin/docker'), `#!/usr/bin/env node
const fs = require('node:fs'), root = process.env.FIXTURE_ROOT, a = process.argv.slice(2);
const state = JSON.parse(fs.readFileSync(root+'/engine.json'));
fs.appendFileSync(root+'/calls', JSON.stringify(a)+'\\n');
if(a[0]==='info') console.log('engine');
else if(a[0]==='compose') console.log(JSON.stringify(state.config));
else if(a[0]==='system') console.log('fixture');
else if(a[0]==='ps') console.log(state.containers.map(c=>c.Id).join('\\n'));
else if(a[0]==='inspect') console.log(JSON.stringify(state.containers.filter(c=>a.includes(c.Id))));
else if(a[0]==='diff') {}
else if(a[0]==='container'&&a[1]==='rm') state.containers=state.containers.filter(c=>c.Id!==a[2]);
else if(a[0]==='image'&&a[1]==='tag') state.tags[a[3]]=a[2];
else if(a[0]==='image'&&a[1]==='rm') delete state.tags[a[2]];
else if(a[0]==='image'&&a[1]==='ls') console.log(a.includes('--no-trunc')?(state.tags[a.at(-1)]||''):'fixture:latest');
else if(a[0]==='builder') {}
else if(a[0]==='run') console.log('Filesystem 1024-blocks Used Available Capacity Mounted on\\nfixture 99999999 0 99999999 1% /');
else {console.error(a);process.exit(90);}
fs.writeFileSync(root+'/engine.json',JSON.stringify(state));
`, { mode: 0o755 });
    let state = { containers: [], tags: {} };
    for (let generation = 2; generation <= 7; generation++) {
      const f = fixture(generation, root);
      const replacementIds = new Set(f.containers().map(c => c.Id));
      state = { config: f.config, containers: [...f.containers(), ...state.containers.filter(c => !replacementIds.has(c.Id))], tags: { ...state.tags, ...f.tags } };
      fs.writeFileSync(path.join(root, 'engine.json'), JSON.stringify(state));
      fs.writeFileSync(path.join(root, 'receipt.json'), JSON.stringify(f.receipt));
      for (const operation of ['record-release', 'record-release', 'cleanup']) {
        const result = spawnSync(process.execPath, [script, 'local', operation, ...(operation === 'record-release' ? [path.join(root, 'receipt.json')] : [])], {
          cwd: root, encoding: 'utf8', timeout: 30_000,
          env: { ...process.env, PATH: `${root}/bin:${process.env.PATH}`, FIXTURE_ROOT: root, SSOO_STORAGE_STATE_DIR: path.join(root, 'history') },
        });
        assert.equal(result.status, 0, result.stderr);
      }
      state = JSON.parse(fs.readFileSync(path.join(root, 'engine.json')));
    }
    const historyRoot = path.join(root, 'history', fs.readdirSync(path.join(root, 'history'))[0]);
    const history = JSON.parse(fs.readFileSync(path.join(historyRoot, 'history.json')));
    assert.equal(history.length, 1, 'current image set only; replay does not add a release');
    assert.equal(state.containers.length, 7, 'seven current services and no stopped rollback containers');
    assert.ok(state.containers.every(c => parseInt(c.Id, 16) < 3 || parseInt(c.Id, 16) >= 72));
    assert.equal(Object.keys(state.tags).filter(t => t.startsWith('ssoo-retained-')).length, 7);
    assert.equal(Object.keys(state.tags).filter(t => t.includes(':before-')).length, 0);
    assert.equal(fs.readdirSync(path.join(historyRoot, 'retired')).length, 6, 'retirement evidence persists');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
