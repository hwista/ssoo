-- =========================================================
-- consolidate-business-organization.sql
-- 업무 조직을 사업부 하나로 통합한다 (업무 조직 = 사업부, 2026-12-15 결정).
--
-- 1) 대상 조직(코드·이름)을 만들거나 활성 상시 내부 조직으로 맞춘다.
-- 2) 다른 조직을 가리키는 모든 참조를 대상 조직으로 옮긴다.
--    CRM 업무 자료는 업무 조직이 비어 있는 행도 대상 조직으로 채운다.
--    DMS 문서·SNS 게시글의 빈 대상 조직(전체 공개)은 그대로 둔다.
-- 3) 대상 조직 외의 조직을 삭제한다. 삭제 이력은 cm_organization_h 에 남는다.
--
-- 기본은 미리보기(실행 후 ROLLBACK)이다. 반영하려면 apply=true 를 준다.
--   psql "$DATABASE_URL" -v target_code=1000 -v target_name='전선/기계ITO사업부' \
--        -f packages/database/scripts/consolidate-business-organization.sql
--   psql ... -v apply=true -f packages/database/scripts/consolidate-business-organization.sql
-- 반영 전 반드시 pg_dump 로 백업한다.
-- =========================================================
\set ON_ERROR_STOP on
\if :{?target_code}
\else
  \echo 'target_code 변수가 필요합니다 (-v target_code=1000)'
  \quit
\endif
\if :{?target_name}
\else
  \echo 'target_name 변수가 필요합니다 (-v target_name=...)'
  \quit
\endif
\if :{?apply}
\else
  \set apply false
\endif

begin;

select set_config('ssoo.target_code', :'target_code', true),
       set_config('ssoo.target_name', :'target_name', true);

-- 1) 대상 조직 보장
insert into common.cm_organization_m (org_code, org_name, org_type, org_class, scope, is_active, memo, last_source, last_activity, updated_at)
values (:'target_code', :'target_name', 'internal', 'permanent', 'internal', true,
        'Business organization (사업부)', 'org-consolidation', 'business-organization.consolidate', current_timestamp)
on conflict (org_code) do update
set org_name = excluded.org_name,
    org_type = 'internal',
    org_class = 'permanent',
    scope = 'internal',
    parent_org_id = null,
    is_active = true,
    last_source = excluded.last_source,
    last_activity = excluded.last_activity,
    updated_at = current_timestamp;

create temporary table consolidation_target on commit drop as
select org_id from common.cm_organization_m where org_code = :'target_code';

\echo '== 통합 전 조직'
select org_id, org_code, org_name, org_type, is_active from common.cm_organization_m order by org_id;

\echo '== 대상 조직으로 옮길 참조 건수 (CRM 은 빈 업무 조직 포함)'
with t as (select org_id from consolidation_target)
select * from (
  select 'common.cm_user_org_r' as ref, count(*) as rows from common.cm_user_org_r, t where cm_user_org_r.org_id <> t.org_id
  union all select 'common.cm_org_permission_r', count(*) from common.cm_org_permission_r, t where cm_org_permission_r.org_id <> t.org_id
  union all select 'common.cm_user_permission_exception_r', count(*) from common.cm_user_permission_exception_r, t where target_org_id <> t.org_id
  union all select 'common.cm_service_grant_m', count(*) from common.cm_service_grant_m, t where cm_service_grant_m.org_id <> t.org_id
  union all select 'common.cm_approval_authority_m', count(*) from common.cm_approval_authority_m, t where cm_approval_authority_m.org_id <> t.org_id
  union all select 'common.cm_onboarding_request_m', count(*) from common.cm_onboarding_request_m, t where cm_onboarding_request_m.org_id <> t.org_id or parent_org_id <> t.org_id or resolved_org_id <> t.org_id
  union all select 'pms.pr_project_m', count(*) from pms.pr_project_m, t where owner_organization_id <> t.org_id
  union all select 'pms.pr_project_member_r_m', count(*) from pms.pr_project_member_r_m, t where organization_id <> t.org_id
  union all select 'pms.pr_project_org_r_m', count(*) from pms.pr_project_org_r_m, t where organization_id <> t.org_id
  union all select 'dms.dm_document_m', count(*) from dms.dm_document_m, t where target_org_id <> t.org_id
  union all select 'sns.sns_post_m', count(*) from sns.sns_post_m, t where target_org_id <> t.org_id
  union all select 'crm.crm_business_plan_m', count(*) from crm.crm_business_plan_m, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_business_plan_performance_actual_d', count(*) from crm.crm_business_plan_performance_actual_d, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_contract_m', count(*) from crm.crm_contract_m, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_cost_plan_accounting_handoff_m', count(*) from crm.crm_cost_plan_accounting_handoff_m, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_cost_plan_ams_external_monthly_d', count(*) from crm.crm_cost_plan_ams_external_monthly_d, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_cost_plan_ams_source_vendor_m', count(*) from crm.crm_cost_plan_ams_source_vendor_m, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_cost_plan_ams_vendor_wbs_r', count(*) from crm.crm_cost_plan_ams_vendor_wbs_r, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_cost_plan_internal_item_monthly_d', count(*) from crm.crm_cost_plan_internal_item_monthly_d, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_cost_plan_internal_monthly_d', count(*) from crm.crm_cost_plan_internal_monthly_d, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_customer_m', count(*) from crm.crm_customer_m, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_opportunity_m', count(*) from crm.crm_opportunity_m, t where owner_organization_id is distinct from t.org_id
  union all select 'crm.crm_report_confirmation_m', count(*) from crm.crm_report_confirmation_m, t where owner_organization_id is distinct from t.org_id
) refs where rows > 0 order by ref;

-- CRM 은 업무 조직별 유일 키가 있다. 한 조직으로 합쳤을 때 겹치는 자료가 있으면 반영하지 않고 멈춘다.
do $$
declare
  conflicts text := '';
  part text;
begin
  select string_agg(format('사업계획 %s년 %s차', base_year, version_no), ', ') into part
  from (select base_year, version_no from crm.crm_business_plan_m group by 1, 2 having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;

  select string_agg(format('사업계획 실적 %s년 %s', target_year, coalesce(wbs_code, '')), ', ') into part
  from (select target_year, wbs_code from crm.crm_business_plan_performance_actual_d
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;

  select string_agg(format('내부원가 %s년 %s', target_year, coalesce(wbs_code, '')), ', ') into part
  from (select target_year, wbs_code from crm.crm_cost_plan_internal_monthly_d
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;

  select string_agg(format('내부원가 항목 %s년 %s', target_year, item_code), ', ') into part
  from (select target_year, item_code from crm.crm_cost_plan_internal_item_monthly_d group by 1, 2 having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;

  select string_agg(format('AMS 매핑 %s년 %s', target_year, coalesce(wbs_code, '')), ', ') into part
  from (select target_year, wbs_code from crm.crm_cost_plan_ams_vendor_wbs_r
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;

  select string_agg(format('AMS 외부원가 %s년 %s %s', target_year, coalesce(wbs_code, ''), vendor_name), ', ') into part
  from (select target_year, wbs_code, vendor_name from crm.crm_cost_plan_ams_external_monthly_d
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code, vendor_name having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;

  if conflicts <> '' then
    raise exception '한 업무 조직으로 합치면 겹치는 CRM 자료가 있어 중단합니다: %', conflicts;
  end if;
end $$;

-- 2) 참조 이동
-- 사용자 소속: 사용자마다 하나만 남겨 대상 조직의 주 소속으로 둔다.
-- 메모를 'Backfilled from legacy' 로 시작하지 않게 바꿔 레거시 부서 동기화가 비활성화하지 않게 한다.
with t as (select org_id from consolidation_target),
ranked as (
  select r.user_org_relation_id,
         row_number() over (partition by r.user_id order by r.is_active desc, (r.org_id = t.org_id) desc, r.is_primary desc, r.user_org_relation_id) as rn
  from common.cm_user_org_r r, t
)
delete from common.cm_user_org_r r using ranked where r.user_org_relation_id = ranked.user_org_relation_id and ranked.rn > 1;

update common.cm_user_org_r r
set org_id = t.org_id,
    is_primary = true,
    memo = 'Consolidated into business organization ' || current_setting('ssoo.target_code'),
    last_source = 'org-consolidation',
    last_activity = 'business-organization.consolidate',
    updated_at = current_timestamp
from consolidation_target t
where r.org_id <> t.org_id or r.is_primary = false;

with t as (select org_id from consolidation_target),
ranked as (
  select p.org_permission_id,
         row_number() over (partition by p.permission_id order by (p.org_id = t.org_id) desc, p.org_permission_id) as rn
  from common.cm_org_permission_r p, t
)
delete from common.cm_org_permission_r p using ranked where p.org_permission_id = ranked.org_permission_id and ranked.rn > 1;
update common.cm_org_permission_r p set org_id = t.org_id from consolidation_target t where p.org_id <> t.org_id;

update common.cm_user_permission_exception_r e set target_org_id = t.org_id from consolidation_target t where e.target_org_id <> t.org_id;
update common.cm_service_grant_m g set org_id = t.org_id from consolidation_target t where g.org_id <> t.org_id;
update common.cm_approval_authority_m a set org_id = t.org_id from consolidation_target t where a.org_id <> t.org_id;
update common.cm_onboarding_request_m o set org_id = t.org_id from consolidation_target t where o.org_id <> t.org_id;
update common.cm_onboarding_request_m o set parent_org_id = null from consolidation_target t where o.parent_org_id is not null;
update common.cm_onboarding_request_m o set resolved_org_id = t.org_id from consolidation_target t where o.resolved_org_id <> t.org_id;

update pms.pr_project_m p set owner_organization_id = t.org_id from consolidation_target t where p.owner_organization_id <> t.org_id;
update pms.pr_project_member_r_m m set organization_id = t.org_id from consolidation_target t where m.organization_id <> t.org_id;
with t as (select org_id from consolidation_target),
ranked as (
  select ctid as row_ref,
         row_number() over (partition by project_id, role_code order by (organization_id = t.org_id) desc, organization_id) as rn
  from pms.pr_project_org_r_m, t
)
delete from pms.pr_project_org_r_m p using ranked where p.ctid = ranked.row_ref and ranked.rn > 1;
update pms.pr_project_org_r_m p set organization_id = t.org_id from consolidation_target t where p.organization_id <> t.org_id;

update dms.dm_document_m d set target_org_id = t.org_id from consolidation_target t where d.target_org_id <> t.org_id;
update sns.sns_post_m s set target_org_id = t.org_id from consolidation_target t where s.target_org_id <> t.org_id;

update crm.crm_business_plan_m x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_business_plan_performance_actual_d x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_contract_m x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_cost_plan_accounting_handoff_m x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_cost_plan_ams_external_monthly_d x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_cost_plan_ams_source_vendor_m x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_cost_plan_ams_vendor_wbs_r x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_cost_plan_internal_item_monthly_d x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_cost_plan_internal_monthly_d x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_customer_m x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_opportunity_m x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;
update crm.crm_report_confirmation_m x set owner_organization_id = t.org_id from consolidation_target t where x.owner_organization_id is distinct from t.org_id;

-- 3) 대상 조직 외 조직 삭제
update common.cm_organization_m o set parent_org_id = null from consolidation_target t where o.parent_org_id is not null;
delete from common.cm_organization_m o using consolidation_target t where o.org_id <> t.org_id;

\echo '== 통합 후 조직'
select org_id, org_code, org_name, org_type, org_class, is_active from common.cm_organization_m order by org_id;

\if :apply
  commit;
  \echo '반영했습니다.'
\else
  rollback;
  \echo '미리보기만 했습니다 (ROLLBACK). 반영하려면 -v apply=true 를 주세요.'
\endif
