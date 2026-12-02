import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { QueryClient, MutationObserver } from '@tanstack/react-query';

// Execute the production hook's mutation options with the real Query cache/lifecycle.
// Only React hook entry points and the transport are substituted.
const require = createRequire(import.meta.url);
const source = fs.readFileSync(new URL('../src/features/access/queries.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
let client;
let transport;
const loadedModule = { exports: {} };
vm.runInNewContext(compiled, {
  exports: loadedModule.exports,
  module: loadedModule,
  require: (id) => {
    if (id === '@tanstack/react-query') return {
      useQueryClient: () => client,
      useMutation: (options) => new MutationObserver(client, options),
    };
    if (id === '@/lib/api/access') return { accessApi: { revokeGrant: (...args) => transport(...args) } };
    if (id === '@/lib/api/core') return { getErrorMessage: (response) => response.error };
    if (id === '@/hooks/queries/useAiSearch') return { aiSearchKeys: { results: () => ['ai-search'] } };
    if (id === './dialog-store') return {};
    return require(id);
  },
});
const { accessRequestKeys, useRevokeDocumentGrantMutation: createRevokeObserver } = loadedModule.exports;
const key = accessRequestKeys.managedDocuments;
const fixture = () => [{
  documentId: '471', documentTitle: 'target', requestSummary: { pending: 2 },
  grants: [
    { grantId: '92', role: 'read' },
    { grantId: '93', role: 'write', expiresAt: '2000-01-01T00:00:00Z' },
    { grantId: '94', role: 'manage' },
  ],
  grantSummary: { total: 3, read: 1, write: 1, manage: 1, expired: 1 },
}, {
  documentId: '472', documentTitle: 'other', grants: [{ grantId: '92', role: 'read' }],
  grantSummary: { total: 1, read: 1, write: 0, manage: 0, expired: 0 },
}];
const reset = () => {
  client?.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  client.setQueryData(key, fixture());
  client.setQueryData([...key, 'other-scope'], fixture());
  return client.getQueryData(key);
};
const checks = [];
let before = reset();
let finishRequest;
transport = () => new Promise((resolve) => { finishRequest = resolve; });
const pendingMutation = createRevokeObserver().mutate({ documentId: '471', grantId: '92' });
await new Promise((resolve) => setTimeout(resolve, 0));
assert.equal(client.getQueryData(key), before);
checks.push('No cache change before server success');
finishRequest({ success: true, data: { documentId: '471', grantId: '92' } });
await pendingMutation;
let after = client.getQueryData(key);
assert.equal(after[0].grants.some((grant) => grant.grantId === '92'), false);
assert.deepEqual(after[0].grants, before[0].grants.slice(1));
assert.equal(after[1], before[1]);
assert.equal(after[0].requestSummary, before[0].requestSummary);
assert.deepEqual(JSON.parse(JSON.stringify(after[0].grantSummary)), { total: 2, read: 0, write: 1, manage: 1, expired: 1 });
assert.equal(client.getQueryData([...key, 'other-scope'])[0].grants.length, 3);
assert.equal(client.getQueryState(key).isInvalidated, true);
checks.push('Confirmed target only removed; other grants, document, query scope and request counts preserved');
checks.push('Grant role/expiry summary updated; server revalidation retained');

before = reset();
transport = async () => ({ success: false, error: 'Permission denied' });
await assert.rejects(createRevokeObserver().mutate({ documentId: '471', grantId: '92' }), /Permission denied/);
assert.equal(client.getQueryData(key), before);
checks.push('Rejected revoke leaves cache and counts unchanged');

before = reset();
let finishStale;
const staleRead = client.fetchQuery({ queryKey: key, queryFn: () => new Promise((resolve) => { finishStale = resolve; }) }).catch(() => undefined);
transport = async () => ({ success: true, data: { documentId: '471', grantId: '92' } });
await createRevokeObserver().mutate({ documentId: '471', grantId: '92' });
finishStale(before);
await staleRead;
assert.equal(client.getQueryData(key)[0].grants.length, 2);
checks.push('Older in-flight list cannot restore a confirmed revoked grant');

reset();
transport = async () => ({ success: true, data: { documentId: '471', grantId: '93' } });
await createRevokeObserver().mutate({ documentId: '471', grantId: '93' });
assert.deepEqual(JSON.parse(JSON.stringify(client.getQueryData(key)[0].grantSummary)), { total: 2, read: 1, write: 0, manage: 1, expired: 0 });
checks.push('Expired grant removal updates expired/role counts consistently');
client.clear();
transport = async () => ({ success: true, data: { documentId: '471', grantId: '92' } });
await createRevokeObserver().mutate({ documentId: '471', grantId: '92' });
assert.equal(client.getQueryData(key), undefined);
checks.push('Absent cache is not synthesized from mutation parameters');
client.clear();
process.stdout.write(JSON.stringify({ checkedAt: new Date().toISOString(), passed: checks.length, checks }, null, 2) + '\n');
