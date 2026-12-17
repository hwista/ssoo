-- BMS launch operations settings and common-code foundation.

begin;

insert into bms.bms_config_m (
  config_code,
  quote_template_key,
  contract_template_key,
  dms_handoff_enabled,
  pms_handoff_enabled,
  accounting_handoff_enabled,
  accounting_provider_mode_code,
  stalled_after_minutes,
  attempt_retention_days,
  memo,
  last_source,
  last_activity,
  updated_at
)
values (
  'default',
  'bms-quote-v1',
  'bms-contract-v1',
  true,
  false,
  false,
  'disabled',
  30,
  90,
  'BMS launch operations default. Provider secrets are environment-owned.',
  'bms-launch-operations-seed',
  'seed.bms-launch-operations',
  current_timestamp
)
on conflict (config_code) do nothing;

-- BMS 업무 코드 확정 목록. launch migration 20261217100000_bms_business_codes 와 같아야 한다(db:contract:test TC-DB-11 이 확인).
with final_codes(code_group, code_value, display_name_ko, sort_order) as (
  values
  ('payment_term', 'A', '즉시 현금', 1),
  ('payment_term', 'B', '현금 - 당월말', 2),
  ('payment_term', 'C', '현금 - 익월말', 3),
  ('payment_term', 'D', '현금 - 10일 이내', 4),
  ('payment_term', 'E', '현금 - 15일 이내', 5),
  ('payment_term', 'F', '현금 - 20일 이내', 6),
  ('payment_term', 'G', '현금 - 30일 이내', 7),
  ('payment_term', 'H', '현금 - 45일 이내', 8),
  ('payment_term', 'I', '현금 - 60일 이내', 9),
  ('payment_term', 'J', '현금 - 90일 이내', 10),
  ('payment_term', 'K', '현금 - 120일 이내', 11),
  ('payment_term', 'L', '고객기준', 12),
  ('payment_term', 'M', '현금 - 익월 10일', 13),
  ('payment_term', 'N', '현금 - 익월 15일', 14),
  ('payment_term', 'O', '현금 - 익월 25일', 15),
  ('payment_term', 'P', '어음 - 30일', 16),
  ('payment_term', 'Q', '어음 - 50일', 17),
  ('payment_term', 'R', '어음 - 60일', 18),
  ('payment_term', 'S', '어음 - 90일', 19),
  ('payment_term', 'T', '어음 - 120일', 20),
  ('payment_term', 'U', '어음 - 150일', 21),
  ('biz_type', 'A', 'AMS', 1),
  ('biz_type', 'SI', 'SI/대내', 2),
  ('biz_type', 'SO', 'SI/대외', 3),
  ('biz_type', 'M', '유지보수', 4),
  ('biz_type', 'G', '상품', 5),
  ('group_type', 'A', '전선계열', 1),
  ('group_type', 'B', '엠트론계열', 2),
  ('group_type', 'Z', '기타계열', 3),
  ('labor_grade', '초급', '초급', 10),
  ('labor_grade', '중급', '중급', 20),
  ('labor_grade', '고급', '고급', 30),
  ('labor_grade', '특2급', '특2급', 40),
  ('labor_grade', '특1급', '특1급', 50)
)
insert into common.cm_code_m (
  code_group, code_value, display_name_ko, description, sort_order,
  is_active, memo, last_source, last_activity, updated_at
)
select code_group, code_value, display_name_ko, 'BMS 업무 코드', sort_order,
       true, 'BMS 업무 코드 확정 목록', 'bms-launch-operations-seed', 'seed.bms-launch-operations', current_timestamp
  from final_codes
on conflict (code_group, code_value) do update
set display_name_ko = excluded.display_name_ko,
    sort_order = excluded.sort_order,
    is_active = true,
    last_source = excluded.last_source,
    last_activity = excluded.last_activity,
    updated_at = current_timestamp;

with years(value) as (
  select extract(year from expected_start_date)::integer
    from bms.bms_opportunity_m
   where is_active = true
  union
  select extract(year from contract_start_date)::integer
    from bms.bms_contract_m
   where is_active = true
  union
  select extract(year from current_date)::integer
)
insert into bms.bms_business_year_m (year, display_name, description, sort_order, is_active, memo, last_source, last_activity)
select value, value::text || '년', 'BMS 계획·실적 운영 사업연도', value, true,
 'BMS launch operations business year', 'bms-launch-operations-seed', 'seed.bms-launch-operations'
from years where value between 2000 and 2100
on conflict (year) do nothing;

commit;
