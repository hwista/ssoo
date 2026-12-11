CREATE OR REPLACE FUNCTION bms.fn_bms_record_access_h_record() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_row bms.bms_record_access_r%ROWTYPE; v_seq BIGINT;
BEGIN
 IF TG_OP = 'DELETE' THEN v_row := OLD; ELSE v_row := NEW; END IF;
 SELECT COALESCE(MAX(history_seq), 0) + 1 INTO v_seq FROM bms.bms_record_access_h WHERE record_access_id = v_row.record_access_id;
 INSERT INTO bms.bms_record_access_h (record_access_id, history_seq, event_type, event_at, target_type, target_key, access_kind, org_id, user_id, access_level, assigned_at, released_at, is_active, memo, created_by, created_at, updated_by, updated_at, last_source, last_activity, transaction_id)
 VALUES (v_row.record_access_id, v_seq, CASE TG_OP WHEN 'INSERT' THEN 'C' WHEN 'UPDATE' THEN 'U' ELSE 'D' END, NOW(), v_row.target_type, v_row.target_key, v_row.access_kind, v_row.org_id, v_row.user_id, v_row.access_level, v_row.assigned_at, v_row.released_at, v_row.is_active, v_row.memo, v_row.created_by, v_row.created_at, v_row.updated_by, v_row.updated_at, v_row.last_source, v_row.last_activity, v_row.transaction_id);
 IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END; $$;
DROP TRIGGER IF EXISTS trg_bms_record_access_r_h_record ON bms.bms_record_access_r;
CREATE TRIGGER trg_bms_record_access_r_h_record AFTER INSERT OR UPDATE OR DELETE ON bms.bms_record_access_r
FOR EACH ROW EXECUTE FUNCTION bms.fn_bms_record_access_h_record();
