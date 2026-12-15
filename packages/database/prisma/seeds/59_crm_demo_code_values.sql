-- =========================================================
-- CRM demo code values
-- Purpose: 데모 거래 데이터(52·54·55·56·58)에 저장된 이전 업무 값(예: 내부SI, monthly, 삼성)을
-- 확정 업무 코드(57_crm_launch_operations.sql)의 코드값으로 바꾼다. 개발·데모 환경(apply_all_seeds)에만 쓴다.
-- 업무 조직이 비어 있는 데모 CRM 자료는 데모 사업부(12_org_foundation_bridge.sql 의 1000)로 채운다.
-- 이력(_h) 테이블은 바꾸지 않는다. 같은 값으로 합쳐져 유일 인덱스가 겹치면 실패한다(데모 자료는 해당 테이블을 채우지 않음).
-- =========================================================

begin;

create temporary table crm_demo_code_map (
  column_name text not null,
  old_value text not null,
  new_value text not null,
  primary key (column_name, old_value)
) on commit drop;

insert into crm_demo_code_map (column_name, old_value, new_value) values
  -- 사업구분 (biz_type)
  ('business_type', '내부SI', 'SI'),
  ('business_type', 'SI 구축', 'SI'),
  ('business_type', '외부SI', 'SO'),
  ('business_type', '클라우드 전환', 'SO'),
  ('business_type', 'AI/분석', 'SO'),
  ('business_type', 'AMS', 'A'),
  ('business_type', 'Cloud MSP', 'A'),
  ('business_type', 'SM', 'M'),
  -- 계열구분 (group_type)
  ('industry_line', 'LS전선', 'A'),
  ('industry_line', '가온전선', 'A'),
  ('industry_line', '전력/제조', 'A'),
  ('industry_line', '엠트론', 'B'),
  ('industry_line', '대외', 'Z'),
  ('industry_line', '삼성', 'Z'),
  ('industry_line', '현대', 'Z'),
  ('industry_line', '현대자동차', 'Z'),
  ('industry_line', '반도체/제조', 'Z'),
  ('industry_line', '자동차/제조', 'Z'),
  ('industry_line', '전자/제조', 'Z'),
  ('industry_line', '철강/제조', 'Z'),
  ('industry_line', '화학/제조', 'Z'),
  ('industry_line', 'IT/플랫폼', 'Z'),
  ('industry_line', '공공/서비스', 'Z'),
  -- 수금조건 (payment_term)
  ('payment_term_code', '계약즉시', 'A'),
  ('payment_term_code', 'NET30', 'G'),
  ('payment_term_code', 'NET60', 'I'),
  ('payment_term_code', 'monthly', 'L'),
  ('payment_term_code', 'quarterly', 'L'),
  ('payment_term_code', '분할납부', 'L');

do $$
declare
  target record;
begin
  for target in
    select c.table_name, c.column_name
      from information_schema.columns c
      join information_schema.tables t on t.table_schema = c.table_schema and t.table_name = c.table_name
     where c.table_schema = 'crm'
       and t.table_type = 'BASE TABLE'
       and c.table_name not like '%\_h' escape '\'
       and c.column_name in ('business_type', 'industry_line', 'payment_term_code')
     order by c.table_name, c.column_name
  loop
    execute format(
      'update crm.%I t set %I = m.new_value from crm_demo_code_map m where m.column_name = %L and t.%I = m.old_value',
      target.table_name, target.column_name, target.column_name, target.column_name
    );
  end loop;
end
$$;

-- 데모 CRM 자료의 빈 업무 조직을 데모 사업부(1000)로 채운다 (업무 조직 = 사업부 정책).
do $$
declare
  business_org_id bigint := (select org_id from common.cm_organization_m where org_code = '1000');
  table_name text;
begin
  if business_org_id is null then
    return;
  end if;
  foreach table_name in array array[
    'crm_business_plan_m', 'crm_business_plan_performance_actual_d', 'crm_contract_m',
    'crm_cost_plan_accounting_handoff_m', 'crm_cost_plan_ams_external_monthly_d', 'crm_cost_plan_ams_source_vendor_m',
    'crm_cost_plan_ams_vendor_wbs_r', 'crm_cost_plan_internal_item_monthly_d', 'crm_cost_plan_internal_monthly_d',
    'crm_customer_m', 'crm_opportunity_m', 'crm_report_confirmation_m'
  ] loop
    execute format('update crm.%I set owner_organization_id = $1 where owner_organization_id is null', table_name) using business_org_id;
  end loop;
end
$$;

commit;
