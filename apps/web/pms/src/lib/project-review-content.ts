import { isLaunchFeedbackIssue, isPmrPrrWorkflowEvent, isReviewEvent } from '@/lib/project-review';
import { type BadgeProps } from '@ssoo/web-ui';
import type { CloseConditionItem, DeliverableItem, ProjectChangeRequestItem, ProjectEventItem, ProjectHandoff, ProjectIssueItem, ProjectMember, ProjectRiskItem } from '@/lib/api/endpoints/projects';
import { formatPmsDateTime } from '@/lib/pms-format';
export { isLaunchFeedbackIssue, isPmrPrrWorkflowEvent, isReviewEvent };

export type ReviewSignalKind =
  | 'issue'
  | 'risk'
  | 'change'
  | 'deliverable'
  | 'closeCondition'
  | 'handoff';

export interface ReviewSignal {
  kind: ReviewSignalKind;
  title: string;
  status: string;
  action: string;
}

export interface ReviewMetrics {
  completedReviewEvents: number;
  totalReviewEvents: number;
  readyReviewEvents: number;
  completedDeliverables: number;
  totalDeliverables: number;
  checkedCloseConditions: number;
  totalCloseConditions: number;
  feedbackSignals: number;
  openLaunchFeedbackIssues: number;
  totalLaunchFeedbackIssues: number;
}

export interface PmrPrrReadinessCheck {
  label: string;
  passed: boolean;
  detail: string;
}

export type PmrPrrPublicationCycle = 'weekly' | 'monthly';

export type PmrPrrWorkflowStatus = 'planned' | 'approval_requested' | 'approved' | 'rejected' | 'completed';

export type PmrPrrRepeatCount = '1' | '4' | '12';

export type PmrPrrApprovalPolicy = 'single_approver' | 'phase_owner_then_approver' | 'project_owner_then_approver';

export type PmrPrrNotificationAudience = 'approver_only' | 'approver_and_project_owner' | 'approval_line_and_active_members';

export const EVENT_TYPE_LABELS: Record<string, string> = {
  general: '일반',
  meeting: '미팅',
  report: '보고',
  review: '리뷰',
  handoff: '인계',
};

export const EVENT_STATUS_LABELS: Record<string, string> = {
  planned: '예정',
  completed: '완료',
  cancelled: '취소',
};

export const PMR_PRR_WORKFLOW_STATUS_LABELS: Record<PmrPrrWorkflowStatus, string> = {
  planned: '발행 예정',
  approval_requested: '승인 요청',
  approved: '승인 완료',
  rejected: '반려',
  completed: '발행 완료',
};

export const PMR_PRR_PUBLICATION_CYCLE_LABELS: Record<PmrPrrPublicationCycle, string> = {
  weekly: '주간',
  monthly: '월간',
};

export const PMR_PRR_REPEAT_COUNT_LABELS: Record<PmrPrrRepeatCount, string> = {
  '1': '이번 차수만',
  '4': '4차수 반복 예약',
  '12': '12차수 반복 예약',
};

export const PMR_PRR_APPROVAL_POLICY_LABELS: Record<PmrPrrApprovalPolicy, string> = {
  single_approver: '지정 승인자 1인 결재',
  phase_owner_then_approver: '단계 책임자 확인 후 지정 승인자 결재',
  project_owner_then_approver: '프로젝트 담당자 확인 후 지정 승인자 결재',
};

export const PMR_PRR_NOTIFICATION_AUDIENCE_LABELS: Record<PmrPrrNotificationAudience, string> = {
  approver_only: '승인자만 알림',
  approver_and_project_owner: '승인자와 프로젝트 담당자 알림',
  approval_line_and_active_members: '결재선과 활성 멤버 알림',
};

export const ISSUE_STATUS_LABELS: Record<string, string> = {
  open: '등록',
  in_progress: '처리중',
  resolved: '해결',
  closed: '종료',
  deferred: '보류',
};

export const RISK_STATUS_LABELS: Record<string, string> = {
  identified: '식별',
  monitoring: '모니터링',
  mitigated: '대응완료',
  closed: '종결',
};

export const CHANGE_STATUS_LABELS: Record<string, string> = {
  requested: '요청',
  reviewing: '검토중',
  approved: '승인',
  rejected: '반려',
  implemented: '반영완료',
};

export const DELIVERABLE_STATUS_LABELS: Record<string, string> = {
  not_submitted: '미제출',
  before_submit: '미제출',
  submitted: '제출',
  confirmed: '확정',
  approved: '승인',
  rejected: '반려',
  final: '최종',
  not_required: '면제',
};

export const HANDOFF_STATUS_LABELS: Record<ProjectHandoff['handoffStatusCode'], string> = {
  pending: '대기',
  accepted: '수락',
  rejected: '반려',
  cancelled: '취소',
};

export const SIGNAL_KIND_LABELS: Record<ReviewSignalKind, string> = {
  issue: '이슈',
  risk: '리스크',
  change: '변경',
  deliverable: '산출물',
  closeCondition: '종료조건',
  handoff: '인수인계',
};

export const SIGNAL_KIND_STYLES: Record<ReviewSignalKind, BadgeProps['variant']> = {
  issue: 'danger',
  risk: 'warning',
  change: 'accent',
  deliverable: 'info',
  closeCondition: 'success',
  handoff: 'muted',
};

export const QUICK_ISSUE_TYPE_LABELS: Record<string, string> = {
  inquiry: '문의',
  improvement: '개선',
  impediment: '장애',
  bug: '버그',
};

export const QUICK_PRIORITY_LABELS: Record<string, string> = {
  normal: '보통',
  high: '높음',
  critical: '긴급',
  low: '낮음',
};

export const INITIAL_FEEDBACK_FORM = {
  issueTypeCode: 'inquiry',
  priorityCode: 'normal',
  issueTitle: '',
  description: '',
};

export const INITIAL_REVIEW_EVENT_FORM = {
  eventCode: '',
  eventTypeCode: 'review',
  statusCode: 'planned',
  eventName: '',
  scheduledAt: '',
  summary: '',
};

export const REVIEW_SNAPSHOT_LIMIT = 30;

export const REVIEW_SNAPSHOT_NOTICE = 'PMR/PRR 자동 보고서가 아닌 런칭 피드백 공유용 파일입니다.';

export const PMR_PRR_LEDGER_MEMO = 'pmr-prr-ledger';

export const PMR_PRR_WORKFLOW_MEMO = 'pmr-prr-workflow';

export const PMR_PRR_LEDGER_NOTICE =
  'PMR/PRR 발행 원장은 프로젝트 이벤트 기반 1차 이력입니다. 정기 발행·승인 워크플로우는 프로젝트 이벤트 상태 전환으로 운영합니다.';

export const PMR_PRR_WORKFLOW_NOTICE =
  'PMR/PRR 정기 발행·승인 워크플로우는 프로젝트 이벤트의 발행 예정, 승인 요청, 승인 완료, 반려, 발행 완료 상태로 운영합니다. 예약 시간이 지난 발행 예정 건은 서버 백그라운드 rollover가 승인 요청으로 자동 전환합니다.';

export const PMR_PRR_DRAFT_NOTICE =
  'PMR/PRR 초안은 현재 PMS 실행 데이터 기준이며 발행 원장과 정기 발행·승인 워크플로우는 프로젝트 이벤트로 기록합니다.';

export function toDatetimeLocalInput(date: Date) {
  const offsetMs = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

export function createInitialPmrPrrPublicationForm() {
  const scheduledAt = new Date();
  scheduledAt.setDate(scheduledAt.getDate() + 7);
  scheduledAt.setHours(17, 0, 0, 0);

  return {
    cycle: 'weekly' as PmrPrrPublicationCycle,
    repeatCount: '1' as PmrPrrRepeatCount,
    approvalPolicy: 'phase_owner_then_approver' as PmrPrrApprovalPolicy,
    notificationAudience: 'approval_line_and_active_members' as PmrPrrNotificationAudience,
    scheduledAt: toDatetimeLocalInput(scheduledAt),
    ownerUserId: '',
    summary: '',
  };
}

export function addPublicationCycleDate(
  date: Date,
  cycle: PmrPrrPublicationCycle,
  offset: number,
) {
  const nextDate = new Date(date);
  if (cycle === 'monthly') {
    const day = nextDate.getDate();
    nextDate.setDate(1);
    nextDate.setMonth(nextDate.getMonth() + offset);
    const lastDay = new Date(nextDate.getFullYear(), nextDate.getMonth() + 1, 0).getDate();
    nextDate.setDate(Math.min(day, lastDay));
  } else {
    nextDate.setDate(nextDate.getDate() + (offset * 7));
  }
  return nextDate;
}

export function isOutputDone(statusCode: string) {
  return ['confirmed', 'approved', 'final', 'not_required'].includes(statusCode);
}

export function isOpenIssue(item: ProjectIssueItem) {
  return !['resolved', 'closed'].includes(item.statusCode);
}

export function isPmrPrrScheduledWorkflowEvent(item: ProjectEventItem) {
  return item.memo === PMR_PRR_WORKFLOW_MEMO;
}

export function labelPmrPrrWorkflowStatus(value: string) {
  return PMR_PRR_WORKFLOW_STATUS_LABELS[value as PmrPrrWorkflowStatus]
    ?? labelOf(EVENT_STATUS_LABELS, value);
}

export function isFeedbackIssueTerminal(statusCode: string) {
  return ['resolved', 'closed'].includes(statusCode);
}

export function isActiveRisk(item: ProjectRiskItem) {
  return !['mitigated', 'closed'].includes(item.statusCode);
}

export function isActiveChange(item: ProjectChangeRequestItem) {
  return ['requested', 'reviewing', 'approved'].includes(item.statusCode);
}

export function labelOf(labels: Record<string, string>, value: string) {
  return labels[value] ?? value;
}

export function getProjectMemberDisplayName(member: ProjectMember) {
  return member.user?.displayName
    || member.user?.userName
    || '사용자 정보 조회 필요';
}

export function buildPmrPrrApproverOptions(members: ProjectMember[]) {
  const options = new Map<string, { value: string; label: string; description: string; roles: string[] }>();

  for (const member of members) {
    if (!isEligibleReportApprover(member)) {
      continue;
    }

    const value = String(member.userId);
    const existing = options.get(value);
    if (existing) {
      if (!existing.roles.includes(member.roleCode)) {
        existing.roles.push(member.roleCode);
      }
      continue;
    }

    const description = [
      member.user?.email,
      member.user?.departmentCode,
      member.user?.positionCode,
      member.accessLevel,
    ].filter(Boolean).join(' · ');

    options.set(value, {
      value,
      label: getProjectMemberDisplayName(member),
      description: description || '프로젝트 멤버',
      roles: member.roleCode ? [member.roleCode] : [],
    });
  }

  return [...options.values()].sort((left, right) => left.label.localeCompare(right.label));
}

export function formatPmrPrrApproverLabel(members: ProjectMember[], ownerUserId?: number | string | null) {
  if (!ownerUserId) {
    return '승인자 미지정';
  }

  const userId = String(ownerUserId);
  const matched = members.find(member => String(member.userId) === userId);
  return matched ? getProjectMemberDisplayName(matched) : '사용자 정보 조회 필요';
}

function isEligibleReportApprover(member: ProjectMember) {
  const today = new Date().toISOString().slice(0, 10);
  return member.isActive && ['owner', 'participant'].includes(member.accessLevel)
    && (!member.assignedAt || member.assignedAt.slice(0, 10) <= today)
    && (!member.releasedAt || member.releasedAt.slice(0, 10) >= today);
}

export function isSameUserId(left?: number | string | null, right?: number | string | null) {
  return Boolean(left && right && String(left) === String(right));
}

export function isPmrPrrWorkflowApprover(event: ProjectEventItem, currentUserId?: string | null) {
  const next = event.approvalWorkflow?.steps.find(step => step.status === 'pending');
  return Boolean(next && isSameUserId(next.userId, currentUserId));
}

export function selectDefaultPmrPrrApproverId(
  members: ProjectMember[],
  policy: PmrPrrApprovalPolicy,
  currentUserId?: string | null,
) {
  const activeMembers = members.filter(isEligibleReportApprover);
  const currentUserMember = currentUserId
    ? activeMembers.find((member) => isSameUserId(member.userId, currentUserId))
    : undefined;
  const candidates = [
    ...(currentUserMember ? [currentUserMember] : []),
    ...(policy === 'phase_owner_then_approver'
      ? activeMembers.filter((member) => member.isPhaseOwner)
      : []),
    ...(policy === 'project_owner_then_approver'
      ? activeMembers.filter((member) => member.accessLevel === 'owner')
      : []),
    ...activeMembers.filter((member) => member.accessLevel === 'owner'),
    ...activeMembers.filter((member) => member.isPhaseOwner),
    ...activeMembers,
  ];

  return candidates[0]?.userId ? String(candidates[0].userId) : '';
}

export function summarizePmrPrrNames(labels: string[]) {
  const uniqueLabels = Array.from(new Set(labels.filter(Boolean)));
  if (uniqueLabels.length === 0) {
    return '대상 없음';
  }
  if (uniqueLabels.length <= 3) {
    return uniqueLabels.join(', ');
  }
  return `${uniqueLabels.slice(0, 3).join(', ')} 외 ${uniqueLabels.length - 3}명`;
}

export function buildPmrPrrApprovalLineLabels(
  members: ProjectMember[],
  policy: PmrPrrApprovalPolicy,
  ownerUserId?: string,
) {
  const activeMembers = members.filter(isEligibleReportApprover).sort((left, right) => Number(left.userId) - Number(right.userId));
  const approverLabel = formatPmrPrrApproverLabel(members, ownerUserId);
  const approverUserId = ownerUserId ? String(ownerUserId) : '';
  const reviewerLabels =
    policy === 'phase_owner_then_approver'
      ? activeMembers
        .filter((member) => member.isPhaseOwner && String(member.userId) !== approverUserId)
        .map(getProjectMemberDisplayName)
      : policy === 'project_owner_then_approver'
        ? activeMembers
          .filter((member) => member.accessLevel === 'owner' && String(member.userId) !== approverUserId)
          .map(getProjectMemberDisplayName)
        : [];

  return [
    ...reviewerLabels,
    approverLabel,
  ].filter((label) => label && label !== '승인자 미지정');
}

export function buildPmrPrrNotificationTargetLabels(
  members: ProjectMember[],
  policy: PmrPrrApprovalPolicy,
  audience: PmrPrrNotificationAudience,
  ownerUserId?: string,
) {
  const activeMembers = members.filter((member) => member.isActive);
  if (audience === 'approval_line_and_active_members') {
    return activeMembers.map(getProjectMemberDisplayName);
  }

  const approvalLineLabels = buildPmrPrrApprovalLineLabels(members, policy, ownerUserId);
  if (audience === 'approver_and_project_owner') {
    return [
      ...approvalLineLabels,
      ...activeMembers
        .filter((member) => member.accessLevel === 'owner')
        .map(getProjectMemberDisplayName),
    ];
  }

  return ownerUserId ? [formatPmrPrrApproverLabel(members, ownerUserId)] : [];
}

export function getPmrPrrWorkflowSummaryField(event: ProjectEventItem, label: string) {
  const source = event.summary || event.description || '';
  const matched = source.match(new RegExp(`${label}:\\s*([^·]+)`));
  return matched?.[1]?.trim() || null;
}

export function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function toComparableId(value: number | string | bigint | null | undefined) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

export function compareEventRecency(left: ProjectEventItem, right: ProjectEventItem) {
  return toComparableId(right.eventId) - toComparableId(left.eventId);
}

export function compareIssueRecency(left: ProjectIssueItem, right: ProjectIssueItem) {
  return toComparableId(right.projectIssueId) - toComparableId(left.projectIssueId);
}

export function createCode(prefix: string, projectId: number) {
  return `${prefix}-${projectId}-${Date.now().toString(36).toUpperCase()}`;
}

export function buildSignals({
  issues,
  risks,
  changes,
  deliverables,
  closeConditions,
  handoffs,
}: {
  issues: ProjectIssueItem[];
  risks: ProjectRiskItem[];
  changes: ProjectChangeRequestItem[];
  deliverables: DeliverableItem[];
  closeConditions: CloseConditionItem[];
  handoffs: ProjectHandoff[];
}): ReviewSignal[] {
  const issueSignals = issues.filter(isOpenIssue).map((item) => ({
    kind: 'issue' as const,
    title: item.issueTitle,
    status: labelOf(ISSUE_STATUS_LABELS, item.statusCode),
    action: '담당자 응답 또는 해결 상태 확인',
  }));

  const riskSignals = risks.filter(isActiveRisk).map((item) => ({
    kind: 'risk' as const,
    title: item.riskTitle,
    status: labelOf(RISK_STATUS_LABELS, item.statusCode),
    action: item.responsePlan ? '대응 계획 이행 여부 확인' : '대응 계획 보강',
  }));

  const changeSignals = changes.filter(isActiveChange).map((item) => ({
    kind: 'change' as const,
    title: item.changeTitle,
    status: labelOf(CHANGE_STATUS_LABELS, item.statusCode),
    action: item.statusCode === 'approved' ? '반영 일정 확인' : '검토 결과 확정',
  }));

  const deliverableSignals = deliverables
    .filter((item) => !isOutputDone(item.submissionStatusCode))
    .map((item) => ({
      kind: 'deliverable' as const,
      title: item.deliverable?.deliverableName ?? item.deliverableName ?? item.deliverableCode,
      status: labelOf(DELIVERABLE_STATUS_LABELS, item.submissionStatusCode),
      action: item.submissionStatusCode === 'submitted' ? '리뷰 결과 확정' : '제출 또는 보완 요청',
    }));

  const closeConditionSignals = closeConditions
    .filter((item) => !item.isChecked)
    .map((item) => ({
      kind: 'closeCondition' as const,
      title: item.conditionCode,
      status: item.requiresDeliverable ? '산출물 필요' : '미체크',
      action: '종료조건 충족 여부 확인',
    }));

  const handoffSignals = handoffs
    .filter((item) => item.handoffStatusCode === 'pending')
    .map((item) => ({
      kind: 'handoff' as const,
      title: item.conditionNote || item.assignedRoleCode || item.toPhaseCode,
      status: HANDOFF_STATUS_LABELS[item.handoffStatusCode],
      action: '수락 또는 반려 확인',
    }));

  return [
    ...issueSignals,
    ...riskSignals,
    ...changeSignals,
    ...deliverableSignals,
    ...closeConditionSignals,
    ...handoffSignals,
  ];
}

export function cleanSnapshotText(value?: string | null) {
  return value?.replace(/\s+/g, ' ').trim() || '-';
}

export function appendSnapshotItems<T>({
  lines,
  title,
  items,
  emptyText,
  formatItem,
}: {
  lines: string[];
  title: string;
  items: T[];
  emptyText: string;
  formatItem: (item: T, index: number) => string[];
}) {
  lines.push('', `## ${title}`);

  if (items.length === 0) {
    lines.push(`- ${emptyText}`);
    return;
  }

  items.slice(0, REVIEW_SNAPSHOT_LIMIT).forEach((item, index) => {
    lines.push(...formatItem(item, index));
  });

  if (items.length > REVIEW_SNAPSHOT_LIMIT) {
    lines.push(`- 외 ${items.length - REVIEW_SNAPSHOT_LIMIT}건은 화면에서 확인 필요`);
  }
}

export function buildLaunchReviewSnapshot({
  projectId,
  generatedAt,
  metrics,
  feedbackSignals,
  launchFeedbackIssues,
  reviewEvents,
}: {
  projectId: number;
  generatedAt: string;
  metrics: {
    completedReviewEvents: number;
    totalReviewEvents: number;
    readyReviewEvents: number;
    completedDeliverables: number;
    totalDeliverables: number;
    checkedCloseConditions: number;
    totalCloseConditions: number;
    feedbackSignals: number;
    openLaunchFeedbackIssues: number;
    totalLaunchFeedbackIssues: number;
  };
  feedbackSignals: ReviewSignal[];
  launchFeedbackIssues: ProjectIssueItem[];
  reviewEvents: ProjectEventItem[];
}) {
  const lines = [
    '# PMS 런칭 리뷰 스냅샷',
    '',
    `- 프로젝트: ${projectId}`,
    `- 생성 시각: ${formatPmsDateTime(generatedAt)}`,
    `- 기준: ${REVIEW_SNAPSHOT_NOTICE}`,
    '',
    '## 요약',
    `- 보고/리뷰 이벤트: ${metrics.completedReviewEvents}/${metrics.totalReviewEvents}`,
    `- 연결 준비 완료 이벤트: ${metrics.readyReviewEvents}건`,
    `- 산출물 완료: ${metrics.completedDeliverables}/${metrics.totalDeliverables}`,
    `- 종료조건 확인: ${metrics.checkedCloseConditions}/${metrics.totalCloseConditions}`,
    `- 피드백 큐: ${metrics.feedbackSignals}건`,
    `- 열린 런칭 피드백: ${metrics.openLaunchFeedbackIssues}/${metrics.totalLaunchFeedbackIssues}`,
  ];

  appendSnapshotItems({
    lines,
    title: '확인 필요 신호',
    items: feedbackSignals,
    emptyText: '현재 피드백을 요청할 미해결 항목이 없습니다.',
    formatItem: (signal) => [
      `- [${SIGNAL_KIND_LABELS[signal.kind]}] ${cleanSnapshotText(signal.title)}`
      + ` / 상태: ${signal.status}`
      + ` / 확인할 일: ${cleanSnapshotText(signal.action)}`,
    ],
  });

  appendSnapshotItems({
    lines,
    title: '수집된 런칭 피드백',
    items: launchFeedbackIssues,
    emptyText: '아직 수집된 런칭 피드백 이슈가 없습니다.',
    formatItem: (issue) => [
      `- [${labelOf(ISSUE_STATUS_LABELS, issue.statusCode)}] ${cleanSnapshotText(issue.issueTitle)}`
      + ` / 유형: ${labelOf(QUICK_ISSUE_TYPE_LABELS, issue.issueTypeCode)}`
      + ` / 우선순위: ${labelOf(QUICK_PRIORITY_LABELS, issue.priorityCode)}`
      + ` / 등록: ${formatPmsDateTime(issue.reportedAt)}`,
      `  - 내용: ${cleanSnapshotText(issue.description)}`,
      `  - 해결: ${cleanSnapshotText(issue.resolution)}`,
    ],
  });

  appendSnapshotItems({
    lines,
    title: '보고/리뷰 이벤트',
    items: reviewEvents,
    emptyText: '보고 또는 리뷰 이벤트가 아직 없습니다.',
    formatItem: (event) => [
      `- [${labelOf(EVENT_STATUS_LABELS, event.statusCode)}] ${cleanSnapshotText(event.eventName)}`
      + ` / 유형: ${labelOf(EVENT_TYPE_LABELS, event.eventTypeCode)}`
      + ` / 일시: ${formatPmsDateTime(event.occurredAt ?? event.scheduledAt)}`
      + ` / 준비: ${event.rollup?.readiness.isReady ? '완료' : '확인 필요'}`,
      `  - 요약: ${cleanSnapshotText(event.summary || event.description)}`,
    ],
  });

  lines.push('', '---', REVIEW_SNAPSHOT_NOTICE);

  return lines.join('\n');
}

export function formatReportCheck(label: string, passed: boolean, detail: string) {
  return `- [${passed ? '충족' : '확인 필요'}] ${label}: ${detail}`;
}

export function buildPmrPrrLedgerSummary({
  metrics,
  decision,
  readinessChecks,
}: {
  metrics: ReviewMetrics;
  decision: string;
  readinessChecks: PmrPrrReadinessCheck[];
}) {
  const failedChecks = readinessChecks.filter((item) => !item.passed);
  const failedText =
    failedChecks.length > 0
      ? failedChecks.map((item) => `${item.label} ${item.detail}`).join(', ')
      : '확인 필요 항목 없음';

  return [
    `판정: ${decision}`,
    `보고/리뷰 이벤트 ${metrics.completedReviewEvents}/${metrics.totalReviewEvents}`,
    `산출물 ${metrics.completedDeliverables}/${metrics.totalDeliverables}`,
    `종료조건 ${metrics.checkedCloseConditions}/${metrics.totalCloseConditions}`,
    `확인 필요: ${failedText}`,
  ].join(' · ');
}

export function buildPmrPrrWorkflowSummary({
  cycleLabel,
  repeatLabel,
  approverLabel,
  approvalPolicyLabel,
  approvalLineLabel,
  notificationAudienceLabel,
  notificationTargetLabel,
  decision,
  metrics,
  readinessChecks,
  note,
}: {
  cycleLabel: string;
  repeatLabel: string;
  approverLabel: string;
  approvalPolicyLabel: string;
  approvalLineLabel: string;
  notificationAudienceLabel: string;
  notificationTargetLabel: string;
  decision: string;
  metrics: ReviewMetrics;
  readinessChecks: PmrPrrReadinessCheck[];
  note?: string;
}) {
  const baseSummary = buildPmrPrrLedgerSummary({
    metrics,
    decision,
    readinessChecks,
  });
  const trimmedNote = note?.trim();

  return [
    `주기: ${cycleLabel}`,
    `반복: ${repeatLabel}`,
    `승인자: ${approverLabel}`,
    `결재선 정책: ${approvalPolicyLabel}`,
    `결재선: ${approvalLineLabel}`,
    `알림 수신: ${notificationAudienceLabel}`,
    `알림 대상: ${notificationTargetLabel}`,
    baseSummary,
    trimmedNote ? `비고: ${trimmedNote}` : '',
  ].filter(Boolean).join(' · ');
}

export function buildPmrPrrWorkflowTransitionSummary({
  event,
  nextStatusLabel,
  generatedAt,
}: {
  event: ProjectEventItem;
  nextStatusLabel: string;
  generatedAt: string;
}) {
  const previous = event.summary || event.description || event.eventName;

  return [
    previous,
    `${nextStatusLabel}: ${formatPmsDateTime(generatedAt)}`,
  ].filter(Boolean).join(' · ');
}

export function getPmrPrrWorkflowActionLabel(
  event: ProjectEventItem,
  canManage: boolean,
  currentUserId?: string | null,
) {
  if (!canManage) {
    return '상태 전환 권한이 없습니다.';
  }
  if (!event.ownerUserId && event.statusCode !== 'completed') {
    return '승인자 지정 후 승인 요청을 보낼 수 있습니다.';
  }
  if (event.statusCode === 'approval_requested' && !isPmrPrrWorkflowApprover(event, currentUserId)) {
    return '승인·반려는 지정 승인자만 처리할 수 있습니다.';
  }
  if (event.statusCode === 'approval_requested') {
    return '승인 요청 상태입니다.';
  }
  if (event.statusCode === 'approved') {
    return '발행 완료 처리가 필요합니다.';
  }
  if (event.statusCode === 'rejected') {
    return '반려된 발행 건입니다. 승인 요청을 다시 보낼 수 있습니다.';
  }
  if (event.statusCode === 'completed') {
    return '발행 완료된 건입니다.';
  }
  return '승인 요청 대기 상태입니다.';
}

export function buildPmrPrrReadinessChecks({
  metrics,
  launchFeedbackIssues,
  issues,
  risks,
  changes,
  deliverables,
  closeConditions,
  handoffs,
}: {
  metrics: ReviewMetrics;
  launchFeedbackIssues: ProjectIssueItem[];
  issues: ProjectIssueItem[];
  risks: ProjectRiskItem[];
  changes: ProjectChangeRequestItem[];
  deliverables: DeliverableItem[];
  closeConditions: CloseConditionItem[];
  handoffs: ProjectHandoff[];
}): PmrPrrReadinessCheck[] {
  const openIssues = issues
    .filter((item) => !isLaunchFeedbackIssue(item))
    .filter(isOpenIssue);
  const activeRisks = risks.filter(isActiveRisk);
  const activeChanges = changes.filter(isActiveChange);
  const pendingDeliverables = deliverables.filter((item) => !isOutputDone(item.submissionStatusCode));
  const pendingCloseConditions = closeConditions.filter((item) => !item.isChecked);
  const pendingHandoffs = handoffs.filter((item) => item.handoffStatusCode === 'pending');
  const openFeedbackIssues = launchFeedbackIssues.filter(isOpenIssue);

  return [
    {
      label: '산출물',
      passed: pendingDeliverables.length === 0,
      detail: `${metrics.completedDeliverables}/${metrics.totalDeliverables} 완료`,
    },
    {
      label: '종료조건',
      passed: pendingCloseConditions.length === 0,
      detail: `${metrics.checkedCloseConditions}/${metrics.totalCloseConditions} 확인`,
    },
    {
      label: '통제 이슈',
      passed: openIssues.length === 0,
      detail: `열림 ${openIssues.length}건`,
    },
    {
      label: '리스크',
      passed: activeRisks.length === 0,
      detail: `활성 ${activeRisks.length}건`,
    },
    {
      label: '변경요청',
      passed: activeChanges.length === 0,
      detail: `진행 ${activeChanges.length}건`,
    },
    {
      label: '인수인계',
      passed: pendingHandoffs.length === 0,
      detail: `대기 ${pendingHandoffs.length}건`,
    },
    {
      label: '런칭 피드백',
      passed: openFeedbackIssues.length === 0,
      detail: `열림 ${openFeedbackIssues.length}/${metrics.totalLaunchFeedbackIssues}건`,
    },
  ];
}

export function buildPmrPrrDraftReport({
  projectId,
  generatedAt,
  metrics,
  feedbackSignals,
  launchFeedbackIssues,
  reviewEvents,
  issues,
  risks,
  changes,
  deliverables,
  closeConditions,
  handoffs,
}: {
  projectId: number;
  generatedAt: string;
  metrics: ReviewMetrics;
  feedbackSignals: ReviewSignal[];
  launchFeedbackIssues: ProjectIssueItem[];
  reviewEvents: ProjectEventItem[];
  issues: ProjectIssueItem[];
  risks: ProjectRiskItem[];
  changes: ProjectChangeRequestItem[];
  deliverables: DeliverableItem[];
  closeConditions: CloseConditionItem[];
  handoffs: ProjectHandoff[];
}) {
  const openIssues = issues
    .filter((item) => !isLaunchFeedbackIssue(item))
    .filter(isOpenIssue);
  const activeRisks = risks.filter(isActiveRisk);
  const activeChanges = changes.filter(isActiveChange);
  const pendingHandoffs = handoffs.filter((item) => item.handoffStatusCode === 'pending');
  const readinessChecks = buildPmrPrrReadinessChecks({
    metrics,
    launchFeedbackIssues,
    issues,
    risks,
    changes,
    deliverables,
    closeConditions,
    handoffs,
  });
  const isReleaseReady = readinessChecks.every((item) => item.passed);
  const lines = [
    '# PMS PMR/PRR 초안',
    '',
    `- 프로젝트: ${projectId}`,
    `- 생성 시각: ${formatPmsDateTime(generatedAt)}`,
    `- 범위: ${PMR_PRR_DRAFT_NOTICE}`,
    '',
    '## PMR 초안',
    `- 보고/리뷰 이벤트: ${metrics.completedReviewEvents}/${metrics.totalReviewEvents}`,
    `- 연결 준비 완료 이벤트: ${metrics.readyReviewEvents}건`,
    `- 피드백 큐: ${metrics.feedbackSignals}건`,
    `- 열린 통제 이슈: ${openIssues.length}건`,
    `- 활성 리스크: ${activeRisks.length}건`,
    `- 진행 변경요청: ${activeChanges.length}건`,
    `- 대기 인수인계: ${pendingHandoffs.length}건`,
    '',
    '## PRR 초안',
    `- 판정 초안: ${isReleaseReady ? '릴리즈 준비 충족' : '확인 필요 항목 존재'}`,
    ...readinessChecks.map((item) => formatReportCheck(item.label, item.passed, item.detail)),
  ];

  appendSnapshotItems({
    lines,
    title: 'PMR 주요 보고 이벤트',
    items: reviewEvents,
    emptyText: '보고 또는 리뷰 이벤트가 아직 없습니다.',
    formatItem: (event) => [
      `- [${labelOf(EVENT_STATUS_LABELS, event.statusCode)}] ${cleanSnapshotText(event.eventName)}`
      + ` / 유형: ${labelOf(EVENT_TYPE_LABELS, event.eventTypeCode)}`
      + ` / 일시: ${formatPmsDateTime(event.occurredAt ?? event.scheduledAt)}`
      + ` / 준비: ${event.rollup?.readiness.isReady ? '완료' : '확인 필요'}`,
      `  - 요약: ${cleanSnapshotText(event.summary || event.description)}`,
    ],
  });

  appendSnapshotItems({
    lines,
    title: 'PRR 확인 필요 항목',
    items: feedbackSignals,
    emptyText: '현재 PRR 확인 필요 항목이 없습니다.',
    formatItem: (signal) => [
      `- [${SIGNAL_KIND_LABELS[signal.kind]}] ${cleanSnapshotText(signal.title)}`
      + ` / 상태: ${signal.status}`
      + ` / 조치: ${cleanSnapshotText(signal.action)}`,
    ],
  });

  appendSnapshotItems({
    lines,
    title: '런칭 피드백 처리 현황',
    items: launchFeedbackIssues,
    emptyText: '수집된 런칭 피드백 이슈가 없습니다.',
    formatItem: (issue) => [
      `- [${labelOf(ISSUE_STATUS_LABELS, issue.statusCode)}] ${cleanSnapshotText(issue.issueTitle)}`
      + ` / 우선순위: ${labelOf(QUICK_PRIORITY_LABELS, issue.priorityCode)}`
      + ` / 해결: ${cleanSnapshotText(issue.resolution)}`,
    ],
  });

  lines.push('', '---', PMR_PRR_DRAFT_NOTICE);

  return lines.join('\n');
}

export function downloadTextFile(fileName: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/markdown;charset=utf-8' }));
  const anchor = document.createElement('a');

  anchor.href = url;
  anchor.download = fileName;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
