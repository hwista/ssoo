-- Read-only database shape for runtime diagnostics (CRM -> BMS transition, compat launch history,
-- business code values, organization shape). Prints counts and fixed code values only: no names,
-- accounts, or free text. Every statement reads; nothing is created, changed, or locked for write.
\set ON_ERROR_STOP off
\pset footer off
-- Each statement runs alone (a missing table must not hide the rest), all read-only.
SET SESSION CHARACTERISTICS AS TRANSACTION READ ONLY;

SELECT 'schema-tables', table_schema, COUNT(*)
  FROM information_schema.tables
 WHERE table_type = 'BASE TABLE'
   AND table_schema NOT IN ('pg_catalog', 'information_schema')
 GROUP BY table_schema
 ORDER BY table_schema;

SELECT 'compat-launch', migration_name, applied_at
  FROM public._ssoo_compat_launch_migrations
 ORDER BY migration_name;

SELECT 'business-rows', table_schema || '.' || table_name,
       (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text
  FROM information_schema.tables
 WHERE table_schema IN ('crm', 'bms')
   AND table_type = 'BASE TABLE'
 ORDER BY table_schema, table_name;

SELECT 'business-columns', table_schema || '.' || table_name, column_name
  FROM information_schema.columns
 WHERE table_schema IN ('crm', 'bms')
   AND column_name IN ('expected_contract_date', 'contract_date', 'customer_name', 'seal_storage_ref', 'grade', 'business_org_id')
 ORDER BY 2, 3;

SELECT 'stored-code', c.table_schema || '.' || c.table_name, c.column_name,
       (xpath('/row/v/text()', r))[1]::text, (xpath('/row/n/text()', r))[1]::text
  FROM information_schema.columns c,
       LATERAL unnest(xpath('/table/row', query_to_xml(
         format('SELECT coalesce(%I::text, %L) AS v, count(*) AS n FROM %I.%I GROUP BY 1 ORDER BY 1', c.column_name, '(null)', c.table_schema, c.table_name),
         false, false, ''))) r
 WHERE c.table_schema IN ('crm', 'bms')
   AND c.table_name !~ '_h$'
   AND c.column_name IN ('business_type', 'industry_line', 'payment_term_code', 'grade')
 ORDER BY 2, 3, 4;

SELECT 'code-group', code_group, is_active, COUNT(*), string_agg(code_value, ',' ORDER BY sort_order, code_value)
  FROM common.cm_code_m
 WHERE code_group IN ('payment_term', 'biz_type', 'group_type', 'labor_grade')
 GROUP BY code_group, is_active
 ORDER BY code_group, is_active;

SELECT 'organizations', org_type, org_class, scope, coalesce(level_type, '(null)'), is_active, COUNT(*)
  FROM common.cm_organization_m
 GROUP BY 2, 3, 4, 5, 6
 ORDER BY 2, 3, 4, 5, 6;

SELECT 'user-org-relations', 'users=' || COUNT(DISTINCT user_id), 'relations=' || COUNT(*),
       'users-with-many=' || (SELECT COUNT(*) FROM (SELECT user_id FROM common.cm_user_org_r WHERE is_active GROUP BY user_id HAVING COUNT(*) > 1) many)
  FROM common.cm_user_org_r
 WHERE is_active;

