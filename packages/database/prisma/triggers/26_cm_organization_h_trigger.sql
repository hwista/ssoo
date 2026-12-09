-- =========================================================
-- History Trigger: common.cm_organization_m -> common.cm_organization_h
-- Schema: common
-- =========================================================

CREATE OR REPLACE FUNCTION fn_cm_organization_h_trigger()
RETURNS TRIGGER AS $$
DECLARE
  v_history_seq BIGINT;
  v_record RECORD;
  v_event_type CHAR(1);
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_event_type := 'C';
    v_record := NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    v_event_type := 'U';
    v_record := NEW;
  ELSE
    v_event_type := 'D';
    v_record := OLD;
  END IF;

  SELECT COALESCE(MAX(history_seq), 0) + 1
  INTO v_history_seq
  FROM common.cm_organization_h
  WHERE org_id = v_record.org_id;

  INSERT INTO common.cm_organization_h (
    org_id, history_seq, event_type, event_at,
    org_code, source_code, org_name, org_type, org_class, scope, level_type, parent_org_id,
    is_active, memo, created_by, created_at, updated_by, updated_at,
    last_source, last_activity, transaction_id
  ) VALUES (
    v_record.org_id, v_history_seq, v_event_type, NOW(),
    v_record.org_code, v_record.source_code, v_record.org_name, v_record.org_type, v_record.org_class, v_record.scope, v_record.level_type, v_record.parent_org_id,
    v_record.is_active, v_record.memo, v_record.created_by, v_record.created_at, v_record.updated_by, v_record.updated_at,
    v_record.last_source, v_record.last_activity, v_record.transaction_id
  );

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  ELSE
    RETURN NEW;
  END IF;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_cm_organization_h ON common.cm_organization_m;

CREATE TRIGGER trg_cm_organization_h
AFTER INSERT OR UPDATE OR DELETE ON common.cm_organization_m
FOR EACH ROW EXECUTE FUNCTION fn_cm_organization_h_trigger();

COMMENT ON FUNCTION fn_cm_organization_h_trigger() IS '조직 마스터 히스토리 트리거 함수';
