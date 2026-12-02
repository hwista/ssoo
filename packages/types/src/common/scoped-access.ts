import type { SsooAppKey } from './auth';

/** A subject organization is membership; a scope organization is the protected data owner. */
export type AccessPrincipal =
  | { kind: 'user'; id: string }
  | { kind: 'organization'; id: string };

export type AccessScope =
  | { kind: 'platform' }
  | { kind: 'application'; application: SsooAppKey }
  | { kind: 'organization'; application: SsooAppKey; organizationId: string }
  | { kind: 'object'; application: SsooAppKey; objectType: string; objectId: string };

export interface AccessRoleDefinition {
  id: string;
  code: string;
  name: string;
  application: SsooAppKey | null;
  permissionCodes: string[];
  active: boolean;
}

export interface AccessRoleAssignment {
  id: string;
  principal: AccessPrincipal;
  roleId: string;
  scope: AccessScope;
  active: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  source: string;
}

export interface AccessPermissionException {
  id: string;
  principal: AccessPrincipal;
  permissionCode: string;
  scope: AccessScope;
  effect: 'grant' | 'revoke';
  active: boolean;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  reason: string;
}

/** Constructed on the server from authoritative admission and object ownership. */
export interface AccessEvaluationContext {
  userId: string;
  organizationIds: string[];
  application: SsooAppKey;
  permissionCode: string;
  organizationId?: string | null;
  objectType?: string | null;
  objectId?: string | null;
  admitted: boolean;
  evaluatedAt: string;
}

export type AccessEvidenceReason =
  | 'applied' | 'inactive' | 'not-started' | 'expired' | 'invalid-period'
  | 'different-principal' | 'different-scope' | 'missing-role' | 'inactive-role'
  | 'different-application' | 'permission-not-in-role' | 'different-permission';

export interface AccessDecisionEvidence {
  kind: 'role' | 'exception';
  id: string;
  roleId?: string;
  effect: 'grant' | 'revoke';
  reason: AccessEvidenceReason;
}

export interface AccessDecision {
  allowed: boolean;
  reason: 'not-admitted' | 'explicit-revoke' | 'granted' | 'not-granted' | 'protected-platform-role' | 'admission-restriction';
  evidence: AccessDecisionEvidence[];
}

export interface ApplicationAccessRole extends AccessRoleDefinition {
  scopeType: string;
  description: string | null;
  assignmentCount: number;
  revision: string;
}

export interface ApplicationAccessAssignment {
  id: string;
  principal: AccessPrincipal;
  principalName: string;
  roleId: string;
  roleName: string;
  scope: AccessScope;
  scopeName: string;
  effectiveFrom: string | null;
  effectiveTo: string | null;
  active: boolean;
  reason: string;
  revision: string;
}

export interface ApplicationPermissionCatalog {
  application: SsooAppKey;
  permissions: { permissionCode: string; permissionName: string; description: string | null }[];
  objectTypes: { type: string; label: string }[];
}

export interface AccessSubjectOption { id: string; label: string; }
