import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import ts from 'typescript';

const root = new URL('../', import.meta.url);
const serverRequire = createRequire(new URL('apps/server/package.json', root));
serverRequire('reflect-metadata');
const { plainToInstance } = serverRequire('class-transformer');
const { validateSync } = serverRequire('class-validator');
const read = path => fs.readFileSync(new URL(path, root), 'utf8');
function compile(source, require) {
  const js = ts.transpileModule(source, { compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
    experimentalDecorators: true, emitDecoratorMetadata: true,
  } }).outputText;
  const exports = {};
  new Function('require', 'exports', js)(require, exports);
  return exports;
}
function declaration(path, name, predicate) {
  const text = read(path);
  const ast = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const node = ast.statements.find(item => predicate(item) && item.name?.text === name);
  assert.ok(node, `Actual declaration missing: ${path}#${name}`);
  return { ast, node };
}
// Relative DTO imports (shared limits such as PMS_LIST_MAX_LIMIT) load only the
// imported file's top-level constants; packages resolve from the server.
function dtoRequire(fromPath) {
  return specifier => {
    if (!specifier.startsWith('.')) return serverRequire(specifier);
    const target = new URL(specifier.replace(/\.js$/u, '.ts'), new URL(fromPath, root));
    const targetPath = target.href.slice(root.href.length);
    const text = read(targetPath);
    const ast = ts.createSourceFile(targetPath, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
    const constants = ast.statements.filter(ts.isVariableStatement).map(item => item.getText(ast)).join('\n');
    return compile(constants, serverRequire);
  };
}
function loadDto(path, name) {
  const { ast, node } = declaration(path, name, ts.isClassDeclaration);
  const imports = ast.statements.filter(ts.isImportDeclaration).map(item => item.getText(ast)).join('\n');
  const constants = ast.statements.filter(ts.isVariableStatement).map(item => item.getText(ast)).join('\n');
  return compile(imports + '\n' + constants + '\n' + node.getText(ast), dtoRequire(path))[name];
}
const CustomerQuery = loadDto('apps/server/src/modules/pms/customer/dto/customer.dto.ts', 'FindCustomersDto');
const MasterQuery = loadDto('apps/server/src/modules/pms/master/dto/master.dto.ts', 'FindMasterItemsDto');
const picker = declaration('apps/web/pms/src/components/common/PmsMasterPicker.tsx', 'readPage', ts.isFunctionDeclaration);
const readPageSource = ts.transpileModule(picker.node.getText(picker.ast), {
  compilerOptions: { target: ts.ScriptTarget.ES2022 },
}).outputText;

// Execute the real private adapter and both real endpoint converters. Only the
// transport is replaced: no React, HTTP request, server startup, or database.
function transportHarness() {
  const calls = [];
  const apiClient = { get: async (path, config) => {
    calls.push({ path, ...config });
    return { data: { success: true, data: [], meta: { page: config.params.page, limit: config.params.limit, total: 0 } } };
  } };
  const require = name => {
    assert.equal(name, '../client', 'Unexpected runtime dependency in endpoint query test');
    return { apiClient };
  };
  const { customersApi } = compile(read('apps/web/pms/src/lib/api/endpoints/customers.ts'), require);
  const { pmsMasterApi } = compile(read('apps/web/pms/src/lib/api/endpoints/master.ts'), require);
  const readPage = new Function('customersApi', 'pmsMasterApi', `${readPageSource}\nreturn readPage;`)(customersApi, pmsMasterApi);
  return { calls, readPage };
}
function wireParams(params) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined).map(([key, value]) => [key, String(value)]));
}
function errors(Dto, params) {
  return validateSync(plainToInstance(Dto, wireParams(params), { enableImplicitConversion: true }), { whitelist: true, forbidNonWhitelisted: true });
}
const kinds = [
  ['customers', '/customers'], ['sites', '/master/sites'],
  ['catalogs', '/master/system-catalogs'], ['instances', '/master/system-instances'],
];
for (const [kind, path] of kinds) {
  for (const size of [20, 100]) {
    test(`${kind}: actual picker → endpoint → strict server DTO, limit ${size}`, async () => {
      const { calls, readPage } = transportHarness();
      const signal = new AbortController().signal;
      await readPage(kind, 2, size, '한글 후보 CODE', signal);
      assert.equal(calls.length, 1);
      assert.equal(calls[0].path, path);
      assert.equal(calls[0].signal, signal);
      const params = calls[0].params;
      assert.equal(params.page, 2);
      assert.equal(params.limit, size);
      assert.equal(params.search, '한글 후보 CODE');
      assert.equal(Object.hasOwn(params, 'pageSize'), false);
      if (kind === 'customers') assert.equal(Object.hasOwn(params, 'includeInactive'), false);
      else assert.equal(params.includeInactive, true);
      assert.deepEqual(errors(kind === 'customers' ? CustomerQuery : MasterQuery, params), []);
    });
  }
}
test('customer server DTO rejects the observed incompatible includeInactive query', () => {
  const result = errors(CustomerQuery, { page: 1, limit: 20, includeInactive: true });
  assert.equal(result.length, 1);
  assert.equal(result[0].property, 'includeInactive');
  assert.ok(result[0].constraints.whitelistValidation);
});
test('blank search remains omitted on the wire for customer and all Master kinds', async () => {
  for (const [kind] of kinds) {
    const { calls, readPage } = transportHarness();
    await readPage(kind, 1, 20, '', new AbortController().signal);
    const params = wireParams(calls[0].params);
    assert.equal(Object.hasOwn(params, 'search'), false);
    assert.deepEqual(errors(kind === 'customers' ? CustomerQuery : MasterQuery, params), []);
  }
});
test('customer and Master server DTOs cap limit at 100 (defect register N9)', () => {
  for (const Query of [CustomerQuery, MasterQuery]) {
    assert.deepEqual(errors(Query, { page: 1, limit: 100 }), []);
    const rejected = errors(Query, { page: 1, limit: 101 });
    assert.equal(rejected.length, 1);
    assert.equal(rejected[0].property, 'limit');
    assert.ok(rejected[0].constraints.max);
  }
});
