-- =========================================================
-- Seed: 18_bms_access_policy_foundation.sql
-- BMS opportunity access vocabulary / baseline
-- =========================================================

begin;

insert into common.cm_permission_m (
  permission_code, permission_name, domain_code, permission_axis,
  description, sort_order, is_active, memo,
  last_source, last_activity, updated_at
)
values
  ('bms.business-year.read', 'BMS 사업연도 조회', 'bms', 'action', 'BMS 사업연도 목록 조회', 274, true, 'BMS business year policy', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.business-year.manage', 'BMS 사업연도 관리', 'bms', 'action', 'BMS 사업연도 등록·활성화·비활성화·삭제', 275, true, 'BMS business year policy', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.opportunity.read', 'BMS 영업기회 조회', 'bms', 'action', 'BMS 영업기회 목록, 상세, 차수, 변경 이력을 조회하는 권한', 240, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.opportunity.write', 'BMS 영업기회 등록/수정', 'bms', 'action', 'BMS 영업기회를 등록하고 최신 미확정 차수를 수정하는 권한', 241, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.opportunity.confirm', 'BMS 영업기회 확정 관리', 'bms', 'action', 'BMS 영업기회를 확정하거나 확정 해제하는 권한', 242, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.opportunity.version.manage', 'BMS 영업기회 차수 관리', 'bms', 'action', '확정된 BMS 영업기회에서 새 차수를 추가하는 권한', 243, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.customer.read', 'BMS 고객 조회', 'bms', 'action', 'BMS 고객 원장과 고객 상세를 조회하는 권한', 244, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.customer.write', 'BMS 고객 등록/수정', 'bms', 'action', 'BMS 고객 원장을 등록하고 수정하는 권한', 245, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.customer.activity.read', 'BMS 고객 활동 조회', 'bms', 'action', 'BMS 고객 활동 원장을 조회하는 권한', 246, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.customer.activity.write', 'BMS 고객 활동 등록', 'bms', 'action', 'BMS 고객 활동 원장을 등록하는 권한', 247, true, 'BMS access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.contract.read', 'BMS 계약 조회', 'bms', 'action', 'BMS 계약, 청구계획, 청구실적, 계약대비실적을 조회하는 권한', 260, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.contract.write', 'BMS 계약 등록/수정', 'bms', 'action', 'BMS 계약과 청구실적, 문서 초안을 등록하거나 수정하는 권한', 261, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.contract.confirm', 'BMS 계약 확정 관리', 'bms', 'action', 'BMS 계약을 확정하거나 확정 해제하는 권한', 262, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.business-plan.read', 'BMS 사업계획 조회', 'bms', 'action', 'BMS 사업계획과 사업계획대비실적을 조회하는 권한', 263, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.business-plan.write', 'BMS 사업계획 등록/수정', 'bms', 'action', 'BMS 사업계획 차수, 행, 월별 값을 등록하거나 수정하는 권한', 264, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.business-plan.confirm', 'BMS 사업계획 확정 관리', 'bms', 'action', 'BMS 사업계획을 확정하거나 확정 해제하는 권한', 265, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.business-plan.delete', 'BMS 사업계획 삭제', 'bms', 'action', 'BMS 최신 draft 사업계획 차수를 관리자 정책으로 삭제하는 권한', 273, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.cost-plan.read', 'BMS 원가/AMS 조회', 'bms', 'action', 'BMS 내부원가와 AMS 업체·WBS·월별 원가를 조회하는 권한', 266, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.cost-plan.write', 'BMS 원가/AMS 등록/수정', 'bms', 'action', 'BMS 내부원가와 AMS 업체·WBS·월별 원가를 등록하거나 수정하는 권한', 267, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.cost-plan.confirm', 'BMS 원가/AMS 확정 관리', 'bms', 'action', 'BMS 내부원가와 AMS 정산을 확정하거나 확정 해제하는 권한', 268, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.report.read', 'BMS 보고 조회', 'bms', 'action', 'BMS 보고 preview와 확정 snapshot을 조회하는 권한', 269, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.report.confirm', 'BMS 보고 확정 관리', 'bms', 'action', 'BMS 보고 snapshot을 확정하거나 확정 해제하는 권한', 270, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.quote-settings.read', 'BMS 공급자 설정 조회', 'bms', 'action', '견적·계약 문서 공급자 법인정보와 CI 상태를 조회하는 권한', 271, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.quote-settings.manage', 'BMS 공급자 설정 관리', 'bms', 'action', '견적·계약 문서 공급자 법인정보와 CI를 변경하는 권한', 272, true, 'BMS domain access policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.operations.read', 'BMS 운영 현황 조회', 'bms', 'action', 'BMS readiness, 데이터 품질, 운영 작업 상태를 조회하는 권한', 250, true, 'BMS launch operations policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.operations.execute', 'BMS 운영 작업 실행', 'bms', 'action', '실패하거나 정체된 BMS 운영 작업을 안전하게 실행·재시도하는 권한', 251, true, 'BMS launch operations policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp),
  ('bms.settings.manage', 'BMS 시스템 설정 관리', 'bms', 'action', 'BMS 도메인 설정을 변경하고 변경 이력을 관리하는 권한', 252, true, 'BMS launch operations policy seed', 'bms-access-policy-seed', 'seed.bms-access-policy', current_timestamp)
on conflict (permission_code) do update
set permission_name = excluded.permission_name,
    domain_code = excluded.domain_code,
    permission_axis = excluded.permission_axis,
    description = excluded.description,
    sort_order = excluded.sort_order,
    is_active = excluded.is_active,
    memo = excluded.memo,
    last_source = excluded.last_source,
    last_activity = excluded.last_activity,
    updated_at = current_timestamp;

insert into common.cm_role_permission_r (
  role_id, permission_id, is_active, memo, last_source, last_activity, updated_at
)
select
  r.role_id,
  p.permission_id,
  true as is_active,
  'Seeded BMS role baseline permission' as memo,
  'bms-access-policy-seed' as last_source,
  'seed.bms-access-policy' as last_activity,
  current_timestamp as updated_at
from (
  values
    ('admin', 'bms.business-year.read'),
    ('admin', 'bms.business-year.manage'),
    ('manager', 'bms.business-year.read'),
    ('user', 'bms.business-year.read'),
    ('viewer', 'bms.business-year.read'),
    ('admin', 'bms.opportunity.read'),
    ('admin', 'bms.opportunity.write'),
    ('admin', 'bms.opportunity.confirm'),
    ('admin', 'bms.opportunity.version.manage'),
    ('admin', 'bms.customer.read'),
    ('admin', 'bms.customer.write'),
    ('admin', 'bms.customer.activity.read'),
    ('admin', 'bms.customer.activity.write'),
    ('admin', 'bms.contract.read'),
    ('admin', 'bms.contract.write'),
    ('admin', 'bms.contract.confirm'),
    ('admin', 'bms.business-plan.read'),
    ('admin', 'bms.business-plan.write'),
    ('admin', 'bms.business-plan.confirm'),
    ('admin', 'bms.business-plan.delete'),
    ('admin', 'bms.cost-plan.read'),
    ('admin', 'bms.cost-plan.write'),
    ('admin', 'bms.cost-plan.confirm'),
    ('admin', 'bms.report.read'),
    ('admin', 'bms.report.confirm'),
    ('admin', 'bms.quote-settings.read'),
    ('admin', 'bms.quote-settings.manage'),
    ('admin', 'bms.operations.read'),
    ('admin', 'bms.operations.execute'),
    ('admin', 'bms.settings.manage'),
    ('manager', 'bms.opportunity.read'),
    ('manager', 'bms.opportunity.write'),
    ('manager', 'bms.opportunity.confirm'),
    ('manager', 'bms.opportunity.version.manage'),
    ('manager', 'bms.customer.read'),
    ('manager', 'bms.customer.write'),
    ('manager', 'bms.customer.activity.read'),
    ('manager', 'bms.customer.activity.write'),
    ('manager', 'bms.contract.read'),
    ('manager', 'bms.contract.write'),
    ('manager', 'bms.contract.confirm'),
    ('manager', 'bms.business-plan.read'),
    ('manager', 'bms.business-plan.write'),
    ('manager', 'bms.business-plan.confirm'),
    ('manager', 'bms.cost-plan.read'),
    ('manager', 'bms.cost-plan.write'),
    ('manager', 'bms.cost-plan.confirm'),
    ('manager', 'bms.report.read'),
    ('manager', 'bms.report.confirm'),
    ('manager', 'bms.quote-settings.read'),
    ('manager', 'bms.operations.read'),
    ('user', 'bms.opportunity.read'),
    ('user', 'bms.opportunity.write'),
    ('user', 'bms.customer.read'),
    ('user', 'bms.customer.write'),
    ('user', 'bms.customer.activity.read'),
    ('user', 'bms.customer.activity.write'),
    ('user', 'bms.contract.read'),
    ('user', 'bms.contract.write'),
    ('user', 'bms.business-plan.read'),
    ('user', 'bms.business-plan.write'),
    ('user', 'bms.cost-plan.read'),
    ('user', 'bms.cost-plan.write'),
    ('user', 'bms.report.read'),
    ('user', 'bms.quote-settings.read'),
    ('viewer', 'bms.opportunity.read'),
    ('viewer', 'bms.customer.read'),
    ('viewer', 'bms.customer.activity.read'),
    ('viewer', 'bms.contract.read'),
    ('viewer', 'bms.business-plan.read'),
    ('viewer', 'bms.cost-plan.read'),
    ('viewer', 'bms.report.read'),
    ('viewer', 'bms.quote-settings.read')
) as mapping(role_code, permission_code)
join common.cm_role_m r on r.role_code = mapping.role_code
join common.cm_permission_m p on p.permission_code = mapping.permission_code
on conflict (role_id, permission_id) do update
set is_active = true,
    memo = excluded.memo,
    last_source = excluded.last_source,
    last_activity = excluded.last_activity,
    updated_at = current_timestamp;

commit;
