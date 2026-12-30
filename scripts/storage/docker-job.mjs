#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { policy } from './retention.mjs';
import { mountedWindowsFreeBytes } from './windows-mounted.mjs';
import { deploymentContainer } from './deployment-container.mjs';
import { prepareLocalRelease, cleanupLocalRollback } from './local-release.mjs';

const [profile, operation, ...extra] = process.argv.slice(2);
if (!['local', 'local-test', 'production'].includes(profile) || !['build', 'up', 'cleanup', 'status', 'record-release'].includes(operation)) {
  throw new Error('Usage: docker-job.sh local|local-test|production build|up|cleanup|status|record-release [compose arguments or receipt.json]');
}
process.umask(0o077);
function run(command, args, inherit = false) {
  const result = spawnSync(command, args, { encoding: 'utf8', stdio: inherit ? 'inherit' : 'pipe', timeout: 7200_000, maxBuffer: 16 * 1024 * 1024 });
  if (result.error || result.status !== 0) throw new Error(`${command} ${args.slice(0, 2).join(' ')} failed (${result.status}): ${result.error?.message || result.stderr || ''}`);
  return (result.stdout || '').trim();
}
const docker = (...args) => run('docker', args);
const compose = ['compose', ...(profile === 'production' ? ['--env-file', '.env.production'] : []), '-f', 'compose.yaml',
  '-f', profile === 'production' ? 'compose.production.yaml' : 'compose.local.yaml',
  ...(profile === 'local-test' ? ['-f', 'compose.local-test.yaml'] : [])];
const hash = (value) => createHash('sha256').update(value).digest('hex');
const engine = docker('info', '--format', '{{.ID}}');
if (!engine) throw new Error('Docker engine identity unavailable');
const config = JSON.parse(docker(...compose, 'config', '--format', 'json'));
if (!/^[a-z0-9][a-z0-9_-]*$/.test(config.name)) throw new Error('Invalid Compose project');
const scope = hash(`${engine}:${config.name}:${profile}`).slice(0, 16);
const stateDir = path.join(process.env.SSOO_STORAGE_STATE_DIR || path.join(os.homedir(), '.local/state/ssoo/storage'), scope);
fs.mkdirSync(stateDir, { recursive: true });
const historyFile = path.join(stateDir, 'history.json');
let history = fs.existsSync(historyFile) ? JSON.parse(fs.readFileSync(historyFile, 'utf8')) : [];
const services = ['server', 'db-init', 'admin', 'bms', 'pms', 'dms', 'sns'];
const prefix = `ssoo-retained-${scope}-`;
function save() {
  fs.writeFileSync(`${historyFile}.tmp`, JSON.stringify(history, null, 2));
  fs.renameSync(`${historyFile}.tmp`, historyFile);
}
function containers() {
  const ids = docker('ps', '-aq').split('\n').filter(Boolean);
  return ids.length ? JSON.parse(docker('inspect', ...ids)) : [];
}
function remember(images, metadata = {}) {
  const id = hash(JSON.stringify(images)).slice(0, 24);
  const previous = history.find(r => r.id === id);
  for (const [service, image] of Object.entries(images)) docker('image', 'tag', image, `${prefix}${service}:${id}`);
  const merge = (key, identity) => [...new Map([...(previous?.[key] || []), ...(metadata[key] || [])].map(item => [item[identity], item])).values()];
  const record = { ...previous, ...metadata, id, images, checkedAt: new Date().toISOString(),
    rollbackContainers: merge('rollbackContainers', 'id'), aliases: merge('aliases', 'tag') };
  history = [record, ...history.filter(r => r.id !== id)];
  save();
  return id;
}
function currentImages(required) {
  const all = containers().filter((c) => c.Config.Labels?.['com.docker.compose.project'] === config.name);
  const images = {};
  for (const service of services) {
    const c = deploymentContainer(all, config.name, service, config.services[service]?.container_name);
    const healthy = service === 'db-init' ? c?.State.Status === 'exited' && c.State.ExitCode === 0 : c?.State.Running && c.State.Health?.Status === 'healthy';
    if (!healthy) {
      if (required) throw new Error(`Deployment not verified: ${service} is not healthy/completed`);
      return null;
    }
    images[service] = c.Image;
  }
  return images;
}
function snapshot(required) {
  const images = currentImages(required);
  if (!images) return false;
  remember(images);
  return true;
}
function cleanup(allowRollbackRemoval) {
  // Remote production hosts keep previous releases for rollback; local development PCs fix forward.
  const previousReleases = profile === 'production' ? policy.previousSuccessfulReleases : policy.localPreviousSuccessfulReleases;
  const retained = history.slice(0, previousReleases + 1);
  const retainedImages = new Set(retained.flatMap((r) => Object.values(r.images)));
  const retired = history.slice(retained.length);
  if (retired.some(record => record.rollbackContainers?.length)) {
    if (!allowRollbackRemoval) throw new Error('Unverified current runtime; rollback cleanup deferred');
    if (hash(JSON.stringify(currentImages(true))).slice(0, 24) !== retained[0]?.id) throw new Error('Current deployment changed; rollback cleanup deferred');
  }
  for (const record of retired) {
    if (!/^[a-f0-9]{24}$/.test(record.id)) throw new Error('Invalid local history identity');
    // Persist evidence before any removal; retry checks exact IDs and tolerates already removed artifacts.
    fs.mkdirSync(path.join(stateDir, 'retired'), { recursive: true });
    const archive = path.join(stateDir, 'retired', `${record.id}.json`);
    if (!fs.existsSync(archive)) fs.writeFileSync(archive, JSON.stringify(record, null, 2));
    if (record.rollbackContainers?.length && !allowRollbackRemoval) throw new Error('Unverified current runtime; rollback cleanup deferred');
    cleanupLocalRollback(record, { docker, containers, protectedImages: retainedImages });
  }
  const used = new Set(containers().map((c) => c.Image));
  for (const record of history.slice(retained.length)) {
    if (!/^[a-f0-9]{24}$/.test(record.id)) throw new Error('Invalid local history identity');
    for (const [service, image] of Object.entries(record.images)) {
      // Releases recorded before the BMS identity migration retain their original tag names.
      if (!services.includes(service) && service !== 'crm') throw new Error('Invalid local history service');
      if (used.has(image) && !retainedImages.has(image)) continue;
      const ref = `${prefix}${service}:${record.id}`;
      const found = docker('image', 'ls', '--no-trunc', '--format', '{{.ID}}', ref);
      if (!found) continue;
      if (found !== image) throw new Error(`Retained image tag changed: ${ref}`);
      // No force: a concurrent container reference prevents image deletion.
      docker('image', 'rm', ref);
    }
  }
  // Keep audit history for protected old container references; it is retried on the next cleanup.
  history = [...retained, ...history.slice(retained.length).filter((r) => Object.values(r.images).some((id) => used.has(id) && !retainedImages.has(id)))];
  save();
  run('bash', ['-c', 'source scripts/storage/cache.sh; storage_cache_cleanup'], true);
}
// Local fix-forward keeps no previous images, so data protection relies on a dump taken before db-init can change the DB.
// Production releases back up inside the CI release job instead. Backups are never deleted automatically.
function backupLocalDatabase() {
  const service = config.services.postgres;
  const db = service?.environment?.POSTGRES_DB;
  const user = service?.environment?.POSTGRES_USER;
  const running = containers().find((c) => c.Config.Labels?.['com.docker.compose.project'] === config.name
    && c.Config.Labels?.['com.docker.compose.service'] === 'postgres' && c.State.Running);
  if (!service || !running) return { status: 'skipped-no-running-database' };
  if (!db || !user) throw new Error('Local database backup requires POSTGRES_DB and POSTGRES_USER');
  const dir = process.env.SSOO_DB_BACKUP_DIR || path.join(stateDir, 'db-backups');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${db}-${new Date().toISOString().replace(/[:.]/g, '-')}.dump`);
  const fd = fs.openSync(file, 'wx', 0o600);
  let dump;
  try {
    dump = spawnSync('docker', ['exec', running.Id, 'pg_dump', '-U', user, '-d', db, '-Fc'], { stdio: ['ignore', fd, 'pipe'], timeout: 1800_000 });
  } finally { fs.closeSync(fd); }
  if (dump.error || dump.status !== 0) throw new Error(`Local database backup failed (${dump.status}): ${dump.error?.message || dump.stderr?.toString() || ''}`);
  const bytes = fs.statSync(file).size;
  // A custom-format archive that pg_restore cannot list is not a usable backup.
  const listing = spawnSync('docker', ['exec', '-i', running.Id, 'pg_restore', '--list'], { input: fs.readFileSync(file), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 600_000 });
  if (!bytes || listing.error || listing.status !== 0 || !listing.stdout.trim()) throw new Error(`Local database backup is not restorable: ${file}`);
  return { status: 'passed', file, bytes, sha256: hash(fs.readFileSync(file)) };
}
function capacity() {
  const probe = docker('image', 'ls', '--format', '{{.Repository}}:{{.Tag}}', config.services.server.image || `${config.name}-server`).split('\n')[0] || 'node:22';
  const output = docker('run', '--rm', '--network', 'none', '--entrypoint', 'df', probe, '-Pk', '/');
  const freeKiB = Number(output.split('\n')[1]?.trim().split(/\s+/)[3]);
  if (!Number.isFinite(freeKiB) || freeKiB < policy.minimumFreeGiB * 1024 ** 2) throw new Error('Insufficient Docker disk space after cleanup');
  const powershell = '/mnt/c/Windows/System32/WindowsPowerShell/v1.0/powershell.exe';
  if (fs.existsSync(powershell)) {
    let free;
    try {
      free = Number(run(powershell, ['-NoProfile', '-NonInteractive', '-Command', '(Get-PSDrive C).Free']));
    } catch (error) {
      if (!process.env.SSOO_WINDOWS_STORAGE_DIR) throw error;
      free = Number(mountedWindowsFreeBytes(process.env.SSOO_WINDOWS_STORAGE_DIR));
      console.warn(`[storage] Windows interop unavailable; actual C: mount reports ${free} free bytes`);
    }
    if (!Number.isSafeInteger(free) || free < policy.minimumFreeGiB * 1024 ** 3) throw new Error('Insufficient actual C: space; run Windows storage maintenance');
  }
}
const report = { startedAt: new Date().toISOString(), profile, operation, scope, deployment: 'not-run', status: 'running' };
let failure;
try {
  report.before = docker('system', 'df');
  if (operation === 'record-release') {
    if (extra.length !== 1) throw new Error('record-release requires exactly one verified receipt.json');
    const receipt = JSON.parse(fs.readFileSync(extra[0], 'utf8'));
    const prepared = prepareLocalRelease({ receipt, config, engine, profile, root: process.cwd(), containers: containers(), docker });
    report.previousRelease = remember(prepared.previousImages, {
      rollbackContainers: prepared.rollbackContainers, aliases: prepared.aliases, receiptHash: prepared.receiptHash,
    });
    report.currentRelease = remember(prepared.currentImages, { receiptHash: prepared.receiptHash });
    report.deployment = 'verified';
    // Registration is non-destructive. The existing managed cleanup owns expiry after this commit point.
  } else if (operation !== 'status') {
    let verified = snapshot(false);
    cleanup(verified);
    capacity();
    if (operation === 'build') run('docker', [...compose, 'build', ...extra], true);
    if (operation === 'up') {
      if (profile !== 'production') report.databaseBackup = backupLocalDatabase();
      run('docker', [...compose, 'up', '-d', ...(extra.includes('--no-build') ? [] : ['--build']), '--wait', '--wait-timeout', '300', ...extra], true);
      verified = snapshot(true);
      report.deployment = 'verified';
    }
    cleanup(verified);
    capacity();
  }
  report.status = 'passed';
} catch (error) {
  failure = error;
  report.status = 'failed';
  report.error = error.message;
} finally {
  try { report.after = docker('system', 'df'); } catch (error) { report.measurementError = error.message; }
  report.finishedAt = new Date().toISOString();
  fs.writeFileSync(path.join(stateDir, 'latest-report.json'), JSON.stringify(report, null, 2));
  console.log(`[storage] ${report.status}; report=${path.join(stateDir, 'latest-report.json')}`);
}
if (failure) { console.error(failure.message); process.exitCode = 1; }
