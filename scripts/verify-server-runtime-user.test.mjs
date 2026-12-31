// 결함 대장 #13: 서버 프로세스는 root가 아닌 node 사용자로 실행한다.
// 엔트리포인트가 root로 시작해 볼륨 소유권과 Git 자격 증명 사본만 준비하고 setpriv로 권한을 내리는 구조를 고정한다.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const entrypoint = fs.readFileSync(path.join(repoRoot, 'docker/node-tls-ca-entrypoint.sh'), 'utf8');
const dockerfile = fs.readFileSync(path.join(repoRoot, 'apps/server/Dockerfile'), 'utf8');

test('the entrypoint drops to the node user before running the server command', () => {
  const lastExecs = entrypoint.trimEnd().split('\n').filter((line) => /^\s*exec /u.test(line));
  assert.deepEqual(lastExecs.map((line) => line.trim()), [
    'exec setpriv --reuid="$RUNTIME_USER" --regid="$RUNTIME_USER" --init-groups "$@"',
    'exec "$@"',
  ]);
  assert.match(entrypoint, /^RUNTIME_USER=node$/mu);
  assert.match(entrypoint, /if \[ "\$\(id -u\)" = "0" \]; then\n\s+export HOME=\/home\/node\n\s+exec setpriv/u);
});

test('the entrypoint hands every server write path to the node user', () => {
  for (const marker of [
    '${DMS_MARKDOWN_ROOT:-/var/lib/ssoo/documents}',
    '${DMS_INGEST_QUEUE_PATH:-/var/lib/ssoo/document-ingest}',
    '${DMS_STORAGE_LOCAL_BASE_PATH:-/var/lib/ssoo/document-storage/local}',
    '${LOCAL_EMBEDDING_CACHE_DIR:-/var/lib/ssoo/models}',
    '${SNS_IMAGE_STORAGE_PATH:-/app/apps/server/.runtime}',
    '/app/apps/web/dms/.dms-collaboration-state.json',
  ]) {
    assert.ok(entrypoint.includes(marker), `entrypoint must own ${marker}`);
  }
  assert.ok(entrypoint.includes('find "$runtime_path" -xdev ! -user "$RUNTIME_USER" -exec chown'));
});

test('an unreadable Git credential secret is replaced by a node-owned copy', () => {
  assert.ok(entrypoint.includes('install -m 600 -o "$RUNTIME_USER" -g "$RUNTIME_USER" /run/secrets/dms_git_http_credentials'));
  assert.ok(entrypoint.includes('export GIT_CONFIG_VALUE_0="!f() { cat ${DMS_GIT_CREDENTIAL_FILE}; }; f"'));
});

test('the server image prepares node-owned write paths and a system-level Git safe directory', () => {
  assert.match(dockerfile, /git config --system --add safe\.directory \/var\/lib\/ssoo\/documents/u);
  assert.doesNotMatch(dockerfile, /git config --global/u);
  const runnerStage = dockerfile.slice(dockerfile.indexOf('AS runner'));
  for (const writable of ['/var/lib/ssoo/documents', '/app/apps/server/.runtime', '/app/apps/web/dms']) {
    assert.match(runnerStage, new RegExp(`chown node:node[^\\n]*(?:\\\\\\n[^\\n]*)*${writable.replaceAll('/', '\\/').replaceAll('.', '\\.')}`, 'u'));
  }
  assert.doesNotMatch(runnerStage, /^USER /mu, 'the entrypoint must start as root to fix volume ownership');
});

test('the builder makes every copied file readable by the node user before the runner copy', () => {
  // 12-31 준운영 배포 실패: CI 작업 디렉토리(umask 077)에서 온 600 파일을 node 사용자가 읽지 못해 서버가 기동하지 못했다.
  const builderStage = dockerfile.slice(dockerfile.indexOf('AS builder'), dockerfile.indexOf('AS runner'));
  const lastRun = builderStage.trimEnd().split('\n').filter((line) => /^RUN /u.test(line)).at(-1);
  assert.equal(lastRun, 'RUN chmod -R a+rX /app');
  const runnerStage = dockerfile.slice(dockerfile.indexOf('AS runner'));
  assert.match(runnerStage, /^COPY --from=builder \/app \/app$/mu);
});

test('the staging backup can read the DMS runtime of a crash-looping server', () => {
  // 12-31: 파이프라인 254 배포가 재시작을 반복하는 253 서버에 docker exec를 시도하다 실패해 고장 난 서버를 배포로 교체할 수 없었다.
  const releaseJob = fs.readFileSync(path.join(repoRoot, 'scripts/ci/release-job.sh'), 'utf8');
  const backup = releaseJob.slice(releaseJob.indexOf('staging_backup() {'), releaseJob.indexOf('\n}\n', releaseJob.indexOf('staging_backup() {')));
  assert.doesNotMatch(backup, /docker exec "\$server_id"/u, 'staging backup must not require a running server');
  assert.equal(backup.match(/server_runtime_sh "\$server_id"/gu)?.length, 2);
  const helper = releaseJob.slice(releaseJob.indexOf('server_runtime_sh() {'), releaseJob.indexOf('staging_backup() {'));
  assert.ok(helper.includes("== 'true false'"), 'docker exec only for a running, non-restarting server');
  assert.ok(helper.includes('docker run --rm --network none --volumes-from "$server_id"'));
});

test('the server build leaves spec files out of dist and the image (defect register N12)', () => {
  const buildConfig = JSON.parse(fs.readFileSync(path.join(repoRoot, 'apps/server/tsconfig.build.json'), 'utf8'));
  assert.equal(buildConfig.extends, './tsconfig.json');
  assert.ok(buildConfig.exclude.includes('src/**/*.spec.ts'), 'nest build must not emit co-located specs');
  const nestCli = JSON.parse(fs.readFileSync(path.join(repoRoot, 'apps/server/nest-cli.json'), 'utf8'));
  assert.equal(nestCli.compilerOptions?.tsConfigPath ?? 'tsconfig.build.json', 'tsconfig.build.json', 'nest build must use the build config');
});
