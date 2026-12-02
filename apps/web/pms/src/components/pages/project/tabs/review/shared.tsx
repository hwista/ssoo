import { isPmrPrrWorkflowEvent } from '@/lib/project-review';
import { Badge } from '@ssoo/web-ui';
import { SsooGridActions } from '@ssoo/web-shell';
import type { ComponentType, ReactNode } from 'react';
import { CheckCircle2, Send, ThumbsUp, XCircle } from 'lucide-react';
import type { ProjectEventItem, ProjectIssueItem } from '@/lib/api/endpoints/projects';
import { formatPmsDateTime } from '@/lib/pms-format';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EventRollupSummary } from '../EventRollupSummary';
import { type ReviewSignalKind, type ReviewSignal, type PmrPrrWorkflowStatus, EVENT_TYPE_LABELS, EVENT_STATUS_LABELS, ISSUE_STATUS_LABELS, SIGNAL_KIND_LABELS, SIGNAL_KIND_STYLES, QUICK_ISSUE_TYPE_LABELS, QUICK_PRIORITY_LABELS, isPmrPrrScheduledWorkflowEvent, labelPmrPrrWorkflowStatus, isFeedbackIssueTerminal, labelOf, isPmrPrrWorkflowApprover, getPmrPrrWorkflowSummaryField, getPmrPrrWorkflowActionLabel } from '@/lib/project-review-content';
export { EVENT_TYPE_LABELS, EVENT_STATUS_LABELS, PMR_PRR_WORKFLOW_STATUS_LABELS, PMR_PRR_PUBLICATION_CYCLE_LABELS, PMR_PRR_REPEAT_COUNT_LABELS, PMR_PRR_APPROVAL_POLICY_LABELS, PMR_PRR_NOTIFICATION_AUDIENCE_LABELS, ISSUE_STATUS_LABELS, RISK_STATUS_LABELS, CHANGE_STATUS_LABELS, DELIVERABLE_STATUS_LABELS, HANDOFF_STATUS_LABELS, SIGNAL_KIND_LABELS, SIGNAL_KIND_STYLES, QUICK_ISSUE_TYPE_LABELS, QUICK_PRIORITY_LABELS, INITIAL_FEEDBACK_FORM, INITIAL_REVIEW_EVENT_FORM, REVIEW_SNAPSHOT_LIMIT, REVIEW_SNAPSHOT_NOTICE, PMR_PRR_LEDGER_MEMO, PMR_PRR_WORKFLOW_MEMO, PMR_PRR_LEDGER_NOTICE, PMR_PRR_WORKFLOW_NOTICE, PMR_PRR_DRAFT_NOTICE, toDatetimeLocalInput, createInitialPmrPrrPublicationForm, addPublicationCycleDate, isOutputDone, isOpenIssue, isPmrPrrScheduledWorkflowEvent, labelPmrPrrWorkflowStatus, isFeedbackIssueTerminal, isActiveRisk, isActiveChange, labelOf, getProjectMemberDisplayName, buildPmrPrrApproverOptions, formatPmrPrrApproverLabel, isSameUserId, isPmrPrrWorkflowApprover, selectDefaultPmrPrrApproverId, summarizePmrPrrNames, buildPmrPrrApprovalLineLabels, buildPmrPrrNotificationTargetLabels, getPmrPrrWorkflowSummaryField, getErrorMessage, toComparableId, compareEventRecency, compareIssueRecency, createCode, buildSignals, cleanSnapshotText, appendSnapshotItems, buildLaunchReviewSnapshot, formatReportCheck, buildPmrPrrLedgerSummary, buildPmrPrrWorkflowSummary, buildPmrPrrWorkflowTransitionSummary, getPmrPrrWorkflowActionLabel, buildPmrPrrReadinessChecks, buildPmrPrrDraftReport, downloadTextFile } from '@/lib/project-review-content';
export type { ReviewSignalKind, ReviewSignal, ReviewMetrics, PmrPrrReadinessCheck, PmrPrrPublicationCycle, PmrPrrWorkflowStatus, PmrPrrRepeatCount, PmrPrrApprovalPolicy, PmrPrrNotificationAudience } from '@/lib/project-review-content';
export { isLaunchFeedbackIssue, isPmrPrrWorkflowEvent, isReviewEvent } from '@/lib/project-review';
export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  icon: ComponentType<{ className?: string }>;
}) {
  return (
    <div className="rounded-lg border bg-card p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <Icon className="h-4 w-4 text-muted-foreground" />
      </div>
      <div className="mt-2 text-2xl font-semibold text-foreground">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{detail}</div>
    </div>
  );
}

export function CompactField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-caption-2xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm text-foreground">{value}</div>
    </div>
  );
}

export function FeedbackSignalBadge({ kind }: { kind: ReviewSignalKind }) {
  return (
    <Badge variant={SIGNAL_KIND_STYLES[kind]}>
      {SIGNAL_KIND_LABELS[kind]}
    </Badge>
  );
}

export function ReviewEventCard({ event }: { event: ProjectEventItem }) {
  return (
    <div className="space-y-3 border-b px-4 py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold text-foreground">{event.eventName}</p>
        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
          {event.summary || event.description || '-'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CompactField label="유형" value={labelOf(EVENT_TYPE_LABELS, event.eventTypeCode)} />
        <CompactField label="상태" value={isPmrPrrWorkflowEvent(event) ? labelPmrPrrWorkflowStatus(event.statusCode) : labelOf(EVENT_STATUS_LABELS, event.statusCode)} />
        <CompactField
          label="일시"
          value={formatPmsDateTime(event.occurredAt ?? event.scheduledAt)}
        />
        <CompactField
          label="준비"
          value={event.rollup?.readiness.isReady ? '완료' : '확인 필요'}
        />
      </div>
      <EventRollupSummary rollup={event.rollup} showByStatus />
    </div>
  );
}

export function PmrPrrWorkflowActions({
  event,
  ...actions
}: {
  event: ProjectEventItem;
  canManage: boolean;
  currentUserId?: string | null;
  isUpdating: boolean;
  onStatusChange: (event: ProjectEventItem, statusCode: PmrPrrWorkflowStatus) => void;
}) {
  return <div className="space-y-2">
    {event.approvalWorkflow && <ol aria-label="보고 결재 진행" className="space-y-1 text-xs">
      {event.approvalWorkflow.steps.map((step, index) => <li key={step.userId}>
        {index + 1}. {step.userName} · {step.status === 'approved' ? '승인' : step.status === 'rejected' ? '반려' : '대기'}
        {step.decidedAt && <span> · {formatPmsDateTime(step.decidedAt)}</span>}
        {step.reason && <p className="whitespace-pre-wrap">사유: {step.reason}</p>}
      </li>)}
    </ol>}
    <PmrPrrDecisionActions event={event} {...actions} />
  </div>;
}

function PmrPrrDecisionActions({
  event,
  canManage,
  currentUserId,
  isUpdating,
  onStatusChange,
}: {
  event: ProjectEventItem;
  canManage: boolean;
  currentUserId?: string | null;
  isUpdating: boolean;
  onStatusChange: (event: ProjectEventItem, statusCode: PmrPrrWorkflowStatus) => void;
}) {
  if (!isPmrPrrScheduledWorkflowEvent(event)) {
    return (
      <span className="text-xs text-muted-foreground">수동 기록</span>
    );
  }

  if (event.statusCode === 'completed') {
    return (
      <span className="text-xs font-medium text-ssoo-success">발행 완료</span>
    );
  }

  if (!event.approvalWorkflow && ['approval_requested', 'approved'].includes(event.statusCode)) {
    return <Button size="gridAction" variant="outline" disabled={!canManage || isUpdating}
      onClick={() => onStatusChange(event, 'approval_requested')}>결재선 다시 확인·승인 요청</Button>;
  }

  if (event.statusCode === 'approval_requested') {
    const canApprove = canManage && isPmrPrrWorkflowApprover(event, currentUserId);

    return (
      <SsooGridActions>
        <Button
          size="gridAction"
          variant="outline"
          data-testid="pms-review-pmr-prr-approve-action"
          disabled={!canApprove || isUpdating}
          onClick={() => onStatusChange(event, 'approved')}
        >
          <ThumbsUp className="h-4 w-4" />
          승인
        </Button>
        <Button
          size="gridAction"
          variant="outline"
          data-testid="pms-review-pmr-prr-reject-action"
          disabled={!canApprove || isUpdating}
          onClick={() => onStatusChange(event, 'rejected')}
        >
          <XCircle className="h-4 w-4" />
          반려
        </Button>
      </SsooGridActions>
    );
  }

  if (event.statusCode === 'approved') {
    return (
      <Button
        size="gridAction"
        variant="outline"
        data-testid="pms-review-pmr-prr-publish-action"
        disabled={!canManage || isUpdating}
        onClick={() => onStatusChange(event, 'completed')}
      >
        <CheckCircle2 className="h-4 w-4" />
        발행 완료
      </Button>
    );
  }

  return (
    <Button
      size="gridAction"
      variant="outline"
      data-testid="pms-review-pmr-prr-approval-request-action"
      disabled={!canManage || isUpdating || !event.ownerUserId}
      onClick={() => onStatusChange(event, 'approval_requested')}
    >
      <Send className="h-4 w-4" />
      승인 요청
    </Button>
  );
}

export function PmrPrrJudgment({ event }: { event: ProjectEventItem }) {
  const decision = getPmrPrrWorkflowSummaryField(event, '판정');
  const attention = getPmrPrrWorkflowSummaryField(event, '확인 필요');
  if (!decision && !attention) return <p className="whitespace-pre-wrap break-words text-xs text-muted-foreground">{event.summary || event.description || '기록된 보고 내용이 없습니다.'}</p>;
  return <div className="space-y-1 break-words text-xs">
    {decision && <p className="font-medium">{decision}</p>}
    {attention && <p className="text-muted-foreground">확인 필요: {attention}</p>}
  </div>;
}

export function PmrPrrLedgerEventCard({
  event,
  approverLabel,
  canManage,
  currentUserId,
  isUpdating,
  onStatusChange,
  actions,
}: {
  event: ProjectEventItem;
  actions?: ReactNode;
  approverLabel: string;
  canManage: boolean;
  currentUserId?: string | null;
  isUpdating: boolean;
  onStatusChange: (event: ProjectEventItem, statusCode: PmrPrrWorkflowStatus) => void;
}) {
  return (
    <div
      className="space-y-3 border-b px-4 py-3 last:border-b-0"
      data-testid="pms-review-pmr-prr-ledger-item"
      data-pmr-prr-event-id={String(event.eventId)}
      data-pmr-prr-status-code={event.statusCode}
    >
      <div className="min-w-0">
        <p className="break-words text-sm font-semibold text-foreground">{event.eventName}</p>
        <PmrPrrJudgment event={event} />
      </div>
      <div>
        <p className="mb-2 text-caption-2xs font-medium text-muted-foreground">
          {getPmrPrrWorkflowActionLabel(event, canManage, currentUserId)}
        </p>
        <div className="flex flex-wrap gap-2">
        <PmrPrrWorkflowActions
          event={event}
          canManage={canManage}
          currentUserId={currentUserId}
          isUpdating={isUpdating}
          onStatusChange={onStatusChange}
        />
        {actions}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CompactField
          label={event.statusCode === 'completed' ? '발행일' : '발행 예정'}
          value={formatPmsDateTime(event.statusCode === 'completed' ? event.occurredAt : event.scheduledAt)}
        />
        <CompactField label="상태" value={labelPmrPrrWorkflowStatus(event.statusCode)} />
        <CompactField label="승인자" value={approverLabel} />
        <CompactField
          label="결재선"
          value={getPmrPrrWorkflowSummaryField(event, '결재선 정책') ?? '기본 결재선'}
        />
        <CompactField
          label="알림"
          value={getPmrPrrWorkflowSummaryField(event, '알림 수신') ?? '승인자 알림'}
        />
      </div>

    </div>
  );
}

export function FeedbackSignalCard({ signal }: { signal: ReviewSignal }) {
  return (
    <div className="space-y-3 border-b px-4 py-3 last:border-b-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-foreground">{signal.title}</p>
          <p className="mt-1 text-xs text-muted-foreground">{signal.action}</p>
        </div>
        <FeedbackSignalBadge kind={signal.kind} />
      </div>
      <CompactField label="상태" value={signal.status} />
    </div>
  );
}

export function LaunchFeedbackIssueCard({
  issue,
  canManage,
  isUpdating,
  onStatusChange,
}: {
  issue: ProjectIssueItem;
  canManage: boolean;
  isUpdating: boolean;
  onStatusChange: (issue: ProjectIssueItem, statusCode: string) => void;
}) {
  const isTerminal = isFeedbackIssueTerminal(issue.statusCode);

  return (
    <div
      className="space-y-3 border-b px-4 py-3 last:border-b-0"
      data-testid="pms-review-launch-feedback-item"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-foreground">{issue.issueTitle}</p>
          <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
            {issue.description || '상세 내용 없음'}
          </p>
        </div>
        <Badge variant="outline" className="shrink-0">
          {labelOf(QUICK_PRIORITY_LABELS, issue.priorityCode)}
        </Badge>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <CompactField label="유형" value={labelOf(QUICK_ISSUE_TYPE_LABELS, issue.issueTypeCode)} />
        <CompactField label="상태" value={labelOf(ISSUE_STATUS_LABELS, issue.statusCode)} />
      </div>
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <Select
          value={issue.statusCode}
          onValueChange={(statusCode) => onStatusChange(issue, statusCode)}
          disabled={!canManage || isUpdating}
        >
          <SelectTrigger size="gridAction"
            className="w-full sm:w-32"
            data-testid="pms-review-feedback-status-select"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(ISSUE_STATUS_LABELS).map(([code, label]) => (
              <SelectItem key={code} value={code}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button
          size="sm"
          variant="outline"
          className="w-full sm:w-auto"
          data-testid="pms-review-feedback-resolve-action"
          disabled={!canManage || isUpdating || isTerminal}
          onClick={() => onStatusChange(issue, 'resolved')}
        >
          <CheckCircle2 className="h-4 w-4" />
          해결
        </Button>
      </div>
    </div>
  );
}
