import { describe, expect, it } from '@jest/globals';
import type { AccessEvaluationContext, AccessPermissionException, AccessRoleAssignment, AccessRoleDefinition, AccessScope } from '@ssoo/types/common';
import { evaluateScopedAccess } from './scoped-access.js';

const context: AccessEvaluationContext = {
  userId: '9007199254740993', organizationIds: ['10'], application: 'pms',
  permissionCode: 'pms.project.work.manage', organizationId: '20',
  objectType: 'pms.project', objectId: '30', admitted: true,
  evaluatedAt: '2026-11-23T00:00:00.000Z',
};
const role: AccessRoleDefinition = {
  id: 'r1', code: 'participant', name: '참여자', application: 'pms',
  permissionCodes: [context.permissionCode], active: true,
};
const assignment: AccessRoleAssignment = {
  id: 'a1', principal: { kind: 'user', id: context.userId }, roleId: role.id,
  scope: { kind: 'object', application: 'pms', objectType: 'pms.project', objectId: '30' },
  active: true, effectiveFrom: null, effectiveTo: null, source: 'test',
};
const revoke: AccessPermissionException = {
  id: 'e1', principal: assignment.principal, scope: assignment.scope,
  permissionCode: context.permissionCode, effect: 'revoke', active: true,
  effectiveFrom: null, effectiveTo: null, reason: '기간 중 작업 제한',
};

describe('platform scoped authorization contract', () => {
  it('denies by default', () => {
    expect(evaluateScopedAccess(context, [role], [], []).reason).toBe('not-granted');
  });
  it('keeps exact string IDs and grants only the assigned object', () => {
    expect(evaluateScopedAccess(context, [role], [assignment], []).allowed).toBe(true);
    expect(evaluateScopedAccess({ ...context, objectId: '31' }, [role], [assignment], []).allowed).toBe(false);
    expect(evaluateScopedAccess({ ...context, userId: '9007199254740992' }, [role], [assignment], []).allowed).toBe(false);
  });
  it.each<AccessScope>([
    { kind: 'application', application: 'bms' },
    { kind: 'organization', application: 'pms', organizationId: '10' },
    { kind: 'object', application: 'pms', objectType: 'bms.contract', objectId: '30' },
  ])('does not confuse subject membership or other app/type with target scope %j', scope => {
    expect(evaluateScopedAccess(context, [role], [{ ...assignment, scope }], []).allowed).toBe(false);
  });
  it('supports organization principals without implicitly granting other organizations', () => {
    const entry: AccessRoleAssignment = { ...assignment, principal: { kind: 'organization', id: '10' }, scope: { kind: 'organization', application: 'pms', organizationId: '20' } };
    expect(evaluateScopedAccess(context, [role], [entry], []).allowed).toBe(true);
    expect(evaluateScopedAccess({ ...context, organizationIds: ['11'] }, [role], [entry], []).allowed).toBe(false);
    expect(evaluateScopedAccess({ ...context, organizationId: '21' }, [role], [entry], []).allowed).toBe(false);
  });
  it.each([
    { effectiveFrom: '2026-11-24T00:00:00Z', effectiveTo: null, reason: 'not-started' },
    { effectiveFrom: null, effectiveTo: context.evaluatedAt, reason: 'expired' },
    { effectiveFrom: 'invalid', effectiveTo: null, reason: 'invalid-period' },
    { effectiveFrom: context.evaluatedAt, effectiveTo: context.evaluatedAt, reason: 'invalid-period' },
  ])('fails closed for $reason with evidence', ({ reason, ...period }) => {
    const result = evaluateScopedAccess(context, [role], [{ ...assignment, ...period }], []);
    expect(result.allowed).toBe(false);
    expect(result.evidence[0].reason).toBe(reason);
  });
  it('includes the start instant and rejects revoked assignments', () => {
    expect(evaluateScopedAccess(context, [role], [{ ...assignment, effectiveFrom: context.evaluatedAt }], []).allowed).toBe(true);
    expect(evaluateScopedAccess(context, [role], [{ ...assignment, active: false }], []).allowed).toBe(false);
  });
  it('does not infer privileges from admin role names', () => {
    expect(evaluateScopedAccess(context, [{ ...role, code: 'admin', permissionCodes: [] }], [assignment], []).allowed).toBe(false);
  });
  it('does not turn a platform scope into permission for another app role', () => {
    expect(evaluateScopedAccess({ ...context, application: 'bms' }, [role], [{ ...assignment, scope: { kind: 'platform' } }], []).allowed).toBe(false);
  });
  it('rejects missing and inactive definitions', () => {
    expect(evaluateScopedAccess(context, [], [assignment], []).evidence[0].reason).toBe('missing-role');
    expect(evaluateScopedAccess(context, [{ ...role, active: false }], [assignment], []).evidence[0].reason).toBe('inactive-role');
  });
  it('gives an effective explicit restriction precedence over any grant', () => {
    const result = evaluateScopedAccess(context, [role], [assignment], [{ ...revoke, id: 'e2', effect: 'grant' }, revoke]);
    expect(result.reason).toBe('explicit-revoke');
    expect(result.evidence.filter(item => item.reason === 'applied')).toHaveLength(3);
  });
  it('does not apply expired, unrelated or out-of-scope restrictions', () => {
    for (const restriction of [
      { ...revoke, effectiveTo: context.evaluatedAt },
      { ...revoke, permissionCode: 'pms.other' },
      { ...revoke, principal: { kind: 'user' as const, id: 'someone-else' } },
    ]) expect(evaluateScopedAccess(context, [role], [assignment], [restriction]).allowed).toBe(true);
  });
  it('cannot bypass admission with any role or exception', () => {
    expect(evaluateScopedAccess({ ...context, admitted: false }, [role], [assignment], [{ ...revoke, effect: 'grant' }]).reason).toBe('not-admitted');
  });
  it.each(['admin', 'pms', 'bms'] as const)('uses the same evaluator for %s', application => {
    const request = { ...context, application, permissionCode: `${application}.record.read` };
    const definition = { ...role, application, permissionCodes: [request.permissionCode] };
    const binding = { ...assignment, scope: { kind: 'application' as const, application } };
    expect(evaluateScopedAccess(request, [definition], [binding], []).allowed).toBe(true);
  });
});
