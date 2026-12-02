import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { assertWindowsMount, assertMountedWindowsGate, mountedWindowsFreeBytes } from '../../../scripts/storage/windows-mounted.mjs';

const directory = '/mnt/c/Users/test/AppData/Local/SSOO/Storage';
const mountinfo = '2103 1855 0:67 / /mnt/c rw - 9p C:\\134 rw,aname=drvfs;path=C:\\;uid=1000\n';
const absent = () => { throw Object.assign(new Error('absent'), { code: 'ENOENT' }); };
function io(overrides = {}) {
  return {
    readFileSync: (name) => name === '/proc/self/mountinfo' ? mountinfo : '\uFEFF{}',
    realpathSync: (name) => name,
    lstatSync: (name) => name.endsWith('/maintenance.json') ? absent() : { isFile: () => true },
    statfsSync: () => ({ bsize: 4096n, bavail: 2097152n }),
    ...overrides,
  };
}
test('actual escaped C: drvfs root is required, not another drive or filesystem', () => {
  assert.doesNotThrow(() => assertWindowsMount(mountinfo));
  for (const text of [mountinfo.replace('9p', 'ext4'), mountinfo.replace('C:', 'D:'), mountinfo.replace('path=C:', 'path=D:'), mountinfo.replace(' / /mnt/c ', ' /subdir /mnt/c '), '', mountinfo + mountinfo]) {
    assert.throws(() => assertWindowsMount(text));
  }
});
test('explicit installed directory with regular config and script, BOM config, absent marker passes', () => {
  assert.doesNotThrow(() => assertMountedWindowsGate(directory, io()));
});
test('missing, escaped, symlinked or uninstalled storage directory fails closed', () => {
  for (const name of [undefined, '/tmp/storage', directory + '/..']) assert.throws(() => assertMountedWindowsGate(name, io()));
  assert.throws(() => assertMountedWindowsGate(directory, io({ realpathSync: () => '/tmp/storage' })));
  assert.throws(() => assertMountedWindowsGate(directory, io({ lstatSync: () => ({ isFile: () => false }) })));
  assert.throws(() => assertMountedWindowsGate(directory, io({ readFileSync: (name) => name === '/proc/self/mountinfo' ? mountinfo : '{' })));
});
test('any maintenance marker including a broken symlink blocks', () => {
  assert.throws(() => assertMountedWindowsGate(directory, io({ lstatSync: () => ({ isFile: () => true }) })), /maintenance is active/);
  assert.throws(() => assertMountedWindowsGate(directory, io({ lstatSync: (name) => ({ isFile: () => !name.endsWith('maintenance.json') }) })), /maintenance is active/);
});
test('unreadable marker is not interpreted as absent', () => {
  for (const code of ['EACCES', 'EIO']) assert.throws(() => assertMountedWindowsGate(directory, io({ lstatSync: (name) => {
    if (name.endsWith('maintenance.json')) throw Object.assign(new Error(code), { code });
    return { isFile: () => true };
  } })), new RegExp(code));
});
test('capacity uses available blocks and preserves exact 8GiB boundary', () => {
  assert.equal(mountedWindowsFreeBytes(directory, io()), 8n * 1024n ** 3n);
  assert.equal(mountedWindowsFreeBytes(directory, io({ statfsSync: () => ({ bsize: 4096n, bavail: 2097151n }) })), 8n * 1024n ** 3n - 4096n);
  assert.throws(() => mountedWindowsFreeBytes(directory, io({ statfsSync: () => ({ bsize: 0n, bavail: 1n }) })));
  assert.throws(() => mountedWindowsFreeBytes(directory, io({ statfsSync: () => ({ bsize: 4096n, bavail: -1n }) })));
});

test('shell gate preserves PowerShell maintenance block and requires explicit fallback', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storage-windows-gate-'));
  try {
    const ps = path.join(root, 'powershell');
    fs.writeFileSync(ps, '#!/bin/sh\nexit "$PS_STATUS"\n', { mode: 0o755 });
    fs.writeFileSync(path.join(root, 'node'), '#!/bin/sh\necho fallback\nexit "$FALLBACK_STATUS"\n', { mode: 0o755 });
    const original = fs.readFileSync(new URL('../../../scripts/storage/windows-gate.sh', import.meta.url), 'utf8');
    const gate = path.join(root, 'gate.sh');
    fs.writeFileSync(gate, original.replace('/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe', ps).replace('grep -qi microsoft /proc/sys/kernel/osrelease', 'true'));
    for (const [psStatus, configured, fallbackStatus, expectedStatus, invoked] of [
      [0, true, 75, 0, false], [75, true, 0, 75, false], [1, false, 0, 1, false],
      [1, true, 0, 0, true], [1, true, 75, 75, true],
    ]) {
      const result = spawnSync('bash', ['-c', 'source "$1"; storage_windows_gate', 'test', gate], {
        encoding: 'utf8', env: { ...process.env, PATH: `${root}:${process.env.PATH}`, PS_STATUS: String(psStatus), FALLBACK_STATUS: String(fallbackStatus), SSOO_WINDOWS_STORAGE_DIR: configured ? directory : '' },
      });
      assert.equal(result.status, expectedStatus, result.stderr);
      assert.equal(result.stdout.includes('fallback'), invoked);
    }
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
