-- BMS organization mapping (BMS 사업부), per-record access (실행 팀·참여 조직·할당 직원) and the 조직 내 직책 code AM.
-- Design: docs/bms/planning/2026-12-11-organization-scope-design.md. Organization and user IDs are application references (no cross-schema FK).

-- CreateTable
CREATE TABLE "bms"."bms_org_unit_m" (
    "org_id" BIGINT NOT NULL,
    "division_org_id" BIGINT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "memo" TEXT,
    "created_by" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_source" TEXT,
    "last_activity" TEXT,
    "transaction_id" UUID,

    CONSTRAINT "bms_org_unit_m_pkey" PRIMARY KEY ("org_id")
);

-- CreateTable
CREATE TABLE "bms"."bms_org_unit_h" (
    "org_id" BIGINT NOT NULL,
    "history_seq" BIGINT NOT NULL,
    "event_type" CHAR(1) NOT NULL,
    "event_at" TIMESTAMP(3) NOT NULL,
    "division_org_id" BIGINT NOT NULL,
    "is_active" BOOLEAN NOT NULL,
    "memo" TEXT,
    "created_by" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "last_source" TEXT,
    "last_activity" TEXT,
    "transaction_id" UUID,

    CONSTRAINT "pk_bms_org_unit_h" PRIMARY KEY ("org_id","history_seq")
);

-- CreateTable
CREATE TABLE "bms"."bms_record_access_r" (
    "record_access_id" BIGSERIAL NOT NULL,
    "target_type" VARCHAR(30) NOT NULL,
    "target_key" VARCHAR(80) NOT NULL,
    "access_kind" VARCHAR(30) NOT NULL,
    "org_id" BIGINT,
    "user_id" BIGINT,
    "access_level" VARCHAR(10) NOT NULL DEFAULT 'read',
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "released_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "memo" TEXT,
    "created_by" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_source" TEXT,
    "last_activity" TEXT,
    "transaction_id" UUID,

    CONSTRAINT "bms_record_access_r_pkey" PRIMARY KEY ("record_access_id")
);

-- CreateTable
CREATE TABLE "bms"."bms_record_access_h" (
    "record_access_id" BIGINT NOT NULL,
    "history_seq" BIGINT NOT NULL,
    "event_type" CHAR(1) NOT NULL,
    "event_at" TIMESTAMP(3) NOT NULL,
    "target_type" VARCHAR(30) NOT NULL,
    "target_key" VARCHAR(80) NOT NULL,
    "access_kind" VARCHAR(30) NOT NULL,
    "org_id" BIGINT,
    "user_id" BIGINT,
    "access_level" VARCHAR(10) NOT NULL,
    "assigned_at" TIMESTAMP(3) NOT NULL,
    "released_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL,
    "memo" TEXT,
    "created_by" BIGINT,
    "created_at" TIMESTAMP(3) NOT NULL,
    "updated_by" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "last_source" TEXT,
    "last_activity" TEXT,
    "transaction_id" UUID,

    CONSTRAINT "pk_bms_record_access_h" PRIMARY KEY ("record_access_id","history_seq")
);

-- CreateIndex
CREATE INDEX "ix_bms_org_unit_m_division" ON "bms"."bms_org_unit_m"("division_org_id", "is_active");

-- CreateIndex
CREATE INDEX "ix_bms_org_unit_h_event_at" ON "bms"."bms_org_unit_h"("event_at");

-- CreateIndex
CREATE INDEX "ix_bms_record_access_r_target" ON "bms"."bms_record_access_r"("target_type", "target_key", "is_active");

-- CreateIndex
CREATE INDEX "ix_bms_record_access_r_org" ON "bms"."bms_record_access_r"("org_id", "access_kind", "is_active");

-- CreateIndex
CREATE INDEX "ix_bms_record_access_r_user" ON "bms"."bms_record_access_r"("user_id", "is_active");

-- CreateIndex
CREATE INDEX "ix_bms_record_access_h_event_at" ON "bms"."bms_record_access_h"("event_at");

-- AddForeignKey
ALTER TABLE "bms"."bms_org_unit_m" ADD CONSTRAINT "fk_bms_org_unit_m_division" FOREIGN KEY ("division_org_id") REFERENCES "bms"."bms_org_unit_m"("org_id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Native shape rules (Prisma cannot express them).
ALTER TABLE bms.bms_record_access_r ADD CONSTRAINT ck_bms_record_access_r_shape CHECK (
  target_type IN ('opportunity', 'contract')
  AND access_level IN ('read', 'write')
  AND (
    (access_kind IN ('execution_team', 'participant_org') AND org_id IS NOT NULL AND user_id IS NULL)
    OR (access_kind = 'assigned_user' AND user_id IS NOT NULL AND org_id IS NULL)
  )
  AND (released_at IS NULL OR released_at >= assigned_at)
);
-- One active execution team per record; an organization or user is shared at most once per record.
CREATE UNIQUE INDEX ux_bms_record_access_r_execution ON bms.bms_record_access_r (target_type, target_key)
  WHERE is_active AND access_kind = 'execution_team';
CREATE UNIQUE INDEX ux_bms_record_access_r_org ON bms.bms_record_access_r (target_type, target_key, access_kind, org_id)
  WHERE is_active AND org_id IS NOT NULL;
CREATE UNIQUE INDEX ux_bms_record_access_r_user ON bms.bms_record_access_r (target_type, target_key, user_id)
  WHERE is_active AND user_id IS NOT NULL;

-- History triggers (same source as prisma/triggers/91_*, 92_*).
CREATE OR REPLACE FUNCTION bms.fn_bms_org_unit_h_record() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE v_row bms.bms_org_unit_m%ROWTYPE; v_seq BIGINT;
BEGIN
 IF TG_OP = 'DELETE' THEN v_row := OLD; ELSE v_row := NEW; END IF;
 SELECT COALESCE(MAX(history_seq), 0) + 1 INTO v_seq FROM bms.bms_org_unit_h WHERE org_id = v_row.org_id;
 INSERT INTO bms.bms_org_unit_h (org_id, history_seq, event_type, event_at, division_org_id, is_active, memo, created_by, created_at, updated_by, updated_at, last_source, last_activity, transaction_id)
 VALUES (v_row.org_id, v_seq, CASE TG_OP WHEN 'INSERT' THEN 'C' WHEN 'UPDATE' THEN 'U' ELSE 'D' END, NOW(), v_row.division_org_id, v_row.is_active, v_row.memo, v_row.created_by, v_row.created_at, v_row.updated_by, v_row.updated_at, v_row.last_source, v_row.last_activity, v_row.transaction_id);
 IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END; $$;
DROP TRIGGER IF EXISTS trg_bms_org_unit_m_h_record ON bms.bms_org_unit_m;
CREATE TRIGGER trg_bms_org_unit_m_h_record AFTER INSERT OR UPDATE OR DELETE ON bms.bms_org_unit_m
FOR EACH ROW EXECUTE FUNCTION bms.fn_bms_org_unit_h_record();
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

-- 조직 내 직책 (cm_user_org_r.position_code). AM decides BMS division-wide scope.
INSERT INTO common.cm_code_m (code_group, code_value, display_name_ko, display_name_en, description, sort_order, last_source, last_activity)
VALUES ('ORG_DUTY', 'AM', 'AM', 'Account Manager', '고객·영업기회·계약·사업계획을 맡는 영업 대표. BMS에서 소속 사업부 전체를 본다.', 10,
        'migration:bms-organization-scope', 'code.seed')
ON CONFLICT (code_group, code_value) DO NOTHING;

-- Compatibility mapping. Before this migration the organization holding a BMS approval was itself the business
-- organization that owned BMS data. Each active internal organization that holds an active BMS approval or owns BMS
-- data keeps that role as its own division, so approved people do not lose access on deploy. Operators then attach
-- teams to their division and correct the mapping in BMS 설정 > 조직 매핑.
INSERT INTO bms.bms_org_unit_m (org_id, division_org_id, memo, last_source, last_activity)
SELECT o.org_id, o.org_id, '이전 승인 조직을 사업부로 유지(마이그레이션)', 'migration:bms-organization-scope', 'bms.organization-unit.compat'
FROM common.cm_organization_m o
WHERE o.is_active AND o.org_class = 'permanent' AND o.scope = 'internal'
  AND (
    EXISTS (SELECT 1 FROM common.cm_service_grant_m g
            WHERE g.org_id = o.org_id AND g.service_code = 'bms' AND g.source_code = 'approval' AND g.is_active
              AND (g.expires_at IS NULL OR g.expires_at > now()))
    OR EXISTS (SELECT 1 FROM bms.bms_customer_m r WHERE r.owner_organization_id = o.org_id AND r.is_active)
    OR EXISTS (SELECT 1 FROM bms.bms_opportunity_m r WHERE r.owner_organization_id = o.org_id AND r.is_active)
    OR EXISTS (SELECT 1 FROM bms.bms_contract_m r WHERE r.owner_organization_id = o.org_id AND r.is_active)
    OR EXISTS (SELECT 1 FROM bms.bms_business_plan_m r WHERE r.owner_organization_id = o.org_id AND r.is_active)
  )
ON CONFLICT (org_id) DO NOTHING;
