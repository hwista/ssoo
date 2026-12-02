import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
function load(file, imports, fetch) {
  const module = { exports: {} };
  const code = ts.transpileModule(fs.readFileSync(new URL(file, root), 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
  }).outputText;
  vm.runInNewContext(`(function(require,module,exports){${code}\n})`, {
    Request, Response, Headers, URL, AbortController, fetch,
  })((name) => {
    if (name in imports) return imports[name];
    throw new Error(`Unexpected import: ${name}`);
  }, module, module.exports);
  return module.exports;
}
const paths = [
  'ams/vendor-wbs',
  'ams/external-cost/monthly',
  'accounting-payment-handoff',
  'accounting-payment-handoffs/[id]/execute',
  'accounting-payment-handoffs/[id]/execution-evidence',
];
for (const path of paths) {
  for (const status of [201, 400]) {
    test(`${path}: JSON request and upstream ${status} response`, async () => {
      const calls = [];
      const payload = { ownerOrganizationId: '4', targetYear: 2024, vendorName: '더미 업체', marker: ['0', 1, false] };
      const reply = status === 201 ? { success: true, data: { id: 'dummy-only' } } : { success: false, error: { message: '더미 검증 오류' } };
      const fetch = async (url, init) => {
        // In-memory upstream only: never connect to API/ERP or external network.
        const request = new Request(url, init);
        calls.push({ url, method: request.method, headers: request.headers, body: await request.text(), signal: init.signal });
        return Response.json(reply, { status });
      };
      const shared = load('packages/web-auth/src/server-api-proxy.ts', { './session-cookie-retry': {} }, fetch);
      const helpers = shared.createServerApiProxyHelpers({
        resolveServerApiBaseUrl: () => 'http://upstream.invalid/api', defaultHeaders: { 'X-SSOO-App': 'bms' },
      });
      const route = load(`apps/web/bms/src/app/api/bms/cost-plan/${path}/route.ts`, {
        '@/app/api/_shared/serverApiProxy': helpers,
      }, fetch);
      const id = 'dummy /?';
      const upstreamPath = path.replace('[id]', encodeURIComponent(id));
      const request = new Request(`http://bms.invalid/api/bms/cost-plan/${upstreamPath}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authorization: 'Bearer dummy-only', cookie: 'session=dummy-only', origin: 'http://bms.invalid', referer: 'http://bms.invalid/cost-plan' },
        body: JSON.stringify(payload),
      });
      const response = await route.POST(request, { params: Promise.resolve({ id }) });
      assert.equal(calls.length, 1);
      const call = calls[0];
      assert.equal(call.url, `http://upstream.invalid/api/bms/cost-plan/${upstreamPath}`);
      assert.equal(call.method, 'POST');
      assert.equal(call.headers.get('content-type'), 'application/json');
      assert.equal(call.headers.get('authorization'), 'Bearer dummy-only');
      assert.equal(call.headers.get('cookie'), 'session=dummy-only');
      assert.equal(call.headers.get('origin'), 'http://bms.invalid');
      assert.equal(call.headers.get('referer'), 'http://bms.invalid/cost-plan');
      assert.equal(call.headers.get('x-ssoo-app'), 'bms');
      assert.equal(call.signal, request.signal);
      assert.deepEqual(JSON.parse(call.body), payload);
      assert.equal(response.status, status);
      assert.match(response.headers.get('content-type'), /^application\/json/);
      assert.deepEqual(await response.json(), reply);
    });
  }
}
