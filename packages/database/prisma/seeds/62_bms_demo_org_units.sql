-- =========================================================
-- BMS demo organization units
-- Purpose: 개발·데모 환경(apply_all_seeds)에서 BMS 사업부 매핑을 만든다.
-- Launch migration 20261211120000_bms_organization_scope 는 실행 시점에 있던 조직만 사업부로 옮기므로,
-- 마이그레이션 뒤에 시드로 만든 데모 조직(12_org_foundation_bridge.sql)은 매핑이 없어 BMS 등록이 막힌다.
-- 활성·영구·내부 사업 조직(business_unit)을 각자 사업부로 매핑한다(마이그레이션의 호환 매핑과 같은 형태).
-- 실제 조직은 조직·계정 입력 양식(BMS 사업부 키)으로 매핑하며 이 시드를 쓰지 않는다.
-- =========================================================

BEGIN;

INSERT INTO bms.bms_org_unit_m (org_id, division_org_id, memo, last_source, last_activity)
SELECT o.org_id, o.org_id, '데모 조직을 BMS 사업부로 매핑(데모 시드)', 'seed:bms-demo-org-units', 'bms.organization-unit.demo'
FROM common.cm_organization_m o
WHERE o.is_active AND o.org_class = 'permanent' AND o.scope = 'internal' AND o.org_type = 'business_unit'
ON CONFLICT (org_id) DO NOTHING;

COMMIT;
