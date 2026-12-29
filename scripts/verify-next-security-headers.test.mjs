// CORE-SEC-03: 5개 웹앱의 Next 설정이 경로별로 실제 내보내는 보안 헤더를 Next 경로 매칭 규칙으로 계산해 검사한다.
// Next 설정 헤더는 route 응답의 같은 키를 덮어쓰므로, 서버가 정한 CSP를 전달해야 하는 경로에서는 공용 CSP가 없어야 한다.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const requireFromDms = createRequire(path.join(root, 'apps/web/dms/package.json'));
// next build가 routes-manifest.json의 headers[].regex를 만들 때 쓰는 함수다.
const { buildCustomRoute } = requireFromDms('next/dist/lib/build-custom-route');
const { createSsooSecurityHeaders } = requireFromDms(path.join(root, 'packages/web-shell/next-security-headers.cjs'));

const APP_CONFIGS = {
  admin: 'apps/web/admin/next.config.mjs',
  bms: 'apps/web/bms/next.config.mjs',
  dms: 'apps/web/dms/next.config.js',
  pms: 'apps/web/pms/next.config.mjs',
  sns: 'apps/web/sns/next.config.mjs',
};
const ATTACHMENT_PATH = '/api/file/serve-attachment';
const ENFORCED_CSP = "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'";

async function loadHeaders(app) {
  const module = await import(pathToFileURL(path.join(root, APP_CONFIGS[app])).href);
  const config = module.default ?? module;
  return config.headers();
}

// Next는 일치하는 모든 항목을 차례로 적용하고 같은 키는 뒤 항목이 이긴다.
function effectiveHeaders(entries, pathname) {
  const result = new Map();
  for (const entry of entries) {
    const { regex } = buildCustomRoute('header', entry);
    if (!new RegExp(regex).test(pathname)) continue;
    for (const header of entry.headers) result.set(header.key.toLowerCase(), header.value);
  }
  return result;
}

for (const app of Object.keys(APP_CONFIGS)) {
  test(`${app}: 화면과 API 경로에 공용 보안 헤더가 모두 붙는다`, async () => {
    const entries = await loadHeaders(app);
    for (const pathname of ['/', '/doc/a', '/api/auth/session', '/api/file/raw']) {
      const headers = effectiveHeaders(entries, pathname);
      assert.equal(headers.get('content-security-policy'), ENFORCED_CSP, `${pathname} CSP`);
      assert.equal(headers.get('x-frame-options'), 'DENY', `${pathname} X-Frame-Options`);
      assert.equal(headers.get('x-content-type-options'), 'nosniff', `${pathname} nosniff`);
      assert.ok(headers.has('content-security-policy-report-only'), `${pathname} CSP report-only`);
    }
  });
}

test('dms: 첨부 경로는 공용 CSP를 빼서 서버의 파일별 CSP를 전달하고 나머지 헤더는 유지한다', async () => {
  const headers = effectiveHeaders(await loadHeaders('dms'), ATTACHMENT_PATH);
  assert.equal(headers.has('content-security-policy'), false);
  assert.equal(headers.get('x-frame-options'), 'DENY');
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
});

test('dms: 첨부 경로 제외는 정확히 일치하는 경로에만 적용된다', async () => {
  const entries = await loadHeaders('dms');
  for (const pathname of [`${ATTACHMENT_PATH}x`, `${ATTACHMENT_PATH}/x`, '/doc/api/file/serve-attachment']) {
    assert.equal(effectiveHeaders(entries, pathname).get('content-security-policy'), ENFORCED_CSP, pathname);
  }
});

for (const app of ['admin', 'bms', 'pms', 'sns']) {
  test(`${app}: 서버 CSP 전달 경로를 쓰지 않아 같은 경로에도 공용 CSP가 붙는다`, async () => {
    const headers = effectiveHeaders(await loadHeaders(app), ATTACHMENT_PATH);
    assert.equal(headers.get('content-security-policy'), ENFORCED_CSP);
  });
}

test('서버 CSP 전달 경로가 여러 개여도 각각만 제외한다', () => {
  const entries = createSsooSecurityHeaders({ upstreamCspPaths: ['/api/a', '/api/b.c'] });
  assert.equal(effectiveHeaders(entries, '/api/a').has('content-security-policy'), false);
  assert.equal(effectiveHeaders(entries, '/api/b.c').has('content-security-policy'), false);
  assert.equal(effectiveHeaders(entries, '/api/bxc').get('content-security-policy'), ENFORCED_CSP);
  assert.equal(effectiveHeaders(entries, '/').get('content-security-policy'), ENFORCED_CSP);
});
