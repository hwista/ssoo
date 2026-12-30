-- 20261217100000_bms_business_codes 가 바꾸지 않은 저장 필터 열(business_type_filter·industry_line_filter)을
-- 같은 대응표로 확정 코드값에 맞춘다(결함 대장 R5-S11).
-- 대상: bms 스키마의 이력(_h)이 아닌 BASE TABLE 중 두 열을 가진 테이블
--       (bms_business_plan_m, bms_cost_plan_accounting_handoff_m). 이력(_h)의 기존 행은 고치지 않는다.
-- 규칙은 20261217100000 과 같다.
--   비어 있는 값(NULL, 공백)은 그대로 둔다. 대응표의 이전 값은 확정 코드값으로, 앞뒤 공백만 다른 확정 코드값은 공백을 뗀다.
--   목록 밖 계열 필터는 기타계열(Z)로 바꾼다. 목록 밖 사업구분 필터가 남으면 중단한다(사람이 대응을 정한 뒤 다시 실행).
-- 회계 인계 원장은 활성 행이 필터 조합마다 하나여야 한다(ux_bms_cost_plan_accounting_handoff_m_active_basis).
--   변환 뒤 같은 조합이 되는 활성 행은 가장 최근 저장 행만 남기고 나머지를 비활성으로 돌린다.
--   서버가 새 인계를 저장할 때 이전 활성 행을 처리하는 방식과 같게, 작성·증빙 단계 행은 상태를 replaced 로 바꾼다.
-- 대응표는 20261217100000 의 business_type·industry_line 행과 같아야 한다(db:contract:test TC-DB-15 가 확인).
BEGIN;

CREATE TEMP TABLE bms_business_code_filter_final (
  code_group TEXT NOT NULL,
  code_value TEXT NOT NULL,
  PRIMARY KEY (code_group, code_value)
) ON COMMIT DROP;

INSERT INTO bms_business_code_filter_final (code_group, code_value) VALUES
  ('biz_type', 'A'),
  ('biz_type', 'SI'),
  ('biz_type', 'SO'),
  ('biz_type', 'M'),
  ('biz_type', 'G'),
  ('group_type', 'A'),
  ('group_type', 'B'),
  ('group_type', 'Z');

CREATE TEMP TABLE bms_business_code_filter_map (
  column_name TEXT NOT NULL,
  old_value TEXT NOT NULL,
  new_value TEXT NOT NULL,
  PRIMARY KEY (column_name, old_value)
) ON COMMIT DROP;

INSERT INTO bms_business_code_filter_map (column_name, old_value, new_value) VALUES
  -- 사업구분 (biz_type)
  ('business_type', '내부SI', 'SI'),
  ('business_type', 'SI 구축', 'SI'),
  ('business_type', '외부SI', 'SO'),
  ('business_type', '클라우드 전환', 'SO'),
  ('business_type', 'AI/분석', 'SO'),
  ('business_type', 'AMS', 'A'),
  ('business_type', 'Cloud MSP', 'A'),
  ('business_type', 'SM', 'M'),
  -- 계열구분 (group_type)
  ('industry_line', 'LS전선', 'A'),
  ('industry_line', '가온전선', 'A'),
  ('industry_line', '전력/제조', 'A'),
  ('industry_line', '엠트론', 'B'),
  ('industry_line', '대외', 'Z'),
  ('industry_line', '삼성', 'Z'),
  ('industry_line', '현대', 'Z'),
  ('industry_line', '현대자동차', 'Z'),
  ('industry_line', '반도체/제조', 'Z'),
  ('industry_line', '자동차/제조', 'Z'),
  ('industry_line', '전자/제조', 'Z'),
  ('industry_line', '철강/제조', 'Z'),
  ('industry_line', '화학/제조', 'Z'),
  ('industry_line', 'IT/플랫폼', 'Z'),
  ('industry_line', '공공/서비스', 'Z');

-- 필터 값 하나를 확정 코드값으로 바꾼 결과. 바꿀 수 없는 사업구분은 원래 값을 돌려준다(아래에서 중단).
CREATE FUNCTION pg_temp.bms_business_code_filter_value(p_column TEXT, p_value TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
AS $$
  SELECT CASE
    WHEN p_value IS NULL OR btrim(p_value) = '' THEN p_value
    WHEN EXISTS (
      SELECT 1 FROM bms_business_code_filter_map m WHERE m.column_name = p_column AND m.old_value = btrim(p_value)
    ) THEN (
      SELECT m.new_value FROM bms_business_code_filter_map m WHERE m.column_name = p_column AND m.old_value = btrim(p_value)
    )
    WHEN btrim(p_value) IN (
      SELECT f.code_value FROM bms_business_code_filter_final f
       WHERE f.code_group = CASE p_column WHEN 'business_type' THEN 'biz_type' ELSE 'group_type' END
    ) THEN btrim(p_value)
    WHEN p_column = 'industry_line' THEN 'Z'
    ELSE p_value
  END
$$;

-- 변환 뒤 활성 조합이 겹치는 회계 인계 행은 최근 저장 행만 남긴다.
WITH ranked AS (
  SELECT h.cost_plan_accounting_handoff_id AS id,
         row_number() OVER (
           PARTITION BY h.owner_organization_id, h.target_year,
                        pg_temp.bms_business_code_filter_value('business_type', h.business_type_filter),
                        pg_temp.bms_business_code_filter_value('industry_line', h.industry_line_filter),
                        h.region_filter, h.search_filter
           ORDER BY h.saved_at DESC NULLS LAST, h.cost_plan_accounting_handoff_id DESC
         ) AS rank_in_basis
    FROM bms.bms_cost_plan_accounting_handoff_m h
   WHERE h.is_active = true
)
UPDATE bms.bms_cost_plan_accounting_handoff_m h
   SET is_active = false,
       status_code = CASE WHEN h.status_code IN ('snapshot-created', 'execution-evidence-updated') THEN 'replaced' ELSE h.status_code END,
       updated_at = CURRENT_TIMESTAMP,
       last_source = 'bms-business-code-filters-migration',
       last_activity = 'migration.bms-business-code-filters.deactivate-merged-basis'
  FROM ranked r
 WHERE h.cost_plan_accounting_handoff_id = r.id
   AND r.rank_in_basis > 1;

UPDATE bms.bms_cost_plan_accounting_handoff_m h
   SET business_type_filter = pg_temp.bms_business_code_filter_value('business_type', h.business_type_filter),
       industry_line_filter = pg_temp.bms_business_code_filter_value('industry_line', h.industry_line_filter),
       updated_at = CURRENT_TIMESTAMP,
       last_source = 'bms-business-code-filters-migration',
       last_activity = 'migration.bms-business-code-filters'
 WHERE h.business_type_filter IS DISTINCT FROM pg_temp.bms_business_code_filter_value('business_type', h.business_type_filter)
    OR h.industry_line_filter IS DISTINCT FROM pg_temp.bms_business_code_filter_value('industry_line', h.industry_line_filter);

UPDATE bms.bms_business_plan_m p
   SET business_type_filter = pg_temp.bms_business_code_filter_value('business_type', p.business_type_filter),
       industry_line_filter = pg_temp.bms_business_code_filter_value('industry_line', p.industry_line_filter),
       updated_at = CURRENT_TIMESTAMP,
       last_source = 'bms-business-code-filters-migration',
       last_activity = 'migration.bms-business-code-filters'
 WHERE p.business_type_filter IS DISTINCT FROM pg_temp.bms_business_code_filter_value('business_type', p.business_type_filter)
    OR p.industry_line_filter IS DISTINCT FROM pg_temp.bms_business_code_filter_value('industry_line', p.industry_line_filter);

DO $$
DECLARE
  leftover TEXT;
BEGIN
  SELECT string_agg(DISTINCT quote_literal(v.business_type_filter), ', ')
    INTO leftover
    FROM (
      SELECT business_type_filter FROM bms.bms_business_plan_m
      UNION ALL
      SELECT business_type_filter FROM bms.bms_cost_plan_accounting_handoff_m
    ) v
   WHERE btrim(coalesce(v.business_type_filter, '')) <> ''
     AND v.business_type_filter NOT IN (SELECT code_value FROM bms_business_code_filter_final WHERE code_group = 'biz_type');
  IF leftover IS NOT NULL THEN
    RAISE EXCEPTION 'BMS business_type_filter holds values outside the fixed biz_type code list: %. Decide their mapping before rerunning.', leftover;
  END IF;
END $$;

COMMIT;
