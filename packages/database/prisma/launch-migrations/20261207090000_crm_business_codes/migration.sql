-- CRM 업무 코드(수금조건·사업구분·계열구분·인력등급)를 확정 목록으로 맞춘다.
-- 목록에 없는 코드는 지우고(cm_code_h 트리거가 삭제 이력을 남긴다), 목록의 코드는 이름·정렬순서를 맞추고 활성화한다.
-- 거래 데이터에 저장된 기존 값은 바꾸지 않는다. 코드에 없는 값은 화면에 저장된 값 그대로 보인다.
-- 목록은 seeds/57_crm_launch_operations.sql 과 같아야 한다(db:contract:test 가 확인).
WITH final_codes(code_group, code_value, display_name_ko, sort_order) AS (
  VALUES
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
  ('labor_grade', '특1급', '특1급', 50)
), removed AS (
  DELETE FROM common.cm_code_m c
   WHERE c.code_group IN ('payment_term', 'biz_type', 'group_type', 'labor_grade')
     AND NOT EXISTS (
       SELECT 1 FROM final_codes f
        WHERE f.code_group = c.code_group AND f.code_value = c.code_value
     )
  RETURNING c.code_id
)
INSERT INTO common.cm_code_m (
  code_group, code_value, display_name_ko, description, sort_order,
  is_active, memo, last_source, last_activity, updated_at
)
SELECT code_group, code_value, display_name_ko, 'CRM 업무 코드', sort_order,
       true, 'CRM 업무 코드 확정 목록', 'crm-business-codes-migration', 'migration.crm-business-codes', CURRENT_TIMESTAMP
  FROM final_codes
ON CONFLICT (code_group, code_value) DO UPDATE
SET display_name_ko = EXCLUDED.display_name_ko,
    description = EXCLUDED.description,
    sort_order = EXCLUDED.sort_order,
    is_active = true,
    memo = EXCLUDED.memo,
    last_source = EXCLUDED.last_source,
    last_activity = EXCLUDED.last_activity,
    updated_at = CURRENT_TIMESTAMP;
