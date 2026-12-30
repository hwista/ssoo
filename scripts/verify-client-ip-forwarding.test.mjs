// #3: 웹 프록시가 클라이언트 주소를 서버로 전달하고, 서버가 내부망 프록시의 전달 값만 신뢰하는지 확인한다.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const root = process.cwd();
function load(file, imports) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { Request, Response, Headers, URL, AbortController })((name) => {
    if (Object.hasOwn(imports, name)) return imports[name];
    throw new Error(`Unexpected import: ${name}`);
  }, module, module.exports);
  return module.exports;
}

const shared = load('packages/web-auth/src/server-api-proxy.ts', { './session-cookie-retry': {} });
const helpers = shared.createServerApiProxyHelpers({ resolveServerApiBaseUrl: () => 'http://dummy.invalid/api' });

test('forwards the client address even when no other header is forwarded', () => {
  const request = new Request('http://web.invalid/api/auth/login', { method: 'POST', headers: { 'x-forwarded-for': '10.20.30.40' } });
  const withDefaults = new Headers(helpers.createServerApiProxyInit(request).headers);
  const withNone = new Headers(helpers.createServerApiProxyInit(request, {}, []).headers);
  assert.equal(withDefaults.get('x-forwarded-for'), '10.20.30.40');
  assert.equal(withNone.get('x-forwarded-for'), '10.20.30.40');
});

test('keeps an explicitly set value and omits the header when the request has none', () => {
  const request = new Request('http://web.invalid/api/x', { headers: { 'x-forwarded-for': '10.20.30.40' } });
  assert.equal(new Headers(helpers.createServerApiProxyInit(request, { headers: { 'x-forwarded-for': '1.1.1.1' } }).headers).get('x-forwarded-for'), '1.1.1.1');
  assert.equal(new Headers(helpers.createServerApiProxyInit(new Request('http://web.invalid/api/x')).headers).has('x-forwarded-for'), false);
});

test('server trusts forwarded addresses only from internal proxies', () => {
  const main = fs.readFileSync(path.join(root, 'apps/server/src/main.ts'), 'utf8');
  assert.match(main, /app\.set\('trust proxy', 'loopback, linklocal, uniquelocal'\)/);
});
