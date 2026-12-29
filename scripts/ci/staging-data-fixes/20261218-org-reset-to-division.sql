-- 준운영 1회 데이터 보정: 회사/조직을 '전선/기계ITO사업부' 하나로 정리한다 (사용자 결정 2026-12-18).
--
-- 1) '전선/기계ITO사업부'를 쓴다. 같은 이름의 조직이 있으면 그 조직을, 없으면 새로 만든다
--    (org_code 는 DB 기본값 common.next_organization_code() 가 ORG-000000 형식으로 발급).
-- 2) 조직을 가리키는 모든 참조(소속·권한·PMS·DMS·SNS·BMS)를 이 조직으로 옮긴다.
--    BMS 는 업무 조직이 빈 행도 채우고, DMS/SNS 의 빈 대상 조직(전체 공개)은 그대로 둔다.
--    BMS 사업부 매핑은 이 조직 하나가 자기 자신을 가리키게 한다.
-- 3) 이 조직 외의 조직을 삭제한다. 삭제 이력은 cm_organization_h 에 남는다.
--
-- scripts/ci/release-job.sh 의 staging_data_fixes 가 한 트랜잭션으로 한 번만 실행한다
-- (BEGIN/COMMIT 을 쓰지 않는다). BMS 유일 키가 겹치면 예외로 전체를 되돌린다.

-- 1) 대상 조직
create temporary table reset_target on commit drop as
select org_id, org_code from common.cm_organization_m where org_name = '전선/기계ITO사업부' order by org_id limit 1;

insert into common.cm_organization_m (org_name, org_type, org_class, scope, is_active, memo, last_source, last_activity)
select '전선/기계ITO사업부', 'business_unit', 'permanent', 'internal', true,
       'Business organization (사업부) - org reset 2026-12-18', 'org-reset', 'organization.reset-to-division'
where not exists (select 1 from reset_target);

insert into reset_target
select org_id, org_code from common.cm_organization_m
where org_name = '전선/기계ITO사업부' and not exists (select 1 from reset_target)
order by org_id limit 1;

update common.cm_organization_m o
set org_type = 'business_unit', org_class = 'permanent', scope = 'internal', parent_org_id = null, is_active = true,
    last_source = 'org-reset', last_activity = 'organization.reset-to-division', updated_at = current_timestamp
from reset_target t where o.org_id = t.org_id;

\echo '== 새 조직'
select * from reset_target;

\echo '== 옮길 참조 건수 (BMS 는 빈 업무 조직 포함, DMS/SNS 빈 대상 조직은 그대로)'
with t as (select org_id from reset_target)
select * from (
  select 'common.cm_user_org_r' as ref, count(*) as rows from common.cm_user_org_r, t where cm_user_org_r.org_id <> t.org_id
  union all select 'common.cm_org_permission_r', count(*) from common.cm_org_permission_r, t where cm_org_permission_r.org_id <> t.org_id
  union all select 'common.cm_user_permission_exception_r', count(*) from common.cm_user_permission_exception_r, t where target_org_id <> t.org_id
  union all select 'common.cm_service_grant_m', count(*) from common.cm_service_grant_m, t where cm_service_grant_m.org_id <> t.org_id
  union all select 'common.cm_approval_authority_m', count(*) from common.cm_approval_authority_m, t where cm_approval_authority_m.org_id <> t.org_id
  union all select 'common.cm_access_role_assignment_r', count(*) from common.cm_access_role_assignment_r, t where organization_id <> t.org_id
  union all select 'common.cm_onboarding_request_m', count(*) from common.cm_onboarding_request_m, t where cm_onboarding_request_m.org_id <> t.org_id or parent_org_id is not null or resolved_org_id <> t.org_id
  union all select 'pms.pr_project_m', count(*) from pms.pr_project_m, t where owner_organization_id <> t.org_id
  union all select 'pms.pr_project_member_r_m', count(*) from pms.pr_project_member_r_m, t where organization_id <> t.org_id
  union all select 'pms.pr_project_org_r_m', count(*) from pms.pr_project_org_r_m, t where organization_id <> t.org_id
  union all select 'dms.dm_document_m', count(*) from dms.dm_document_m, t where target_org_id <> t.org_id
  union all select 'sns.sns_post_m', count(*) from sns.sns_post_m, t where target_org_id <> t.org_id
  union all select 'bms.bms_org_unit_m', count(*) from bms.bms_org_unit_m
  union all select 'bms.bms_record_access_r', count(*) from bms.bms_record_access_r, t where bms_record_access_r.org_id <> t.org_id
  union all select 'bms.bms_business_plan_m', count(*) from bms.bms_business_plan_m, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_business_plan_performance_actual_d', count(*) from bms.bms_business_plan_performance_actual_d, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_contract_m', count(*) from bms.bms_contract_m, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_cost_plan_ams_external_monthly_d', count(*) from bms.bms_cost_plan_ams_external_monthly_d, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_cost_plan_ams_source_vendor_m', count(*) from bms.bms_cost_plan_ams_source_vendor_m, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_cost_plan_ams_vendor_wbs_r', count(*) from bms.bms_cost_plan_ams_vendor_wbs_r, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_cost_plan_internal_item_monthly_d', count(*) from bms.bms_cost_plan_internal_item_monthly_d, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_cost_plan_internal_monthly_d', count(*) from bms.bms_cost_plan_internal_monthly_d, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_customer_m', count(*) from bms.bms_customer_m, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_opportunity_m', count(*) from bms.bms_opportunity_m, t where owner_organization_id is distinct from t.org_id
  union all select 'bms.bms_report_confirmation_m', count(*) from bms.bms_report_confirmation_m, t where owner_organization_id is distinct from t.org_id
) refs where rows > 0 order by ref;

-- BMS 는 업무 조직별 유일 키가 있다. 한 조직으로 합쳤을 때 겹치면 멈춘다.
do $$
declare conflicts text := ''; part text;
begin
  select string_agg(format('사업계획 %s년 %s차', base_year, version_no), ', ') into part
  from (select base_year, version_no from bms.bms_business_plan_m group by 1, 2 having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;
  select string_agg(format('사업계획 실적 %s년 %s', target_year, coalesce(wbs_code, '')), ', ') into part
  from (select target_year, wbs_code from bms.bms_business_plan_performance_actual_d
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;
  select string_agg(format('내부원가 %s년 %s', target_year, coalesce(wbs_code, '')), ', ') into part
  from (select target_year, wbs_code from bms.bms_cost_plan_internal_monthly_d
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;
  select string_agg(format('내부원가 항목 %s년 %s', target_year, item_code), ', ') into part
  from (select target_year, item_code from bms.bms_cost_plan_internal_item_monthly_d group by 1, 2 having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;
  select string_agg(format('AMS 매핑 %s년 %s', target_year, coalesce(wbs_code, '')), ', ') into part
  from (select target_year, wbs_code from bms.bms_cost_plan_ams_vendor_wbs_r
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;
  select string_agg(format('AMS 외부원가 %s년 %s %s', target_year, coalesce(wbs_code, ''), vendor_name), ', ') into part
  from (select target_year, wbs_code, vendor_name from bms.bms_cost_plan_ams_external_monthly_d
        group by target_year, business_type, industry_line, owner_name, region_code, wbs_code, vendor_name having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;
  select string_agg(format('보고 확정 %s년', target_year), ', ') into part
  from (select target_year from bms.bms_report_confirmation_m where is_active and status_code = 'confirmed'
        group by target_year, business_type, industry_line, region_code, search_text having count(*) > 1) d;
  if part is not null then conflicts := conflicts || part || '; '; end if;
  if conflicts <> '' then
    raise exception '한 업무 조직으로 합치면 겹치는 BMS 자료가 있어 중단합니다: %', conflicts;
  end if;
end $$;

-- 2) 참조 이동
-- 사용자 소속: 사용자마다 하나만 남겨 새 조직의 주 소속으로 둔다.
with ranked as (
  select r.user_org_relation_id,
         row_number() over (partition by r.user_id order by r.is_active desc, r.is_primary desc, r.user_org_relation_id) as rn
  from common.cm_user_org_r r
)
delete from common.cm_user_org_r r using ranked where r.user_org_relation_id = ranked.user_org_relation_id and ranked.rn > 1;
update common.cm_user_org_r r
set org_id = t.org_id, is_primary = true,
    memo = 'Moved to business organization ' || t.org_code,
    last_source = 'org-reset', last_activity = 'organization.reset-to-division', updated_at = current_timestamp
from reset_target t;

with ranked as (
  select p.org_permission_id, row_number() over (partition by p.permission_id order by p.org_permission_id) as rn
  from common.cm_org_permission_r p
)
delete from common.cm_org_permission_r p using ranked where p.org_permission_id = ranked.org_permission_id and ranked.rn > 1;
update common.cm_org_permission_r p set org_id = t.org_id from reset_target t where p.org_id <> t.org_id;

update common.cm_user_permission_exception_r e set target_org_id = t.org_id from reset_target t where e.target_org_id <> t.org_id;
update common.cm_service_grant_m g set org_id = t.org_id from reset_target t where g.org_id <> t.org_id;
update common.cm_approval_authority_m a set org_id = t.org_id from reset_target t where a.org_id <> t.org_id;
update common.cm_access_role_assignment_r a set organization_id = t.org_id from reset_target t where a.organization_id <> t.org_id;
update common.cm_onboarding_request_m o set org_id = t.org_id from reset_target t where o.org_id <> t.org_id;
update common.cm_onboarding_request_m o set parent_org_id = null where o.parent_org_id is not null;
update common.cm_onboarding_request_m o set resolved_org_id = t.org_id from reset_target t where o.resolved_org_id <> t.org_id;

update pms.pr_project_m p set owner_organization_id = t.org_id from reset_target t where p.owner_organization_id <> t.org_id;
update pms.pr_project_member_r_m m set organization_id = t.org_id from reset_target t where m.organization_id <> t.org_id;
with t as (select org_id from reset_target),
ranked as (
  select ctid as row_ref, row_number() over (partition by project_id, role_code order by organization_id) as rn
  from pms.pr_project_org_r_m
)
delete from pms.pr_project_org_r_m p using ranked where p.ctid = ranked.row_ref and ranked.rn > 1;
update pms.pr_project_org_r_m p set organization_id = t.org_id from reset_target t where p.organization_id <> t.org_id;

update dms.dm_document_m d set target_org_id = t.org_id from reset_target t where d.target_org_id <> t.org_id;
update sns.sns_post_m s set target_org_id = t.org_id from reset_target t where s.target_org_id <> t.org_id;

-- BMS 사업부 매핑: 새 조직 하나만 자기 자신을 사업부로 둔다.
delete from bms.bms_org_unit_m;
insert into bms.bms_org_unit_m (org_id, division_org_id, is_active, memo, last_source, last_activity)
select org_id, org_id, true, '전선/기계ITO사업부를 BMS 사업부로 매핑(조직 재설정)', 'org-reset', 'organization.reset-to-division'
from reset_target;

-- BMS 자료 접근: 조직 기준 행은 대상·종류별 하나만 남긴다.
with ranked as (
  select ctid as row_ref,
         row_number() over (partition by target_type, target_key, access_kind, is_active order by org_id) as rn
  from bms.bms_record_access_r where org_id is not null
)
delete from bms.bms_record_access_r r using ranked where r.ctid = ranked.row_ref and ranked.rn > 1;
update bms.bms_record_access_r r set org_id = t.org_id from reset_target t where r.org_id <> t.org_id;

update bms.bms_business_plan_m x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_business_plan_performance_actual_d x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_contract_m x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_cost_plan_ams_external_monthly_d x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_cost_plan_ams_source_vendor_m x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_cost_plan_ams_vendor_wbs_r x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_cost_plan_internal_item_monthly_d x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_cost_plan_internal_monthly_d x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_customer_m x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_opportunity_m x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;
update bms.bms_report_confirmation_m x set owner_organization_id = t.org_id from reset_target t where x.owner_organization_id is distinct from t.org_id;

-- 3) 새 조직 외 조직 삭제 (삭제 이력은 cm_organization_h 에 남는다)
update common.cm_organization_m o set parent_org_id = null where o.parent_org_id is not null;
delete from common.cm_organization_m o using reset_target t where o.org_id <> t.org_id;

\echo '== 정리 후 조직'
select org_id, org_code, org_name, org_type, scope, is_active from common.cm_organization_m order by org_id;

\echo '== 남은 다른 조직 참조 (모두 0 이어야 함)'
with t as (select org_id from reset_target)
select * from (
  select 'user_org' as ref, count(*) as rows from common.cm_user_org_r, t where cm_user_org_r.org_id <> t.org_id
  union all select 'service_grant', count(*) from common.cm_service_grant_m, t where cm_service_grant_m.org_id <> t.org_id
  union all select 'pms_project', count(*) from pms.pr_project_m, t where owner_organization_id <> t.org_id
  union all select 'bms_contract', count(*) from bms.bms_contract_m, t where owner_organization_id is distinct from t.org_id
  union all select 'bms_opportunity', count(*) from bms.bms_opportunity_m, t where owner_organization_id is distinct from t.org_id
  union all select 'bms_org_unit', count(*) from bms.bms_org_unit_m, t where bms_org_unit_m.org_id <> t.org_id or division_org_id <> t.org_id
) x;
