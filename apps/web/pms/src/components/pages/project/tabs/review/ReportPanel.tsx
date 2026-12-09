'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';
import { SsooField, SsooFormGrid, SsooFormRegion,
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter,
  SsooWorkspaceDialogForm,
  SsooContextHelp,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooWorkspaceSection,
  SsooWorkspaceDialogContent,
  SsooErrorNotice,
  getSsooErrorMessage,
  ssooToast as toast,
} from '@ssoo/web-shell';
import styles from '../../ProjectRecords.module.css';

import { EventRecordActions } from './RecordActions';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { TargetItemNotice } from '../../TargetItemNotice';
import { WorkRecordPages, useWorkRecordPage } from '@/components/pages/project/WorkRecordPages';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTabValue } from '@/hooks/useTabValue';
import { AlertCircle, CalendarClock, CheckCircle2, ClipboardCheck, FileOutput, Repeat2, Send, ShieldCheck, UserRoundCheck, UsersRound } from 'lucide-react';
import { useCreateReportReservations, useCreateEvent, useProjectAccess, useProjectChangeRequests, useProjectCloseConditions, useProjectControlIssues, useProjectDeliverables, useProjectEvents, useProjectHandoffs, useProjectMembers, useProjectRisks, useUpdateEvent } from '@/hooks/queries/useProjects';
import { useAuthStore } from '@/stores/auth.store';
import type { CreateProjectEventRequest, ProjectEventItem } from '@/lib/api/endpoints/projects';
import { formatPmsDateTime } from '@/lib/pms-format';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { createInitialPmrPrrPublicationForm, buildPmrPrrApproverOptions, isReviewEvent, isPmrPrrWorkflowEvent, isLaunchFeedbackIssue, compareEventRecency, isOpenIssue, buildSignals, isOutputDone, ReviewMetrics, buildPmrPrrReadinessChecks, buildPmrPrrDraftReport, downloadTextFile, PMR_PRR_DRAFT_NOTICE, createCode, buildPmrPrrLedgerSummary, PMR_PRR_LEDGER_NOTICE, PMR_PRR_LEDGER_MEMO, getErrorMessage, PMR_PRR_PUBLICATION_CYCLE_LABELS, PMR_PRR_REPEAT_COUNT_LABELS, formatPmrPrrApproverLabel, PMR_PRR_APPROVAL_POLICY_LABELS, summarizePmrPrrNames, buildPmrPrrApprovalLineLabels, PMR_PRR_NOTIFICATION_AUDIENCE_LABELS, buildPmrPrrNotificationTargetLabels, addPublicationCycleDate, buildPmrPrrWorkflowSummary, PMR_PRR_WORKFLOW_NOTICE, PMR_PRR_WORKFLOW_MEMO, selectDefaultPmrPrrApproverId, PmrPrrWorkflowStatus, labelPmrPrrWorkflowStatus, buildPmrPrrWorkflowTransitionSummary, PmrPrrLedgerEventCard, PmrPrrJudgment, PmrPrrWorkflowActions, PmrPrrPublicationCycle, PmrPrrRepeatCount, PmrPrrApprovalPolicy, PmrPrrNotificationAudience } from './shared';
type ReportDetailFeedbackOwner = { projectId: number; eventId: string; userId: string | null };

export function ReportPanel({ projectId }: { projectId: number }) {
  const currentUserId = useAuthStore((state) => state.user?.userId ?? null);
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectEventsQuery = useProjectEvents(projectId);
  const { data: eventResponse } = projectEventsQuery;
  const projectDeliverablesQuery = useProjectDeliverables(projectId);
  const { data: deliverableResponse } = projectDeliverablesQuery;
  const projectCloseConditionsQuery = useProjectCloseConditions(projectId);
  const { data: closeConditionResponse } = projectCloseConditionsQuery;
  const projectControlIssuesQuery = useProjectControlIssues(projectId);
  const { data: issueResponse } = projectControlIssuesQuery;
  const projectRisksQuery = useProjectRisks(projectId);
  const { data: riskResponse } = projectRisksQuery;
  const projectChangeRequestsQuery = useProjectChangeRequests(projectId);
  const { data: changeResponse } = projectChangeRequestsQuery;
  const projectHandoffsQuery = useProjectHandoffs(projectId);
  const { data: handoffResponse } = projectHandoffsQuery;
  const projectMembersQuery = useProjectMembers(projectId);
  const { data: memberResponse } = projectMembersQuery;
  const createEvent = useCreateEvent();
  const createReservations = useCreateReportReservations();
  const [reservationRequest, setReservationRequest] = useTabValue<{ formKey: string; events: CreateProjectEventRequest[] } | null>(`reportReservationRequest.${projectId}`, null);
  const updateEvent = useUpdateEvent();
  const supportQueries = [projectDeliverablesQuery, projectCloseConditionsQuery, projectControlIssuesQuery, projectRisksQuery, projectChangeRequestsQuery, projectHandoffsQuery, projectMembersQuery];
  const supportReady = supportQueries.every(query => !query.isPending && !query.isError && query.data?.success !== false);
  const canManageFeedback = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageIssues ?? false);
  const [showPmrPrrPublicationDialog, setShowPmrPrrPublicationDialog] = useState(false);
  const [detailEventId, setDetailEventIdState] = useState<string | null>(null);
  const detailFeedbackOwner = useRef<ReportDetailFeedbackOwner | null>(null);
  const detailRequestOwner = useRef<ReportDetailFeedbackOwner | null>(null);
  const setDetailEventId = useCallback((eventId: string | null) => {
    detailFeedbackOwner.current = eventId ? { projectId, eventId, userId: currentUserId } : null;
    setDetailEventIdState(eventId);
  }, [projectId, currentUserId]);
  useEffect(() => () => { detailFeedbackOwner.current = null; }, []);
  const [rejectionEvent, setRejectionEvent] = useState<ProjectEventItem | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const initialReservation = useRef(createInitialPmrPrrPublicationForm());
  const [reservationBaseline, setReservationBaseline] = useTabValue(`reportReservationBaseline.${projectId}`, initialReservation.current);
  const [pmrPrrPublicationForm, setPmrPrrPublicationForm] = useTabValue(
    `reportReservationForm.${projectId}`, initialReservation.current,
  );
  const reservationDirty = JSON.stringify(pmrPrrPublicationForm) !== JSON.stringify(reservationBaseline);
  const rejectionDirty = Boolean(rejectionEvent && rejectionReason.trim());
  const reservationSaving = useRef(false);
  const statusSaving = useRef(false);
  useSsooUnsavedChanges(reservationDirty || rejectionDirty, createEvent.isPending || createReservations.isPending || updateEvent.isPending);
  const rejectionExit = useSsooEditorExit({ scopeKey: rejectionEvent ? `report-reject:${projectId}:${rejectionEvent.eventId}` : null, dirty: rejectionDirty, busy: updateEvent.isPending });
  const closeRejection = () => { void rejectionExit.requestExit(() => setRejectionEvent(null)); };
  const events = useMemo(
    () => eventResponse?.data ?? [],
    [eventResponse?.data],
  );
  const detailEvent = events.find(event => String(event.eventId) === detailEventId);
  if (!detailEvent) {
    detailFeedbackOwner.current = null;
  } else if (!detailFeedbackOwner.current || detailFeedbackOwner.current.projectId !== projectId
    || detailFeedbackOwner.current.eventId !== detailEventId || detailFeedbackOwner.current.userId !== currentUserId) {
    detailFeedbackOwner.current = { projectId, eventId: String(detailEvent.eventId), userId: currentUserId };
  }
  const deliverables = useMemo(() => deliverableResponse?.data ?? [], [deliverableResponse?.data]);
  const closeConditions = useMemo(
    () => closeConditionResponse?.data ?? [],
    [closeConditionResponse?.data],
  );
  const issues = useMemo(() => issueResponse?.data ?? [], [issueResponse?.data]);
  const risks = useMemo(() => riskResponse?.data ?? [], [riskResponse?.data]);
  const changes = useMemo(() => changeResponse?.data ?? [], [changeResponse?.data]);
  const handoffs = useMemo(() => handoffResponse?.data ?? [], [handoffResponse?.data]);
  const members = useMemo(() => memberResponse?.data ?? [], [memberResponse?.data]);
  const pmrPrrApproverOptions = useMemo(() => buildPmrPrrApproverOptions(members), [members]);
  const reviewEvents = useMemo(() => events.filter(isReviewEvent), [events]);
  const pmrPrrWorkflowEvents = useMemo(
    () => reviewEvents.filter(isPmrPrrWorkflowEvent),
    [reviewEvents],
  );
  const launchFeedbackIssues = useMemo(() => issues.filter(isLaunchFeedbackIssue), [issues]);
  const reportPage = useWorkRecordPage('reviewReports', pmrPrrWorkflowEvents, event => !['completed', 'cancelled'].includes(event.statusCode), compareEventRecency, item => [String(item.eventId), item.eventCode]);
  const visiblePmrPrrWorkflowEvents = reportPage.items;
  const openLaunchFeedbackIssues = useMemo(
    () => launchFeedbackIssues.filter(isOpenIssue),
    [launchFeedbackIssues],
  );
  const feedbackSignals = useMemo(
    () =>
      buildSignals({
        issues,
        risks,
        changes,
        deliverables,
        closeConditions,
        handoffs,
      }),
    [issues, risks, changes, deliverables, closeConditions, handoffs],
  );
  const completedReviewEvents = reviewEvents.filter((item) => item.statusCode === 'completed').length;
  const readyReviewEvents = reviewEvents.filter((item) => item.rollup?.readiness.isReady).length;
  const completedDeliverables = deliverables.filter((item) => isOutputDone(item.submissionStatusCode)).length;
  const checkedCloseConditions = closeConditions.filter((item) => item.isChecked).length;
  const reviewMetrics: ReviewMetrics = {
    completedReviewEvents,
    totalReviewEvents: reviewEvents.length,
    readyReviewEvents,
    completedDeliverables,
    totalDeliverables: deliverables.length,
    checkedCloseConditions,
    totalCloseConditions: closeConditions.length,
    feedbackSignals: feedbackSignals.length,
    openLaunchFeedbackIssues: openLaunchFeedbackIssues.length,
    totalLaunchFeedbackIssues: launchFeedbackIssues.length,
  };
  const pmrPrrReadinessChecks = buildPmrPrrReadinessChecks({
    metrics: reviewMetrics,
    launchFeedbackIssues,
    issues,
    risks,
    changes,
    deliverables,
    closeConditions,
    handoffs,
  });
  const isPmrPrrDraftReady = pmrPrrReadinessChecks.every((item) => item.passed);
  const handleDownloadPmrPrrDraft = () => {
    if (!supportReady) return;
    const generatedAt = new Date().toISOString();
    const content = buildPmrPrrDraftReport({
      projectId,
      generatedAt,
      metrics: reviewMetrics,
      feedbackSignals,
      launchFeedbackIssues,
      reviewEvents,
      issues,
      risks,
      changes,
      deliverables,
      closeConditions,
      handoffs,
    });
    const timestamp = generatedAt.replace(/[:.]/g, '-');

    downloadTextFile(`pms-pmr-prr-draft-${projectId}-${timestamp}.md`, content);
    toast.success('PMR/PRR 초안을 다운로드했습니다.', {
      description: PMR_PRR_DRAFT_NOTICE,
    });
  };
  const handleCreatePmrPrrLedgerEntry = async () => {
    if (!supportReady) return;
    const generatedAt = new Date().toISOString();
    const decision = isPmrPrrDraftReady ? '릴리즈 준비 충족' : '확인 필요 항목 존재';

    try {
      const created = await createEvent.mutateAsync({
        projectId,
        data: {
          eventCode: createCode('PMRPRR', projectId),
          eventName: `PMR/PRR 발행 기록 - ${decision}`,
          eventTypeCode: 'report',
          statusCode: 'completed',
          occurredAt: generatedAt,
          summary: buildPmrPrrLedgerSummary({
            metrics: reviewMetrics,
            decision,
            readinessChecks: pmrPrrReadinessChecks,
          }),
          description: PMR_PRR_LEDGER_NOTICE,
          memo: PMR_PRR_LEDGER_MEMO,
        },
      });
      if (created.data) reportPage.reveal(String(created.data.eventId));
      toast.success('PMR/PRR 발행 원장에 기록했습니다.', {
        description: PMR_PRR_LEDGER_NOTICE,
      });
    } catch (error) {
      toast.error('PMR/PRR 발행 원장을 기록하지 못했습니다.', {
        description: getErrorMessage(error, '권한 또는 이벤트 저장 상태를 확인해주세요.'),
      });
    }
  };
  const handleCreatePmrPrrPublicationWorkflow = async () => {
    if (!supportReady || !canManageFeedback || reservationSaving.current || createReservations.isPending) return;
    const generatedAt = new Date().toISOString();
    const decision = isPmrPrrDraftReady ? '릴리즈 준비 충족' : '확인 필요 항목 존재';
    const cycleLabel = PMR_PRR_PUBLICATION_CYCLE_LABELS[pmrPrrPublicationForm.cycle];
    const repeatCount = Number(pmrPrrPublicationForm.repeatCount);
    const repeatLabel = PMR_PRR_REPEAT_COUNT_LABELS[pmrPrrPublicationForm.repeatCount];
    const approverLabel = formatPmrPrrApproverLabel(members, pmrPrrPublicationForm.ownerUserId);
    const approvalPolicyLabel = PMR_PRR_APPROVAL_POLICY_LABELS[pmrPrrPublicationForm.approvalPolicy];
    const approvalLineLabel = summarizePmrPrrNames(
      buildPmrPrrApprovalLineLabels(
        members,
        pmrPrrPublicationForm.approvalPolicy,
        pmrPrrPublicationForm.ownerUserId,
      ),
    );
    const notificationAudienceLabel =
      PMR_PRR_NOTIFICATION_AUDIENCE_LABELS[pmrPrrPublicationForm.notificationAudience];
    const notificationTargetLabel = summarizePmrPrrNames(
      buildPmrPrrNotificationTargetLabels(
        members,
        pmrPrrPublicationForm.approvalPolicy,
        pmrPrrPublicationForm.notificationAudience,
        pmrPrrPublicationForm.ownerUserId,
      ),
    );
    const baseScheduledAt = pmrPrrPublicationForm.scheduledAt
      ? new Date(pmrPrrPublicationForm.scheduledAt)
      : new Date(generatedAt);

    reservationSaving.current = true;
    try {
      const formKey = JSON.stringify(pmrPrrPublicationForm);
      let request = reservationRequest;
      if (request?.formKey !== formKey) {
        const events: CreateProjectEventRequest[] = [];
        for (let index = 0; index < repeatCount; index += 1) {
          const scheduledAt = addPublicationCycleDate(
            baseScheduledAt,
            pmrPrrPublicationForm.cycle,
            index,
          ).toISOString();
          const sequenceLabel = repeatCount > 1 ? ` (${index + 1}/${repeatCount})` : '';
  
          const eventCode = request?.events[index]?.eventCode ?? createCode(`PMRPRR-SCH${index + 1}`, projectId);
          events.push({
              eventCode,
              eventName: `PMR/PRR 정기 발행 - ${cycleLabel}${sequenceLabel}`,
              eventTypeCode: 'report',
              statusCode: 'planned',
              scheduledAt,
              ownerUserId: pmrPrrPublicationForm.ownerUserId || undefined,
              approvalPolicy: pmrPrrPublicationForm.approvalPolicy,
              summary: buildPmrPrrWorkflowSummary({
                cycleLabel,
                repeatLabel,
                approverLabel,
                approvalPolicyLabel,
                approvalLineLabel,
                notificationAudienceLabel,
                notificationTargetLabel,
                decision,
                metrics: reviewMetrics,
                readinessChecks: pmrPrrReadinessChecks,
                note: pmrPrrPublicationForm.summary,
              }),
              description: PMR_PRR_WORKFLOW_NOTICE,
              memo: PMR_PRR_WORKFLOW_MEMO,
          });
        }
        request = { formKey, events };
        setReservationRequest(request);
      }
      const response = await createReservations.mutateAsync({ projectId, events: request.events });
      const last = response.data?.at(-1);
      if (last) reportPage.reveal(String(last.eventId));
      setReservationRequest(null);

      toast.success(
        repeatCount > 1
          ? `PMR/PRR 정기 발행 ${repeatCount}차수를 예약했습니다.`
          : 'PMR/PRR 정기 발행을 예약했습니다.',
        {
          description: pmrPrrPublicationForm.ownerUserId
            ? '결재선과 수신 정책에 따라 PMS 공통 알림을 생성했습니다.'
            : PMR_PRR_WORKFLOW_NOTICE,
        },
      );
      const clean = createInitialPmrPrrPublicationForm();
      setReservationBaseline(clean);
      setPmrPrrPublicationForm(clean);
      setShowPmrPrrPublicationDialog(false);
    } catch {
      // The open reservation form owns failure feedback and retry.
    } finally { reservationSaving.current = false; }
  };
  const handleOpenPmrPrrPublicationDialog = () => {
    if (!supportReady) return;
    createReservations.reset();
    const next = { ...pmrPrrPublicationForm, ownerUserId: pmrPrrPublicationForm.ownerUserId || selectDefaultPmrPrrApproverId(members, pmrPrrPublicationForm.approvalPolicy, currentUserId) };
    if (!reservationDirty) setReservationBaseline(next);
    setPmrPrrPublicationForm(next);
    setShowPmrPrrPublicationDialog(true);
  };
  const handleUpdatePmrPrrWorkflowStatus = async (
    event: ProjectEventItem,
    statusCode: PmrPrrWorkflowStatus,
    reason?: string,
  ) => {
    if (statusSaving.current || updateEvent.isPending) return false;
    if (statusCode === 'rejected' && reason === undefined) {
      updateEvent.reset(); setRejectionReason(''); setRejectionEvent(event); return false;
    }
    const generatedAt = new Date().toISOString();
    const nextStatusLabel = labelPmrPrrWorkflowStatus(statusCode);

    const feedbackOwner = statusCode !== 'rejected' && detailFeedbackOwner.current?.eventId === String(event.eventId)
      ? detailFeedbackOwner.current : null;
    detailRequestOwner.current = feedbackOwner;
    statusSaving.current = true;
    try {
      const response = await updateEvent.mutateAsync({
        projectId,
        eventId: String(event.eventId),
        data: {
          statusCode,
          ...(reason !== undefined ? { approvalReason: reason } : {}),
          summary: buildPmrPrrWorkflowTransitionSummary({
            event,
            nextStatusLabel,
            generatedAt,
          }),
          description: event.description || PMR_PRR_WORKFLOW_NOTICE,
          memo: event.memo || PMR_PRR_WORKFLOW_MEMO,
          ...(statusCode === 'completed' ? { occurredAt: generatedAt } : {}),
        },
      });
      reportPage.reveal(String(event.eventId));
      toast.success(statusCode === 'approved' && response.data?.statusCode === 'approval_requested'
        ? '승인 단계를 확인했습니다. 다음 결재자의 확인을 기다립니다.'
        : `PMR/PRR 워크플로우를 ${labelPmrPrrWorkflowStatus(response.data?.statusCode ?? statusCode)} 상태로 변경했습니다.`);
      return true;
    } catch (error) {
      if ((!feedbackOwner || detailFeedbackOwner.current !== feedbackOwner)
        && (statusCode !== 'rejected' || rejectionEvent?.eventId !== event.eventId)) {
        toast.error('PMR/PRR 워크플로우 상태를 변경하지 못했습니다.', {
          description: getErrorMessage(error, '권한 또는 이벤트 상태를 확인해주세요.'),
        });
      }
      return false;
    } finally { statusSaving.current = false; }
  };
  const ownsDetailFailure = updateEvent.isError && detailRequestOwner.current !== null
    && detailRequestOwner.current === detailFeedbackOwner.current;
  const target = useCurrentTab()?.params?.targetItemCode;
  const focusRef = useProjectItemFocus(target, eventResponse, String(reportPage.page));
  return (<><QueryReadState layout="workspace" contentRef={focusRef} label="보고 목록" queries={[projectAccessQuery, projectEventsQuery]}><>{createEvent.isError && <SsooErrorNotice error={createEvent.error} />}{updateEvent.isError && !rejectionEvent && !ownsDetailFailure && <SsooErrorNotice error={updateEvent.error} />}<TargetItemNotice keys={pmrPrrWorkflowEvents.flatMap(item => [String(item.eventId), item.eventCode])} /><div className="flex flex-wrap gap-2"><Button
    size="sm"
    variant="outline"
    className="max-w-full"
    data-testid="pms-review-pmr-prr-workflow-action"
    disabled={!canManageFeedback || !supportReady || createEvent.isPending || createReservations.isPending}
    onClick={handleOpenPmrPrrPublicationDialog}
  >
    <CalendarClock className="h-4 w-4" />
    정기 발행 예약
  </Button>
    <Button
      size="sm"
      variant="outline"
      className="max-w-full"
      data-testid="pms-review-pmr-prr-ledger-action"
      disabled={!canManageFeedback || !supportReady || createEvent.isPending}
      onClick={handleCreatePmrPrrLedgerEntry}
    >
      <ClipboardCheck className="h-4 w-4" />
      원장 기록
    </Button>
    <Button
      size="sm"
      variant="outline"
      className="max-w-full"
      data-testid="pms-review-pmr-prr-draft-download-action" disabled={!supportReady}
      onClick={handleDownloadPmrPrrDraft}
    >
      <FileOutput className="h-4 w-4" />
      PMR/PRR 초안 다운로드
    </Button></div><SsooWorkspaceSection layout="workspace" data-testid="pms-review-pmr-prr-ledger">
      <WorkRecordPages label="발행·승인" state={reportPage} help={<SsooContextHelp label="PMR/PRR 발행·승인 원장 안내">
        PMR/PRR 발행 이력, 반복 예약, 승인자와 알림 상태를 확인합니다.
      </SsooContextHelp>} />
      <SsooWorkspaceSection layout="scroll">{pmrPrrWorkflowEvents.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-muted-foreground">
          아직 기록된 PMR/PRR 발행 이력이 없습니다.
        </div>
      ) : (
        <div className={styles.records}>
          <div className={styles.cards}>
            {visiblePmrPrrWorkflowEvents.map((event) => (<div key={String(event.eventId)} data-pms-item={event.eventCode} data-pms-item-id={String(event.eventId)} tabIndex={-1}><PmrPrrLedgerEventCard
              key={String(event.eventId)}
              event={event}
              approverLabel={formatPmrPrrApproverLabel(members, event.ownerUserId)}
              canManage={canManageFeedback}
              currentUserId={currentUserId}
              isUpdating={updateEvent.isPending}
              onStatusChange={handleUpdatePmrPrrWorkflowStatus}
              actions={<><Button size="sm" variant="outline" onClick={() => setDetailEventId(String(event.eventId))}>보고 내용 확인</Button><EventRecordActions projectId={projectId} event={event} canManage={canManageFeedback} workflow /></>}
            /></div>))}
          </div>
          <div className={styles.table}>
            <Table density="comfortable">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="text-left font-medium">기록</TableHead>
                  <TableHead className="text-left font-medium">요약</TableHead>
                  <TableHead className="text-left font-medium">예정·발행일</TableHead>
                  <TableHead className="text-left font-medium">승인자</TableHead>
                  <TableHead className="min-w-24 text-center font-medium">상태</TableHead>
                  <TableHead className="min-w-48 text-left font-medium">승인/발행</TableHead><TableHead>기록 관리</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y">
                {visiblePmrPrrWorkflowEvents.map((event) => (<TableRow
                  key={String(event.eventId)}
                  className="hover:bg-muted/20"
                  data-testid="pms-review-pmr-prr-ledger-item"
                  data-pmr-prr-event-id={String(event.eventId)}
                  data-pmr-prr-status-code={event.statusCode}
                  data-pms-item={event.eventCode} data-pms-item-id={String(event.eventId)} tabIndex={-1}
                >
                  <TableCell className="font-medium text-foreground">
                    {event.eventName}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    <PmrPrrJudgment event={event} />
                    <Button size="sm" variant="link" onClick={() => setDetailEventId(String(event.eventId))}>보고 내용 확인</Button>
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatPmsDateTime(event.statusCode === 'completed' ? event.occurredAt : event.scheduledAt)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatPmrPrrApproverLabel(members, event.ownerUserId)}
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {labelPmrPrrWorkflowStatus(event.statusCode)}
                  </TableCell>
                  <TableCell>
                    <PmrPrrWorkflowActions
                      event={event}
                      canManage={canManageFeedback}
                      currentUserId={currentUserId}
                      isUpdating={updateEvent.isPending}
                      onStatusChange={handleUpdatePmrPrrWorkflowStatus}
                    />
                  </TableCell>
                  <TableCell><EventRecordActions projectId={projectId} event={event} canManage={canManageFeedback} workflow /></TableCell></TableRow>))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}</SsooWorkspaceSection>
    </SsooWorkspaceSection>
    <QueryReadState label="보고 준비도" queries={supportQueries}><section className="rounded-lg border bg-card" data-testid="pms-review-pmr-prr-readiness">
      <div className="flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ClipboardCheck className="h-4 w-4" />
            PMR/PRR 준비도
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            현재 PMS 실행 데이터 기준 초안 판정입니다. 계약·대금 원장은 BMS에서 확인합니다.
          </p>
        </div>
        <span
          className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground"
          data-testid="pms-review-pmr-prr-decision"
        >
          {isPmrPrrDraftReady ? '릴리즈 준비 충족' : '확인 필요 항목 존재'}
        </span>
      </div>
      <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 xl:grid-cols-4">
        {pmrPrrReadinessChecks.map((check) => (
          <div
            key={check.label}
            className="min-w-0 rounded-md border border-ssoo-content-border bg-muted/30 p-3"
            data-testid="pms-review-pmr-prr-check"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-sm font-semibold text-foreground">{check.label}</span>
              {check.passed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-ssoo-success" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0 text-ssoo-warning" />
              )}
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{check.detail}</p>
          </div>
        ))}
      </div>
    </section></QueryReadState>
    <Dialog open={showPmrPrrPublicationDialog} onOpenChange={open => { if (!createReservations.isPending) setShowPmrPrrPublicationDialog(open); }}>
      <SsooWorkspaceDialogContent size="workspace"
        data-testid="pms-review-pmr-prr-workflow-dialog"
      >
        <SsooWorkspaceDialogHeader>
          <DialogTitle>PMR/PRR 정기 발행 예약</DialogTitle>
          <DialogDescription>
            현재 준비도 판정을 기준으로 반복 발행 건을 만들고 결재선과 수신 정책에 따라 PMS 알림을 보냅니다.
          </DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={createReservations.isPending} className="min-w-0 py-2">
            <SsooFormGrid>
              <SsooField label="발행 주기" htmlFor="report-cycle">{controlProps => (<Select
                value={pmrPrrPublicationForm.cycle}
                onValueChange={(value) =>
                  setPmrPrrPublicationForm({
                    ...pmrPrrPublicationForm,
                    cycle: value as PmrPrrPublicationCycle,
                  })
                }
              >
                <SelectTrigger {...controlProps} id="report-cycle" aria-label="발행 주기" data-testid="pms-review-pmr-prr-workflow-cycle-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PMR_PRR_PUBLICATION_CYCLE_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="최초 발행 예정" htmlFor="report-scheduled"><Input id="report-scheduled"
                type="datetime-local"
                data-testid="pms-review-pmr-prr-workflow-scheduled-at-input"
                value={pmrPrrPublicationForm.scheduledAt}
                onChange={(event) =>
                  setPmrPrrPublicationForm({
                    ...pmrPrrPublicationForm,
                    scheduledAt: event.target.value,
                  })
                }
              /></SsooField>
              <SsooField label="반복 횟수" htmlFor="report-repeat">{controlProps => (<Select
                value={pmrPrrPublicationForm.repeatCount}
                onValueChange={(value) =>
                  setPmrPrrPublicationForm({
                    ...pmrPrrPublicationForm,
                    repeatCount: value as PmrPrrRepeatCount,
                  })
                }
              >
                <SelectTrigger {...controlProps} id="report-repeat" aria-label="반복 횟수" data-testid="pms-review-pmr-prr-workflow-repeat-count-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PMR_PRR_REPEAT_COUNT_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <PmsEntityPicker triggerTestId="pms-review-pmr-prr-workflow-approver-select" label="지정 승인자" loading={projectMembersQuery.isFetching} error={projectMembersQuery.error} onRetry={() => { void projectMembersQuery.refetch(); }} scopeKey={`project:${projectId}:report-approver`} value={pmrPrrPublicationForm.ownerUserId}
                options={pmrPrrApproverOptions.map(option => ({ value: option.value, label: option.label, caption: option.roles.join('/') }))}
                disabled={createReservations.isPending} onChange={value => setPmrPrrPublicationForm({ ...pmrPrrPublicationForm, ownerUserId: value })} />
              <SsooField label="결재선 정책" htmlFor="report-policy">{controlProps => (<Select
                value={pmrPrrPublicationForm.approvalPolicy}
                onValueChange={(value) => {
                  const approvalPolicy = value as PmrPrrApprovalPolicy;
                  setPmrPrrPublicationForm({
                    ...pmrPrrPublicationForm,
                    approvalPolicy,
                    ownerUserId:
                      pmrPrrPublicationForm.ownerUserId
                      || selectDefaultPmrPrrApproverId(members, approvalPolicy, currentUserId),
                  });
                }}
              >
                <SelectTrigger {...controlProps} id="report-policy" aria-label="결재선 정책" data-testid="pms-review-pmr-prr-workflow-approval-policy-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PMR_PRR_APPROVAL_POLICY_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="알림 대상" htmlFor="report-audience">{controlProps => (<Select
                value={pmrPrrPublicationForm.notificationAudience}
                onValueChange={(value) =>
                  setPmrPrrPublicationForm({
                    ...pmrPrrPublicationForm,
                    notificationAudience: value as PmrPrrNotificationAudience,
                  })
                }
              >
                <SelectTrigger {...controlProps} id="report-audience" aria-label="알림 대상" data-testid="pms-review-pmr-prr-workflow-notification-audience-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PMR_PRR_NOTIFICATION_AUDIENCE_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooFormRegion><div
                className="grid grid-cols-1 gap-2 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground sm:grid-cols-2"
                data-testid="pms-review-pmr-prr-workflow-notification-preview"
              >
                <div className="flex items-center gap-2">
                  <Repeat2 className="h-4 w-4" />
                  {PMR_PRR_REPEAT_COUNT_LABELS[pmrPrrPublicationForm.repeatCount]}
                </div>
                <div className="flex items-center gap-2">
                  <UserRoundCheck className="h-4 w-4" />
                  {formatPmrPrrApproverLabel(members, pmrPrrPublicationForm.ownerUserId)}
                </div>
                <div className="flex items-center gap-2">
                  <Send className="h-4 w-4" />
                  {PMR_PRR_NOTIFICATION_AUDIENCE_LABELS[pmrPrrPublicationForm.notificationAudience]}
                </div>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  {PMR_PRR_APPROVAL_POLICY_LABELS[pmrPrrPublicationForm.approvalPolicy]}
                </div>
                <div className="flex items-center gap-2">
                  <UsersRound className="h-4 w-4" />
                  {summarizePmrPrrNames(
                    buildPmrPrrNotificationTargetLabels(
                      members,
                      pmrPrrPublicationForm.approvalPolicy,
                      pmrPrrPublicationForm.notificationAudience,
                      pmrPrrPublicationForm.ownerUserId,
                    ),
                  )}
                </div>
              </div></SsooFormRegion>
              <SsooField label="발행 메모" span="full"><Textarea
                placeholder="승인자에게 남길 발행 메모"
                data-testid="pms-review-pmr-prr-workflow-summary-input"
                rows={4}
                value={pmrPrrPublicationForm.summary}
                onChange={(event) =>
                  setPmrPrrPublicationForm({
                    ...pmrPrrPublicationForm,
                    summary: event.target.value,
                  })
                }
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {createReservations.isError && <SsooErrorNotice error={createReservations.error} message={`보고 발행을 예약하지 못했습니다. ${getSsooErrorMessage(createReservations.error)}`} />}
        </>}>
          <Button
            variant="outline"
            className="max-w-full"
            onClick={() => setShowPmrPrrPublicationDialog(false)}
            disabled={createReservations.isPending}
          >
            취소
          </Button>
          <Button
            className="max-w-full"
            data-testid="pms-review-pmr-prr-workflow-submit"
            onClick={handleCreatePmrPrrPublicationWorkflow}
            disabled={
              !pmrPrrPublicationForm.scheduledAt
              || !pmrPrrPublicationForm.ownerUserId
              || createReservations.isPending
            }
          >
            {createReservations.isPending ? '예약 중...' : '예약'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog>
    <Dialog open={Boolean(rejectionEvent)} onOpenChange={open => { if (!open) closeRejection(); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader><DialogTitle>보고 반려</DialogTitle><DialogDescription>{rejectionEvent?.eventName}</DialogDescription></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogForm onSubmit={async event => {
          event.preventDefault();
          if (!rejectionEvent || !rejectionReason.trim() || updateEvent.isPending) return;
          if (await handleUpdatePmrPrrWorkflowStatus(rejectionEvent, 'rejected', rejectionReason.trim())) setRejectionEvent(null);
        }}>
          <SsooWorkspaceDialogBody>
            <label htmlFor="report-rejection-reason" className="text-sm">반려 사유 *</label>
            <Textarea id="report-rejection-reason" required value={rejectionReason} onChange={event => setRejectionReason(event.target.value)} disabled={updateEvent.isPending} />
          </SsooWorkspaceDialogBody>
          <SsooWorkspaceDialogFooter feedback={<>
            {updateEvent.isError && <SsooErrorNotice error={updateEvent.error} message={`보고를 반려하지 못했습니다. ${getSsooErrorMessage(updateEvent.error)}`} />}
          </>}><Button type="button" variant="outline" disabled={updateEvent.isPending} onClick={closeRejection}>취소</Button><Button type="submit" disabled={!rejectionReason.trim() || updateEvent.isPending}>반려 처리</Button></SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogForm>
      </SsooWorkspaceDialogContent>
    </Dialog>
    <Dialog open={Boolean(detailEvent)} onOpenChange={open => { if (!open) setDetailEventId(null); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader><DialogTitle>보고 내용 확인</DialogTitle><DialogDescription>{detailEvent?.eventName}</DialogDescription></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          {detailEvent && <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-2 text-sm">
              <dt>상태</dt><dd>{labelPmrPrrWorkflowStatus(detailEvent.statusCode)}</dd>
              <dt>승인자</dt><dd>{formatPmrPrrApproverLabel(members, detailEvent.ownerUserId)}</dd>
              <dt>{detailEvent.statusCode === 'completed' ? '발행일' : '발행 예정'}</dt><dd>{formatPmsDateTime(detailEvent.statusCode === 'completed' ? detailEvent.occurredAt : detailEvent.scheduledAt)}</dd>
            </dl>
            <p className="whitespace-pre-wrap break-words text-sm">{detailEvent.summary || detailEvent.description || '기록된 보고 내용이 없습니다.'}</p>
            <PmrPrrWorkflowActions event={detailEvent} canManage={canManageFeedback} currentUserId={currentUserId} isUpdating={updateEvent.isPending} onStatusChange={handleUpdatePmrPrrWorkflowStatus} />
          </div>}
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={detailEvent && ownsDetailFailure ? <SsooErrorNotice error={updateEvent.error} message={<span>PMR/PRR 워크플로우 상태를 변경하지 못했습니다.</span>}>
          <p>{getErrorMessage(updateEvent.error, '권한 또는 이벤트 상태를 확인해주세요.')}</p>
        </SsooErrorNotice> : null}>
          <Button variant="outline" onClick={() => setDetailEventId(null)}>닫기</Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{rejectionExit.dialog}</>);
}
