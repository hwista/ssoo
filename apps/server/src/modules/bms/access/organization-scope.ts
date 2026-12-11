/**
 * BMS organization scope (docs/bms/planning/2026-12-11-organization-scope-design.md).
 *
 * BMS data is owned by a BMS division. Each BMS organization maps explicitly to its division
 * (bms.bms_org_unit_m); a division maps to itself. Scope comes from the person's BMS-approved memberships:
 * - a team member reads the records whose execution team is that team and the division-level data (goals);
 * - an AM or the leader of a team, and the leader of the division, read and write the whole division;
 * - a plain member of the division organization reads the whole division;
 * - the leader of an unmapped organization above divisions reads every division below it.
 * The role (viewer/user/manager) stays on the membership's approval grant: `via` names that membership.
 */

export const BMS_AM_DUTY = 'AM';

export interface BmsScopeMembership {
  orgId: bigint;
  isLeader: boolean;
  duty: string | null;
}

export interface BmsOrgUnitRow {
  orgId: bigint;
  divisionOrgId: bigint;
}

export interface BmsOrgNode {
  orgId: bigint;
  parentOrgId: bigint | null;
}

export interface BmsDivisionAccess {
  write: boolean;
  via: bigint;
}

export interface BmsTeamAccess {
  divisionOrgId: bigint;
  via: bigint;
}

export interface BmsOrganizationScope {
  /** Division-wide access to every record of the division. */
  divisions: Map<bigint, BmsDivisionAccess>;
  /** Execution-team access: records whose execution team is the key. */
  teams: Map<bigint, BmsTeamAccess>;
  /** Divisions whose division-level data (goals, plans, customers) the person reads, with the granting membership. */
  divisionData: Map<bigint, bigint>;
  /** Memberships held as AM: shares to these organizations (participant_org) reach the person. */
  amOrgIds: Set<bigint>;
}

/** Memberships must already be limited to active ones with an active BMS approval grant on that organization. */
export function resolveBmsOrganizationScope(
  memberships: BmsScopeMembership[],
  units: BmsOrgUnitRow[],
  nodes: BmsOrgNode[],
): BmsOrganizationScope {
  const unitByOrg = new Map(units.map((unit) => [unit.orgId, unit]));
  const parentByOrg = new Map(nodes.map((node) => [node.orgId, node.parentOrgId]));
  const scope: BmsOrganizationScope = { divisions: new Map(), teams: new Map(), divisionData: new Map(), amOrgIds: new Set() };
  const grantDivision = (divisionOrgId: bigint, write: boolean, via: bigint) => {
    const current = scope.divisions.get(divisionOrgId);
    if (!current || (write && !current.write)) scope.divisions.set(divisionOrgId, { write, via });
  };

  for (const membership of memberships) {
    const isAm = membership.duty === BMS_AM_DUTY;
    if (isAm) scope.amOrgIds.add(membership.orgId);
    const unit = unitByOrg.get(membership.orgId);
    if (unit) {
      const divisionOrgId = unit.divisionOrgId;
      if (!unitByOrg.has(divisionOrgId)) continue;
      if (unit.orgId === divisionOrgId) grantDivision(divisionOrgId, membership.isLeader, membership.orgId);
      else if (membership.isLeader || isAm) grantDivision(divisionOrgId, true, membership.orgId);
      else {
        scope.teams.set(membership.orgId, { divisionOrgId, via: membership.orgId });
        if (!scope.divisionData.has(divisionOrgId)) scope.divisionData.set(divisionOrgId, membership.orgId);
      }
      continue;
    }
    if (!membership.isLeader) continue;
    for (const division of units) {
      if (division.orgId !== division.divisionOrgId) continue;
      if (isProperAncestor(membership.orgId, division.orgId, parentByOrg)) grantDivision(division.orgId, false, membership.orgId);
    }
  }
  for (const [divisionOrgId, access] of scope.divisions) scope.divisionData.set(divisionOrgId, access.via);
  return scope;
}

function isProperAncestor(ancestor: bigint, orgId: bigint, parentByOrg: Map<bigint, bigint | null>): boolean {
  const seen = new Set<bigint>();
  for (let cursor = parentByOrg.get(orgId) ?? null; cursor !== null && !seen.has(cursor); cursor = parentByOrg.get(cursor) ?? null) {
    if (cursor === ancestor) return true;
    seen.add(cursor);
  }
  return false;
}

/** The division an organization belongs to in BMS, or null when it does not use BMS. */
export function divisionOf(orgId: bigint, units: BmsOrgUnitRow[]): bigint | null {
  return units.find((unit) => unit.orgId === orgId)?.divisionOrgId ?? null;
}
