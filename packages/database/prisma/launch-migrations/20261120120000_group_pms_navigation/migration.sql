BEGIN;
-- Existing imported history can be ahead of its sequence. Never reuse or lower an issued number.
LOCK TABLE pms.cm_menu_m, pms.cm_menu_h IN SHARE ROW EXCLUSIVE MODE;
DO $$
BEGIN
  -- Fresh databases install history triggers/sequences after migrations and seed.
  IF to_regclass('pms.cm_menu_h_seq') IS NOT NULL THEN
    PERFORM setval('pms.cm_menu_h_seq', GREATEST(
      COALESCE((SELECT MAX(history_seq) FROM pms.cm_menu_h), 1),
      (SELECT last_value FROM pms.cm_menu_h_seq)
    ), true);
  END IF;
END $$;

-- Three-level navigation only. Preserve destination IDs, paths, visibility and all access/favorite records.
INSERT INTO pms.cm_menu_m (menu_code, menu_name, menu_type, menu_path, icon, sort_order, menu_level, parent_menu_id, is_visible, is_admin_menu, is_active, updated_at)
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

INSERT INTO pms.cm_menu_m (menu_code, menu_name, menu_type, menu_path, icon, sort_order, menu_level, parent_menu_id, is_visible, is_admin_menu, is_active, updated_at)
VALUES
  ('nav.operations.portfolio', '등록·현황', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.operations'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.operations.stages', '단계별 목록', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.operations'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.operations.setup', '프로젝트 구성·설정', 'group', NULL, 'FolderTree', 3, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.operations'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.delivery.schedule', '목표·일정', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.delivery'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.delivery.tasks', '작업·WBS·공수', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.delivery'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.control.controls', '이슈·요구·리스크·변경', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.control'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.control.closeout', '산출물·종료·인계', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.control'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.control.review', '피드백·보고·리뷰', 'group', NULL, 'FolderTree', 3, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.control'), true, false, true, CURRENT_TIMESTAMP),
  ('nav.admin.assets', '실행 자산·템플릿', 'group', NULL, 'FolderTree', 1, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.admin'), true, true, true, CURRENT_TIMESTAMP),
  ('nav.admin.configuration', '코드·메뉴·권한', 'group', NULL, 'FolderTree', 2, 2, (SELECT menu_id FROM pms.cm_menu_m WHERE menu_code = 'nav.admin'), true, true, true, CURRENT_TIMESTAMP)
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
UPDATE pms.cm_menu_m AS leaf
SET parent_menu_id = parent.menu_id, menu_level = 3, sort_order = placement.position,
    updated_at = CURRENT_TIMESTAMP
FROM placement JOIN pms.cm_menu_m AS parent ON parent.menu_code = placement.parent_code
WHERE leaf.menu_code = placement.menu_code;
COMMIT;
