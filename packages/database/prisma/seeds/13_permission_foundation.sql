-- =========================================================
-- Seed: 13_permission_foundation.sql
-- common permission / role foundation vocabulary
-- =========================================================

begin;

insert into common.cm_role_m (
  role_code, role_name, role_scope_code, description, sort_order,
  is_active, memo, last_source, last_activity, updated_at
)
select
  c.code_value,
  c.display_name_ko,
  'system' as role_scope_code,
  c.description,
  c.sort_order,
  c.is_active,
  'Backfilled from USER_ROLE code master' as memo,
  'legacy-role-bridge' as last_source,
  'seed.permission-foundation' as last_activity,
  current_timestamp as updated_at
from common.cm_code_m c
where c.code_group = 'USER_ROLE'
on conflict (role_code) do update
set role_name = excluded.role_name,
    role_scope_code = excluded.role_scope_code,
    description = excluded.description,
    sort_order = excluded.sort_order,
    is_active = excluded.is_active,
    memo = excluded.memo,
    last_source = excluded.last_source,
    last_activity = excluded.last_activity,
    updated_at = current_timestamp;

update common.cm_permission_m
set is_active = false,
    memo = 'Retired: PMS customer master editing belongs to BMS/Admin/common organization surfaces',
    last_source = 'permission-foundation-seed',
    last_activity = 'seed.permission-foundation',
    updated_at = current_timestamp
where permission_code = 'pms.customer.manage';

insert into common.cm_permission_m (
  permission_code, permission_name, domain_code, permission_axis,
  description, sort_order, is_active, memo,
  last_source, last_activity, updated_at
)
values
  ('system.override', '시스템 관리자 override', 'common', 'action', '도메인 권한 계산을 우회하는 시스템 관리자 override 권한', 10, true, 'Permission foundation seed', 'permission-foundation-seed', 'seed.permission-foundation', current_timestamp),
  ('common.user.manage', '사용자 관리', 'common', 'action', '공통 사용자 및 계정 관리 권한', 20, true, 'Permission foundation seed', 'permission-foundation-seed', 'seed.permission-foundation', current_timestamp),
  ('pms.code.manage', 'PMS 코드 관리', 'pms', 'action', 'PMS 코드 마스터 관리 권한', 100, true, 'Permission foundation seed', 'permission-foundation-seed', 'seed.permission-foundation', current_timestamp),
  ('pms.customer.read', 'PMS 고객사 조회', 'pms', 'action', 'PMS 프로젝트 실행 선택용 고객사 읽기 조회 권한', 110, true, 'Permission foundation seed', 'permission-foundation-seed', 'seed.permission-foundation', current_timestamp),
  ('pms.menu.manage', 'PMS 이전 메뉴 권한', 'pms', 'action', '공용 앱 메뉴·역할 관리로 전환되어 사용 종료된 권한', 120, false, 'Permission foundation seed', 'permission-foundation-seed', 'seed.permission-foundation', current_timestamp),
  ('sns.board.manage', 'SNS 게시판 관리', 'sns', 'action', 'SNS 게시판 관리 권한', 200, true, 'Permission foundation seed', 'permission-foundation-seed', 'seed.permission-foundation', current_timestamp),
  ('sns.skill.manage', 'SNS 스킬 관리', 'sns', 'action', 'SNS 스킬 관리 권한', 210, true, 'Permission foundation seed', 'permission-foundation-seed', 'seed.permission-foundation', current_timestamp)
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
    updated_at = current_timestamp
-- Existing legacy permissions are retired only by the guarded migration.
-- Fresh databases insert them inactive; reseeding must never reactivate them.
where excluded.permission_code <> 'pms.menu.manage';

insert into common.cm_role_permission_r (
  role_id, permission_id, is_active, memo, last_source, last_activity, updated_at
)
select
  r.role_id,
  p.permission_id,
  true as is_active,
  'Seeded admin baseline permission' as memo,
  'permission-foundation-seed' as last_source,
  'seed.permission-foundation' as last_activity,
  current_timestamp as updated_at
from common.cm_role_m r
join common.cm_permission_m p
  on p.permission_code in (
    'system.override',
    'common.user.manage',
    'pms.code.manage',
    'pms.customer.read',
    'sns.board.manage',
    'sns.skill.manage'
  )
where r.role_code = 'admin'
on conflict (role_id, permission_id) do update
set is_active = true,
    memo = excluded.memo,
    last_source = excluded.last_source,
    last_activity = excluded.last_activity,
    updated_at = current_timestamp;

commit;
