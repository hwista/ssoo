-- BMS internal labor unit prices (ported from GitLab CRM 20261130090000_crm_labor_unit_prices): one monthly (KRW per man-month) standard cost and SI price
-- per business year and labor grade (common.cm_code_m code_group = 'labor_grade').
BEGIN;
CREATE TABLE bms.bms_labor_unit_price_m (
 labor_unit_price_id BIGSERIAL PRIMARY KEY,
"year" INTEGER NOT NULL, "labor_grade_code" TEXT NOT NULL,
"standard_cost_amount" BIGINT NOT NULL, "si_price_amount" BIGINT NOT NULL,
"is_active" BOOLEAN NOT NULL DEFAULT true, "memo" TEXT,
"created_by" BIGINT, "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"updated_by" BIGINT, "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
"last_source" TEXT, "last_activity" TEXT, "transaction_id" UUID);
CREATE UNIQUE INDEX ux_bms_labor_unit_price_m_year_grade ON bms.bms_labor_unit_price_m(year, labor_grade_code);
ALTER TABLE bms.bms_labor_unit_price_m ADD CONSTRAINT ck_bms_labor_unit_price_year CHECK (year BETWEEN 2000 AND 2100);
ALTER TABLE bms.bms_labor_unit_price_m ADD CONSTRAINT ck_bms_labor_unit_price_grade CHECK (btrim(labor_grade_code) <> '');
ALTER TABLE bms.bms_labor_unit_price_m ADD CONSTRAINT ck_bms_labor_unit_price_amounts CHECK (standard_cost_amount >= 0 AND si_price_amount >= 0);
CREATE TABLE bms.bms_labor_unit_price_h (
 labor_unit_price_id BIGINT NOT NULL, history_seq BIGINT NOT NULL, event_type CHAR(1) NOT NULL, event_at TIMESTAMP(3) NOT NULL,
"year" INTEGER NOT NULL, "labor_grade_code" TEXT NOT NULL,
"standard_cost_amount" BIGINT NOT NULL, "si_price_amount" BIGINT NOT NULL,
"is_active" BOOLEAN NOT NULL, "memo" TEXT,
"created_by" BIGINT, "created_at" TIMESTAMP(3) NOT NULL,
"updated_by" BIGINT, "updated_at" TIMESTAMP(3) NOT NULL,
"last_source" TEXT, "last_activity" TEXT, "transaction_id" UUID, CONSTRAINT pk_bms_labor_unit_price_h PRIMARY KEY (labor_unit_price_id, history_seq));
CREATE INDEX ix_bms_labor_unit_price_h_event_at ON bms.bms_labor_unit_price_h(event_at);
CREATE OR REPLACE FUNCTION bms.fn_bms_labor_unit_price_h_record() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_row bms.bms_labor_unit_price_m%ROWTYPE; v_seq BIGINT;
BEGIN
 IF TG_OP = 'DELETE' THEN v_row := OLD; ELSE v_row := NEW; END IF;
 SELECT COALESCE(MAX(history_seq), 0) + 1 INTO v_seq FROM bms.bms_labor_unit_price_h WHERE labor_unit_price_id = v_row.labor_unit_price_id;
 INSERT INTO bms.bms_labor_unit_price_h (labor_unit_price_id, history_seq, event_type, event_at, year, labor_grade_code, standard_cost_amount, si_price_amount, is_active, memo, created_by, created_at, updated_by, updated_at, last_source, last_activity, transaction_id)
 VALUES (v_row.labor_unit_price_id, v_seq, CASE TG_OP WHEN 'INSERT' THEN 'C' WHEN 'UPDATE' THEN 'U' ELSE 'D' END, NOW(), v_row.year, v_row.labor_grade_code, v_row.standard_cost_amount, v_row.si_price_amount, v_row.is_active, v_row.memo, v_row.created_by, v_row.created_at, v_row.updated_by, v_row.updated_at, v_row.last_source, v_row.last_activity, v_row.transaction_id);
 IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END; $$;
DROP TRIGGER IF EXISTS trg_bms_labor_unit_price_m_h_record ON bms.bms_labor_unit_price_m;
CREATE TRIGGER trg_bms_labor_unit_price_m_h_record AFTER INSERT OR UPDATE OR DELETE ON bms.bms_labor_unit_price_m
FOR EACH ROW EXECUTE FUNCTION bms.fn_bms_labor_unit_price_h_record();

INSERT INTO common.cm_permission_m (permission_code, permission_name, domain_code, permission_axis, description, sort_order, is_active, updated_at)
VALUES ('bms.labor-unit-price.read', 'BMS 내부인력 단가 조회', 'bms', 'action', 'BMS 사업연도·인력등급별 내부인력 단가 조회', 276, true, CURRENT_TIMESTAMP),
       ('bms.labor-unit-price.manage', 'BMS 내부인력 단가 관리', 'bms', 'action', 'BMS 내부인력 단가 등록·수정·삭제', 277, true, CURRENT_TIMESTAMP)
ON CONFLICT (permission_code) DO NOTHING;
INSERT INTO common.cm_role_permission_r (role_id, permission_id, is_active, updated_at)
SELECT r.role_id, p.permission_id, true, CURRENT_TIMESTAMP
FROM common.cm_role_m r CROSS JOIN common.cm_permission_m p
WHERE (p.permission_code = 'bms.labor-unit-price.read' AND r.role_code IN ('admin','manager','user','viewer'))
   OR (p.permission_code = 'bms.labor-unit-price.manage' AND r.role_code = 'admin')
ON CONFLICT (role_id, permission_id) DO NOTHING;
COMMIT;
