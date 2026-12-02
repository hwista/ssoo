'use client';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useMemo } from 'react';
import { AlertCircle, ClipboardCheck, FileOutput, MessageSquareText, ShieldAlert } from 'lucide-react';
import { ssooToast as toast } from '@ssoo/web-shell';
import { useProjectChangeRequests, useProjectCloseConditions, useProjectControlIssues, useProjectDeliverables, useProjectEvents, useProjectHandoffs, useProjectRisks } from '@/hooks/queries/useProjects';
import { Button } from '@/components/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { isReviewEvent, isLaunchFeedbackIssue, isOpenIssue, buildSignals, isOutputDone, ReviewMetrics, buildLaunchReviewSnapshot, downloadTextFile, REVIEW_SNAPSHOT_NOTICE, MetricCard, FeedbackSignalCard, FeedbackSignalBadge } from './shared';
export function ReviewContext({ projectId }: { projectId: number }) {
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
  const events = useMemo(() => eventResponse?.data ?? [], [eventResponse?.data]);
  const deliverables = useMemo(() => deliverableResponse?.data ?? [], [deliverableResponse?.data]);
  const closeConditions = useMemo(
    () => closeConditionResponse?.data ?? [],
    [closeConditionResponse?.data],
  );
  const issues = useMemo(() => issueResponse?.data ?? [], [issueResponse?.data]);
  const risks = useMemo(() => riskResponse?.data ?? [], [riskResponse?.data]);
  const changes = useMemo(() => changeResponse?.data ?? [], [changeResponse?.data]);
  const handoffs = useMemo(() => handoffResponse?.data ?? [], [handoffResponse?.data]);
  const reviewEvents = useMemo(() => events.filter(isReviewEvent), [events]);
  const launchFeedbackIssues = useMemo(() => issues.filter(isLaunchFeedbackIssue), [issues]);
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
  const handleDownloadSnapshot = () => {
    const generatedAt = new Date().toISOString();
    const content = buildLaunchReviewSnapshot({
      projectId,
      generatedAt,
      metrics: reviewMetrics,
      feedbackSignals,
      launchFeedbackIssues,
      reviewEvents,
    });
    const timestamp = generatedAt.replace(/[:.]/g, '-');

    downloadTextFile(`pms-launch-review-${projectId}-${timestamp}.md`, content);
    toast.success('리뷰 스냅샷을 다운로드했습니다.', {
      description: REVIEW_SNAPSHOT_NOTICE,
    });
  };
  return (<><QueryReadState queries={[projectEventsQuery, projectDeliverablesQuery, projectCloseConditionsQuery, projectControlIssuesQuery, projectRisksQuery, projectChangeRequestsQuery, projectHandoffsQuery]}><div className="space-y-3"><Button
    size="sm"
    variant="outline"
    className="w-full sm:w-auto"
    data-testid="pms-review-snapshot-download-action"
    onClick={handleDownloadSnapshot}
  >
    <FileOutput className="h-4 w-4" />
    스냅샷 다운로드
  </Button><details><summary className="cursor-pointer text-sm font-medium">관련 현황</summary><div className="space-y-3 pt-3"><div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <MetricCard
        label="보고/리뷰 이벤트"
        value={`${completedReviewEvents}/${reviewEvents.length}`}
        detail={`연결 준비 완료 ${readyReviewEvents}건`}
        icon={MessageSquareText}
      />
      <MetricCard
        label="피드백 큐"
        value={`${feedbackSignals.length}건`}
        detail={`런칭 피드백 열림 ${openLaunchFeedbackIssues.length}건`}
        icon={AlertCircle}
      />
      <MetricCard
        label="산출물"
        value={`${completedDeliverables}/${deliverables.length}`}
        detail="확정/승인/최종/면제 기준"
        icon={FileOutput}
      />
      <MetricCard
        label="종료조건"
        value={`${checkedCloseConditions}/${closeConditions.length}`}
        detail="전 상태 기준 체크 현황"
        icon={ClipboardCheck}
      />
    </div>
    <section className="rounded-lg border bg-card" data-testid="pms-review-feedback-queue">
      <div className="border-b px-4 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ShieldAlert className="h-4 w-4" />
          피드백 큐
        </h3>
      </div>
      {feedbackSignals.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-muted-foreground">
          현재 피드백을 요청할 미해결 항목이 없습니다.
        </div>
      ) : (
        <>
          <div className="md:hidden">
            {feedbackSignals.map((signal, index) => (
              <FeedbackSignalCard key={`${signal.kind}-${index}`} signal={signal} />
            ))}
          </div>
          <div className="hidden overflow-hidden md:block">
            <Table density="comfortable">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="text-left font-medium">구분</TableHead>
                  <TableHead className="text-left font-medium">항목</TableHead>
                  <TableHead className="text-center font-medium">상태</TableHead>
                  <TableHead className="text-left font-medium">확인할 일</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y">
                {feedbackSignals.map((signal, index) => (
                  <TableRow key={`${signal.kind}-${index}`} className="hover:bg-muted/20">
                    <TableCell>
                      <FeedbackSignalBadge kind={signal.kind} />
                    </TableCell>
                    <TableCell className="font-medium text-foreground">{signal.title}</TableCell>
                    <TableCell className="text-center text-xs text-muted-foreground">
                      {signal.status}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{signal.action}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
    <details className="rounded-lg border bg-card p-4">
      <summary className="cursor-pointer text-sm font-semibold">리뷰 기능·원장 범위</summary>
      <div className="mt-2 grid grid-cols-1 gap-2 text-xs text-muted-foreground md:grid-cols-3">
        <div className="rounded-md bg-muted/40 px-3 py-2">PMR/PRR은 현재 데이터 기반 준비도 화면, 초안 다운로드, 프로젝트 이벤트 기반 발행 원장, 반복 예약 생성, 만기 예약 자동 rollover, 승인자 지정과 알림까지 제공합니다.</div>
        <div className="rounded-md bg-muted/40 px-3 py-2">계약·대금 판단은 BMS 스냅샷을 참조만 합니다.</div>
        <div className="rounded-md bg-muted/40 px-3 py-2">이 탭은 PMS 실행 이벤트와 피드백 후보를 묶고, launch feedback 을 정식 이슈/이벤트로 수집합니다.</div>
      </div>
    </details></div></details></div></QueryReadState></>);
}
