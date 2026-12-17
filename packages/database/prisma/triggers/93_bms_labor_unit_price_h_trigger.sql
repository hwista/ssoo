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
