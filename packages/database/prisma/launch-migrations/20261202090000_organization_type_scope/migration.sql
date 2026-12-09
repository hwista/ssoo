-- Normalize organization shapes without replacing IDs, memberships or history.
BEGIN;
LOCK TABLE common.cm_organization_m IN SHARE ROW EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM common.cm_organization_m
    WHERE org_type NOT IN ('company', 'division', 'department', 'team', 'internal', 'external', 'headquarters', 'business_unit')) THEN
    RAISE EXCEPTION 'Unknown organization type: review before organization normalization';
  END IF;
  IF EXISTS (
    WITH RECURSIVE reachable AS (
      SELECT org_id FROM common.cm_organization_m WHERE parent_org_id IS NULL
      UNION
      SELECT child.org_id FROM common.cm_organization_m child JOIN reachable parent ON child.parent_org_id = parent.org_id
    ) SELECT 1 FROM common.cm_organization_m org WHERE NOT EXISTS (SELECT 1 FROM reachable WHERE reachable.org_id = org.org_id)
  ) THEN
    RAISE EXCEPTION 'Organization hierarchy contains a cycle or missing parent';
  END IF;
END $$;

WITH normalized AS (
  SELECT org_id,
    CASE org_type
      WHEN 'division' THEN 'headquarters'
      WHEN 'department' THEN 'business_unit'
      WHEN 'external' THEN 'company'
      WHEN 'internal' THEN CASE level_type
        WHEN 'corporation' THEN 'company'
        WHEN 'middle' THEN 'headquarters'
        WHEN 'team' THEN 'team'
        ELSE 'business_unit' END
      ELSE org_type END AS new_type,
    CASE WHEN parent_org_id IS NULL AND org_type = 'external' THEN 'external' ELSE scope END AS new_scope
  FROM common.cm_organization_m
)
UPDATE common.cm_organization_m org SET
  org_type = normalized.new_type, scope = normalized.new_scope,
  updated_at = CURRENT_TIMESTAMP, last_source = 'organization-type-scope-migration', last_activity = 'organization.normalize'
FROM normalized WHERE org.org_id = normalized.org_id
  AND (org.org_type IS DISTINCT FROM normalized.new_type OR org.scope IS DISTINCT FROM normalized.new_scope);

WITH RECURSIVE hierarchy AS (
  SELECT org_id, scope FROM common.cm_organization_m WHERE parent_org_id IS NULL
  UNION ALL
  SELECT child.org_id, parent.scope FROM common.cm_organization_m child JOIN hierarchy parent ON child.parent_org_id = parent.org_id
)
UPDATE common.cm_organization_m org SET scope = hierarchy.scope,
  updated_at = CURRENT_TIMESTAMP, last_source = 'organization-type-scope-migration', last_activity = 'organization.inherit-scope'
FROM hierarchy WHERE org.org_id = hierarchy.org_id AND org.scope IS DISTINCT FROM hierarchy.scope;

ALTER TABLE common.cm_organization_m ADD CONSTRAINT ck_cm_organization_m_type
  CHECK (org_type IN ('company', 'headquarters', 'business_unit', 'team'));
ALTER TABLE common.cm_organization_m ADD CONSTRAINT ck_cm_organization_m_scope
  CHECK (scope IN ('internal', 'external'));
COMMIT;
