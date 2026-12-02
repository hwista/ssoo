-- Common scope-aware role assignments. Additive: legacy assignments remain unchanged.
BEGIN;
-- AlterTable
ALTER TABLE "common"."cm_role_m" ADD COLUMN     "application_code" TEXT;

-- AlterTable
ALTER TABLE "common"."cm_role_h" ADD COLUMN     "application_code" TEXT;

-- CreateTable
CREATE TABLE "common"."cm_access_role_assignment_r" (
    "assignment_id" BIGSERIAL NOT NULL,
    "principal_kind" TEXT NOT NULL,
    "principal_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,
    "scope_kind" TEXT NOT NULL,
    "application_code" TEXT,
    "organization_id" BIGINT,
    "object_type" TEXT,
    "object_id" TEXT,
    "scope_key" TEXT NOT NULL,
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "memo" TEXT,
    "created_by" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_source" TEXT,
    "last_activity" TEXT,
    "transaction_id" UUID,

    CONSTRAINT "cm_access_role_assignment_r_pkey" PRIMARY KEY ("assignment_id")
);

-- CreateTable
CREATE TABLE "common"."cm_access_role_assignment_h" (
    "assignment_id" BIGINT NOT NULL,
    "history_seq" BIGINT NOT NULL,
    "event_type" CHAR(1) NOT NULL,
    "event_at" TIMESTAMP(3) NOT NULL,
    "principal_kind" TEXT NOT NULL,
    "principal_id" BIGINT NOT NULL,
    "role_id" BIGINT NOT NULL,
    "scope_kind" TEXT NOT NULL,
    "application_code" TEXT,
    "organization_id" BIGINT,
    "object_type" TEXT,
    "object_id" TEXT,
    "scope_key" TEXT NOT NULL,
    "effective_from" TIMESTAMP(3),
    "effective_to" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL,
    "memo" TEXT,
    "created_by" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "last_source" TEXT,
    "last_activity" TEXT,
    "transaction_id" UUID,

    CONSTRAINT "cm_access_role_assignment_h_pkey" PRIMARY KEY ("assignment_id","history_seq")
);

-- CreateIndex
CREATE INDEX "ix_cm_access_role_assignment_subject" ON "common"."cm_access_role_assignment_r"("application_code", "principal_kind", "principal_id");

-- CreateIndex
CREATE UNIQUE INDEX "cm_access_role_assignment_r_principal_kind_principal_id_rol_key" ON "common"."cm_access_role_assignment_r"("principal_kind", "principal_id", "role_id", "scope_key");

-- CreateIndex
CREATE INDEX "ix_cm_access_role_assignment_h_event" ON "common"."cm_access_role_assignment_h"("event_at");

-- AddForeignKey
ALTER TABLE "common"."cm_access_role_assignment_r" ADD CONSTRAINT "cm_access_role_assignment_r_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "common"."cm_role_m"("role_id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE common.cm_access_role_assignment_r ADD CONSTRAINT ck_access_assignment_principal
  CHECK (principal_kind IN ('user','organization') AND principal_id > 0);
ALTER TABLE common.cm_access_role_assignment_r ADD CONSTRAINT ck_access_assignment_period
  CHECK (effective_from IS NULL OR effective_to IS NULL OR effective_from < effective_to);
ALTER TABLE common.cm_access_role_assignment_r ADD CONSTRAINT ck_access_assignment_scope
  CHECK (
    (scope_kind='platform' AND application_code IS NULL AND organization_id IS NULL AND object_type IS NULL AND object_id IS NULL AND scope_key='platform') OR
    (application_code IN ('admin','crm','pms','dms','sns') AND (
      (scope_kind='application' AND organization_id IS NULL AND object_type IS NULL AND object_id IS NULL AND scope_key='application:'||application_code) OR
      (scope_kind='organization' AND organization_id > 0 AND organization_id IS NOT NULL AND object_type IS NULL AND object_id IS NULL AND scope_key='organization:'||application_code||':'||organization_id::text) OR
      (scope_kind='object' AND organization_id IS NULL AND object_type IS NOT NULL AND object_id IS NOT NULL AND length(object_type)>0 AND length(object_id)>0 AND scope_key='object:'||application_code||':'||object_type||':'||object_id)
    ) AND application_code IS NOT NULL)
  );
ALTER TABLE common.cm_role_m ADD CONSTRAINT ck_role_application
  CHECK (application_code IS NULL OR application_code IN ('admin','crm','pms','dms','sns'));
-- =========================================================
-- History Trigger: common.cm_role_m -> common.cm_role_h
-- Schema: common
-- =========================================================

CREATE OR REPLACE FUNCTION fn_cm_role_h_trigger()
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
  FROM common.cm_role_h
  WHERE role_id = v_record.role_id;

  INSERT INTO common.cm_role_h (
    role_id, history_seq, event_type, event_at,
    role_code, role_name, role_scope_code, application_code, description, sort_order,
    is_active, memo, created_by, created_at, updated_by, updated_at,
    last_source, last_activity, transaction_id
  ) VALUES (
    v_record.role_id, v_history_seq, v_event_type, NOW(),
    v_record.role_code, v_record.role_name, v_record.role_scope_code, v_record.application_code, v_record.description, v_record.sort_order,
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
CREATE TRIGGER trg_cm_access_role_assignment_h
AFTER INSERT OR UPDATE OR DELETE ON common.cm_access_role_assignment_r
FOR EACH ROW EXECUTE FUNCTION public.fn_cm_access_role_assignment_h_trigger();

-- App administration is a scoped function, never a platform-wide override.
INSERT INTO common.cm_permission_m(permission_code,permission_name,domain_code,permission_axis,description,sort_order,is_active,last_source,last_activity,updated_at)
SELECT app||'.access.manage',label||' 메뉴·권한 관리',app,'action','선택한 앱의 메뉴·역할·할당 관리',900,true,'platform-access-migration','permission.register',CURRENT_TIMESTAMP
FROM (VALUES ('admin','Admin'),('pms','PMS'),('crm','CRM')) AS apps(app,label)
ON CONFLICT (permission_code) DO NOTHING;

-- Preserve legacy project-role meaning in the common role/permission store.
-- Original rows/history remain an archival migration source; runtime reads move to common.
INSERT INTO common.cm_role_m(role_code,role_name,role_scope_code,application_code,description,is_active,last_source,last_activity,updated_at)
SELECT DISTINCT 'pms.project-role.'||legacy.role_code,COALESCE(code.display_name_ko,legacy.role_code),'object:pms.project','pms',
  '프로젝트 참여 관계에 적용되는 역할',true,'platform-access-migration','project-role.import',CURRENT_TIMESTAMP
FROM pms.pr_project_role_permission_r legacy
LEFT JOIN common.cm_code_m code ON code.code_group='PROJECT_MEMBER_ROLE' AND code.code_value=legacy.role_code
ON CONFLICT(role_code) DO NOTHING;
INSERT INTO common.cm_role_permission_r(role_id,permission_id,is_active,memo,created_by,created_at,updated_by,updated_at,last_source,last_activity,transaction_id)
SELECT role.role_id,legacy.permission_id,legacy.is_active,legacy.memo,legacy.created_by,legacy.created_at,legacy.updated_by,legacy.updated_at,
 'platform-access-migration','project-role.import',legacy.transaction_id
FROM pms.pr_project_role_permission_r legacy
JOIN common.cm_role_m role ON role.role_code='pms.project-role.'||legacy.role_code AND role.application_code='pms'
ON CONFLICT(role_id,permission_id) DO NOTHING;
INSERT INTO common.cm_role_m(role_code,role_name,role_scope_code,application_code,description,is_active,last_source,last_activity,updated_at)
VALUES ('pms.project-owner','프로젝트 책임자','object:pms.project','pms','현재 책임자·책임 수준 참여·단계 책임 관계',true,'platform-access-migration','project-owner.import',CURRENT_TIMESTAMP)
ON CONFLICT(role_code) DO NOTHING;
INSERT INTO common.cm_role_permission_r(role_id,permission_id,is_active,last_source,last_activity,updated_at)
SELECT role.role_id,permission.permission_id,true,'platform-access-migration','project-owner.import',CURRENT_TIMESTAMP
FROM common.cm_role_m role CROSS JOIN common.cm_permission_m permission
WHERE role.role_code='pms.project-owner' AND permission.permission_code IN
 ('pms.project.manage','pms.project.member.manage','pms.project.work.manage','pms.project.deliverable.manage','pms.project.close-condition.manage','pms.project.stage.advance')
ON CONFLICT(role_id,permission_id) DO NOTHING;
COMMIT;
