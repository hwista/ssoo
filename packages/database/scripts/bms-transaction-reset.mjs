import { pathToFileURL } from 'node:url';
import pg from 'pg';

// BMS 거래 데이터 초기화. 기본은 건수만 보여 주고(dry-run), --apply 와 대상 확인값이 있어야 지운다.
// 실행 전 반드시 대상 DB를 pg_dump로 백업한다. 되돌릴 방법은 백업 복원뿐이다.

/** 지우는 거래 테이블. 자식 → 부모 순서. 영업기회·계약별 실행 팀·공유(record_access)는 거래와 함께 지운다. */
export const BMS_RESET_DELETE_ORDER = [
  'bms_customer_activity_d',
  'bms_quote_dms_handoff_m',
  'bms_opportunity_contract_dms_handoff_m',
  'bms_contract_dms_handoff_m',
  'bms_contract_line_d',
  'bms_contract_billing_plan_d',
  'bms_contract_billing_actual_d',
  'bms_contract_approval_m',
  'bms_contract_m',
  'bms_opportunity_line_d',
  'bms_opportunity_m',
  'bms_business_plan_line_d',
  'bms_business_plan_m',
  'bms_business_plan_performance_actual_d',
  'bms_cost_plan_internal_monthly_d',
  'bms_cost_plan_internal_item_monthly_d',
  'bms_cost_plan_ams_external_monthly_d',
  'bms_cost_plan_ams_source_external_monthly_d',
  'bms_cost_plan_accounting_handoff_m',
  'bms_report_confirmation_m',
  'bms_operation_attempt_m',
  'bms_record_access_r',
];

/** 거래 테이블의 이력. 삭제 트리거가 남긴 행까지 지우도록 마지막에 비운다. */
export const BMS_RESET_HISTORY_TABLES = [
  'bms_customer_activity_h',
  'bms_contract_approval_h',
  'bms_contract_h',
  'bms_opportunity_line_h',
  'bms_opportunity_h',
  'bms_business_plan_h',
  'bms_operation_attempt_h',
  'bms_record_access_h',
];

/** 남기는 기준정보. 고객·업체-WBS 매핑의 영업기회/계약 참조는 FK(SET NULL)로 끊긴다. BMS 조직 매핑(org_unit)은 설정이라 남긴다. */
export const BMS_RESET_KEPT_TABLES = [
  'bms_business_year_m',
  'bms_business_year_h',
  'bms_config_m',
  'bms_config_h',
  'bms_customer_m',
  'bms_customer_h',
  'bms_labor_unit_price_m',
  'bms_labor_unit_price_h',
  'bms_org_unit_m',
  'bms_org_unit_h',
  'bms_quote_seller_profile_m',
  'bms_quote_seller_profile_h',
  'bms_cost_plan_ams_source_vendor_m',
  'bms_cost_plan_ams_source_vendor_wbs_r',
  'bms_cost_plan_ams_vendor_wbs_r',
];

const CLEARED_TABLES = [...BMS_RESET_DELETE_ORDER, ...BMS_RESET_HISTORY_TABLES];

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
    throw new Error(`Set BMS_TRANSACTION_RESET_CONFIRM=${target} to delete BMS transaction data on this target.`);
  }
}

/** DB의 bms 테이블이 세 목록 중 정확히 하나에 들어 있어야 한다. 새 테이블이 생기면 분류부터 한다. */
export function assertClassified(tableNames) {
  const known = [...CLEARED_TABLES, ...BMS_RESET_KEPT_TABLES];
  const duplicated = known.filter((name, index) => known.indexOf(name) !== index);
  const unclassified = tableNames.filter((name) => !known.includes(name));
  const missing = known.filter((name) => !tableNames.includes(name));
  if (duplicated.length || unclassified.length || missing.length) {
    throw new Error(`BMS table classification is out of date. duplicated=[${duplicated}] unclassified=[${unclassified}] missing=[${missing}]`);
  }
}

async function countRows(client, tables) {
  const counts = {};
  for (const table of tables) {
    counts[table] = (await client.query(`SELECT count(*)::int AS n FROM bms.${table}`)).rows[0].n;
  }
  return counts;
}

async function countUnlinks(client) {
  const query = async (sql) => (await client.query(sql)).rows[0].n;
  return {
    'bms_customer_m.source_opportunity_id': await query('SELECT count(*)::int AS n FROM bms.bms_customer_m WHERE source_opportunity_id IS NOT NULL'),
    'bms_cost_plan_ams_source_vendor_wbs_r.contract_id': await query('SELECT count(*)::int AS n FROM bms.bms_cost_plan_ams_source_vendor_wbs_r WHERE contract_id IS NOT NULL'),
  };
}

function printCounts(title, counts) {
  console.log(`\n${title}`);
  for (const [name, n] of Object.entries(counts)) console.log(`  ${name.padEnd(52)} ${n}`);
}

async function main() {
  const apply = process.argv.includes('--apply');
  const target = describeResetTarget(process.env.DATABASE_URL);
  if (apply) assertResetConfirmation({ target, confirm: process.env.BMS_TRANSACTION_RESET_CONFIRM });

  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    const tables = (await client.query("SELECT tablename FROM pg_tables WHERE schemaname = 'bms' ORDER BY tablename")).rows.map((row) => row.tablename);
    assertClassified(tables);

    console.log(`[bms-reset] target ${target} (${apply ? 'APPLY' : 'dry-run'})`);
    printCounts('삭제 대상 (거래 데이터)', await countRows(client, BMS_RESET_DELETE_ORDER));
    printCounts('삭제 대상 (거래 이력)', await countRows(client, BMS_RESET_HISTORY_TABLES));
    printCounts('참조만 끊김 (SET NULL, 행은 유지)', await countUnlinks(client));
    printCounts('유지 (기준정보)', await countRows(client, BMS_RESET_KEPT_TABLES));

    if (!apply) {
      console.log(`\n[bms-reset] dry-run only. 백업 후 실제 삭제: BMS_TRANSACTION_RESET_CONFIRM=${target} ... --apply`);
      return;
    }

    await client.query('BEGIN');
    try {
      for (const table of CLEARED_TABLES) await client.query(`DELETE FROM bms.${table}`);
      const remaining = Object.entries(await countRows(client, CLEARED_TABLES)).filter(([, n]) => n > 0);
      if (remaining.length) throw new Error(`Rows remain after delete: ${remaining.map(([name, n]) => `${name}=${n}`).join(', ')}`);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
    console.log('\n[bms-reset] BMS transaction data deleted. DMS 저장소에 넘긴 문서는 별도로 정리해야 합니다.');
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((error) => {
    console.error(`[bms-reset] ${error.message}`);
    process.exitCode = 1;
  });
}
