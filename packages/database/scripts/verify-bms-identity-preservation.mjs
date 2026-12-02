import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { Client } from 'pg';

// Compare an untouched pre-migration restore with an upgraded restore. Both
// connections are read-only. Credentials and business values never enter reports.
const urls = ['BMS_BEFORE_DATABASE_URL', 'BMS_AFTER_DATABASE_URL'].map(key => {
  assert.ok(process.env[key], `${key} is required`);
  return process.env[key];
});
const parsed = urls.map(value => new URL(value));
assert.notEqual(parsed[0].host + parsed[0].pathname, parsed[1].host + parsed[1].pathname, 'Use separate before/after databases');
const clients = urls.map(connectionString => new Client({ connectionString }));
const identity = new Set(['application_code', 'service_code', 'source_app_code', 'domain_code', 'object_type', 'target_object_type', 'scope_key', 'permission_code', 'role_code', 'menu_code', 'template_key', 'quote_template_key', 'contract_template_key', 'required_permission_code', 'role_scope_code', 'adapter_code', 'issued_app']);
// Current product catalogs and these three structured metadata columns may
// change. All other JSON, historical business snapshots and record IDs are hashed.
const mutable = {
  'common.cm_menu_m': ['menu_name', 'menu_name_en', 'description', 'search_keywords'],
  'common.cm_permission_m': ['permission_name', 'description'],
  'common.cm_role_m': ['role_name', 'description'],
  'common.cm_code_m': ['description'],
  'dms.dm_config_m': ['config_data'],
  'dms.dm_template_m': ['metadata_jsonb'],
  'common.cm_ai_object_m': ['acl_snapshot_jsonb'],
  'common.cm_ai_source_m': ['source_name'],
};
const quote = value => '"' + value.replaceAll('"', '""') + '"';
const renamed = value => value.replaceAll('crm', 'bms');
const expectedIdentitySql = field => {
  const translate = input => `regexp_replace(regexp_replace(regexp_replace(${input}, '(^|[:./_-])crm(?=[:./_-]|$)', '\\1bms', 'g'), '(^|[:./_-])CRM(?=[:./_-]|$)', '\\1BMS', 'g'), '^crm(?=[A-Z])', 'bms')`;
  return `CASE WHEN ${field} ~ '^object:[^:]+:[^:]+:' THEN ${translate(`substring(${field} from '^object:[^:]+:[^:]+:')`)} || substring(${field} from '^object:[^:]+:[^:]+:(.*)$') ELSE ${translate(field)} END`;
};
const report = { tables: 0, rows: 0, failures: [], historicalMigrationChecksumsPreserved: false, tableResults: [] };
try {
  for (const client of clients) {
    await client.connect();
    await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await client.query("SET LOCAL statement_timeout = '60s'");
  }
  const [before, after] = clients;
  const tables = (await before.query("SELECT schemaname, tablename FROM pg_tables WHERE schemaname IN ('common','crm','pms','dms','sns') ORDER BY 1,2")).rows;
  assert.ok(tables.some(t => t.schemaname === 'crm'), 'Before database must contain CRM');
  for (const { schemaname, tablename } of tables) {
    const key = `${schemaname}.${tablename}`;
    const columns = (await before.query('SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2 ORDER BY ordinal_position', [schemaname, tablename])).rows.map(row => row.column_name);
    const stableColumns = columns.filter(column => !identity.has(column) && !(mutable[key] ?? []).includes(column));
    const identityColumns = columns.filter(column => identity.has(column));
    const signature = async (client, transform) => {
      const fields = [...stableColumns, ...identityColumns].map(column => {
        const field = quote(transform(column));
        if (client === before && identity.has(column)) return expectedIdentitySql(field);
        if (client === before && key === 'common.cm_ai_index_job_m' && column === 'payload_jsonb') {
          return `CASE WHEN ${field}->>'source' ~ '^crm[.:]' THEN jsonb_set(${field}, '{source}', to_jsonb(regexp_replace(${field}->>'source', '^crm', 'bms'))) ELSE ${field} END`;
        }
        return field;
      }).join(',');
      const table = `${quote(transform(schemaname))}.${quote(transform(tablename))}`;
      return (await client.query(`SELECT count(*)::int rows, md5(coalesce(string_agg(md5(ROW(${fields})::text), '' ORDER BY md5(ROW(${fields})::text)), '')) hash FROM ${table}`)).rows[0];
    };
    const previous = await signature(before, value => value);
    const current = await signature(after, renamed);
    const preserved = previous.rows === current.rows && previous.hash === current.hash;
    report.tableResults.push({ before: key, after: renamed(key), stableColumns, normalizedIdentityColumns: identityColumns, beforeSignature: previous, afterSignature: current, preserved });
    report.rows += previous.rows;
    if (!preserved) report.failures.push(key);
  }
  report.tables = tables.length;
  const migrations = (await before.query('SELECT migration_name, checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name')).rows;
  const history = (await after.query('SELECT migration_name, checksum FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name')).rows;
  const checksums = new Map(history.map(row => [row.migration_name, row.checksum]));
  report.historicalMigrationChecksumsPreserved = migrations.every(row => checksums.get(row.migration_name) === row.checksum);
  report.newMigrations = history.filter(row => !migrations.some(old => old.migration_name === row.migration_name)).map(row => row.migration_name);
  if (process.env.BMS_PRESERVATION_REPORT) await writeFile(process.env.BMS_PRESERVATION_REPORT, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ tables: report.tables, rows: report.rows, failures: report.failures, historicalMigrationChecksumsPreserved: report.historicalMigrationChecksumsPreserved, newMigrations: report.newMigrations }));
  assert.deepEqual(report.failures, [], 'Business data changed');
  assert.ok(report.historicalMigrationChecksumsPreserved, 'Historical migration checksum changed');
  assert.deepEqual(report.newMigrations, ['20261125090000_bms_product_identity']);
} finally {
  for (const client of clients) await client.end();
}
