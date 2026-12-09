import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';
const root = process.cwd();
function load(file, imports, fetch) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, { Request, Response, Headers, URL, AbortController, fetch })((name) => {
    if (Object.hasOwn(imports, name)) return imports[name];
    throw new Error(`Unexpected import: ${name}`);
  }, module, module.exports);
  return module.exports;
}
const prefix = 'apps/web/bms/src/app/api/bms/business-plan/plans/[id]/import';
for (const suffix of ['', '/validate', '/template']) for (const status of (suffix === '/template' ? [200, 403, 503] : [200, 201, 403, 503])) {
  test(`${suffix || 'import'} exact multipart/binary and upstream ${status}`, async () => {
    const calls = [];
    const binary = suffix === '/template' && status === 200;
    const expected = binary ? Buffer.from([0x50, 0x4b, 0, 255, 7]) : Buffer.from(JSON.stringify({ success: status === 200, message: '더미 응답' }));
    const mime = binary ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/json';
    const fetch = async (url, init) => {
      const request = new Request(url, init);
      calls.push({ url, request, body: Buffer.from(await request.arrayBuffer()), signal: init.signal });
      return new Response(expected, { status, headers: { 'Content-Type': mime, ...(binary ? { 'Content-Disposition': 'attachment; filename="business-plan-template.xlsx"' } : {}) } });
    };
    const shared = load('packages/web-auth/src/server-api-proxy.ts', { './session-cookie-retry': {} }, fetch);
    const helpers = shared.createServerApiProxyHelpers({ resolveServerApiBaseUrl: () => 'http://dummy.invalid/api', defaultHeaders: { 'X-SSOO-App': 'bms' } });
    const route = load(`${prefix}${suffix}/route.ts`, { '@/app/api/_shared/serverApiProxy': helpers }, fetch);
    const id = 'dummy /?'; const method = suffix === '/template' ? 'GET' : 'POST';
    const body = Buffer.from('--test-boundary\r\nContent-Disposition: form-data; name="file"; filename="계획.xlsx"\r\nContent-Type: application/octet-stream\r\n\r\nPK\u0000\u00ff\r\n--test-boundary--\r\n');
    const request = new Request('http://bms.invalid/import', { method, headers: { authorization: 'Bearer dummy-only', cookie: 'session=dummy-only', origin: 'http://bms.invalid', referer: 'http://bms.invalid/business-plan', ...(method === 'POST' ? { 'Content-Type': 'multipart/form-data; boundary=test-boundary' } : {}) }, ...(method === 'POST' ? { body } : {}) });
    const response = await route[method](request, { params: Promise.resolve({ id }) });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, `http://dummy.invalid/api/bms/business-plan/plans/${encodeURIComponent(id)}/import${suffix}`);
    assert.equal(calls[0].request.method, method); assert.equal(calls[0].signal, request.signal);
    for (const header of ['authorization', 'cookie', 'origin', 'referer']) assert.equal(calls[0].request.headers.get(header), request.headers.get(header));
    assert.equal(calls[0].request.headers.get('x-ssoo-app'), 'bms');
    if (method === 'POST') { assert.equal(calls[0].request.headers.get('content-type'), 'multipart/form-data; boundary=test-boundary'); assert.deepEqual(calls[0].body, body); }
    assert.equal(response.status, status); assert.equal(response.headers.get('content-type'), mime);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), expected);
    if (binary) assert.equal(response.headers.get('content-disposition'), 'attachment; filename="business-plan-template.xlsx"');
  });
}
for (const suffix of ['', '/validate']) test(`${suffix || 'import'} oversized transport never forwarded`, async () => {
  let calls = 0;
  const fetch = async () => { calls++; throw new Error('must not forward'); };
  const route = load(`${prefix}${suffix}/route.ts`, { '@/app/api/_shared/serverApiProxy': {} }, fetch);
  const response = await route.POST(new Request('http://bms.invalid/import', { method: 'POST', body: Buffer.alloc(6 * 1024 * 1024 + 1) }), { params: Promise.resolve({ id: '1' }) });
  assert.equal(response.status, 413); assert.equal(calls, 0);
});
