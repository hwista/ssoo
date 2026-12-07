-- Optional customer name per CRM business plan row (사업계획 등록 그리드 '고객사').
-- Existing rows stay empty; the row upsert API stores an empty string when it is not entered.
ALTER TABLE crm.crm_business_plan_line_d ADD COLUMN customer_name VARCHAR(200) NOT NULL DEFAULT '';
