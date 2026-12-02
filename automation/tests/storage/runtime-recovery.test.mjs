import test from 'node:test';
import assert from 'node:assert/strict';
import { recoverServer, runtimeFingerprint, isRecoverableMountFailure, assertEnrollmentMounts } from '../../../scripts/storage/runtime-recovery.mjs';

const image = `sha256:${'a'.repeat(64)}`;
function container() {
  return { Id: 'original', Image: image,
    Config: { Env: ['A=1'], Cmd: ['node', 'main.js'], Entrypoint: null, User: 'node', WorkingDir: '/app' },
    HostConfig: { RestartPolicy: { Name: 'unless-stopped' }, PortBindings: { '4000/tcp': [{ HostPort: '4000' }] } },
    Mounts: [{ Type: 'bind', Source: '/home/user/documents', Destination: '/documents', RW: true }],
    State: { Status: 'exited', Running: false, ExitCode: 127,
      Error: 'OCI runtime create failed: error mounting "/run/desktop/mnt/host/wsl/docker-desktop-bind-mounts/Ubuntu/hash": no such file or directory' },
  };
}
function fixture() {
  let current = container(), attempt = null;
  const calls = [];
  const ready = () => { current.State = { Status: 'running', Running: true }; };
  const options = {
    current, engine: 'desktop', composeHash: 'config', baseline: { engine: 'desktop', composeHash: 'config', fingerprint: runtimeFingerprint(current) }, attempt,
    inspect: () => current,
    prerequisites: () => calls.push('prerequisites'),
    saveAttempt: value => { attempt = value; calls.push(value ? 'attempt' : 'clear'); },
    start: id => { calls.push(`start:${id}`); throw new Error('mount failure'); },
    recreate: pinned => { calls.push(`recreate:${pinned}`); current = structuredClone(current); current.Id = 'replacement'; ready(); },
    verify: async () => { calls.push('verify'); return ['platform', 'admin', 'bms', 'pms', 'dms', 'sns']; },
  };
  return { options, calls, ready, get current() { return current; }, get attempt() { return attempt; } };
}

test('known mount failure: durable attempt, start, one pinned recreation and readiness', async () => {
  const f = fixture();
  const result = await recoverServer(f.options);
  assert.equal(result.status, 'recovered');
  assert.equal(result.containerId, 'replacement');
  assert.deepEqual(f.calls, ['prerequisites', 'attempt', 'start:original', 'prerequisites', `recreate:${image}`, 'verify', 'clear']);
  assert.equal(f.attempt, null);
});

test('existing container start succeeds without recreation', async () => {
  const f = fixture();
  f.options.start = () => { f.calls.push('start'); f.ready(); };
  assert.equal((await recoverServer(f.options)).status, 'recovered');
  assert.ok(!f.calls.some(x => x.startsWith('recreate')));
});

test('healthy enrolled runtime only verifies; no disk probe or mutation', async () => {
  const f = fixture(); f.ready();
  assert.equal((await recoverServer(f.options)).status, 'ready');
  assert.deepEqual(f.calls, ['verify']);
});

for (const [label, patch] of [
  ['manual stop', { ExitCode: 0, Error: '' }], ['manual kill', { ExitCode: 137, Error: '' }],
  ['application failure', { ExitCode: 1, Error: '' }], ['OOM', { OOMKilled: true }],
  ['paused', { Paused: true }], ['restarting', { Restarting: true }],
  ['non-Desktop mount', { Error: 'error mounting /missing/source: no such file or directory' }],
  ['TLS error', { Error: 'certificate verify failed' }],
]) test(`${label}: no automatic start/recreate`, async () => {
  const f = fixture(); Object.assign(f.current.State, patch);
  assert.equal(isRecoverableMountFailure(f.current), false);
  assert.equal((await recoverServer(f.options)).status, 'stopped-not-recoverable');
  assert.deepEqual(f.calls, []);
});

for (const field of ['engine', 'composeHash', 'fingerprint']) test(`changed ${field} blocks recovery`, async () => {
  const f = fixture(); f.options.baseline[field] = 'changed';
  await assert.rejects(recoverServer(f.options), /Enrollment differs/);
  assert.deepEqual(f.calls, []);
});

for (const label of ['missing source', 'low C space', 'low Docker space', 'maintenance marker']) test(`${label} blocks before attempt/start`, async () => {
  const f = fixture(); f.options.prerequisites = () => { throw new Error(label); };
  await assert.rejects(recoverServer(f.options), new RegExp(label));
  assert.deepEqual(f.calls, []);
});

test('interrupted or failed previous attempt blocks any new container identity', async () => {
  const f = fixture(); f.options.attempt = { containerId: 'different-old-id' };
  await assert.rejects(recoverServer(f.options), /already attempted/);
  assert.deepEqual(f.calls, []);
});

test('readiness failure retains attempt; later running verification can close it', async () => {
  const f = fixture(); const verify = f.options.verify;
  f.options.verify = async () => { throw new Error('DMS not ready'); };
  await assert.rejects(recoverServer(f.options), /DMS not ready/);
  assert.ok(f.attempt);
  f.options.current = f.current; f.options.attempt = f.attempt; f.options.verify = verify;
  assert.equal((await recoverServer(f.options)).status, 'ready');
  assert.equal(f.attempt, null);
});

test('different failure after start never triggers recreate', async () => {
  const f = fixture();
  f.options.start = () => { f.current.State.Error = 'permission denied'; throw new Error('failed'); };
  await assert.rejects(recoverServer(f.options), /outside the approved/);
  assert.ok(f.attempt);
  assert.ok(!f.calls.some(x => x.startsWith('recreate')));
});

test('recreate failure persists attempt and cannot retry', async () => {
  const f = fixture(); f.options.recreate = () => { throw new Error('compose failed'); };
  await assert.rejects(recoverServer(f.options), /compose failed/);
  assert.ok(f.attempt);
  await assert.rejects(recoverServer({ ...f.options, attempt: f.attempt }), /already attempted/);
});

test('unexpected image replacement fails verification and retains attempt', async () => {
  const f = fixture(); f.options.recreate = () => { f.current.Image = 'sha256:other'; f.ready(); };
  await assert.rejects(recoverServer(f.options), /differs from enrollment/);
  assert.ok(f.attempt);
});

test('external state change before start blocks mutation', async () => {
  const f = fixture(); f.options.inspect = () => ({ ...f.current, Id: 'external' });
  await assert.rejects(recoverServer(f.options), /changed during recovery/);
  assert.deepEqual(f.calls, ['prerequisites']);
});

test('manual stop during second prerequisite check cancels recreation', async () => {
  const f = fixture(); let checks = 0;
  f.options.prerequisites = () => { if (++checks === 2) Object.assign(f.current.State, { ExitCode: 0, Error: '' }); };
  await assert.rejects(recoverServer(f.options), /changed before recreation/);
  assert.ok(f.attempt);
  assert.ok(!f.calls.some(x => x.startsWith('recreate')));
});

test('persisting the attempt must succeed before mutation', async () => {
  const f = fixture(); f.options.saveAttempt = () => { throw new Error('disk write failed'); };
  await assert.rejects(recoverServer(f.options), /disk write failed/);
  assert.deepEqual(f.calls, ['prerequisites']);
});

test('runtime fingerprint ignores regenerated ID but detects env/mount/image changes', () => {
  const a = container(), b = structuredClone(a); b.Id = 'recreated';
  assert.equal(runtimeFingerprint(a), runtimeFingerprint(b));
  for (const mutate of [c => c.Config.Env.push('B=2'), c => c.Mounts[0].Source = '/other', c => c.Image = 'other']) {
    const changed = structuredClone(a); mutate(changed);
    assert.notEqual(runtimeFingerprint(a), runtimeFingerprint(changed));
  }
});

test('enrollment refuses pending mount source/configuration changes', () => {
  const config = { services: { server: { volumes: [{ type: 'bind', source: '/home/user/documents', target: '/documents' }], secrets: [] } } };
  const c = container(); assert.doesNotThrow(() => assertEnrollmentMounts(config, c));
  config.services.server.volumes[0].source = '/home/user/other';
  assert.throws(() => assertEnrollmentMounts(config, c), /Compose mounts differ/);
});
