import type { DatabaseService } from '../../../database/database.service.js';
import type { ProjectService } from '../project/project.service.js';
import type { ProjectAccessService } from '../project/project-access.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { HomeService } from './home.service.js';

function fixture() {
  const projects = Array.from({ length: 101 }, (_, index) => ({ id: BigInt(index + 1), projectName: `Project ${index + 1}`, statusCode: 'execution', stageCode: 'in_progress', currentOwnerUserId: 1n, ownerOrganizationId: 1n, updatedAt: new Date() }));
  const rows: Record<string, unknown[]> = {};
  const client = Object.fromEntries(['task', 'milestone', 'projectDeliverable', 'projectCloseCondition', 'projectIssue', 'projectRisk', 'projectChangeRequest', 'projectEvent', 'projectContract', 'projectCloseoutApprovalStep'].map(name => [name, { findMany: async () => rows[name] ?? [] }]));
  const service = new HomeService({ client } as unknown as DatabaseService,
    { findForOverview: async () => projects } as unknown as ProjectService,
    { getProjectAccess: async () => ({ roles: { isProjectOwner: false, isProjectMember: false, isOwnerOrganizationMember: true }, policy: { hasSystemOverride: true }, features: { canManageIssues: true, canViewProject: true, canManageDeliverables: true, canManageCloseConditions: true, canAdvanceStage: true } }) } as unknown as ProjectAccessService);
  return { service, projects, rows };
}
const user = { userId: '1' } as TokenPayload;
describe('PMS full work queue', () => {
  it('keeps a completed project in current work only while this user has a pending report approval', async () => {
    const f = fixture();
    f.projects[100].stageCode = 'done';
    const report = { projectId: 101n, eventId: 20n, eventName: '종료 후 승인', eventTypeCode: 'report', statusCode: 'approval_requested', ownerUserId: 2n, memo: 'pmr-prr-workflow', scheduledAt: null,
      approvalWorkflow: { version: 1, policy: 'phase_owner_then_approver', steps: [{ userId: '1', userName: '현재 승인자', status: 'pending' }, { userId: '2', userName: '다음 승인자', status: 'pending' }] } };
    f.rows.projectEvent = [report];
    const current = await f.service.getSummary(user);
    expect(current.portfolioDashboard.projectCount).toBe(101);
    expect(current.signals).toEqual(expect.arrayContaining([expect.objectContaining({ projectId: '101', targetItemCode: '20', stageCode: 'done', label: '내 보고 승인 대기' })]));
    report.approvalWorkflow.steps[0].status = 'approved';
    const nextApprover = await f.service.getSummary(user);
    expect(nextApprover.portfolioDashboard.projectCount).toBe(100);
    expect(nextApprover.signals.some(signal => signal.projectId === '101')).toBe(false);
    const history = await f.service.getSummary(user, { recordStatus: 'all' });
    expect(history.portfolioDashboard.projectCount).toBe(101);
  });

  it('keeps assigned closeout approvals from a completed project without admitting unrelated historical projects', async () => {
    const f = fixture();
    f.projects[99].stageCode = 'done';
    f.projects[100].stageCode = 'done';
    f.rows.projectCloseoutApprovalStep = [{ projectId: 101n, approvalStepId: 25n, targetTypeCode: 'deliverable', targetCode: 'FINAL', statusCode: 'transition' }];
    const current = await f.service.getSummary(user, { detailed: true });
    expect(current.portfolioDashboard.projectCount).toBe(100);
    expect(current.signals.find(signal => signal.kind === 'my-review-request')).toMatchObject({ projectId: '101', targetItemCode: 'FINAL', targetStatusCode: 'transition' });
    f.rows.projectCloseoutApprovalStep = [];
    const finished = await f.service.getSummary(user);
    expect(finished.portfolioDashboard.projectCount).toBe(99);
    expect(finished.signals.some(signal => signal.projectId === '101')).toBe(false);
  });

  it('retains each approved report for its designated publisher until actual publication, even after project completion', async () => {
    const f = fixture();
    f.projects[100].stageCode = 'done';
    const report = { projectId: 101n, eventId: 30n, eventName: '발행 대기', eventTypeCode: 'report', statusCode: 'approved', ownerUserId: 1n, memo: 'pmr-prr-workflow', scheduledAt: null };
    f.rows.projectEvent = [report, { ...report, eventId: 31n }, { ...report, eventId: 32n, ownerUserId: 2n }];
    const current = await f.service.getSummary(user);
    expect(current.portfolioDashboard.projectCount).toBe(101);
    expect(current.signals.filter(signal => signal.kind === 'my-report-publication')).toMatchObject([
      { projectId: '101', targetItemCode: '30', label: '내 보고 발행 대기', primaryAction: { targetTab: 'review', label: '보고 발행 열기' } },
      { projectId: '101', targetItemCode: '31', label: '내 보고 발행 대기' },
    ]);
    f.rows.projectEvent = [];
    const published = await f.service.getSummary(user);
    expect(published.portfolioDashboard.projectCount).toBe(100);
    expect(published.signals.some(signal => signal.kind === 'my-report-publication')).toBe(false);
  });

  it('retains each personal approval in the ordinary home summary alongside a higher-weight feedback signal', async () => {
    const f = fixture();
    const report = { projectId: 101n, eventName: '주간 보고', eventTypeCode: 'report', statusCode: 'approval_requested', ownerUserId: 1n, memo: 'pmr-prr-workflow', scheduledAt: null };
    f.rows.projectEvent = [{ ...report, eventId: 5n }, { ...report, eventId: 6n }];
    f.rows.projectIssue = [{ projectId: 101n, priorityCode: 'high', ownerUserId: 1n, memo: 'review-feedback' }];
    const summary = await f.service.getSummary(user);
    expect(summary.signals.slice(0, 2).map(signal => signal.targetItemCode)).toEqual(['5', '6']);
    expect(summary.signals.some(signal => signal.kind === 'review-feedback-open')).toBe(true);
  });

  it('routes report approval to the current step instead of the final approver', async () => {
    const f = fixture();
    const report = { projectId: 101n, eventId: 9n, eventName: '순차 보고', eventTypeCode: 'report', statusCode: 'approval_requested', ownerUserId: 2n, memo: 'pmr-prr-workflow', scheduledAt: null,
      approvalWorkflow: { version: 1, policy: 'phase_owner_then_approver', steps: [{ userId: '1', userName: '책임자', status: 'pending' }, { userId: '2', userName: '승인자', status: 'pending' }] } };
    f.rows.projectEvent = [report];
    const pending = await f.service.getSummary(user, { detailed: true });
    expect(pending.signals.filter(signal => signal.kind === 'my-review-request')).toMatchObject([{ targetItemCode: '9' }]);
    report.approvalWorkflow.steps[0].status = 'approved';
    const confirmed = await f.service.getSummary(user, { detailed: true });
    expect(confirmed.signals.filter(signal => signal.kind === 'my-review-request')).toHaveLength(0);
  });
  it('includes the 101st project, keeps all distinct action reasons and limits old-stage output signals', async () => {
    const f = fixture();
    f.rows.projectDeliverable = [
      { projectId: 101n, statusCode: 'execution', submissionStatusCode: 'not_submitted', eventId: null },
      { projectId: 1n, statusCode: 'proposal', submissionStatusCode: 'not_submitted', eventId: null },
    ];
    f.rows.projectCloseCondition = [{ projectId: 101n, statusCode: 'execution', eventId: null }];
    const summary = await f.service.getSummary(user, { detailed: true });
    expect(summary.accessProjects).toHaveLength(101);
    expect(summary.signals.filter(signal => signal.projectId === '101').map(signal => signal.kind)).toEqual(expect.arrayContaining(['deliverable-approval-pending', 'closeout-blocked']));
    expect(summary.signals.some(signal => signal.projectId === '1' && signal.kind === 'deliverable-approval-pending')).toBe(false);
    expect(summary.riskReportSummary.pendingDeliverables).toBe(1);
    expect(summary.relationCounts.pmo).toBe(101);
    expect(summary.relationCounts.pm).toBe(0);
  });
  it('includes assigned approvals with the exact stage and target, independently of management role', async () => {
    const f = fixture();
    f.rows.projectCloseoutApprovalStep = [{ projectId: 101n, approvalStepId: 9n, targetTypeCode: 'close_condition', targetCode: 'ACCEPT', statusCode: 'proposal' }];
    const summary = await f.service.getSummary(user, { detailed: true });
    expect(summary.signals.find(signal => signal.kind === 'my-review-request')).toMatchObject({ projectId: '101', targetTab: 'closeConditions', targetItemCode: 'ACCEPT', targetStatusCode: 'proposal', primaryAction: { targetTab: 'closeConditions' } });
  });
  it('keeps review meetings and completed reports out of the pending report readiness count', async () => {
    const f = fixture();
    f.rows.projectEvent = [
      { projectId: 101n, eventId: 1n, eventTypeCode: 'review', statusCode: 'planned', scheduledAt: null },
      { projectId: 101n, eventId: 2n, eventTypeCode: 'report', statusCode: 'completed', scheduledAt: null },
      { projectId: 101n, eventId: 3n, eventTypeCode: 'report', statusCode: 'approval_requested', scheduledAt: null },
      { projectId: 101n, eventId: 4n, eventTypeCode: 'report', statusCode: 'cancelled', scheduledAt: null },
    ];
    const summary = await f.service.getSummary(user, { detailed: true });
    expect(summary.riskReportSummary).toMatchObject({ plannedReports: 0, completedReports: 1, readyReports: 1 });
  });
  it('shows the exact report awaiting this approver, excluding other approvers and completed reports', async () => {
    const f = fixture();
    const report = { projectId: 101n, eventId: 5n, eventName: '주간 보고', eventTypeCode: 'report', statusCode: 'approval_requested', ownerUserId: 1n, memo: 'pmr-prr-workflow', scheduledAt: null };
    f.rows.projectEvent = [report, { ...report, eventId: 6n, ownerUserId: 2n }, { ...report, eventId: 7n, statusCode: 'completed' }];
    const summary = await f.service.getSummary(user, { detailed: true });
    expect(summary.signals.filter(signal => signal.kind === 'my-review-request')).toMatchObject([
      { projectId: '101', targetTab: 'review', targetItemCode: '5', label: '내 보고 승인 대기', primaryAction: { label: '보고 승인 열기' } },
    ]);
  });

});
