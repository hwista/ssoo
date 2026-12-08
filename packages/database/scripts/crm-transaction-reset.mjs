import { pathToFileURL } from 'node:url';
import pg from 'pg';

// CRM 거래 데이터 초기화. 기본은 건수만 보여 주고(dry-run), --apply 와 대상 확인값이 있어야 지운다.
// 실행 전 반드시 대상 DB를 pg_dump로 백업한다. 되돌릴 방법은 백업 복원뿐이다.

/** 지우는 거래 테이블. 자식 → 부모 순서. */
export const CRM_RESET_DELETE_ORDER = [
  'crm_customer_activity_d',
  'crm_quote_dms_handoff_m',
  'crm_opportunity_contract_dms_handoff_m',
  'crm_contract_dms_handoff_m',
  'crm_contract_line_d',
  'crm_contract_billing_plan_d',
  'crm_contract_billing_actual_d',
  'crm_contract_approval_m',
  'crm_contract_m',
  'crm_opportunity_line_d',
  'crm_opportunity_m',
  'crm_business_plan_line_d',
  'crm_business_plan_m',
  'crm_business_plan_performance_actual_d',
  'crm_cost_plan_internal_monthly_d',
  'crm_cost_plan_internal_item_monthly_d',
  'crm_cost_plan_ams_external_monthly_d',
  'crm_cost_plan_ams_source_external_monthly_d',
  'crm_cost_plan_accounting_handoff_m',
  'crm_report_confirmation_m',
  'crm_operation_attempt_m',
];

/** 거래 테이블의 이력. 삭제 트리거가 남긴 행까지 지우도록 마지막에 비운다. */
export const CRM_RESET_HISTORY_TABLES = [
  'crm_customer_activity_h',
  'crm_contract_approval_h',
  'crm_contract_h',
  'crm_opportunity_line_h',
  'crm_opportunity_h',
  'crm_business_plan_h',
  'crm_operation_attempt_h',
];

/** 남기는 기준정보. 고객·업체-WBS 매핑의 영업기회/계약 참조는 FK(SET NULL)로 끊긴다. */
export const CRM_RESET_KEPT_TABLES = [
  'crm_business_year_m',
  'crm_business_year_h',
  'crm_config_m',
  'crm_config_h',
  'crm_customer_m',
  'crm_customer_h',
  'crm_labor_unit_price_m',
  'crm_labor_unit_price_h',
  'crm_quote_seller_profile_m',
  'crm_quote_seller_profile_h',
  'crm_cost_plan_ams_source_vendor_m',
  'crm_cost_plan_ams_source_vendor_wbs_r',
  'crm_cost_plan_ams_vendor_wbs_r',
];

const CLEARED_TABLES = [...CRM_RESET_DELETE_ORDER, ...CRM_RESET_HISTORY_TABLES];

export function describeResetTarget(databaseUrl) {
  if (!databaseUrl) throw new Error('DATABASE_URL is required.');
  let url;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('DATABASE_URL must be a PostgreSQL URL.');
  // 접속 정보(계정·비밀번호)는 출력하지 않는다.
  return `${url.hostname}:${url.port || '5432'}/${decodeURIComponent(url.pathname.replace(/^\//u, ''))}`;
}

/** 실제 삭제는 확인값이 대상(host:port/db)과 정확히 같을 때만 허용한다. */
export function assertResetConfirmation({ target, confirm }) {
  if (confirm !== target) {
    throw new Error(`Set CRM_TRANSACTION_RESET_CONFIRM=${target} to delete CRM transaction data on this target.`);
  }
}

/** DB의 crm 테이블이 세 목록 중 정확히 하나에 들어 있어야 한다. 새 테이블이 생기면 분류부터 한다. */
export function assertClassified(tableNames) {
  const known = [...CLEARED_TABLES, ...CRM_RESET_KEPT_TABLES];
  const duplicated = known.filter((name, index) => known.indexOf(name) !== index);
  const unclassified = tableNames.filter((name) => !known.includes(name));
  const missing = known.filter((name) => !tableNames.includes(name));
  if (duplicated.length || unclassified.length || missing.length) {
    throw new Error(`CRM table classification is out of date. duplicated=[${duplicated}] unclassified=[${unclassified}] missing=[${missing}]`);
  }
}

async function countRows(client, tables) {
  const counts = {};
  for (const table of tables) {
    counts[table] = (await client.query(`SELECT count(*)::int AS n FROM crm.${table}`)).rows[0].n;
  }
  return counts;
}

async function countUnlinks(client) {
  const query = async (sql) => (await client.query(sql)).rows[0].n;
  return {
    'crm_customer_m.source_opportunity_id': await query('SELECT count(*)::int AS n FROM crm.crm_customer_m WHERE source_opportunity_id IS NOT NULL'),
    'crm_cost_plan_ams_source_vendor_wbs_r.contract_id': await query('SELECT count(*)::int AS n FROM crm.crm_cost_plan_ams_source_vendor_wbs_r WHERE contract_id IS NOT NULL'),
  };
}

function printCounts(title, counts) {
  console.log(`\n${title}`);
  for (const [name, n] of Object.entries(counts)) console.log(`  ${name.padEnd(52)} ${n}`);
}

async function main() {
  const apply = process.argv.includes('--apply');
  const target = describeResetTarget(process.env.DATABASE_URL);
  if (apply) assertResetConfirmation({ target, confirm: process.env.CRM_TRANSACTION_RESET_CONFIRM });

  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const tables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'crm' ORDER BY tablename")).rows.map((row) => row.tablename);
    assertClassified(tables);

    console.log(`[crm-reset] target ${target} (${apply ? 'APPLY' : 'dry-run'})`);
    printCounts('삭제 대상 (거래 데이터)', await countRows(client, CRM_RESET_DELETE_ORDER));
    printCounts('삭제 대상 (거래 이력)', await countRows(client, CRM_RESET_HISTORY_TABLES));
    printCounts('참조만 끊김 (SET NULL, 행은 유지)', await countUnlinks(client));
    printCounts('유지 (기준정보)', await countRows(client, CRM_RESET_KEPT_TABLES));

    if (!apply) {
      console.log(`\n[crm-reset] dry-run only. 백업 후 실제 삭제: CRM_TRANSACTION_RESET_CONFIRM=${target} ... --apply`);
      return;
    }

    await client.query('BEGIN');
    try {
      for (const table of CLEARED_TABLES) await client.query(`DELETE FROM crm.${table}`);
      const remaining = Object.entries(await countRows(client, CLEARED_TABLES)).filter(([, n]) => n > 0);
      if (remaining.length) throw new Error(`Rows remain after delete: ${remaining.map(([name, n]) => `${name}=${n}`).join(', ')}`);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    console.log('\n[crm-reset] CRM transaction data deleted. DMS 저장소에 넘긴 문서는 별도로 정리해야 합니다.');
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`[crm-reset] ${error.message}`);
    process.exitCode = 1;
  });
}
