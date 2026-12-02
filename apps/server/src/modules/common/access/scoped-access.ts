import type {
  AccessDecision, AccessDecisionEvidence, AccessEvaluationContext, AccessEvidenceReason,
  AccessPermissionException, AccessPrincipal, AccessRoleAssignment, AccessRoleDefinition,
  AccessScope,
} from '@ssoo/types/common';

export function matchesAccessScope(scope: AccessScope, context: AccessEvaluationContext): boolean {
  switch (scope.kind) {
    case 'platform': return true;
    case 'application': return scope.application === context.application;
    case 'organization': return scope.application === context.application
      && Boolean(scope.organizationId) && scope.organizationId === context.organizationId;
    case 'object': return scope.application === context.application
      && Boolean(scope.objectType) && Boolean(scope.objectId)
      && scope.objectType === context.objectType && scope.objectId === context.objectId;
  }
}

function matchesPrincipal(principal: AccessPrincipal, context: AccessEvaluationContext): boolean {
  return Boolean(principal.id) && (principal.kind === 'user'
    ? principal.id === context.userId
    : context.organizationIds.includes(principal.id));
}

function assignmentStatus(
  entry: Pick<AccessRoleAssignment, 'principal' | 'scope' | 'active' | 'effectiveFrom' | 'effectiveTo'>,
  context: AccessEvaluationContext,
): AccessEvidenceReason {
  if (!entry.active) return 'inactive';
  if (!matchesPrincipal(entry.principal, context)) return 'different-principal';
  if (!matchesAccessScope(entry.scope, context)) return 'different-scope';
  const now = Date.parse(context.evaluatedAt);
  const start = entry.effectiveFrom === null ? -Infinity : Date.parse(entry.effectiveFrom);
  const end = entry.effectiveTo === null ? Infinity : Date.parse(entry.effectiveTo);
  if (Number.isNaN(now) || Number.isNaN(start) || Number.isNaN(end) || start >= end) return 'invalid-period';
  if (start > now) return 'not-started';
  if (end <= now) return 'expired';
  return 'applied';
}

export function effectiveAccessRoles(context: Omit<AccessEvaluationContext, 'permissionCode'>, roles: readonly AccessRoleDefinition[], assignments: readonly AccessRoleAssignment[]): AccessRoleDefinition[] {
  if (!context.admitted) return [];
  return roles.filter(role => role.active && (role.application === null || role.application === context.application)
    && assignments.some(assignment => assignment.roleId === role.id && assignmentStatus(assignment, { ...context, permissionCode: '' }) === 'applied'));
}

/** One evaluator for all apps. No menu paths, role names or domain-specific bypasses. */
export function evaluateScopedAccess(
  context: AccessEvaluationContext,
  roles: readonly AccessRoleDefinition[],
  assignments: readonly AccessRoleAssignment[],
  exceptions: readonly AccessPermissionException[],
): AccessDecision {
  const rolesById = new Map(roles.map(role => [role.id, role]));
  const evidence: AccessDecisionEvidence[] = assignments.map(assignment => {
    let reason = assignmentStatus(assignment, context);
    if (reason === 'applied') {
      const role = rolesById.get(assignment.roleId);
      if (!role) reason = 'missing-role';
      else if (!role.active) reason = 'inactive-role';
      else if (role.application !== null && role.application !== context.application) reason = 'different-application';
      else if (!role.permissionCodes.includes(context.permissionCode)) reason = 'permission-not-in-role';
    }
    return { kind: 'role', id: assignment.id, roleId: assignment.roleId, effect: 'grant', reason };
  });
  for (const exception of exceptions) {
    evidence.push({
      kind: 'exception', id: exception.id, effect: exception.effect,
      reason: exception.permissionCode !== context.permissionCode
        ? 'different-permission' : assignmentStatus(exception, context),
    });
  }
  // Admission is a prerequisite, never a role that an assignment can override.
  if (!context.admitted) return { allowed: false, reason: 'not-admitted', evidence };
  if (evidence.some(entry => entry.reason === 'applied' && entry.effect === 'revoke')) {
    return { allowed: false, reason: 'explicit-revoke', evidence };
  }
  const allowed = evidence.some(entry => entry.reason === 'applied' && entry.effect === 'grant');
  return { allowed, reason: allowed ? 'granted' : 'not-granted', evidence };
}
