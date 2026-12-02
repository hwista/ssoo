-- PMS compatibility routes now authorize through pms.access.manage. Preserve
-- the former permission and grant history, but do not offer an inert capability
-- as a new role permission or menu visibility condition. Never upgrade grants.
DO $$
DECLARE legacy_id bigint;
BEGIN
  SELECT permission_id INTO legacy_id FROM common.cm_permission_m WHERE permission_code = 'pms.menu.manage';
  IF legacy_id IS NULL THEN RETURN; END IF;
  -- A customized installation must review its old display/assignment semantics
  -- explicitly. Retiring a referenced condition must not silently hide a menu.
  IF EXISTS (SELECT 1 FROM common.cm_menu_m WHERE required_permission_code = 'pms.menu.manage')
    OR EXISTS (SELECT 1 FROM common.cm_role_permission_r rp JOIN common.cm_role_m r USING (role_id)
      WHERE rp.permission_id = legacy_id AND rp.is_active AND r.role_code <> 'admin')
    OR EXISTS (SELECT 1 FROM common.cm_org_permission_r WHERE permission_id = legacy_id AND is_active)
    OR EXISTS (SELECT 1 FROM common.cm_user_permission_exception_r WHERE permission_id = legacy_id AND is_active)
    OR EXISTS (SELECT 1 FROM pms.pr_project_role_permission_r WHERE permission_id = legacy_id AND is_active)
  THEN
    RAISE EXCEPTION 'Review custom pms.menu.manage references before retiring the legacy capability; grants must not be upgraded automatically';
  END IF;
  UPDATE common.cm_permission_m
  SET is_active = false, permission_name = 'PMS 이전 메뉴 권한',
      description = '공용 앱 메뉴·역할 관리로 전환되어 사용 종료된 권한',
      memo = '기존 권한·역할 연결 이력 보존. 새 관리 권한 자동 부여 없음.',
      last_source = 'platform-access-migration', last_activity = 'permission.retire', updated_at = CURRENT_TIMESTAMP
  WHERE permission_id = legacy_id AND is_active;
END $$;
