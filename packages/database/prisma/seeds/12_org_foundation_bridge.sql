-- =========================================================
-- Seed: 12_org_foundation_bridge.sql
-- 데모 업무 조직: 사업부 하나(1000 전선/기계ITO사업부)에 내부 데모 사용자를 소속시킨다.
-- 업무 조직 = 사업부 정책(2026-12-15). 레거시 부서 코드·고객사로 조직을 만들지 않는다.
-- =========================================================

begin;

insert into common.cm_organization_m (
  org_code, org_name, org_type, org_class, scope, is_active,
  memo, last_source, last_activity, updated_at
)
values (
  '1000', '전선/기계ITO사업부', 'internal', 'permanent', 'internal', true,
  'Business organization (사업부)', 'seed', 'seed.org-foundation', current_timestamp
)
on conflict (org_code) do update
set org_name = excluded.org_name,
    org_type = excluded.org_type,
    org_class = excluded.org_class,
    scope = excluded.scope,
    is_active = true,
    memo = excluded.memo,
    last_source = excluded.last_source,
    last_activity = excluded.last_activity,
    updated_at = current_timestamp;

delete from common.cm_user_org_r
where memo like 'Backfilled from legacy%'
   or memo = 'Demo business organization membership';

insert into common.cm_user_org_r (
  user_id, org_id, is_primary, affiliation_role, position_code, employee_number,
  effective_from, effective_to, is_active, memo,
  last_source, last_activity, updated_at
)
select
  u.user_id,
  o.org_id,
  true as is_primary,
  'internal' as affiliation_role,
  nullif(trim(u.position_code), '') as position_code,
  nullif(trim(u.employee_number), '') as employee_number,
  null as effective_from,
  null as effective_to,
  coalesce(u.is_active, true) as is_active,
  'Demo business organization membership' as memo,
  'seed' as last_source,
  'seed.org-foundation' as last_activity,
  current_timestamp as updated_at
from common.cm_user_m u
join common.cm_organization_m o
  on o.org_code = '1000'
where u.department_code is not null
  and trim(u.department_code) <> ''
  and u.customer_id is null
  and not exists (
    select 1 from common.cm_user_org_r existing
    where existing.user_id = u.user_id and existing.org_id = o.org_id
  );

commit;
