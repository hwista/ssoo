'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { SsooWorkspaceSection } from '@ssoo/web-shell';
import { Button } from '@/components/ui/button';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabValue } from '@/hooks/useTabValue';
import { useTabStore } from '@/stores';
import { useTransitionReadiness, useProjectCloseConditions, useProjectDeliverables } from '@/hooks/queries/useProjects';
import type { ProjectWork as ManagementTabKey } from '@/lib/project-navigation';
import type { Project, ProjectStatusCode, TransitionReadiness, DeliverableItem, CloseConditionItem } from '@/lib/api/endpoints/projects';
import { QueryReadState } from '../QueryReadState';
import { WorkSectionTabs } from '../WorkSectionTabs';
import { BasicInfoSection } from '../sections/BasicInfoSection';
import { OrganizationsSection } from '../sections/OrganizationsSection';
import { RelationsSection } from '../sections/RelationsSection';
import { ProjectControlDashboardPanel } from '../sections/ProjectControlDashboardPanel';
import { StatusTimeline } from '../sections/StatusTimeline';
import { StageActionBar } from '../sections/StageActionBar';
import { RequestDetailTab } from './RequestDetailTab';
import { ProposalDetailTab } from './ProposalDetailTab';
import { ExecutionDetailTab } from './ExecutionDetailTab';
import { TransitionDetailTab } from './TransitionDetailTab';
const STATUS_TABS: { key: ProjectStatusCode; label: string }[] = [
  { key: 'request', label: '요청' },
  { key: 'proposal', label: '제안 참조' },
  { key: 'execution', label: '수행' },
  { key: 'transition', label: '전환' },
];

const CLOSEOUT_DONE_DELIVERABLE_STATUSES = new Set(['confirmed', 'approved', 'final', 'not_required']);

const DELIVERABLE_STATUS_LABELS: Record<string, string> = {
  not_submitted: '미제출',
  before_submit: '미제출',
  submitted: '제출',
  confirmed: '확정',
  approved: '승인',
  rejected: '반려',
  final: '최종',
  not_required: '면제',
};

interface CloseoutQueueItem {
  key: string;
  itemCode?: string;
  statusCode?: string;
  label: string;
  title: string;
  meta: string;
  tab: ManagementTabKey;
  actionLabel: string;
  testId: string;
  tone: string;
}

function isBlockingDeliverable(item: DeliverableItem) {
  return !CLOSEOUT_DONE_DELIVERABLE_STATUSES.has(item.submissionStatusCode);
}

function getDeliverableTitle(item: DeliverableItem) {
  return item.deliverable?.deliverableName ?? item.deliverableName ?? item.deliverableCode;
}

function buildCloseoutQueue({
  deliverables,
  closeConditions,
  readiness,
}: {
  deliverables: DeliverableItem[];
  closeConditions: CloseConditionItem[];
  readiness: TransitionReadiness | null;
}): CloseoutQueueItem[] {
  const deliverableItems = deliverables
    .filter(isBlockingDeliverable)
    .slice(0, 2)
    .map((item) => ({
      key: `deliverable-${item.statusCode}-${item.deliverableCode}`, itemCode: item.deliverableCode, statusCode: item.statusCode,
      label: '산출물',
      title: getDeliverableTitle(item),
      meta: DELIVERABLE_STATUS_LABELS[item.submissionStatusCode] ?? item.submissionStatusCode,
      tab: 'deliverables' as const,
      actionLabel: '산출물 열기',
      testId: 'pms-closeout-queue-deliverable',
      tone: 'bg-ssoo-info-bg text-ssoo-info border-ssoo-info-border',
    }));

  const closeConditionItems = closeConditions
    .filter((item) => !item.isChecked)
    .slice(0, 2)
    .map((item) => ({
      key: `close-condition-${item.statusCode}-${item.conditionCode}`, itemCode: item.conditionCode, statusCode: item.statusCode,
      label: '종료조건',
      title: item.conditionCode,
      meta: item.requiresDeliverable ? '산출물 필요' : '미체크',
      tab: 'closeConditions' as const,
      actionLabel: '종료조건 열기',
      testId: 'pms-closeout-queue-close-condition',
      tone: 'bg-ssoo-success-bg text-ssoo-success border-ssoo-success-border',
    }));

  if (deliverableItems.length > 0 || closeConditionItems.length > 0) {
    return [...deliverableItems, ...closeConditionItems].slice(0, 4);
  }

  return [
    {
      key: 'review-feedback',
      label: '리뷰',
      title: readiness?.canComplete ? '종료 전 리뷰/피드백 기록' : '현재 막힌 조건 공유',
      meta: readiness?.canComplete ? '종료 가능' : '점검 필요',
      tab: 'review',
      actionLabel: '리뷰 열기',
      testId: 'pms-closeout-queue-review',
      tone: readiness?.canComplete
        ? 'bg-ssoo-success-bg text-ssoo-success border-ssoo-success-border'
        : 'bg-muted text-muted-foreground border-border',
    },
  ];
}

function getNextAction(project: Project, readiness: TransitionReadiness | null): string {
  if (project.stageCode !== 'in_progress') {
    return project.stageCode === 'waiting' ? '단계 시작 여부를 확인하세요.' : '완료 결과와 후속 상태를 확인하세요.';
  }
  if (readiness && !readiness.canComplete) {
    const pending = readiness.deliverables.pending + readiness.closeConditions.unchecked;
    return `완료 전 차단 항목 ${pending}건을 먼저 정리하세요.`;
  }
  if (project.statusCode === 'execution') return '수행 상태, 산출물, 종료조건을 점검하세요.';
  if (project.statusCode === 'transition') return '운영 전환 담당과 전환 예정일을 확인하세요.';
  return '현재 단계의 담당자, 일정, 메모를 확인하세요.';
}

interface ProjectReadinessProps {
  project: Project;
  readiness: TransitionReadiness | null;
  deliverables: DeliverableItem[];
  closeConditions: CloseConditionItem[];
  isCloseoutQueueLoading: boolean;
  onOpenManagementTab: (tab: ManagementTabKey, itemCode?: string, statusCode?: string) => void;
  stageAction?: ReactNode;
}

function ProjectReadinessPanel({ project, readiness, stageAction }: ProjectReadinessProps) {
  const blockingDeliverables = readiness?.deliverables.pending ?? 0;
  const blockingCloseConditions = readiness?.closeConditions.unchecked ?? 0;
  const canComplete = project.stageCode === 'in_progress' && (readiness?.canComplete ?? false);
  const completion = project.stageCode === 'waiting' ? '단계 시작 전' : project.stageCode === 'done' ? '단계 완료' : readiness ? (canComplete ? '가능' : '대기') : '확인 중';
  return <SsooWorkspaceSection title="현재 단계 판단" surface="panel">
    <p className="text-sm font-medium">{getNextAction(project, readiness)}</p>
    <dl className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
      <div className="flex items-center gap-2"><dt className="text-muted-foreground">막힌 조건</dt><dd className="font-medium">{readiness ? `${blockingDeliverables + blockingCloseConditions}건` : '확인 중'}</dd></div>
      <div className="flex items-center gap-2"><dt className="text-muted-foreground">종료 가능 여부</dt><dd className="font-medium">{completion}</dd></div>
    </dl>
    {readiness && !readiness.canComplete && <p className="text-xs text-muted-foreground">미확정 산출물 {blockingDeliverables}/{readiness.deliverables.total} · 미체크 종료조건 {blockingCloseConditions}/{readiness.closeConditions.total}</p>}
    {stageAction}
  </SsooWorkspaceSection>;
}

function ProjectCloseoutLinks({ project, readiness, deliverables, closeConditions, isCloseoutQueueLoading, onOpenManagementTab }: ProjectReadinessProps) {
  const blockingDeliverables = readiness?.deliverables.pending ?? 0;
  const blockingCloseConditions = readiness?.closeConditions.unchecked ?? 0;
  const completedDeliverables = readiness?.deliverables.completed ?? readiness?.deliverables.approved ?? 0;
  const canComplete = project.stageCode === 'in_progress' && (readiness?.canComplete ?? false);
  const closeoutQueue = buildCloseoutQueue({ deliverables, closeConditions, readiness }).map(item => (
    item.key === 'review-feedback' && project.stageCode !== 'in_progress'
      ? { ...item, title: '단계 검토·피드백 기록', meta: project.stageCode === 'waiting' ? '단계 시작 전' : '단계 완료', tone: 'bg-muted text-muted-foreground border-border' }
      : item
  ));
  const visibleQueueCount = closeoutQueue.length;
  const hiddenBlockingCount = Math.max(
    0,
    deliverables.filter(isBlockingDeliverable).length +
    closeConditions.filter((item) => !item.isChecked).length -
    visibleQueueCount,
  );

  const actions = [
    {
      label: blockingDeliverables > 0 ? '산출물 정리' : '산출물 확인',
      description: readiness
        ? `${completedDeliverables}/${readiness.deliverables.total} 완료`
        : '산출물 상태 확인',
      tab: 'deliverables' as const,
      testId: 'pms-closeout-deliverables-action',
    },
    {
      label: blockingCloseConditions > 0 ? '종료조건 체크' : '종료조건 확인',
      description: readiness
        ? `${readiness.closeConditions.checked}/${readiness.closeConditions.total} 체크`
        : '종료조건 상태 확인',
      tab: 'closeConditions' as const,
      testId: 'pms-closeout-close-conditions-action',
    },
    {
      label: '리뷰/피드백',
      description: project.stageCode !== 'in_progress' ? '단계 검토 기록' : canComplete ? '최종 리뷰 남기기' : '막힌 조건 공유',
      tab: 'review' as const,
      testId: 'pms-closeout-review-action',
    },
  ];

  return <SsooWorkspaceSection title="종료 준비 대상" surface="panel" data-testid="pms-closeout-panel">
      <div className="mt-4 border-t pt-3" data-testid="pms-closeout-resolution-queue">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-caption-2xs font-semibold text-muted-foreground">처리 큐</div>
          {hiddenBlockingCount > 0 && (
            <div className="text-caption-2xs text-muted-foreground">외 {hiddenBlockingCount}건</div>
          )}
        </div>
        {isCloseoutQueueLoading ? (
          <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
            현재 단계의 산출물과 종료조건을 불러오는 중입니다.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
            {closeoutQueue.map((item) => (
              <Button
                key={item.key}
                variant="plain"
                size="plain"
                type="button"
                data-testid={item.testId}
                className="w-full justify-start rounded-md border bg-card px-3 py-2 text-left transition hover:border-ssoo-info-border hover:bg-ssoo-info-bg"
                onClick={() => onOpenManagementTab(item.tab, item.itemCode, item.statusCode)}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`rounded-full border px-2 py-0.5 text-caption-xs font-semibold ${item.tone}`}>
                        {item.label}
                      </span>
                      <span className="text-caption-2xs text-muted-foreground">{item.meta}</span>
                    </div>
                    <div className="mt-1 truncate text-sm font-semibold text-foreground">{item.title}</div>
                  </div>
                  <span className="shrink-0 text-caption-2xs font-semibold text-ssoo-info">{item.actionLabel}</span>
                </div>
              </Button>
            ))}
          </div>
        )}
      </div>
      <div className="mt-4 border-t pt-3">
        <div className="mb-2 text-caption-2xs font-semibold text-muted-foreground">조치 바로가기</div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          {actions.map((action) => (
            <Button
              key={action.tab}
              variant="outline"
              size="sm"
              data-testid={action.testId}
              className="h-auto w-full justify-start px-3 py-2 text-left"
              onClick={() => onOpenManagementTab(action.tab)}
            >
              <span className="min-w-0">
                <span className="block text-sm font-semibold">{action.label}</span>
                <span className="block truncate text-caption-2xs font-normal text-muted-foreground">
                  {action.description}
                </span>
              </span>
            </Button>
          ))}
        </div>
      </div>
  </SsooWorkspaceSection>;
}


export function OverviewTab({ project, onUpdated, onOpenManagementTab }: {
  project: Project; onUpdated: () => void;
  onOpenManagementTab: (tab: ManagementTabKey, itemCode?: string, statusCode?: string) => void;
}) {
  const projectId = Number(project.id);
  const tab = useCurrentTab();
  const [section, setSection] = useTabValue('overviewSection', 'status');
  const readinessQuery = useTransitionReadiness(projectId);
  const deliverablesQuery = useProjectDeliverables(projectId, project.statusCode);
  const closeConditionsQuery = useProjectCloseConditions(projectId, project.statusCode);
  const currentStatusTab = STATUS_TABS.find(item => item.key === (tab?.params?.targetStatusCode || tab?.params?.statusTab))?.key ?? project.statusCode;
  const [visited, setVisited] = useState(() => new Set([currentStatusTab]));
  useEffect(() => { setVisited(previous => previous.has(currentStatusTab) ? previous : new Set([...previous, currentStatusTab])); }, [currentStatusTab]);
  const visitedStatuses = new Set([...visited, currentStatusTab]);
  const updateParams = (params: Record<string, string>) => { if (tab) useTabStore.getState().updateTabParams(tab.id, params); };
  const refetch = onUpdated;
  return <div className="space-y-4" data-testid="pms-overview-tab">
    <WorkSectionTabs label="개요 업무 선택" value={section} onChange={setSection} options={[
      { value: 'status', label: '현황·단계' }, { value: 'information', label: '기본정보·연결' }, { value: 'history', label: '단계 이력' },
    ]} />
    <div hidden={section !== 'information'} className="space-y-4">
      <BasicInfoSection project={project} onUpdated={onUpdated} />
      <OrganizationsSection projectId={projectId} />
      <RelationsSection projectId={projectId} />
    </div>
    <div hidden={section !== 'history'}>
      {project.projectStatuses && <StatusTimeline statuses={project.projectStatuses} currentStatusCode={project.statusCode} currentStageCode={project.stageCode} />}
      <Button variant="outline" onClick={() => setSection('status')}>단계 정보 열기</Button>
    </div>
    <div hidden={section !== 'status'} className="space-y-4">
      <div className="flex justify-end"><Button variant="outline" size="sm" disabled={readinessQuery.isFetching || deliverablesQuery.isFetching || closeConditionsQuery.isFetching} onClick={() => Promise.all([readinessQuery.refetch(), deliverablesQuery.refetch(), closeConditionsQuery.refetch()])}>단계 조건 새로고침</Button></div>
      {project.stageCode !== 'in_progress' && <StageActionBar projectId={projectId} statusCode={project.statusCode} stageCode={project.stageCode}
        doneResultCode={project.doneResultCode} onTransitioned={onUpdated} />}
      <QueryReadState queries={[readinessQuery, deliverablesQuery, closeConditionsQuery]}>
        <ProjectReadinessPanel project={project} readiness={readinessQuery.data?.data ?? null}
          deliverables={deliverablesQuery.data?.data ?? []} closeConditions={closeConditionsQuery.data?.data ?? []}
          isCloseoutQueueLoading={deliverablesQuery.isLoading || closeConditionsQuery.isLoading} onOpenManagementTab={onOpenManagementTab}
          stageAction={project.stageCode === 'in_progress' ? <StageActionBar projectId={projectId} statusCode={project.statusCode} stageCode={project.stageCode}
            doneResultCode={project.doneResultCode} onTransitioned={onUpdated} /> : undefined} />
      </QueryReadState>
      {/* Status Tabs */}
      <div className="border rounded-lg bg-card">
        <div className="flex overflow-x-auto border-b">
          {STATUS_TABS.map((st) => (
            <Button variant="plain" size="plain"
              key={st.key}
              data-testid={`pms-status-tab-${st.key}`}
              onClick={() => updateParams({ statusTab: st.key, targetStatusCode: st.key })}
              aria-pressed={currentStatusTab === st.key}
              className={`shrink-0 px-4 py-3 text-sm font-medium border-b-2 transition-colors ${currentStatusTab === st.key
                  ? 'border-ssoo-primary text-ssoo-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
                }`}
            >
              {st.label}
              {project.statusCode === st.key && (
                <span className="ml-1.5 px-1.5 py-0.5 text-caption-xs rounded bg-ssoo-primary/10 text-ssoo-primary">
                  현재
                </span>
              )}
            </Button>
          ))}
        </div>

        <div className="p-4">
          {visitedStatuses.has('request') && (<div hidden={currentStatusTab !== 'request'}>
            <RequestDetailTab projectId={projectId} detail={project.requestDetail ?? null} onSaved={() => refetch()} />
          </div>)}
          {visitedStatuses.has('proposal') && (<div hidden={currentStatusTab !== 'proposal'}>
            <ProposalDetailTab projectId={projectId} detail={project.proposalDetail ?? null} onSaved={() => refetch()} />
          </div>)}
          {visitedStatuses.has('execution') && (<div hidden={currentStatusTab !== 'execution'}>
            <ExecutionDetailTab projectId={projectId} detail={project.executionDetail ?? null} onSaved={() => refetch()} />
          </div>)}
          {visitedStatuses.has('transition') && (<div hidden={currentStatusTab !== 'transition'}>
            <TransitionDetailTab projectId={projectId} detail={project.transitionDetail ?? null} onSaved={() => refetch()} />
          </div>)}
        </div>
      </div>



      <QueryReadState queries={[readinessQuery, deliverablesQuery, closeConditionsQuery]}>
        <ProjectCloseoutLinks project={project} readiness={readinessQuery.data?.data ?? null}
          deliverables={deliverablesQuery.data?.data ?? []} closeConditions={closeConditionsQuery.data?.data ?? []}
          isCloseoutQueueLoading={deliverablesQuery.isLoading || closeConditionsQuery.isLoading} onOpenManagementTab={onOpenManagementTab} />
      </QueryReadState>
      <ProjectControlDashboardPanel projectId={projectId} onOpenManagementTab={onOpenManagementTab} />
    </div>
  </div>;
}
