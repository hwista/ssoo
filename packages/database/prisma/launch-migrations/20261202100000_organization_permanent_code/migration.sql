BEGIN;

LOCK TABLE common.cm_organization_m IN ACCESS EXCLUSIVE MODE;
ALTER TABLE common.cm_organization_m ADD COLUMN source_code TEXT;
ALTER TABLE common.cm_organization_h ADD COLUMN source_code TEXT;
CREATE UNIQUE INDEX cm_organization_m_source_code_key ON common.cm_organization_m(source_code);

-- Preserve issued codes and legacy department/customer lookup keys independently.
UPDATE common.cm_organization_m SET source_code = org_code;

CREATE SEQUENCE common.cm_organization_code_seq AS BIGINT MINVALUE 1 NO CYCLE;
SELECT setval('common.cm_organization_code_seq', greatest(coalesce(max(n), 0), 1), coalesce(max(n), 0) > 0)
FROM (
  SELECT substring(org_code FROM 5)::bigint AS n FROM common.cm_organization_m WHERE org_code ~ '^ORG-[0-9]+$'
  UNION ALL
  SELECT substring(org_code FROM 5)::bigint FROM common.cm_organization_h WHERE org_code ~ '^ORG-[0-9]+$'
) issued;

CREATE FUNCTION common.next_organization_code() RETURNS TEXT
LANGUAGE plpgsql VOLATILE AS $$
DECLARE serial_text TEXT; candidate TEXT;
BEGIN
  LOOP
    serial_text := nextval('common.cm_organization_code_seq')::text;
    candidate := 'ORG-' || lpad(serial_text, greatest(6, length(serial_text)), '0');
    -- Retired codes and legacy source keys must never be reissued.
    EXIT WHEN NOT EXISTS (SELECT 1 FROM common.cm_organization_m WHERE org_code = candidate OR source_code = candidate)
      AND NOT EXISTS (SELECT 1 FROM common.cm_organization_h WHERE org_code = candidate);
  END LOOP;
  RETURN candidate;
END;
$$;
ALTER TABLE common.cm_organization_m ALTER COLUMN org_code SET DEFAULT common.next_organization_code();

CREATE FUNCTION common.guard_organization_identity() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.org_code IS DISTINCT FROM OLD.org_code THEN
    RAISE EXCEPTION 'Organization code is permanent' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' AND NEW.source_code IS NULL THEN
    NEW.source_code := NEW.org_code;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER trg_cm_organization_identity
BEFORE INSERT OR UPDATE ON common.cm_organization_m
FOR EACH ROW EXECUTE FUNCTION common.guard_organization_identity();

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


COMMIT;
