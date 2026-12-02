#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { mountedWindowsFreeBytes } from './windows-mounted.mjs';
import { policy } from './retention.mjs';

const apps = ['admin', 'bms', 'pms', 'dms', 'sns'];
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

export function runtimeFingerprint(container) {
  const { Env, Cmd, Entrypoint, User, WorkingDir, Healthcheck } = container.Config;
  const { PortBindings, RestartPolicy, NetworkMode, Privileged, ReadonlyRootfs, CapAdd, CapDrop, SecurityOpt, ExtraHosts } = container.HostConfig;
  return digest({ image: container.Image, Env: [...Env].sort(), Cmd, Entrypoint, User, WorkingDir, Healthcheck,
    PortBindings, RestartPolicy, NetworkMode, Privileged, ReadonlyRootfs, CapAdd, CapDrop, SecurityOpt, ExtraHosts,
    mounts: container.Mounts.map(({ Type, Source, Destination, RW, Propagation }) => ({ Type, Source, Destination, RW, Propagation }))
      .sort((a, b) => a.Destination.localeCompare(b.Destination)) });
}

export function isRecoverableMountFailure(container) {
  const state = container.State;
  return state.Status === 'exited' && !state.Running && !state.Paused && !state.Restarting && !state.OOMKilled
    && state.ExitCode === 127
    && /(?:error mounting|failed to fulfil mount request)/i.test(state.Error)
    && state.Error.includes('/run/desktop/mnt/host/wsl/docker-desktop-bind-mounts/')
    && /no such file or directory/i.test(state.Error);
}

export function assertEnrollmentMounts(config, current) {
  const expected = config.services.server.volumes.map(volume => ({
    type: volume.type, source: volume.type === 'volume' ? config.volumes[volume.source].name : volume.source,
    target: volume.target, writable: !volume.read_only,
  }));
  for (const secret of config.services.server.secrets) {
    const target = secret.target || secret.source;
    expected.push({ type: 'bind', source: config.secrets[secret.source].file,
      target: target.startsWith('/') ? target : `/run/secrets/${target}`, writable: false });
  }
  if (current.Mounts.length !== expected.length || expected.some(mount => !current.Mounts.some(actual =>
    actual.Type === mount.type && (actual.Type === 'volume' ? actual.Name : actual.Source) === mount.source
    && actual.Destination === mount.target && actual.RW === mount.writable))) throw new Error('Compose mounts differ from running server');
}

// The caller holds the shared deployment lock. Persist the attempt BEFORE any
// mutation, including docker start, so interruption cannot create a restart loop.
export async function recoverServer({ baseline, attempt, current, engine, composeHash, inspect, prerequisites, saveAttempt, start, recreate, verify }) {
  if (!baseline || baseline.engine !== engine || baseline.composeHash !== composeHash
    || baseline.fingerprint !== runtimeFingerprint(current)) throw new Error('Enrollment differs from current engine, image or configuration; explicit re-enrollment required');
  if (current.State.Running) {
    const checks = await verify();
    // Only verified recovery closes the failure episode, including after an operator repair.
    if (attempt) saveAttempt(null);
    return { status: 'ready', checks };
  }
  if (!isRecoverableMountFailure(current)) return { status: 'stopped-not-recoverable', reason: 'Manual stop or failure outside the approved mount error; no start/recreate performed' };
  if (attempt) throw new Error('Recovery already attempted; operator inspection required');
  await prerequisites();
  // Recheck identity/state immediately before mutation, in case of external changes.
  const fresh = inspect();
  if (fresh.Id !== current.Id || runtimeFingerprint(fresh) !== baseline.fingerprint || !isRecoverableMountFailure(fresh)) throw new Error('Server changed during recovery checks');
  saveAttempt({ at: new Date().toISOString(), containerId: current.Id, image: current.Image });
  try { start(current.Id); } catch {
    const failed = inspect();
    if (failed.Id !== current.Id || runtimeFingerprint(failed) !== baseline.fingerprint || !isRecoverableMountFailure(failed)) throw new Error('Start failed outside the approved mount error; no recreation performed');
    await prerequisites();
    const beforeRecreate = inspect();
    if (beforeRecreate.Id !== current.Id || runtimeFingerprint(beforeRecreate) !== baseline.fingerprint || !isRecoverableMountFailure(beforeRecreate)) throw new Error('Server changed before recreation');
    recreate(current.Image);
  }
  const restored = inspect();
  if (!restored.State.Running || runtimeFingerprint(restored) !== baseline.fingerprint) throw new Error('Recovered server runtime differs from enrollment');
  const checks = await verify();
  saveAttempt(null);
  return { status: 'recovered', containerId: restored.Id, image: restored.Image, checks };
}

export async function main(mode = process.argv[2]) {
  if (!['enroll', 'check'].includes(mode)) throw new Error('Usage: runtime-recovery.sh enroll|check');
  process.umask(0o077);
  const root = path.resolve(import.meta.dirname, '../..');
  const stateDir = path.join(os.homedir(), '.local/state/ssoo/runtime', digest(root).slice(0, 16));
  fs.mkdirSync(stateDir, { recursive: true, mode: 0o700 });
  const report = { at: new Date().toISOString(), mode, status: 'checking' };
  const write = (name, value) => {
    const file = path.join(stateDir, name);
    const descriptor = fs.openSync(`${file}.tmp`, 'w', 0o600);
    try { fs.writeFileSync(descriptor, JSON.stringify(value, null, 2)); fs.fsyncSync(descriptor); }
    finally { fs.closeSync(descriptor); }
    fs.renameSync(`${file}.tmp`, file);
    const directory = fs.openSync(stateDir, 'r');
    try { fs.fsyncSync(directory); } finally { fs.closeSync(directory); }
  };
  const read = name => {
    try { return JSON.parse(fs.readFileSync(path.join(stateDir, name), 'utf8')); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
  };
  // Never inherit a remote Docker context, DOCKER_HOST, or TLS client settings.
  const docker = (...args) => {
    const env = { ...process.env };
    for (const key of ['DOCKER_HOST', 'DOCKER_CONTEXT', 'DOCKER_TLS_VERIFY', 'DOCKER_CERT_PATH']) delete env[key];
    const result = spawnSync('docker', ['--host', 'unix:///var/run/docker.sock', ...args], {
      cwd: root, env, encoding: 'utf8', timeout: args.includes('up') ? 150_000 : ['run', 'start'].includes(args[0]) ? 60_000 : 15_000, maxBuffer: 16 * 1024 * 1024,
    });
    // Compose errors can contain expanded configuration; keep secrets out of reports.
    if (result.error || result.status !== 0) throw new Error(`Docker ${args[0]} failed (exit ${result.status ?? 'timeout'})`);
    return result.stdout.trim();
  };
  const compose = ['compose', '-f', 'compose.yaml', '-f', 'compose.local.yaml'];
  const inspect = () => JSON.parse(docker('inspect', 'ssoo-server'))[0];
  const verify = async () => {
    const checks = [];
    for (const [name, url] of [['platform', 'http://127.0.0.1:4000/api/health/readiness'],
      ...apps.map((app, i) => [app, `http://127.0.0.1:${3000 + i}/api/health`])]) {
      const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
      const body = await response.json();
      if (!response.ok || body.success !== true || body.data?.status !== 'ready') throw new Error(`${name} readiness failed (${response.status})`);
      if (name === 'platform' && (body.data.database !== 'ready' || body.data.dms !== 'ready'
        || body.data.services?.length !== 5 || apps.some(app => body.data.services.filter(s => s.app === app && s.status === 'ready').length !== 1))) throw new Error('Incomplete platform readiness');
      if (name !== 'platform' && body.data.service !== name) throw new Error(`${name} web identity mismatch`);
      checks.push(name);
    }
    return checks;
  };
  try {
    if (fs.existsSync(path.join(stateDir, 'paused'))) {
      if (mode === 'enroll') throw new Error('Unpause runtime checks before enrollment');
      report.status = 'paused'; return;
    }
    const free = mountedWindowsFreeBytes(process.env.SSOO_WINDOWS_STORAGE_DIR);
    report.windowsFreeBytes = String(free);
    if (free < BigInt(policy.minimumFreeGiB) * 1024n ** 3n) throw new Error('C: below minimum space; cleanup required before recovery');
    let info;
    try { info = JSON.parse(docker('info', '--format', '{{json .}}')); }
    catch { report.status = 'docker-unavailable'; if (mode === 'enroll') throw new Error('Docker must be running to enroll'); return; }
    if (!info.ID || !/Docker Desktop/i.test(info.OperatingSystem)) throw new Error('Only local Docker Desktop is supported');
    const config = JSON.parse(docker(...compose, 'config', '--format', 'json'));
    if (config.name !== 'ssoo' || config.services.server.environment.DMS_INSTANCE_ENV !== 'dev') throw new Error('Only the existing ssoo/dev project is eligible');
    const composeHash = digest(config);
    const current = inspect();
    if (current.Config.Labels?.['com.docker.compose.project'] !== 'ssoo'
      || current.Config.Labels?.['com.docker.compose.service'] !== 'server'
      || current.Config.Labels?.['com.docker.compose.project.working_dir'] !== root) throw new Error('Server ownership mismatch');
    const prerequisites = () => {
      if (mountedWindowsFreeBytes(process.env.SSOO_WINDOWS_STORAGE_DIR) < BigInt(policy.minimumFreeGiB) * 1024n ** 3n) throw new Error('C: below minimum space');
      for (const mount of current.Mounts.filter(m => m.Type === 'bind')) {
        const stat = fs.statSync(mount.Source);
        if (!stat.isFile() && !stat.isDirectory()) throw new Error('Bind source is not a regular file/directory');
        fs.accessSync(mount.Source, fs.constants.R_OK);
      }
      const disk = docker('run', '--rm', '--network', 'none', '--pull', 'never', '--entrypoint', 'df', current.Image, '-Pk', '/');
      const freeKiB = Number(disk.split('\n')[1]?.trim().split(/\s+/)[3]);
      if (!Number.isFinite(freeKiB) || freeKiB < policy.minimumFreeGiB * 1024 ** 2) throw new Error('Docker disk below minimum space');
    };
    if (mode === 'enroll') {
      if (!current.State.Running || current.State.Health?.Status !== 'healthy') throw new Error('Only a healthy running server can be enrolled');
      const image = config.services.server.image || 'ssoo-server';
      if (JSON.parse(docker('image', 'inspect', image))[0].Id !== current.Image) throw new Error('Compose image differs from running server');
      for (const [key, value] of Object.entries(config.services.server.environment)) {
        if (!current.Config.Env.includes(`${key}=${value}`)) throw new Error('Compose environment differs from running server');
      }
      assertEnrollmentMounts(config, current);
      prerequisites();
      report.checks = await verify();
      write('baseline.json', { at: report.at, engine: info.ID, composeHash, fingerprint: runtimeFingerprint(current), image: current.Image });
      write('attempt.json', null);
      report.status = 'enrolled';
      return;
    }
    const baseline = read('baseline.json');
    const verifyStarted = async () => {
      const deadline = Date.now() + 120_000;
      while (true) {
        try { return await verify(); } catch (error) {
          if (Date.now() >= deadline) throw error;
          await new Promise(resolve => setTimeout(resolve, 2000));
        }
      }
    };
    Object.assign(report, await recoverServer({ baseline, attempt: read('attempt.json'), current, engine: info.ID, composeHash,
      inspect, prerequisites, saveAttempt: value => write('attempt.json', value),
      start: id => docker('start', id),
      recreate: image => {
        if (!/^sha256:[a-f0-9]{64}$/.test(image)) throw new Error('Invalid pinned image');
        const override = path.join(stateDir, 'recovery-compose.json');
        fs.writeFileSync(override, JSON.stringify({ services: { server: { image, pull_policy: 'never' } } }), { mode: 0o600 });
        try { docker(...compose, '-f', override, 'up', '-d', '--no-build', '--pull', 'never', '--no-deps', '--force-recreate', '--wait', '--wait-timeout', '120', 'server'); }
        finally { fs.unlinkSync(override); }
      }, verify: current.State.Running ? verify : verifyStarted,
    }));
    if (report.status === 'stopped-not-recoverable') throw new Error('Server is stopped outside automatic recovery scope; no mutation performed');
  } catch (error) {
    report.status = 'attention-required';
    report.error = error.message;
    process.exitCode = 1;
  } finally {
    report.finishedAt = new Date().toISOString();
    write('latest-report.json', report);
    // Sticky until healthy/enrolled; scheduling success never hides a prior failure.
    if (report.status === 'attention-required') write('alert.json', report);
    else if (['ready', 'recovered', 'enrolled'].includes(report.status)) write('alert.json', null);
    console.log(JSON.stringify({ ...report, stateDir }));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
