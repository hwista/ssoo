import { buildReportApproval, decideReportApproval, readReportApproval, reportApprovalPolicy } from './report-approval.js';

const members = [
  { userId: 28n, accessLevel: 'owner', isPhaseOwner: false, user: { userName: 'approver', displayName: '지정 승인자' } },
  { userId: 29n, accessLevel: 'owner', isPhaseOwner: true, user: { userName: 'reviewer', displayName: '단계 책임자' } },
];

describe('Report approval order', () => {
  it('requires the phase owner before the designated approver and records both decisions', () => {
    const original = buildReportApproval('phase_owner_then_approver', 28n, members);
    expect(original.steps.map(step => step.userId)).toEqual(['29', '28']);
    expect(() => decideReportApproval(original, 28n, 'approved')).toThrow('현재 승인 순서');
    const reviewed = decideReportApproval(original, 29n, 'approved', undefined, new Date('2026-11-23T01:00:00Z'));
    expect(reviewed.steps.map(step => step.status)).toEqual(['approved', 'pending']);
    expect(original.steps.every(step => step.status === 'pending')).toBe(true);
    expect(() => decideReportApproval(reviewed, 29n, 'approved')).toThrow('현재 승인 순서');
    const completed = decideReportApproval(reviewed, 28n, 'approved');
    expect(completed.steps.every(step => step.status === 'approved')).toBe(true);
    expect(completed.steps[0]).toMatchObject({ decidedBy: '29', decidedAt: '2026-11-23T01:00:00.000Z' });
    expect(() => decideReportApproval(completed, 28n, 'approved')).toThrow('이미 모든');
  });

  it('requires a rejection reason and a new request before further approval', () => {
    const route = buildReportApproval('phase_owner_then_approver', 28n, members);
    expect(() => decideReportApproval(route, 29n, 'rejected', ' ')).toThrow('반려 사유');
    const rejected = decideReportApproval(route, 29n, 'rejected', '  근거 보완  ');
    expect(rejected.steps[0]).toMatchObject({ status: 'rejected', reason: '근거 보완' });
    expect(() => decideReportApproval(rejected, 28n, 'approved')).toThrow('승인 요청을 다시');
  });

  it('does not invent a reviewer and collapses repeated roles for the same person', () => {
    expect(() => buildReportApproval('phase_owner_then_approver', 28n, members.slice(0, 1))).toThrow('책임자가 없습니다');
    expect(() => buildReportApproval('single_approver', 99n, members)).toThrow('유효한 멤버');
    expect(buildReportApproval('project_owner_then_approver', 28n, [...members, members[1]]).steps.map(step => step.userId)).toEqual(['29', '28']);
    expect(buildReportApproval('phase_owner_then_approver', 29n, members).steps.map(step => step.userId)).toEqual(['29']);
  });

  it('retains legacy policy meaning and rejects malformed persisted approval records', () => {
    expect(reportApprovalPolicy(undefined, '결재선 정책: 단계 책임자 확인 후 지정 승인자 결재')).toBe('phase_owner_then_approver');
    expect(() => reportApprovalPolicy('unknown')).toThrow('지원하지 않는');
    expect(readReportApproval(null)).toBeNull();
    expect(() => readReportApproval({ version: 1, policy: 'single_approver', steps: [] })).toThrow('결재선 기록');
    expect(() => readReportApproval({ version: 1, policy: 'single_approver', steps: [{ userId: 'x', userName: 'bad', status: 'pending' }] })).toThrow('승인 단계');
  });
});
