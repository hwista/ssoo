-- BMS 사이드바에 '내부인력 단가'(/labor-unit-prices)를 추가한다.
-- 사이드바는 sort_order, menu_id 순으로 정렬하므로 sort_order 20(사업계획대비실적 Preview와 같은 값)으로 두면
-- 기존 메뉴 순서를 바꾸지 않고 '사업계획대비실적 Preview' 다음, '내부원가 등록'(21) 앞에 놓인다.
-- BMS 메뉴는 역할-메뉴 행 없이 required_permission_code로 노출을 정한다(권한은 20261217110000에서 부여).
INSERT INTO common.cm_menu_m (
  application_code, menu_code, menu_name, menu_type, parent_menu_id, menu_path, icon,
  sort_order, menu_level, required_permission_code, default_access_type, search_keywords,
  description, last_source, last_activity, updated_at
) VALUES (
  'bms', 'bms.labor-unit-price', '내부인력 단가', 'menu', NULL, '/labor-unit-prices', 'CircleDollarSign',
  20, 1, 'bms.labor-unit-price.read', 'read', '인력 등급 단가 표준원가 SI판가 M/M',
  'BMS 사업연도·인력등급별 내부인력 단가', 'launch-migration', 'bms-labor-unit-price-menu', CURRENT_TIMESTAMP
)
ON CONFLICT (menu_code) DO NOTHING;
