-- Optional customer name per BMS business plan row (사업계획 등록 그리드 '고객사').
-- Ported from GitLab CRM 20261204090000_crm_business_plan_customer_name.
-- Existing rows stay empty; the row upsert API and the XLSX import store an empty string when it is not entered.
ALTER TABLE bms.bms_business_plan_line_d ADD COLUMN customer_name VARCHAR(200) NOT NULL DEFAULT '';
