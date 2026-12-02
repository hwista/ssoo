-- Registration is owned by the launch migration; this file refreshes the function.
CREATE OR REPLACE FUNCTION public.fn_cm_access_role_assignment_h_trigger()
RETURNS TRIGGER AS $$
DECLARE
  v_seq BIGINT;
  v_record RECORD;
BEGIN
  IF TG_OP = 'DELETE' THEN v_record := OLD; ELSE v_record := NEW; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('cm_access_role_assignment:' || v_record.assignment_id::text, 0));
  SELECT COALESCE(MAX(history_seq),0)+1 INTO v_seq FROM common.cm_access_role_assignment_h
    WHERE assignment_id=v_record.assignment_id;
  INSERT INTO common.cm_access_role_assignment_h
    (assignment_id,history_seq,event_type,event_at,principal_kind,principal_id,role_id,scope_kind,application_code,organization_id,object_type,object_id,scope_key,effective_from,effective_to,is_active,memo,created_by,created_at,updated_by,updated_at,last_source,last_activity,transaction_id)
  VALUES (v_record.assignment_id,v_seq,CASE TG_OP WHEN 'INSERT' THEN 'C' WHEN 'UPDATE' THEN 'U' ELSE 'D' END,NOW(),v_record.principal_kind,v_record.principal_id,v_record.role_id,v_record.scope_kind,v_record.application_code,v_record.organization_id,v_record.object_type,v_record.object_id,v_record.scope_key,v_record.effective_from,v_record.effective_to,v_record.is_active,v_record.memo,v_record.created_by,v_record.created_at,v_record.updated_by,v_record.updated_at,v_record.last_source,v_record.last_activity,v_record.transaction_id);
  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$ LANGUAGE plpgsql;
