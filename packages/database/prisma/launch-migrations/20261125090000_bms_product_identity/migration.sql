-- Product identity only. Business records, amounts, IDs and historical text stay intact.
-- Applied legacy migrations remain immutable. Run with all application writers stopped.
BEGIN;
SET LOCAL lock_timeout = '15s';
DO $migration$
DECLARE item record; definition text;
BEGIN
  IF to_regnamespace('crm') IS NOT NULL AND to_regnamespace('bms') IS NOT NULL THEN
    RAISE EXCEPTION 'Both crm and bms schemas exist; reconcile before product identity migration';
  END IF;
  IF to_regnamespace('crm') IS NOT NULL THEN ALTER SCHEMA crm RENAME TO bms; END IF;
  IF to_regnamespace('bms') IS NULL THEN RAISE EXCEPTION 'BMS source schema is missing'; END IF;

  FOR item IN SELECT n.nspname,c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('common','bms','pms','dms','sns') AND c.relkind IN ('r','p') AND c.relname LIKE '%crm%'
  LOOP EXECUTE format('ALTER TABLE %I.%I RENAME TO %I',item.nspname,item.relname,replace(item.relname,'crm','bms')); END LOOP;
  FOR item IN SELECT n.nspname,c.relname,a.attname FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('common','bms','pms','dms','sns') AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped AND a.attname LIKE '%crm%'
  LOOP EXECUTE format('ALTER TABLE %I.%I RENAME COLUMN %I TO %I',item.nspname,item.relname,item.attname,replace(item.attname,'crm','bms')); END LOOP;
  FOR item IN SELECT n.nspname,c.relname,k.conname FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('common','bms','pms','dms','sns') AND k.conname LIKE '%crm%'
  LOOP EXECUTE format('ALTER TABLE %I.%I RENAME CONSTRAINT %I TO %I',item.nspname,item.relname,item.conname,replace(item.conname,'crm','bms')); END LOOP;
  FOR item IN SELECT n.nspname,c.relname,c.relkind FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('common','bms','pms','dms','sns') AND c.relkind IN ('i','S') AND c.relname LIKE '%crm%'
  LOOP EXECUTE format('ALTER %s %I.%I RENAME TO %I',CASE item.relkind WHEN 'i' THEN 'INDEX' ELSE 'SEQUENCE' END,item.nspname,item.relname,replace(item.relname,'crm','bms')); END LOOP;
  FOR item IN SELECT n.nspname,c.relname,t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('common','bms','pms','dms','sns') AND NOT t.tgisinternal AND t.tgname LIKE '%crm%'
  LOOP EXECUTE format('ALTER TRIGGER %I ON %I.%I RENAME TO %I',item.tgname,item.nspname,item.relname,replace(item.tgname,'crm','bms')); END LOOP;
  -- Function OIDs remain unchanged, preserving their existing trigger references.
  FOR item IN SELECT p.oid,n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) args FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('public','common','bms','pms','dms','sns') AND p.prokind='f' AND p.proname LIKE '%crm%'
  LOOP EXECUTE format('ALTER FUNCTION %I.%I(%s) RENAME TO %I',item.nspname,item.proname,item.args,replace(item.proname,'crm','bms')); END LOOP;
  FOR item IN SELECT p.oid FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('public','common','bms','pms','dms','sns') AND p.prokind='f' AND (p.prosrc LIKE '%crm%' OR p.prosrc LIKE '%CRM%')
  LOOP definition:=pg_get_functiondef(item.oid); EXECUTE replace(replace(replace(definition,'crm','bms'),'Crm','Bms'),'CRM','BMS'); END LOOP;
END $migration$;

-- Temporarily remove affected checks in this transaction so the identity columns
-- and composite scope keys can be changed together without a mixed-name interval.
CREATE TEMP TABLE bms_identity_checks ON COMMIT DROP AS
 SELECT n.nspname,c.relname,k.conname,pg_get_constraintdef(k.oid) definition
 FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE k.contype='c' AND n.nspname IN ('common','bms','pms','dms','sns') AND pg_get_constraintdef(k.oid) LIKE '%crm%';
CREATE TEMP TABLE bms_identity_triggers ON COMMIT DROP AS
 SELECT n.nspname,c.relname,t.tgname,t.tgenabled FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname IN ('common','bms','pms','dms','sns') AND NOT t.tgisinternal;
DO $migration$ DECLARE item record; BEGIN
 FOR item IN SELECT * FROM bms_identity_checks LOOP EXECUTE format('ALTER TABLE %I.%I DROP CONSTRAINT %I',item.nspname,item.relname,item.conname); END LOOP;
 FOR item IN SELECT * FROM bms_identity_triggers LOOP EXECUTE format('ALTER TABLE %I.%I DISABLE TRIGGER %I',item.nspname,item.relname,item.tgname); END LOOP;
END $migration$;

-- Only structural identity fields are translated; free text, business codes,
-- human names, document paths, checksums and dates are deliberately not rewritten.
CREATE FUNCTION pg_temp.bms_identity_value(value text) RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE scope_parts text[];
BEGIN
 scope_parts:=regexp_match(value,'^object:([^:]+):([^:]+):(.*)$');
 IF scope_parts IS NOT NULL THEN
  -- A composite scope carries a business ID after its app/type prefix.
  RETURN 'object:'||pg_temp.bms_identity_value(scope_parts[1])||':'||pg_temp.bms_identity_value(scope_parts[2])||':'||scope_parts[3];
 END IF;
 RETURN regexp_replace(regexp_replace(regexp_replace(value,'(^|[:./_-])crm(?=[:./_-]|$)','\1bms','g'),'(^|[:./_-])CRM(?=[:./_-]|$)','\1BMS','g'),'^crm(?=[A-Z])','bms');
END
$$;
DO $scope_contract$
BEGIN
 IF pg_temp.bms_identity_value('object:crm:crm.contract:crm-ct-20f420c0') <> 'object:bms:bms.contract:crm-ct-20f420c0'
 OR pg_temp.bms_identity_value('object:pms:pms.contract:CRM-123') <> 'object:pms:pms.contract:CRM-123' THEN
  RAISE EXCEPTION 'BMS identity migration must preserve business IDs within object scopes';
 END IF;
END $scope_contract$;
CREATE FUNCTION pg_temp.bms_identity_json(value jsonb, field_name text DEFAULT '') RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE result jsonb; item record; new_key text; text_value text;
BEGIN
 IF jsonb_typeof(value)='object' THEN
  result:='{}'::jsonb;
  FOR item IN SELECT key,v FROM jsonb_each(value) entry(key,v) LOOP
   new_key:=CASE item.key WHEN 'crmContractApprovalRoute' THEN 'bmsContractApprovalRoute' WHEN 'crmContractExportPolicy' THEN 'bmsContractExportPolicy' ELSE item.key END;
   result:=result||jsonb_build_object(new_key,pg_temp.bms_identity_json(item.v,item.key));
  END LOOP; RETURN result;
 ELSIF jsonb_typeof(value)='array' THEN
  SELECT COALESCE(jsonb_agg(pg_temp.bms_identity_json(v,field_name) ORDER BY position),'[]'::jsonb) INTO result FROM jsonb_array_elements(value) WITH ORDINALITY entry(v,position); RETURN result;
 ELSIF jsonb_typeof(value)='string' AND field_name IN ('sourceApp','sourceAppCode','application','applicationCode','serviceCode','domainCode','policy','access','routeKey','policyKey','policyVersion','objectType','targetObjectType','scopeKey','permissionCode','roleCode','menuCode','ownerApp','taskKey','templateKey','quoteTemplateKey','contractTemplateKey') THEN
  text_value:=value#>>'{}'; RETURN to_jsonb(pg_temp.bms_identity_value(text_value));
 END IF;
 RETURN value;
END $$;
DO $migration$
DECLARE item record; columns_sql text;
BEGIN
 -- Each table is updated once so constraints involving several fields stay consistent.
 FOR item IN SELECT table_schema,table_name,string_agg(format('%I=pg_temp.bms_identity_value(%I)',column_name,column_name),', ' ORDER BY ordinal_position) assignments,
   string_agg(format('%I IS DISTINCT FROM pg_temp.bms_identity_value(%I)',column_name,column_name),' OR ' ORDER BY ordinal_position) changed
 FROM information_schema.columns
 WHERE table_schema IN ('common','bms','pms','dms','sns') AND data_type IN ('text','character varying','character')
 AND column_name IN ('application_code','service_code','source_app_code','domain_code','object_type','target_object_type','scope_key','permission_code','role_code','menu_code','template_key','quote_template_key','contract_template_key','required_permission_code','role_scope_code','adapter_code','issued_app')
 GROUP BY table_schema,table_name
 LOOP EXECUTE format('UPDATE %I.%I SET %s WHERE %s',item.table_schema,item.table_name,item.assignments,item.changed); END LOOP;
 FOR item IN SELECT table_schema,table_name,column_name FROM information_schema.columns
 WHERE table_schema IN ('common','bms','pms','dms','sns') AND data_type='jsonb' AND (
   (table_schema='dms' AND table_name='dm_config_m' AND column_name='config_data')
   OR (table_schema='dms' AND table_name='dm_template_m' AND column_name='metadata_jsonb')
   OR (table_schema='common' AND table_name='cm_ai_object_m' AND column_name='acl_snapshot_jsonb')
 )
 LOOP EXECUTE format('UPDATE %I.%I SET %I=pg_temp.bms_identity_json(%I) WHERE %I IS DISTINCT FROM pg_temp.bms_identity_json(%I)',item.table_schema,item.table_name,item.column_name,item.column_name,item.column_name,item.column_name); END LOOP;
 -- Current product catalog wording; historical free-form text is kept verbatim.
 UPDATE common.cm_menu_m SET menu_name=replace(menu_name,'CRM','BMS'),menu_name_en=replace(menu_name_en,'CRM','BMS'),description=replace(description,'CRM','BMS'),search_keywords=replace(search_keywords,'CRM','BMS') WHERE application_code='bms';
 UPDATE common.cm_permission_m SET permission_name=replace(permission_name,'CRM','BMS'),description=replace(description,'CRM','BMS') WHERE domain_code='bms';
 UPDATE common.cm_role_m SET role_name=replace(role_name,'CRM','BMS'),description=replace(description,'CRM','BMS') WHERE application_code='bms' OR role_code LIKE 'bms%';
 UPDATE common.cm_code_m SET description=replace(description,'CRM','BMS') WHERE description LIKE '%CRM%';
 UPDATE common.cm_menu_m SET description=replace(description,'CRM','BMS') WHERE application_code='pms' AND menu_code='request.create';
 UPDATE common.cm_ai_source_m SET source_name='BMS' WHERE source_app_code='bms' AND source_name='CRM';
 -- Queue routing metadata is owned by the indexing service; payload content is preserved.
 UPDATE common.cm_ai_index_job_m SET payload_jsonb=jsonb_set(payload_jsonb,'{source}',to_jsonb(pg_temp.bms_identity_value(payload_jsonb->>'source'))) WHERE jsonb_typeof(payload_jsonb->'source')='string' AND payload_jsonb->>'source' ~ '^crm[.:]';
 -- Explicit runtime configuration, not historical document content or arbitrary text.
 UPDATE dms.dm_config_m SET config_data=jsonb_set(config_data,'{bmsContractApprovalRoute,routeName}',to_jsonb(replace(config_data#>>'{bmsContractApprovalRoute,routeName}','CRM','BMS'))) WHERE config_data#>>'{bmsContractApprovalRoute,routeName}' LIKE '%CRM%';
 UPDATE dms.dm_template_m SET metadata_jsonb=metadata_jsonb || jsonb_build_object('id',template_key) || CASE WHEN metadata_jsonb ? 'name' THEN jsonb_build_object('name',replace(metadata_jsonb->>'name','CRM','BMS')) ELSE '{}'::jsonb END || CASE WHEN metadata_jsonb ? 'description' THEN jsonb_build_object('description',replace(metadata_jsonb->>'description','CRM','BMS')) ELSE '{}'::jsonb END WHERE template_key IN ('bms-contract-v1','bms-quote-v1','bms-opportunity-contract-v1');
 -- Rename defaults for future records without changing IDs of existing records.
 FOR item IN SELECT n.nspname,c.relname,a.attname,pg_get_expr(d.adbin,d.adrelid) definition FROM pg_attrdef d JOIN pg_class c ON c.oid=d.adrelid JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=d.adnum
 WHERE n.nspname IN ('common','bms','pms','dms','sns') AND pg_get_expr(d.adbin,d.adrelid) LIKE '%crm%'
 LOOP EXECUTE format('ALTER TABLE %I.%I ALTER COLUMN %I SET DEFAULT %s',item.nspname,item.relname,item.attname,replace(item.definition,'crm','bms')); END LOOP;
 FOR item IN SELECT * FROM bms_identity_checks LOOP EXECUTE format('ALTER TABLE %I.%I ADD CONSTRAINT %I %s',item.nspname,item.relname,item.conname,replace(item.definition,'crm','bms')); END LOOP;
 FOR item IN SELECT * FROM bms_identity_triggers LOOP
  EXECUTE format('ALTER TABLE %I.%I %s TRIGGER %I',item.nspname,item.relname,CASE item.tgenabled WHEN 'D' THEN 'DISABLE' WHEN 'A' THEN 'ENABLE ALWAYS' WHEN 'R' THEN 'ENABLE REPLICA' ELSE 'ENABLE' END,item.tgname);
 END LOOP;
END $migration$;
-- Database object descriptions are current schema documentation, not business
-- audit text. Historical SQL files remain unchanged.
DO $schema_comments$
DECLARE item record; updated_description text;
BEGIN
 FOR item IN
  SELECT n.nspname,c.relname,d.objsubid,a.attname,d.description
  FROM pg_description d JOIN pg_class c ON d.classoid='pg_class'::regclass AND c.oid=d.objoid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  LEFT JOIN pg_attribute a ON a.attrelid=c.oid AND a.attnum=d.objsubid
  WHERE n.nspname IN ('common','bms','pms','dms','sns') AND c.relkind IN ('r','p') AND d.description LIKE '%CRM%'
 LOOP
  updated_description:=replace(item.description,'CRM','BMS');
  IF item.objsubid=0 THEN EXECUTE format('COMMENT ON TABLE %I.%I IS %L',item.nspname,item.relname,updated_description);
  ELSE EXECUTE format('COMMENT ON COLUMN %I.%I.%I IS %L',item.nspname,item.relname,item.attname,updated_description); END IF;
 END LOOP;
 FOR item IN
  SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) args,d.description
  FROM pg_description d JOIN pg_proc p ON d.classoid='pg_proc'::regclass AND p.oid=d.objoid
  JOIN pg_namespace n ON n.oid=p.pronamespace
  WHERE (n.nspname IN ('common','bms','pms','dms','sns') OR (n.nspname='public' AND p.proname LIKE 'fn_bms_%')) AND p.prokind='f' AND d.description LIKE '%CRM%'
 LOOP EXECUTE format('COMMENT ON FUNCTION %I.%I(%s) IS %L',item.nspname,item.proname,item.args,replace(item.description,'CRM','BMS')); END LOOP;
END $schema_comments$;
COMMIT;
