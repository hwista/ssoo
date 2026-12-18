import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const moduleFile = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../scripts/storage/windows/runtime-read.py');

// Runs the module's own record/compare functions; no Docker or network call is made.
const harness = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('runtime_read', sys.argv[1])
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
case = json.load(sys.stdin)
def snap(c):
    return {'engineId': 'engine', 'images': ['img'], 'volumeNames': [], 'containers': {'id': r.container_record(c)}}
before = snap(case['before'])
if case.get('legacyBaseline'):
    before['containers']['id'].pop('configSha256Equivalents')
try:
    r.compare(before, snap(case['after'])); print(json.dumps({'passed': True}))
except AssertionError as error:
    print(json.dumps({'passed': False, 'reason': str(error)}))
`;

function container(hostConfig = {}) {
  return {
    Name: '/bud-d-api-1', Image: 'img', Config: { Env: ['A=1'], Labels: { project: 'bud-d' } },
    HostConfig: { RestartPolicy: { Name: 'unless-stopped' }, Dns: null, DnsOptions: null, DnsSearch: null, ExtraHosts: null, ...hostConfig },
    State: { Running: true, Status: 'running', Health: { Status: 'healthy' } },
    Mounts: [{ Type: 'volume', Source: '/data', Destination: '/var/lib/data', RW: true }],
  };
}

function compare(before, after, options = {}) {
  const run = spawnSync('python3', ['-I', '-B', '-c', harness, moduleFile], {
    input: JSON.stringify({ before, after, ...options }), encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr);
  return JSON.parse(run.stdout);
}

test('unset DNS lists re-reported as null/[] after an engine restart compare as unchanged', () => {
  const unset = value => ({ Dns: value, DnsOptions: value, DnsSearch: value });
  for (const [before, after] of [[null, []], [[], null]]) {
    assert.deepEqual(compare(container(unset(before)), container(unset(after))), { passed: true });
    assert.deepEqual(compare(container(unset(before)), container(unset(after)), { legacyBaseline: true }), { passed: true });
  }
});

test('the exact digest is unchanged from earlier run baselines', () => {
  const run = spawnSync('python3', ['-I', '-B', '-c', `
import hashlib, importlib.util, json, sys
spec = importlib.util.spec_from_file_location('runtime_read', sys.argv[1])
r = importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
c = json.load(sys.stdin)
legacy = hashlib.sha256(json.dumps({'config': c['Config'], 'hostConfig': c['HostConfig']}, sort_keys=True).encode()).hexdigest()
print(json.dumps(r.container_record(c)['configSha256'] == legacy))
`, moduleFile], { input: JSON.stringify(container({ Dns: [] })), encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stdout.trim(), 'true');
});

for (const [name, mutate] of [
  ['added DNS server', c => { c.HostConfig.Dns = ['8.8.8.8']; }],
  ['DNS key removed', c => { delete c.HostConfig.DnsSearch; }],
  ['other null field', c => { c.HostConfig.ExtraHosts = []; }],
  ['environment change', c => { c.Config.Env = ['A=2']; }],
]) test(`comparison still fails closed for ${name}`, () => {
  const after = container();
  mutate(after);
  const result = compare(container(), after);
  assert.equal(result.passed, false);
  assert.match(result.reason, /configSha256/);
});
