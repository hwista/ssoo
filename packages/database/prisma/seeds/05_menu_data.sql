-- =========================================================
-- Seed: 05_menu_data.sql
-- PMS launch IA menu baseline
--
-- 원칙:
-- - 홈은 고정 탭(HOME_TAB)으로 항상 제공되므로 PMS 좌측 메뉴에는 중복 노출하지 않는다.
-- - PMS 좌측 메뉴는 프로젝트 실행/운영 업무 entry 만 노출한다.
-- - 요청/제안/수행/전환은 PMS 단계 목록으로 노출하며 BMS 원장 편집을 소유하지 않는다.
-- - PMS 코드/메뉴/권한과 개별 업무는 이름 있는 정식 메뉴로 제공한다.
-- =========================================================

begin;

-- ============================================
-- 일반 업무 메뉴 (is_admin_menu = false)
-- ============================================

-- 홈 / 대시보드: 고정 탭으로만 제공한다. 좌측 메뉴에는 중복 노출하지 않는다.
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('dashboard', '홈', 'Home', 'menu', '/home', 'LayoutDashboard', 0, 1, false, false, '고정 홈 탭에서 제공되는 전체 운영 요약과 역할별 운영 포커스', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_name_en = EXCLUDED.menu_name_en,
  menu_type = EXCLUDED.menu_type,
  menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  menu_level = EXCLUDED.menu_level,
  is_visible = EXCLUDED.is_visible,
  is_admin_menu = EXCLUDED.is_admin_menu,
  description = EXCLUDED.description,
  is_active = false,
  updated_at = CURRENT_TIMESTAMP;

-- 내 프로젝트: 실제 업무를 이어갈 프로젝트 entry
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('my-projects', '내 프로젝트', 'My Projects', 'menu', '/my-projects', 'FolderTree', 1, 1, true, false, '담당/고정/최근 프로젝트에서 업무를 이어가는 기본 공간', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_name_en = EXCLUDED.menu_name_en,
  menu_type = EXCLUDED.menu_type,
  menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  menu_level = EXCLUDED.menu_level,
  is_visible = EXCLUDED.is_visible,
  is_admin_menu = EXCLUDED.is_admin_menu,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- 조치 필요: 지금 처리/확인해야 하는 항목 queue
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('action-required', '조치 필요', 'Action Required', 'menu', '/action-required', 'Star', 2, 1, true, false, '프로젝트별로 흩어진 지금 처리하거나 확인해야 하는 항목', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_name_en = EXCLUDED.menu_name_en,
  menu_type = EXCLUDED.menu_type,
  menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  menu_level = EXCLUDED.menu_level,
  is_visible = EXCLUDED.is_visible,
  is_admin_menu = EXCLUDED.is_admin_menu,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- 종료/전환: closeout readiness queue
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('closeout', '종료/전환', 'Closeout', 'menu', '/closeout', 'ArrowRightLeft', 3, 1, true, false, '종료 가능 여부와 전환 병목을 확인하는 closeout queue', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_name_en = EXCLUDED.menu_name_en,
  menu_type = EXCLUDED.menu_type,
  menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  menu_level = EXCLUDED.menu_level,
  is_visible = EXCLUDED.is_visible,
  is_admin_menu = EXCLUDED.is_admin_menu,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- 전체 운영 현황: PMO/상위 관리자용 portfolio overview
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('operations-overview', '전체 운영 현황', 'Operations Overview', 'menu', '/operations', 'LayoutDashboard', 4, 1, true, false, '상위 관리자와 PMO가 프로젝트 병목, 부하, 종료 후보를 보는 운영 현황', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_name_en = EXCLUDED.menu_name_en,
  menu_type = EXCLUDED.menu_type,
  menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  menu_level = EXCLUDED.menu_level,
  is_visible = EXCLUDED.is_visible,
  is_admin_menu = EXCLUDED.is_admin_menu,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- ============================================
-- 숨김 메뉴: 프로그램 방식으로 열리는 상세/legacy route
-- ============================================

-- 프로젝트 상세 (목록/큐에서 클릭 시 오픈)
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('project.detail', '프로젝트 상세', 'Project Detail', 'menu', '/project/detail', 'FileText', 99, 1, false, false, '프로젝트 상세 조회 및 실행 활동', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_path = EXCLUDED.menu_path,
  is_visible = false,
  is_admin_menu = false,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- 요청 등록은 BMS/PMS handoff 재정렬 전까지 직접 노출하지 않는다.
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('request.create', '요청 등록', 'Create Request', 'menu', '/request/create', 'Plus', 98, 1, false, false, 'legacy 요청 등록 route - BMS handoff 정렬 전까지 좌측 메뉴 비노출', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_path = EXCLUDED.menu_path,
  is_visible = false,
  is_admin_menu = false,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- 관리자 기준정보: 런칭 피드백용 PMS 실행 자산 마스터 조회 entry
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('admin.master', '기준정보', 'Master Data', 'menu', '/admin/master', 'Database', 10, 1, true, true, 'PMS 실행 자산 기준정보 조회', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_name_en = EXCLUDED.menu_name_en,
  menu_type = EXCLUDED.menu_type,
  menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  menu_level = EXCLUDED.menu_level,
  is_visible = EXCLUDED.is_visible,
  is_admin_menu = EXCLUDED.is_admin_menu,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- 관리자 템플릿: 산출물/종료조건 그룹 템플릿 운영 entry
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_name_en, menu_type, menu_path, icon, sort_order, menu_level, is_visible, is_admin_menu, description, updated_at)
VALUES ('admin.templates', '템플릿 관리', 'Template Management', 'menu', '/admin/templates', 'LayoutTemplate', 11, 1, true, true, 'PMS 산출물·종료조건 템플릿 승인, 버전, 복구 운영', CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name,
  menu_name_en = EXCLUDED.menu_name_en,
  menu_type = EXCLUDED.menu_type,
  menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon,
  sort_order = EXCLUDED.sort_order,
  menu_level = EXCLUDED.menu_level,
  is_visible = EXCLUDED.is_visible,
  is_admin_menu = EXCLUDED.is_admin_menu,
  description = EXCLUDED.description,
  is_active = true,
  updated_at = CURRENT_TIMESTAMP;

-- ============================================
-- legacy/status/admin 메뉴 비활성화
-- ============================================
-- 상태 기반 요청/제안/수행/전환 메뉴는 업무 queue IA 로 대체한다.
-- 시스템 관리자 메뉴는 우측 프로필 > 설정 shell 로 이동 예정이다.
-- 단, admin.master 는 PMS 실행 자산 기준정보 런칭 피드백 entry 로 유지한다.
UPDATE common.cm_menu_m
SET is_active = false,
    is_visible = false,
    updated_at = CURRENT_TIMESTAMP
WHERE menu_code IN (
  'request', 'request.list',
  'proposal', 'proposal.list',
  'execution', 'execution.list',
  'transition', 'transition.list',
  'admin', 'admin.user', 'admin.role', 'admin.menu', 'admin.code', 'admin.customer', 'admin.dept',
  'opportunity', 'contract', 'project', 'closing', 'handoff', 'operation',
  'project.list', 'request.customer', 'request.customer.list', 'request.customer.create'
);


-- Function discovery baseline: official entries remain visible alongside convenience queues.
-- Named PMS function entries. Existing work queues and owner mutations are preserved.
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_type, menu_path, icon, sort_order, menu_level, parent_menu_id, is_visible, is_admin_menu, is_active, updated_at)
VALUES
  ('work.information', '프로젝트 기본정보·연결', 'menu', '/work?program=information', 'FileText', 20, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.stage', '단계 진행·이력', 'menu', '/work?program=stage', 'ArrowRightLeft', 21, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.members', '프로젝트 멤버', 'menu', '/work?program=members', 'Users', 22, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.tasks', '작업 관리', 'menu', '/work?program=tasks', 'ListTodo', 23, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.wbs', 'WBS 계획', 'menu', '/work?program=wbs', 'FolderTree', 24, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.effort', '공수 기록', 'menu', '/work?program=effort', 'Clock', 25, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.objectives', '목표 관리', 'menu', '/work?program=objectives', 'Flag', 26, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.milestones', '마일스톤 관리', 'menu', '/work?program=milestones', 'Calendar', 27, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.issues', '이슈 관리', 'menu', '/work?program=issues', 'AlertCircle', 28, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.requirements', '요구사항 관리', 'menu', '/work?program=requirements', 'ClipboardList', 29, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.risks', '리스크 관리', 'menu', '/work?program=risks', 'Shield', 30, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.changes', '변경요청 관리', 'menu', '/work?program=changes', 'GitBranch', 31, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.events', '이벤트 관리', 'menu', '/work?program=events', 'Calendar', 32, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.deliverables', '산출물 관리', 'menu', '/work?program=deliverables', 'FileOutput', 33, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.conditions', '종료조건 관리', 'menu', '/work?program=conditions', 'ClipboardCheck', 34, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.handoffs', '인수인계', 'menu', '/work?program=handoffs', 'Handshake', 35, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.feedback', '피드백 관리', 'menu', '/work?program=feedback', 'MessageSquareText', 36, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.reports', '보고 발행·승인', 'menu', '/work?program=reports', 'FileText', 37, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('work.reviews', '리뷰 일정·결과', 'menu', '/work?program=reviews', 'Calendar', 38, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('request', '요청 목록', 'menu', '/request', 'FileText', 5, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('proposal', '제안 참조 목록', 'menu', '/proposal', 'Send', 6, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('execution', '수행 목록', 'menu', '/execution', 'FolderKanban', 7, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('transition', '전환 목록', 'menu', '/transition', 'ArrowRightLeft', 8, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('request.create', '프로젝트 등록', 'menu', '/request/create', 'Plus', 0, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('admin.code', 'PMS 코드 관리', 'menu', '/admin/code', 'Code', 12, 1, NULL, true, true, true, CURRENT_TIMESTAMP),
  ('admin.menu', 'PMS 메뉴 관리', 'menu', '/admin/menu', 'Settings', 13, 1, NULL, true, true, true, CURRENT_TIMESTAMP),
  ('admin.role', 'PMS 메뉴 권한', 'menu', '/admin/role', 'Shield', 14, 1, NULL, true, true, true, CURRENT_TIMESTAMP),
  ('project.settings', '프로젝트 사용 설정', 'menu', '/project-settings', 'Settings', 80, 1, NULL, true, false, true, CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name, menu_type = EXCLUDED.menu_type, menu_path = EXCLUDED.menu_path,
  icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order, menu_level = 1, parent_menu_id = NULL,
  is_visible = true, is_admin_menu = EXCLUDED.is_admin_menu, is_active = true, updated_at = CURRENT_TIMESTAMP;

commit;

-- Three-level PMS navigation baseline (same placement as the versioned migration).
begin;
-- Existing imported history can be ahead of its sequence. Never reuse or lower an issued number.
LOCK TABLE common.cm_menu_m, common.cm_menu_h IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  -- Fresh databases install history triggers/sequences after migrations and seed.
  IF to_regclass('common.cm_menu_h_seq') IS NOT NULL THEN
    PERFORM setval('common.cm_menu_h_seq', GREATEST(
      COALESCE((SELECT MAX(history_seq) FROM common.cm_menu_h), 1),
      (SELECT last_value FROM common.cm_menu_h_seq)
    ), true);
  END IF;
END $$;

-- Three-level navigation only. Preserve destination IDs, paths, visibility and all access/favorite records.
INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_type, menu_path, icon, sort_order, menu_level, parent_menu_id, is_visible, is_admin_menu, is_active, updated_at)
VALUES
  ('nav.operations', '프로젝트 운영', 'group', NULL, 'FolderTree', 1, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('nav.delivery', '계획·실행', 'group', NULL, 'FolderTree', 2, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('nav.control', '통제·검토', 'group', NULL, 'FolderTree', 3, 1, NULL, true, false, true, CURRENT_TIMESTAMP),
  ('nav.admin', 'PMS 관리', 'group', NULL, 'FolderTree', 4, 1, NULL, true, true, true, CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name, menu_type = 'group', menu_path = NULL,
  icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order, menu_level = EXCLUDED.menu_level,
  parent_menu_id = EXCLUDED.parent_menu_id, is_visible = true,
  is_admin_menu = EXCLUDED.is_admin_menu, is_active = true, updated_at = CURRENT_TIMESTAMP;

INSERT INTO common.cm_menu_m (menu_code, menu_name, menu_type, menu_path, icon, sort_order, menu_level, parent_menu_id, is_visible, is_admin_menu, is_active, updated_at)
VALUES
  ('nav.operations.portfolio', '등록·현황', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.operations'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.operations.stages', '단계별 목록', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.operations'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.operations.setup', '프로젝트 구성·설정', 'group', NULL, 'FolderTree', 3, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.operations'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.delivery.schedule', '목표·일정', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.delivery'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.delivery.tasks', '작업·WBS·공수', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.delivery'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.control.controls', '이슈·요구·리스크·변경', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.control'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.control.closeout', '산출물·종료·인계', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.control'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.control.review', '피드백·보고·리뷰', 'group', NULL, 'FolderTree', 3, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.control'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.admin.assets', '실행 자산·템플릿', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.admin'), true, true, true, CURRENT_TIMESTAMP),
  ('nav.admin.configuration', '코드·메뉴·권한', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM common.cm_menu_m WHERE menu_code = 'nav.admin'), true, true, true, CURRENT_TIMESTAMP)
ON CONFLICT (menu_code) DO UPDATE SET
  menu_name = EXCLUDED.menu_name, menu_type = 'group', menu_path = NULL,
  icon = EXCLUDED.icon, sort_order = EXCLUDED.sort_order, menu_level = EXCLUDED.menu_level,
  parent_menu_id = EXCLUDED.parent_menu_id, is_visible = true,
  is_admin_menu = EXCLUDED.is_admin_menu, is_active = true, updated_at = CURRENT_TIMESTAMP;

WITH placement(menu_code, parent_code, position) AS (VALUES
  ('request.create', 'nav.operations.portfolio', 1),
  ('my-projects', 'nav.operations.portfolio', 2),
  ('action-required', 'nav.operations.portfolio', 3),
  ('closeout', 'nav.operations.portfolio', 4),
  ('operations-overview', 'nav.operations.portfolio', 5),
  ('request', 'nav.operations.stages', 1),
  ('proposal', 'nav.operations.stages', 2),
  ('execution', 'nav.operations.stages', 3),
  ('transition', 'nav.operations.stages', 4),
  ('work.information', 'nav.operations.setup', 1),
  ('work.stage', 'nav.operations.setup', 2),
  ('work.members', 'nav.operations.setup', 3),
  ('project.settings', 'nav.operations.setup', 4),
  ('work.objectives', 'nav.delivery.schedule', 1),
  ('work.milestones', 'nav.delivery.schedule', 2),
  ('work.events', 'nav.delivery.schedule', 3),
  ('work.tasks', 'nav.delivery.tasks', 1),
  ('work.wbs', 'nav.delivery.tasks', 2),
  ('work.effort', 'nav.delivery.tasks', 3),
  ('work.issues', 'nav.control.controls', 1),
  ('work.requirements', 'nav.control.controls', 2),
  ('work.risks', 'nav.control.controls', 3),
  ('work.changes', 'nav.control.controls', 4),
  ('work.deliverables', 'nav.control.closeout', 1),
  ('work.conditions', 'nav.control.closeout', 2),
  ('work.handoffs', 'nav.control.closeout', 3),
  ('work.feedback', 'nav.control.review', 1),
  ('work.reports', 'nav.control.review', 2),
  ('work.reviews', 'nav.control.review', 3),
  ('admin.master', 'nav.admin.assets', 1),
  ('admin.templates', 'nav.admin.assets', 2),
  ('admin.code', 'nav.admin.configuration', 1),
  ('admin.menu', 'nav.admin.configuration', 2),
  ('admin.role', 'nav.admin.configuration', 3))
UPDATE common.cm_menu_m AS leaf
SET parent_menu_id = parent.menu_id, menu_level = 3, sort_order = placement.position,
    updated_at = CURRENT_TIMESTAMP
FROM placement JOIN common.cm_menu_m AS parent ON parent.menu_code = placement.parent_code
WHERE leaf.menu_code = placement.menu_code;
commit;
