-- =========================================================
-- Seed: 23_demo_verification_accounts.sql
-- 검증 전용 조직·계정(개발·데모 DB). 사용자 결정(2026-12-17): 검증 스크립트는 데모 계정 대신 검증 전용
-- 계정으로 로그인한다. 실제 DB에는 이 시드를 쓰지 않고, 조직·계정 입력 양식으로 같은 로그인ID를 만든다
-- (docs/common/guides/org-account-data.md).
--
-- 계정은 교체한 데모 계정과 같은 역할·서비스 권한을 가진다: qa.viewer = viewer.han(조회자),
-- qa.pm = pm.kim(매니저), qa.am = am.park(사용자). 주 소속은 검증 조직 QA이고, 교체한 계정의 데모 조직
-- (DEV·PM·SALES)을 겸직해 같은 데모 자료 범위를 본다. 비밀번호는 데모 계정과 같다(user123!).
-- department_code 는 비워 두어 사용자 동기화가 이 소속을 건드리지 않게 한다.
-- 12_org_foundation_bridge.sql 뒤, 40_platform_onboarding_bootstrap.sql 앞에 적용한다. 다시 실행해도 같다.
-- =========================================================

begin;

insert into common.cm_organization_m (
  source_code, org_name, org_type, scope, is_active,
  memo, last_source, last_activity, updated_at
)
values (
  'QA', '검증 전용 조직', 'business_unit', 'internal', true,
  '검증 스크립트 전용 조직(데모 시드)', 'SEED', 'demo_verification_accounts', current_timestamp
)
on conflict (source_code) do update set
  org_name = excluded.org_name,
  is_active = true,
  memo = excluded.memo,
  last_source = excluded.last_source,
  last_activity = excluded.last_activity,
  updated_at = current_timestamp;

insert into common.cm_user_m (
  user_name, display_name, email,
  department_code, position_code, employee_number,
  role_code, is_active, memo, created_at, updated_at, last_source, last_activity
)
values
  ('검증조회', 'QA Viewer', 'qa.viewer@ssoo.invalid', null, 'JUNIOR', null, 'viewer', true,
   '검증 전용 조회 계정(viewer.han 대체)', current_timestamp, current_timestamp, 'SEED', 'demo_verification_accounts'),
  ('검증매니저', 'QA PM', 'qa.pm@ssoo.invalid', null, 'MANAGER', null, 'manager', true,
   '검증 전용 매니저 계정(pm.kim 대체)', current_timestamp, current_timestamp, 'SEED', 'demo_verification_accounts'),
  ('검증사용자', 'QA AM', 'qa.am@ssoo.invalid', null, 'MANAGER', null, 'user', true,
   '검증 전용 사용자 계정(am.park 대체)', current_timestamp, current_timestamp, 'SEED', 'demo_verification_accounts')
on conflict (email) do update set
  user_name = excluded.user_name,
  display_name = excluded.display_name,
  department_code = null,
  position_code = excluded.position_code,
  role_code = excluded.role_code,
  is_active = true,
  memo = excluded.memo,
  updated_at = current_timestamp,
  last_source = excluded.last_source,
  last_activity = excluded.last_activity;

insert into common.cm_user_auth_m (
  user_id, login_id, password_hash, account_status_code,
  created_at, updated_at, last_source, last_activity
)
select u.user_id, v.login_id,
       '$2b$12$skh0QQm3kLdI/TRo70l5PelEFJYej6yelhhCICEau3J0V/DcLYI56',
       'active', current_timestamp, current_timestamp, 'SEED', 'demo_verification_accounts'
  from common.cm_user_m u
  join (values
    ('qa.viewer@ssoo.invalid', 'qa.viewer'),
    ('qa.pm@ssoo.invalid', 'qa.pm'),
    ('qa.am@ssoo.invalid', 'qa.am')
  ) as v(email, login_id) on v.email = u.email
on conflict (user_id) do update set
  login_id = excluded.login_id,
  password_hash = excluded.password_hash,
  account_status_code = excluded.account_status_code,
  updated_at = current_timestamp,
  last_source = excluded.last_source,
  last_activity = excluded.last_activity;

delete from common.cm_user_org_r
where memo = '검증 전용 계정 소속(데모 시드)';

insert into common.cm_user_org_r (
  user_id, org_id, is_primary, affiliation_role, position_code,
  effective_from, effective_to, is_active, memo,
  last_source, last_activity, updated_at
)
select u.user_id, o.org_id, v.is_primary, 'internal', u.position_code,
       null, null, true, '검증 전용 계정 소속(데모 시드)',
       'SEED', 'demo_verification_accounts', current_timestamp
  from (values
    ('qa.viewer@ssoo.invalid', 'QA', true),
    ('qa.viewer@ssoo.invalid', 'DEV', false),
    ('qa.pm@ssoo.invalid', 'QA', true),
    ('qa.pm@ssoo.invalid', 'PM', false),
    ('qa.am@ssoo.invalid', 'QA', true),
    ('qa.am@ssoo.invalid', 'SALES', false)
  ) as v(email, org_code, is_primary)
  join common.cm_user_m u on u.email = v.email
  join common.cm_organization_m o on o.source_code = v.org_code and o.scope = 'internal';

commit;
