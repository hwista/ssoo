-- Named PMS function entries. Existing work queues and owner mutations are preserved.
INSERT INTO pms.cm_menu_m (menu_code, menu_name, menu_type, menu_path, icon, sort_order, menu_level, parent_menu_id, is_visible, is_admin_menu, is_active, updated_at)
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

INSERT INTO pms.cm_role_menu_r (role_code, menu_id, access_type, is_active, updated_at)
SELECT source.role_code, destination.menu_id, source.access_type, source.is_active, CURRENT_TIMESTAMP
FROM pms.cm_menu_m destination
JOIN pms.cm_menu_m basis ON basis.menu_code = CASE WHEN destination.is_admin_menu THEN 'admin.master' ELSE 'project.detail' END
JOIN pms.cm_role_menu_r source ON source.menu_id = basis.menu_id
WHERE destination.menu_code IN ('work.information', 'work.stage', 'work.members', 'work.tasks', 'work.wbs', 'work.effort', 'work.objectives', 'work.milestones', 'work.issues', 'work.requirements', 'work.risks', 'work.changes', 'work.events', 'work.deliverables', 'work.conditions', 'work.handoffs', 'work.feedback', 'work.reports', 'work.reviews', 'request', 'proposal', 'execution', 'transition', 'request.create', 'admin.code', 'admin.menu', 'admin.role', 'project.settings')
ON CONFLICT (role_code, menu_id) DO NOTHING;
