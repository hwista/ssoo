-- BMS 업무 코드(수금조건·사업구분·계열구분·인력등급)를 확정 목록으로 맞춘다.
-- 1) bms 스키마의 이력(_h)이 아닌 BASE TABLE에 저장된 business_type·industry_line·payment_term_code 값을
--    확정 코드값으로 바꾼다(대응표는 seeds/59_bms_demo_code_values.sql 과 같다).
--    대응표에 없고 목록에도 없는 계열(industry_line)은 Z(기타계열)로 바꾼다.
--    대응표에 없고 목록에도 없는 사업구분·수금조건이 남으면 중단한다(사람이 대응을 정한 뒤 다시 실행).
--    비어 있는 값(NULL, 공백)은 바꾸지 않는다. 이력(_h) 테이블의 기존 행은 고치지 않는다.
--    값이 합쳐져 유일 인덱스가 겹치면 테이블·열을 알려 주고 중단한다.
-- 2) 목록에 없는 코드는 지우고(cm_code_h 트리거가 삭제 이력을 남긴다), 목록의 코드는 이름·정렬순서를 맞추고 활성화한다.
-- 목록은 seeds/57_bms_launch_operations.sql 과 같아야 한다(db:contract:test TC-DB-11 이 확인).
BEGIN;

CREATE TEMP TABLE bms_business_code_final (
  code_group TEXT NOT NULL,
  code_value TEXT NOT NULL,
  display_name_ko TEXT NOT NULL,
  sort_order INTEGER NOT NULL,
  PRIMARY KEY (code_group, code_value)
) ON COMMIT DROP;

INSERT INTO bms_business_code_final (code_group, code_value, display_name_ko, sort_order) VALUES
  ('payment_term', 'A', '즉시 현금', 1),
  ('payment_term', 'B', '현금 - 당월말', 2),
  ('payment_term', 'C', '현금 - 익월말', 3),
  ('payment_term', 'D', '현금 - 10일 이내', 4),
  ('payment_term', 'E', '현금 - 15일 이내', 5),
  ('payment_term', 'F', '현금 - 20일 이내', 6),
  ('payment_term', 'G', '현금 - 30일 이내', 7),
  ('payment_term', 'H', '현금 - 45일 이내', 8),
  ('payment_term', 'I', '현금 - 60일 이내', 9),
  ('payment_term', 'J', '현금 - 90일 이내', 10),
  ('payment_term', 'K', '현금 - 120일 이내', 11),
  ('payment_term', 'L', '고객기준', 12),
  ('payment_term', 'M', '현금 - 익월 10일', 13),
  ('payment_term', 'N', '현금 - 익월 15일', 14),
  ('payment_term', 'O', '현금 - 익월 25일', 15),
  ('payment_term', 'P', '어음 - 30일', 16),
  ('payment_term', 'Q', '어음 - 50일', 17),
  ('payment_term', 'R', '어음 - 60일', 18),
  ('payment_term', 'S', '어음 - 90일', 19),
  ('payment_term', 'T', '어음 - 120일', 20),
  ('payment_term', 'U', '어음 - 150일', 21),
  ('biz_type', 'A', 'AMS', 1),
  ('biz_type', 'SI', 'SI/대내', 2),
  ('biz_type', 'SO', 'SI/대외', 3),
  ('biz_type', 'M', '유지보수', 4),
  ('biz_type', 'G', '상품', 5),
  ('group_type', 'A', '전선계열', 1),
  ('group_type', 'B', '엠트론계열', 2),
  ('group_type', 'Z', '기타계열', 3),
  ('labor_grade', '초급', '초급', 10),
  ('labor_grade', '중급', '중급', 20),
  ('labor_grade', '고급', '고급', 30),
  ('labor_grade', '특2급', '특2급', 40),
  ('labor_grade', '특1급', '특1급', 50);

-- 저장 열 → 코드 그룹
CREATE TEMP TABLE bms_business_code_column (
  column_name TEXT PRIMARY KEY,
  code_group TEXT NOT NULL
) ON COMMIT DROP;

INSERT INTO bms_business_code_column (column_name, code_group) VALUES
  ('business_type', 'biz_type'),
  ('industry_line', 'group_type'),
  ('payment_term_code', 'payment_term');

-- 이전 값 → 확정 코드값 (seeds/59_bms_demo_code_values.sql 과 같은 대응)
CREATE TEMP TABLE bms_business_code_map (
  column_name TEXT NOT NULL,
  old_value TEXT NOT NULL,
  new_value TEXT NOT NULL,
  PRIMARY KEY (column_name, old_value)
) ON COMMIT DROP;

INSERT INTO bms_business_code_map (column_name, old_value, new_value) VALUES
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
  ('industry_line', '공공/서비스', 'Z'),
  -- 수금조건 (payment_term)
  ('payment_term_code', '계약즉시', 'A'),
  ('payment_term_code', 'NET30', 'G'),
  ('payment_term_code', 'NET60', 'I'),
  ('payment_term_code', 'monthly', 'L'),
  ('payment_term_code', 'quarterly', 'L'),
  ('payment_term_code', '분할납부', 'L');

DO $$
DECLARE
  target RECORD;
  leftover TEXT;
BEGIN
  FOR target IN
    SELECT c.table_name::TEXT AS table_name, c.column_name::TEXT AS column_name, m.code_group
      FROM information_schema.columns c
      JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
      JOIN bms_business_code_column m ON m.column_name = c.column_name
     WHERE c.table_schema = 'bms'
       AND t.table_type = 'BASE TABLE'
       AND c.table_name NOT LIKE '%\_h' ESCAPE '\'
     ORDER BY c.table_name, c.column_name
  LOOP
    BEGIN
      -- 대응표의 이전 값을 확정 코드값으로
      EXECUTE format(
        'UPDATE bms.%I t SET %I = m.new_value FROM bms_business_code_map m WHERE m.column_name = %L AND btrim(t.%I) = m.old_value',
        target.table_name, target.column_name, target.column_name, target.column_name
      );
      -- 앞뒤 공백만 다른 확정 코드값은 공백을 뗀다
      EXECUTE format(
        'UPDATE bms.%I t SET %I = btrim(t.%I) WHERE t.%I <> btrim(t.%I) AND btrim(t.%I) IN (SELECT code_value FROM bms_business_code_final WHERE code_group = %L)',
        target.table_name, target.column_name, target.column_name, target.column_name, target.column_name, target.column_name, target.code_group
      );
      -- 목록 밖 계열은 기타계열(Z)
      IF target.column_name = 'industry_line' THEN
        EXECUTE format(
          'UPDATE bms.%I t SET %I = %L WHERE btrim(coalesce(t.%I, %L)) <> %L AND t.%I NOT IN (SELECT code_value FROM bms_business_code_final WHERE code_group = %L)',
          target.table_name, target.column_name, 'Z', target.column_name, '', '', target.column_name, target.code_group
        );
      END IF;
    EXCEPTION WHEN unique_violation THEN
      RAISE EXCEPTION 'BMS business code conversion would merge rows in bms.%.% (unique index collision: %). Resolve the duplicates before rerunning.',
        target.table_name, target.column_name, SQLERRM;
    END;

    -- 남은 목록 밖 사업구분·수금조건은 중단(사람이 대응을 정한다)
    IF target.column_name <> 'industry_line' THEN
      EXECUTE format(
        'SELECT string_agg(DISTINCT quote_literal(t.%I), %L) FROM bms.%I t WHERE btrim(coalesce(t.%I, %L)) <> %L AND t.%I NOT IN (SELECT code_value FROM bms_business_code_final WHERE code_group = %L)',
        target.column_name, ', ', target.table_name, target.column_name, '', '', target.column_name, target.code_group
      ) INTO leftover;
      IF leftover IS NOT NULL THEN
        RAISE EXCEPTION 'bms.%.% holds values outside the fixed % code list: %. Decide their mapping before rerunning.',
          target.table_name, target.column_name, target.code_group, leftover;
      END IF;
    END IF;
  END LOOP;
END $$;

DELETE FROM common.cm_code_m c
 WHERE c.code_group IN (SELECT DISTINCT code_group FROM bms_business_code_final)
   AND NOT EXISTS (
     SELECT 1 FROM bms_business_code_final f
      WHERE f.code_group = c.code_group AND f.code_value = c.code_value
   );

INSERT INTO common.cm_code_m (
  code_group, code_value, display_name_ko, description, sort_order,
  is_active, memo, last_source, last_activity, updated_at
)
SELECT code_group, code_value, display_name_ko, 'BMS 업무 코드', sort_order,
       true, 'BMS 업무 코드 확정 목록', 'bms-business-codes-migration', 'migration.bms-business-codes', CURRENT_TIMESTAMP
  FROM bms_business_code_final
ON CONFLICT (code_group, code_value) DO UPDATE
SET display_name_ko = EXCLUDED.display_name_ko,
    description = EXCLUDED.description,
    sort_order = EXCLUDED.sort_order,
    is_active = true,
    memo = EXCLUDED.memo,
    last_source = EXCLUDED.last_source,
    last_activity = EXCLUDED.last_activity,
    updated_at = CURRENT_TIMESTAMP;

COMMIT;
