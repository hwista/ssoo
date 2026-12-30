import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import test from 'node:test';
import { assertDisposableDbPushTarget } from './db-push-target.mjs';
import {
  assertMigrationHistory,
  assertNativeContract,
  assertTriggerContract,
  extractCreateTriggerContracts,
  extractCreateTriggerNames,
  readMigrationContract,
  readTriggerContract,
} from './launch-database-contract.mjs';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(packageRoot, '..', '..');

const expectedMigrations = [
  { name: '0_launch_baseline', checksum: 'baseline-checksum' },
  { name: '20260720010000_add_launch_native_constraints', checksum: 'native-checksum' },
  { name: '20260722090000_remove_sharepoint_storage_provider', checksum: 'storage-checksum' },
  { name: '20260813090000_add_crm_launch_operations', checksum: 'bms-operations-checksum' },
  { name: '20260813100000_add_crm_business_plan_source_parity', checksum: 'bms-business-plan-parity-checksum' },
  { name: '20260813110000_add_crm_internal_cost_source_grid', checksum: 'bms-internal-cost-source-checksum' },
  { name: '20260813120000_add_crm_ams_source_workspace', checksum: 'bms-ams-source-checksum' },
  { name: '20260814090000_add_crm_contract_party_identity', checksum: 'bms-contract-party-checksum' },
  { name: '20260814100000_add_crm_opportunity_contract_document', checksum: 'bms-opportunity-contract-document-checksum' },
];
const validHistory = expectedMigrations.map((migration) => ({
  migration_name: migration.name,
  checksum: migration.checksum,
  finished_at: new Date('2026-07-20T00:00:00Z'),
  rolled_back_at: null,
}));

test('TC-DB-01: accepts the exact completed launch migration history', () => {
  assert.doesNotThrow(() => assertMigrationHistory(expectedMigrations, validHistory));
});

test('TC-DB-10: resolved retries preserve audit history without accepting missing or duplicate applied migrations', () => {
  const rolledBack = {
    ...validHistory[0], checksum: 'failed-attempt-checksum', finished_at: null,
    rolled_back_at: new Date('2026-11-20T00:00:00Z'),
  };
  assert.doesNotThrow(() => assertMigrationHistory(expectedMigrations, [rolledBack, ...validHistory]));
  assert.throws(() => assertMigrationHistory(expectedMigrations, [rolledBack, ...validHistory.slice(1)]), /missing=0_launch_baseline/u);
  assert.throws(() => assertMigrationHistory(expectedMigrations, [validHistory[0], ...validHistory]), /Duplicate launch migration history/u);
  assert.throws(() => assertMigrationHistory(expectedMigrations, [{ ...rolledBack, rolled_back_at: null }, ...validHistory.slice(1)]), /incomplete=0_launch_baseline/u);
  assert.throws(() => assertMigrationHistory(expectedMigrations, [{ ...rolledBack, migration_name: 'unexpected' }, ...validHistory]), /unexpected=unexpected/u);
});

test('TC-DB-02: rejects missing, unexpected, incomplete, and changed migrations', () => {
  assert.throws(
    () => assertMigrationHistory(expectedMigrations, [
      { ...validHistory[0], checksum: 'changed' },
      {
        migration_name: 'unexpected',
        checksum: 'unexpected',
        finished_at: null,
        rolled_back_at: null,
      },
    ]),
    /missing=.*native_constraints,.*remove_sharepoint_storage_provider,.*crm_launch_operations,.*crm_business_plan_source_parity,.*crm_internal_cost_source_grid,.*crm_ams_source_workspace,.*crm_contract_party_identity,.*crm_opportunity_contract_document; unexpected=unexpected; incomplete=unexpected; checksum-mismatch=0_launch_baseline/u,
  );
});

test('TC-DB-03: accepts only the exact enabled trigger contract', () => {
  assert.doesNotThrow(() => assertTriggerContract(
    [
      { schema: 'common', table: 'table_a', name: 'trg_a' },
      { schema: 'pms', table: 'table_b', name: 'trg_b' },
    ],
    [
      { schema_name: 'common', table_name: 'table_a', trigger_name: 'trg_a', enabled: true },
      { schema_name: 'pms', table_name: 'table_b', trigger_name: 'trg_b', enabled: true },
    ],
  ));
  assert.throws(
    () => assertTriggerContract(
      [
        { schema: 'common', table: 'table_a', name: 'trg_a' },
        { schema: 'pms', table: 'table_b', name: 'trg_b' },
      ],
      [
        { schema_name: 'common', table_name: 'table_a', trigger_name: 'trg_a', enabled: false },
        { schema_name: 'pms', table_name: 'table_extra', trigger_name: 'trg_extra', enabled: true },
      ],
    ),
    /missing=pms\.table_b\.trg_b; unexpected=pms\.table_extra\.trg_extra; disabled=common\.table_a\.trg_a/u,
  );
});

test('TC-DB-04: rejects an incomplete native database contract', () => {
  assert.doesNotThrow(() => assertNativeContract({ check_a: true, check_b: true }));
  assert.throws(
    () => assertNativeContract({ check_a: true, check_b: false }),
    /check_b/u,
  );
});

test('TC-DB-05: extracts quoted and unquoted trigger names', () => {
  assert.deepEqual(
    extractCreateTriggerNames('CREATE TRIGGER trg_a AFTER INSERT; CREATE TRIGGER "trg_b" AFTER UPDATE;'),
    ['trg_a', 'trg_b'],
  );
  assert.deepEqual(
    extractCreateTriggerContracts(
      'CREATE TRIGGER trg_a AFTER INSERT ON common.table_a; '
        + 'CREATE TRIGGER "trg_b" AFTER UPDATE ON "pms"."table_b";',
    ),
    [
      { name: 'trg_a', schema: 'common', table: 'table_a' },
      { name: 'trg_b', schema: 'pms', table: 'table_b' },
    ],
  );
});

test('TC-DB-06: repository launch migrations and triggers form the expected contract', () => {
  const migrations = readMigrationContract(packageRoot);
  const triggers = readTriggerContract(packageRoot, migrations);
  assert.deepEqual(
    migrations.map((migration) => migration.name),
    [
      '0_launch_baseline',
      '20260720010000_add_launch_native_constraints',
      '20260722090000_remove_sharepoint_storage_provider',
      '20260813090000_add_crm_launch_operations',
      '20260813100000_add_crm_business_plan_source_parity',
      '20260813110000_add_crm_internal_cost_source_grid',
      '20260813120000_add_crm_ams_source_workspace',
      '20260814090000_add_crm_contract_party_identity',
      '20260814100000_add_crm_opportunity_contract_document',
      '20260820090000_add_dms_home_hub',
      '20260917090000_add_crm_contract_approval',
      '20260917100000_add_pms_user_settings',
      '20260930090000_move_crm_business_years',
      '20260930100000_move_common_codes',
      '20261001090000_common_onboarding',
      '20261001100000_crm_business_organization',
      '20261001110000_crm_contract_draft_dates',
      '20261001120000_crm_planning_organization',
      '20261002090000_sns_post_access_requests',
      '20261105090000_runtime_integrations',
      '20261120090000_restore_pms_function_entries',
      '20261120120000_group_pms_navigation',
      '20261123090000_pms_report_approval_workflow',
      '20261123150000_platform_scoped_access',
      '20261123160000_platform_navigation',
      '20261124020000_navigation_search_keywords',
      '20261125090000_bms_product_identity',
      '20261125173000_retire_pms_legacy_menu_permission',
      '20261202090000_organization_type_scope',
      '20261202100000_organization_permanent_code',
      '20261211120000_bms_organization_scope',
      '20261217100000_bms_business_codes',
      '20261217110000_bms_labor_unit_prices',
      '20261217120000_bms_contract_dates',
      '20261217130000_bms_business_plan_customer_name',
      '20261217140000_bms_quote_seller_seal',
      '20261217150000_bms_labor_unit_price_menu',
      '20261230100000_bms_business_code_filters',
      '20261230110000_dms_document_embeddings',
      '20261230120000_dms_document_history_skip_scan_only',
    ],
  );
  assert.equal(triggers.length, 96);
  assert.ok(triggers.some(trigger => trigger.name === 'trg_cm_access_role_assignment_h'));
  assert.deepEqual(triggers.find((trigger) => trigger.name === 'trg_cm_code_h'), {
    name: 'trg_cm_code_h', schema: 'common', table: 'cm_code_m',
  });
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_business_year_m_h_record'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_contract_m_h_record'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_contract_approval_m_h_record'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_config_m_h_record'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_operation_attempt_m_h_record'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_dm_user_document_activity_h'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_cm_integration_setting_h'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_org_unit_m_h_record'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_record_access_r_h_record'));
  assert.ok(triggers.some((trigger) => trigger.name === 'trg_bms_labor_unit_price_m_h_record'));
});

test('TC-DB-07: runtime verification is wired into managed init, production, and CI', () => {
  const dbInit = fs.readFileSync(path.join(repoRoot, 'scripts', 'db-init-entrypoint.sh'), 'utf8');
  const productionCompose = fs.readFileSync(path.join(repoRoot, 'compose.production.yaml'), 'utf8');
  const releaseJob = fs.readFileSync(path.join(repoRoot, 'scripts', 'ci', 'release-job.sh'), 'utf8');

  assert.match(dbInit, /DB_INIT_BASELINE_MODE/u);
  assert.match(dbInit, /db:runtime:verify -- --phase=schema/u);
  assert.match(dbInit, /pnpm --filter @ssoo\/database db:runtime:verify\n/u);
  assert.match(productionCompose, /DB_INIT_BASELINE_MODE: strict/u);
  // CI는 GitLab 하나다(CORE-GATE-01). 준운영 배포 job이 db:runtime:verify 를 실행해야 한다.
  assert.match(releaseJob, /--filter @ssoo\/database db:runtime:verify/u);
});

test('TC-DB-08: db push accepts existing local development targets', () => {
  assert.deepEqual(
    assertDisposableDbPushTarget({
      databaseUrl: 'postgresql://user:secret@localhost:5432/ssoo_dev?schema=public',
      nodeEnv: 'development',
      baselineMode: 'compat',
    }),
    { databaseName: 'ssoo_dev', host: 'localhost' },
  );
  assert.doesNotThrow(() => assertDisposableDbPushTarget({
    databaseUrl: 'postgresql://user:secret@postgres:5432/ssoo_launch_candidate?schema=public',
    baselineMode: 'compat',
  }));
  assert.doesNotThrow(() => assertDisposableDbPushTarget({
    databaseUrl: 'postgresql://user:secret@ssoo-postgres:5432/ssoo_dev?schema=public',
    baselineMode: 'compat',
  }));
});

test('TC-DB-09: db push rejects production modes and non-disposable targets without exposing credentials', () => {
  const secret = 'never-print-this-password';
  for (const fixture of [
    {
      databaseUrl: `postgresql://user:${secret}@postgres:5432/ssoo_dev`,
      baselineMode: 'strict',
    },
    {
      databaseUrl: `postgresql://user:${secret}@10.10.10.10:5432/ssoo_dev`,
      baselineMode: 'compat',
    },
    {
      databaseUrl: `postgresql://user:${secret}@localhost:5432/ssoo_prod`,
      baselineMode: 'compat',
    },
  ]) {
    assert.throws(
      () => assertDisposableDbPushTarget(fixture),
      (error) => error instanceof Error && !error.message.includes(secret),
    );
  }
});

test('TC-DB-11: BMS business code list is identical in the launch migration and the reference seed', () => {
  const codePattern = /\('(payment_term|biz_type|group_type|labor_grade)', '([^']*)', '([^']*)', (\d+)\)/gu;
  const readCodes = (relativePath) => [...fs.readFileSync(path.join(packageRoot, relativePath), 'utf8').matchAll(codePattern)]
    .map(([, group, value, name, sort]) => `${group}|${value}|${name}|${sort}`);
  const migrationCodes = readCodes('prisma/launch-migrations/20261217100000_bms_business_codes/migration.sql');
  const seedCodes = readCodes('prisma/seeds/57_bms_launch_operations.sql');
  assert.equal(migrationCodes.length, 34);
  assert.deepEqual(seedCodes, migrationCodes);
});

test('TC-DB-12: BMS demo code conversion map is identical in the launch migration and the demo seed', () => {
  const mapPattern = /^\s*\('(business_type|industry_line|payment_term_code)', '([^']*)', '([^']*)'\)[,;]/gmu;
  const readMap = (relativePath) => [...fs.readFileSync(path.join(packageRoot, relativePath), 'utf8').matchAll(mapPattern)]
    .map(([, column, from, to]) => `${column}|${from}|${to}`);
  const migrationMap = readMap('prisma/launch-migrations/20261217100000_bms_business_codes/migration.sql');
  assert.equal(migrationMap.length, 29);
  assert.deepEqual(readMap('prisma/seeds/59_bms_demo_code_values.sql'), migrationMap);
});

test('TC-DB-15: BMS filter column conversion uses the same code list and map as the business code migration', () => {
  const filterSql = fs.readFileSync(path.join(packageRoot, 'prisma/launch-migrations/20261230100000_bms_business_code_filters/migration.sql'), 'utf8');
  const baseSql = fs.readFileSync(path.join(packageRoot, 'prisma/launch-migrations/20261217100000_bms_business_codes/migration.sql'), 'utf8');
  const mapPattern = /^\s*\('(business_type|industry_line)', '([^']*)', '([^']*)'\)[,;]/gmu;
  const readMap = (sql) => [...sql.matchAll(mapPattern)].map(([, column, from, to]) => `${column}|${from}|${to}`);
  assert.equal(readMap(filterSql).length, 23);
  assert.deepEqual(readMap(filterSql), readMap(baseSql));
  const codePattern = /\('(biz_type|group_type)', '([^']*)'(?:, '[^']*', \d+)?\)/gu;
  const readCodes = (sql) => [...sql.matchAll(codePattern)].map(([, group, value]) => `${group}|${value}`);
  assert.deepEqual(readCodes(filterSql), readCodes(baseSql));
  for (const column of ['business_type_filter', 'industry_line_filter']) {
    assert.match(filterSql, new RegExp(`bms\\.bms_business_plan_m[\\s\\S]*${column}`, 'u'));
    assert.match(filterSql, new RegExp(`bms\\.bms_cost_plan_accounting_handoff_m[\\s\\S]*${column}`, 'u'));
  }
});

test('TC-DB-13: trigger install lists match the trigger files and the migration-managed split', () => {
  // CORE-DATA-05: apply-triggers.ts(db:push 경로)는 모든 트리거 파일을 설치하고,
  // apply_all_triggers.sql(launch 매니페스트)은 launch 마이그레이션이 직접 만드는 트리거를 뺀 나머지를 설치한다.
  const triggersDir = path.join(packageRoot, 'prisma', 'triggers');
  const files = fs.readdirSync(triggersDir)
    .filter(name => /^\d{2}_.+_trigger\.sql$/.test(name) && !name.startsWith('00_'))
    .sort();
  const migrationTriggerNames = new Set(readMigrationContract(packageRoot).flatMap(migration =>
    extractCreateTriggerNames(fs.readFileSync(migration.sqlPath, 'utf8')).map(name => name.replaceAll('crm', 'bms'))));
  const migrationManaged = files.filter(file =>
    extractCreateTriggerNames(fs.readFileSync(path.join(triggersDir, file), 'utf8')).some(name => migrationTriggerNames.has(name)));

  const runner = fs.readFileSync(path.join(packageRoot, 'scripts', 'apply-triggers.ts'), 'utf8');
  const runnerList = [...runner.matchAll(/'(\d{2}_[a-z0-9_]+_trigger\.sql)'/g)].map(match => match[1]);
  const bundle = fs.readFileSync(path.join(triggersDir, 'apply_all_triggers.sql'), 'utf8');
  const bundleList = [...bundle.matchAll(/^\\i\s+(\S+_trigger\.sql)\s*$/gm)].map(match => match[1]);

  const duplicates = list => list.filter((name, index) => list.indexOf(name) !== index);
  assert.deepEqual(duplicates(runnerList), [], 'apply-triggers.ts lists a trigger twice');
  assert.deepEqual(duplicates(bundleList), [], 'apply_all_triggers.sql includes a trigger twice');
  assert.deepEqual([...runnerList].sort(), files, 'apply-triggers.ts must list every trigger file');
  assert.deepEqual(
    [...bundleList].sort(),
    files.filter(file => !migrationManaged.includes(file)),
    'apply_all_triggers.sql must include exactly the trigger files that no launch migration creates',
  );
});

// CORE-PROH-19: 도메인 스키마(pms·dms·sns·bms) 사이 FK 금지. 도메인 → common FK만 허용한다.
function crossSchemaRelations(schemaText) {
  const models = new Map();
  for (const match of schemaText.matchAll(/^model (\w+) \{([\s\S]*?)^\}/gmu)) {
    const schema = match[2].match(/@@schema\("(\w+)"\)/u)?.[1] ?? null;
    models.set(match[1], { schema, body: match[2] });
  }
  const relations = [];
  for (const [name, { schema, body }] of models) {
    for (const line of body.split('\n')) {
      if (!line.includes('@relation') || !line.includes('fields:')) continue;
      const target = line.trim().split(/\s+/u)[1]?.replace(/[?[\]]/gu, '');
      const targetSchema = models.get(target)?.schema;
      if (targetSchema && targetSchema !== schema) relations.push({ from: `${schema}.${name}`, to: `${targetSchema}.${target}` });
    }
  }
  return relations;
}

test('TC-DB-14: cross-schema foreign keys only point from a domain schema to common', () => {
  const schemaText = fs.readFileSync(path.join(packageRoot, 'prisma', 'schema.prisma'), 'utf8');
  const relations = crossSchemaRelations(schemaText);
  assert.ok(relations.length > 0, 'parser must find the existing domain -> common relations');
  const forbidden = relations.filter(({ to }) => !to.startsWith('common.'));
  assert.deepEqual(forbidden, [], 'domain-to-domain and common-to-domain foreign keys are forbidden (CORE-PROH-19)');

  const sample = `model A {\n  id Int @id\n  b B @relation(fields: [bId], references: [id])\n  bId Int\n  @@schema("pms")\n}\nmodel B {\n  id Int @id\n  @@schema("dms")\n}\n`;
  assert.deepEqual(crossSchemaRelations(sample), [{ from: 'pms.A', to: 'dms.B' }], 'parser must detect a domain-to-domain relation');
});

test('TC-DB-16: DMS document history skips scan-only updates and the migration matches the trigger file', () => {
  const functionOf = (text) => text.slice(text.indexOf('CREATE OR REPLACE FUNCTION fn_dm_document_h_trigger()'), text.indexOf('$$ LANGUAGE plpgsql;'));
  const triggerFile = fs.readFileSync(path.join(packageRoot, 'prisma', 'triggers', '45_dm_document_h_trigger.sql'), 'utf8');
  const migration = fs.readFileSync(path.join(packageRoot, 'prisma', 'launch-migrations', '20261230120000_dms_document_history_skip_scan_only', 'migration.sql'), 'utf8');
  assert.equal(functionOf(migration), functionOf(triggerFile), 'launch migration must deploy the same function as the trigger file');
  const ignored = functionOf(triggerFile).match(/to_jsonb\(NEW\) - ARRAY\[([^\]]+)\]/u)?.[1];
  assert.ok(ignored, 'UPDATE must compare NEW and OLD without the ignored columns');
  const columns = ignored.split(',').map((column) => column.trim().replace(/'/gu, ''));
  // Only timestamps no reader uses and audit columns may be ignored; business columns and last_synced_at stay recorded.
  assert.deepEqual(columns.sort(), ['last_activity', 'last_reconciled_at', 'last_scanned_at', 'last_source', 'transaction_id', 'updated_at', 'updated_by']);
});
