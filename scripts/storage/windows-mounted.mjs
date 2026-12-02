import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function assertWindowsMount(mountinfo) {
  const decode = (value) => value.replace(/\\([0-7]{3})/g, (_, octal) => String.fromCharCode(parseInt(octal, 8)));
  const matches = mountinfo.split('\n').filter(Boolean).map((line) => {
    const [left, right = ''] = line.split(' - ');
    return { left: left.split(' ').map(decode), right: right.split(' ').map(decode) };
  }).filter(({ left }) => left[4] === '/mnt/c');
  const mount = matches[0];
  if (matches.length !== 1 || mount.left[3] !== '/' || mount.right[0] !== '9p'
    || mount.right[1] !== 'C:\\' || !mount.right[2]?.includes('aname=drvfs;path=C:\\;')) {
    throw new Error('Cannot verify /mnt/c as the actual Windows C: drive');
  }
}

export function assertMountedWindowsGate(directory, io = fs) {
  assertWindowsMount(io.readFileSync('/proc/self/mountinfo', 'utf8'));
  if (!directory || !/^\/mnt\/c\/Users\/[^/]+\/AppData\/Local\/SSOO\/Storage$/.test(directory)
    || io.realpathSync(directory) !== directory) throw new Error('Invalid installed Windows storage directory');
  for (const file of ['config.json', 'maintain.ps1']) {
    if (!io.lstatSync(path.join(directory, file)).isFile()) throw new Error('Windows maintenance installation is missing');
  }
  JSON.parse(io.readFileSync(path.join(directory, 'config.json'), 'utf8').replace(/^\uFEFF/, ''));
  try {
    io.lstatSync(path.join(directory, 'maintenance.json'));
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  throw new Error('SSOO Windows storage maintenance is active or requires recovery');
}

export function mountedWindowsFreeBytes(directory, io = fs) {
  assertMountedWindowsGate(directory, io);
  const stats = io.statfsSync('/mnt/c', { bigint: true });
  if (stats.bsize <= 0n || stats.bavail < 0n) throw new Error('Invalid actual Windows C: capacity');
  return stats.bsize * stats.bavail;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    assertMountedWindowsGate(process.env.SSOO_WINDOWS_STORAGE_DIR);
    console.error('[storage] Windows interop unavailable; verified installed maintenance marker through C: mount');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 75;
  }
}
