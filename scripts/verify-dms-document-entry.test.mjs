import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import ts from 'typescript';

function loadSource(path, dependencies = {}) {
  const module = { exports: {} };
  const code = ts.transpileModule(readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    module, exports: module.exports, URL,
    require: (name) => { assert.ok(Object.hasOwn(dependencies, name), `Unexpected import: ${name}`); return dependencies[name]; },
  }, { filename: path });
  return module.exports;
}
const parser = loadSource('apps/web/dms/src/lib/utils/documentEntry.ts');
const routes = loadSource('apps/web/dms/src/lib/constants/routes.ts');
const policy = loadSource('packages/web-shell/src/route-policy.ts');
const nextResponse = { next: () => ({ action: 'next' }), rewrite: (url) => ({ action: 'rewrite', url: url.href }), redirect: (url) => ({ action: 'redirect', url: url.href }) };
const middleware = loadSource('apps/web/dms/src/middleware.ts', {
  'next/server': { NextResponse: nextResponse },
  '@ssoo/web-shell/route-policy': policy,
  '@/lib/utils/documentEntry': parser,
  '@/lib/constants/routes': routes,
});
const request = (path) => {const url = new URL(path, 'http://localhost:3493');url.clone = () => new URL(url.href);return {url:url.href,nextUrl:url};};

for (const [path, expected] of [
  ['/doc/common%2Fbuild.md', 'common/build.md'],
  ['/doc/common/build.md', 'common/build.md'],
  ['/doc/'+encodeURIComponent('한글/업무 문서 (1).md'), '한글/업무 문서 (1).md'],
  ['/doc/folder%2Fno-extension', 'folder/no-extension'],
]) test(`document entry decodes exactly once: ${path}`, () => assert.equal(parser.parseDmsDocumentEntryPath(path), expected));

test('literal percent encoded filename is not decoded twice', () => {
  assert.equal(parser.parseDmsDocumentEntryPath('/doc/a%252Fb.md'), 'a%2Fb.md');
});

for (const path of ['/doc/', '/doc/%', '/doc/%2Fetc%2Fpasswd', '/doc/a%2F..%2Fb.md', '/doc/a%2F.%2Fb.md', '/doc/a%2F%2Fb.md', '/doc/a%5Cb.md', '/doc/a%00.md', '/settings/operations/git']) {
  test(`reject malformed or non-document entry: ${path}`, () => assert.equal(parser.parseDmsDocumentEntryPath(path), null));
}
for (const name of ['new', 'new-doc', 'new-template', 'new-ai-summary']) {
  test(`creation entry remains a legacy root return: ${name}`, () => {
    for (const spelling of [name, '%6e'+name.slice(1)]) {
      assert.equal(parser.parseDmsDocumentEntryPath('/doc/'+spelling), null);
      const result = middleware.middleware(request('/doc/'+spelling));
      assert.equal(result.action, 'redirect');
      assert.equal(new URL(result.url).pathname, '/');
    }
  });
}
test('public document rewrite keeps query and origin without changing the document target', () => {
  const req = request('/doc/common%2Fbuild.md?highlight=%ED%94%84%EB%A1%9C%EC%A0%9D%ED%8A%B8');
  const original = req.nextUrl.href;
  const result = middleware.middleware(req);
  assert.equal(result.action, 'rewrite');
  assert.equal(new URL(result.url).pathname, '/');
  assert.equal(new URL(result.url).searchParams.get('highlight'), '프로젝트');
  assert.equal(new URL(result.url).origin, 'http://localhost:3493');
  assert.equal(req.nextUrl.href, original);
  assert.ok(middleware.config.matcher.includes('/doc/:path*'));
});
test('existing settings entry and unknown-route decisions are preserved', () => {
  assert.equal(middleware.middleware(request('/settings/operations/git')).action, 'next');
  const unknown = middleware.middleware(request('/unknown'));
  assert.equal(unknown.action, 'rewrite');
  assert.equal(new URL(unknown.url).pathname, '/not-found');
});
