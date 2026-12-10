import { createHash } from 'node:crypto';
import { deploymentContainer } from './deployment-container.mjs';

const webServices = ['admin', 'bms', 'pms', 'dms', 'sns'];
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const imageId = /^sha256:[a-f0-9]{64}$/;
const containerId = /^[a-f0-9]{64}$/;

function owner(container, project, service, root) {
  const labels = container.Config?.Labels;
  if (labels?.['com.docker.compose.project'] !== project
    || labels?.['com.docker.compose.service'] !== service
    || labels?.['com.docker.compose.project.working_dir'] !== root
    || labels?.['com.docker.compose.oneoff'] === 'True') throw new Error(`Release container ownership mismatch: ${service}`);
}

function fingerprint(container) {
  return digest({ image: container.Image, config: container.Config, hostConfig: container.HostConfig, mounts: container.Mounts });
}

// A Docker engine restart can re-report unset DNS lists as [] instead of null. Only that
// representation change is equivalent; every other field must still match exactly.
const unsetDnsKeys = ['Dns', 'DnsOptions', 'DnsSearch'];
function registeredFingerprintMatches(container, registered) {
  if (fingerprint(container) === registered) return true;
  return [null, []].some(empty => {
    const hostConfig = { ...container.HostConfig };
    for (const key of unsetDnsKeys) {
      if (!(key in hostConfig)) continue;
      const value = hostConfig[key];
      if (value !== null && !(Array.isArray(value) && value.length === 0)) continue;
      hostConfig[key] = empty;
    }
    return fingerprint({ ...container, HostConfig: hostConfig }) === registered;
  });
}

/** Called only after the deployment's readiness and recovery enrollment have succeeded. */
export function prepareLocalRelease({ receipt, config, engine, profile, root, containers, docker }) {
  if (receipt.schemaVersion !== 1 || receipt.status !== 'verified' || receipt.engine !== engine
    || receipt.project !== config.name || receipt.profile !== profile
    || !/^[a-z0-9][a-z0-9-]{0,79}$/.test(receipt.releaseId || '')) throw new Error('Invalid local release receipt');
  const services = ['server', 'db-init', ...webServices];
  if (Object.keys(receipt.services || {}).sort().join() !== [...services].sort().join()) throw new Error('Release receipt must cover all seven services');
  const currentImages = {}, previousImages = {}, rollbackContainers = [], aliases = [];
  for (const service of services) {
    const entry = receipt.services[service];
    if (!containerId.test(entry.current?.id) || !imageId.test(entry.current?.image)
      || !containerId.test(entry.previous?.id) || !imageId.test(entry.previous?.image)) throw new Error(`Invalid release identity: ${service}`);
    const current = deploymentContainer(containers, config.name, service, config.services[service]?.container_name);
    if (!current || current.Id !== entry.current.id || current.Image !== entry.current.image) throw new Error(`Current release identity mismatch: ${service}`);
    owner(current, config.name, service, root);
    const ready = service === 'db-init' ? current.State.Status === 'exited' && current.State.ExitCode === 0
      : current.State.Running && current.State.Health?.Status === 'healthy';
    if (!ready) throw new Error(`Current release is not healthy/completed: ${service}`);
    const previous = containers.find(c => c.Id === entry.previous.id);
    if (!previous || previous.Image !== entry.previous.image) throw new Error(`Previous release identity mismatch: ${service}`);
    owner(previous, config.name, service, root);
    currentImages[service] = current.Image;
    previousImages[service] = previous.Image;
    if (entry.previous.id === entry.current.id) {
      if (entry.rollback) throw new Error(`Unchanged service cannot be retired: ${service}`);
      continue;
    }
    if (previous.State.Running || previous.State.Status !== 'exited') throw new Error(`Previous service is not stopped: ${service}`);
    if (!entry.rollback) continue; // Stateful or explicitly retained old services remain outside automatic cleanup.
    if (!webServices.includes(service) || previous.Mounts.length || Object.keys(previous.Config.Volumes || {}).length
      || docker('diff', previous.Id).trim()) throw new Error(`Rollback container is not disposable: ${service}`);
    const expectedName = `${config.name}-${service}-before-${receipt.releaseId}`;
    if (entry.rollback.name !== expectedName || previous.Name !== `/${expectedName}`) throw new Error(`Rollback name mismatch: ${service}`);
    const tags = entry.rollback.tags || [];
    const buildTag = new RegExp(`^${config.name}-release-[a-z0-9-]+-${service}:latest$`);
    if (!Array.isArray(tags) || tags.some(tag => tag !== `${config.name}-${service}:before-${receipt.releaseId}` && !buildTag.test(tag))) throw new Error(`Unowned rollback tag: ${service}`);
    for (const tag of tags) {
      if (docker('image', 'ls', '--no-trunc', '--format', '{{.ID}}', tag).trim() !== previous.Image) throw new Error(`Rollback tag changed: ${service}`);
      aliases.push({ tag, image: previous.Image });
    }
    rollbackContainers.push({ id: previous.Id, image: previous.Image, name: expectedName,
      project: config.name, service, root, fingerprint: fingerprint(previous) });
  }
  return { currentImages, previousImages, rollbackContainers, aliases, receiptHash: digest(receipt) };
}

/** Only exact, explicitly registered, data-free web rollback containers may expire. */
export function cleanupLocalRollback(record, { docker, containers, protectedImages = new Set() }) {
  const removed = [];
  for (const registered of record.rollbackContainers || []) {
    if (!webServices.includes(registered.service) || !containerId.test(registered.id)
      || !imageId.test(registered.image) || !registered.name.startsWith(`${registered.project}-${registered.service}-before-`)) {
      throw new Error('Invalid registered rollback container');
    }
    const present = containers().find(c => c.Id === registered.id);
    if (!present) continue; // Safe retry after an interrupted removal.
    const current = JSON.parse(docker('inspect', registered.id))[0];
    owner(current, registered.project, registered.service, registered.root);
    if (current.Name !== `/${registered.name}` || current.Image !== registered.image
      || current.State.Running || current.State.Status !== 'exited' || current.State.Paused || current.State.Restarting
      || current.Mounts.length || Object.keys(current.Config.Volumes || {}).length
      || !registeredFingerprintMatches(current, registered.fingerprint) || docker('diff', current.Id).trim()) {
      throw new Error(`Rollback container changed; retained: ${registered.name}`);
    }
    docker('container', 'rm', current.Id); // No force and no volume removal.
    removed.push(current.Id);
  }
  const used = new Set(containers().map(c => c.Image));
  for (const { tag, image } of record.aliases || []) {
    if (!imageId.test(image) || !/^[a-z0-9][a-z0-9_-]*-(?:(admin|bms|pms|dms|sns):before-[a-z0-9-]+|release-[a-z0-9-]+-(admin|bms|pms|dms|sns):latest)$/.test(tag)) throw new Error('Invalid registered rollback tag');
    if (used.has(image) && !protectedImages.has(image)) continue;
    const found = docker('image', 'ls', '--no-trunc', '--format', '{{.ID}}', tag).trim();
    if (!found) continue;
    if (found !== image) throw new Error(`Rollback tag changed; retained: ${tag}`);
    docker('image', 'rm', tag);
  }
  return removed;
}
