'use client';
import { getProjectProgram, projectProgramEntry, projectProgramForParams } from '@/lib/project-programs';
import { homeProjectEntry } from '@/lib/home-navigation';
import { workspaceHref } from '@/lib/workspace-navigation';

import { SsooErrorNotice, SsooProgramLink } from '@ssoo/web-shell';
import { SsooErrorPanel } from '@ssoo/web-shell';

import { usePmsSettings } from '@/hooks/queries/usePmsSettings';
import type { ProjectProgram } from '@/lib/project-programs';
import { SsooSearchInput } from '@ssoo/web-shell';
import { ProjectViews } from './ProjectViews';
import { useTabValue } from '@/hooks/useTabValue';
import { useMemo } from 'react';
import { usePmsWorkQueue } from '@/hooks/queries/useHomeSummary';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import type { PmsHomeSignal } from '@ssoo/types/pms';
import type { ReactNode } from 'react';
import { ListTodo } from 'lucide-react';
import { useProjectList } from '@/hooks/queries';
import { Skeleton } from '@/components/ui/skeleton';
import type { Project, ProjectStatusCode } from '@/lib/api/endpoints/projects';
import { formatProjectCustomerName, formatProjectExecutionAssetLabel } from '@/lib/project-display';
import { getPmsTime } from '@/lib/pms-format';
import { Button, NativeSelect } from '@ssoo/web-ui';
import { SsooWorkspacePage, SsooWorkspaceCollection, SsooWorkspaceDisclosure, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspaceResults, SsooWorkspaceSummary } from '@ssoo/web-shell';

const STATUS_LABELS: Record<ProjectStatusCode, string> = {
  request: '요청/인계',
  proposal: '제안 참조',
  execution: '수행',
  transition: '종료/전환',
};

const STATUS_BADGE_CLASSES: Record<ProjectStatusCode, string> = {
  request: 'bg-ssoo-warning-bg text-ssoo-warning border-ssoo-warning-border',
  proposal: 'bg-ssoo-info-bg text-ssoo-info border-ssoo-info-border',
  execution: 'bg-ssoo-success-bg text-ssoo-success border-ssoo-success-border',
  transition: 'bg-ssoo-accent-bg text-ssoo-accent border-ssoo-accent-border',
};

const STAGE_LABELS = {
  waiting: '대기',
  in_progress: '진행중',
  done: '완료',
} as const;

function getDaysSince(dateStr: string): number {
  const then = getPmsTime(dateStr);
  if (!then) return 0;
  return Math.max(0, Math.floor((Date.now() - then) / 86_400_000));
}

function useOpenProjectDetail() {
  const openTab = useOpenTabWithConfirm();
  const source = useCurrentTab();
  return (project: { id: string | number; projectName: string }, managementTab?: string, context?: Record<string, string>) => {
    const program = projectProgramForParams({ ...(managementTab ? { managementTab } : {}), ...context });
    if (program) {
      const entry = projectProgramEntry(program, String(project.id));
      void openTab({ ...entry, params: { ...entry.params, ...context } });
      return;
    }
    void openTab({
      menuCode: 'project.detail', menuId: `project.detail.${project.id}`,
      title: `PRJ-${String(project.id).padStart(6, '0')} ${project.projectName}`,
      path: '/project/detail', params: { id: String(project.id),
        ...(managementTab ? { managementTab } : {}), ...context,
        ...(source ? { returnTabId: source.id, returnPath: source.path ?? '/my-projects', returnTitle: source.title } : {}),
      },
    });
  };
}

type RecordStatus = 'active' | 'completed' | 'all';
function RecordFilter({ value, onChange }: { value: RecordStatus; onChange: (value: RecordStatus) => void }) {
  return <SsooWorkspaceFilterField label="프로젝트 상태">
    <NativeSelect aria-label="프로젝트 상태" value={value} onChange={event => onChange(event.target.value as RecordStatus)}>
      <option value="active">진행 대상</option><option value="completed">단계 종료 기록</option><option value="all">전체 기록</option>
    </NativeSelect>
  </SsooWorkspaceFilterField>;
}

function PageShell({
  title,
  description,
  children,
  actions,
  scrollBody = true,
}: {
  scrollBody?: boolean;
  actions?: { label: string; onClick: () => void; variant?: 'outline' | 'default' }[];
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <SsooWorkspacePage compact title={title} description={description} scrollBody={scrollBody} headerActions={{ extraActions: actions }}>
      {children}
    </SsooWorkspacePage>
  );
}

function LoadingCards() {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="rounded-lg border bg-card p-4 shadow-sm">
          <Skeleton className="mb-3 h-5 w-2/3" />
          <Skeleton className="mb-2 h-4 w-full" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

function ErrorState({ onRetry }: { onRetry: () => Promise<unknown> }) {
  return <SsooErrorPanel title="프로젝트 데이터를 불러오지 못했습니다" onRetry={onRetry} />;
}

function ProjectCard({
  project,
  reason,
  meta,
  onOpen,
  actionLabel = '프로젝트 상세 열기',
}: {
  project: Project;
  reason?: string;
  meta?: string;
  onOpen?: (project: Project) => void;
  actionLabel?: string;
}) {
  const openProject = useOpenProjectDetail();
  const staleDays = getDaysSince(project.updatedAt);
  const customerLabel = formatProjectCustomerName(project);
  const executionAssetLabel = formatProjectExecutionAssetLabel(project);

  return (
    <article className="min-w-0 space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="break-words text-sm font-semibold text-foreground">{project.projectName}</p>
          <p className="mt-1 text-xs text-muted-foreground">PRJ-{String(project.id).padStart(6, '0')}</p>
        </div>
        <span className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${STATUS_BADGE_CLASSES[project.statusCode]}`}>
          {STATUS_LABELS[project.statusCode]}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span className="rounded bg-muted px-2 py-1">{STAGE_LABELS[project.stageCode]}</span>
        {customerLabel !== '-' ? (
          <span className="max-w-full rounded bg-muted px-2 py-1">고객사 {customerLabel}</span>
        ) : null}
        {executionAssetLabel !== '-' ? (
          <span className="max-w-full rounded bg-muted px-2 py-1">자산 {executionAssetLabel}</span>
        ) : null}
        <span className="rounded bg-muted px-2 py-1">최근 업데이트 {staleDays}일 전</span>
        <span className="rounded bg-muted px-2 py-1">담당자 {project.currentOwnerUserId ? '지정됨' : '미지정'}</span>
      </div>
      {reason ? (
        <p className="mt-3 text-xs font-medium text-ssoo-primary">{reason}</p>
      ) : null}
      {meta ? <p className="mt-1 text-xs text-muted-foreground">{meta}</p> : null}
      <Button variant="outline" size="sm" className="mt-3 self-start" onClick={() => (onOpen ?? openProject)(project)}>{actionLabel}</Button>
    </article>
  );
}

export function MyProjectsPage({ program, onSelectProject }: { program?: ProjectProgram; onSelectProject?: (project: Project) => void } = {}) {
  const settings = usePmsSettings();
  const openDetail = useOpenProjectDetail();
  const openProject = onSelectProject ?? openDetail;
  const openTab = useOpenTabWithConfirm();
  const [viewOverride, setView] = useTabValue<'board' | 'list' | 'timeline' | null>('projectView', null);
  const view = viewOverride ?? (settings.isError ? 'board' : settings.data?.defaultProjectView ?? 'board');
  const [scope, setScope] = useTabValue<'mine' | 'accessible'>('scope', 'mine');
  const [recordStatus, setRecordStatus] = useTabValue<RecordStatus>('recordStatus', 'active');
  const [page, setPage] = useTabValue('page', 1);
  const [search, setSearch] = useTabValue('projectSearch', '');
  const [statusCode, setStatusCode] = useTabValue<string>('projectPhase', '');
  const [conditionsOpen, setConditionsOpen] = useTabValue('projectConditionsOpen', false);
  const query = useProjectList({ page, pageSize: 20, scope, recordStatus, search: search.trim() || undefined, statusCode: statusCode as ProjectStatusCode || undefined });
  const result = query.data?.data;
  const projects = result?.items ?? [];
  return (
    <PageShell title={program ? `${program.label} · 프로젝트 선택` : '내 프로젝트'} description={program ? '처리할 프로젝트를 선택하세요.' : '담당 프로젝트와 열람 가능한 프로젝트를 구분해 조회합니다.'}
      actions={[
        ...(!program ? [{ label: '프로젝트 등록', onClick: () => { void openTab({ menuCode: 'request.create', menuId: 'request.create', title: '프로젝트 등록', path: '/request/create' }); } }] : []),
        { label: '새로고침', variant: 'outline', onClick: () => { void query.refetch(); } },
      ]}>
      <SsooWorkspaceFilters label="프로젝트 검색" actions={<Button variant="outline" size="sm" onClick={() => {
        setSearch(''); setScope('mine'); setRecordStatus('active'); setStatusCode(''); setView(null); setPage(1);
      }}>조건 초기화</Button>}>
        <SsooWorkspaceFilterField label="프로젝트 검색" size="wide">
        <SsooSearchInput id="pms-project-list-search" name="pms-project-list-query" ariaLabel="프로젝트 이름 검색" intent="data-filter" placeholder="프로젝트 이름 검색" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} />
        </SsooWorkspaceFilterField>
      </SsooWorkspaceFilters>
      <SsooWorkspaceDisclosure aria-label="프로젝트 조회 조건" open={conditionsOpen} onToggle={event => setConditionsOpen(event.currentTarget.open)}
        summary={`조회 조건 · ${scope === 'mine' ? '내 담당·참여' : '열람 가능한 전체'} · ${{ active: '진행 대상', completed: '단계 종료 기록', all: '전체 기록' }[recordStatus]} · ${STATUS_LABELS[statusCode as ProjectStatusCode] ?? '전체 단계'} · ${{ board: '보드', list: '목록', timeline: '타임라인' }[view]}`}>
      <SsooWorkspaceFilters label="프로젝트 조건 설정">
        <div className="grid w-full min-w-0 grid-cols-2 items-end gap-3 sm:contents">
        <SsooWorkspaceFilterField label="조회 범위">
          <NativeSelect aria-label="프로젝트 조회 범위" value={scope} onChange={event => { setScope(event.target.value as typeof scope); setPage(1); }}>
            <option value="mine">내 담당·참여</option><option value="accessible">열람 가능한 전체</option>
          </NativeSelect>
        </SsooWorkspaceFilterField>
        <RecordFilter value={recordStatus} onChange={value => { setRecordStatus(value); setPage(1); }} />
        <SsooWorkspaceFilterField label="업무 단계">
          <NativeSelect aria-label="프로젝트 단계" value={statusCode} onChange={event => { setStatusCode(event.target.value); setPage(1); }}>
            <option value="">전체 단계</option>{Object.entries(STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </NativeSelect>
        </SsooWorkspaceFilterField>
        <SsooWorkspaceFilterField label="보기">
          <NativeSelect aria-label="프로젝트 보기" value={view} onChange={event => setView(event.target.value as 'board' | 'list' | 'timeline')}>
            <option value="board">보드</option><option value="list">목록</option><option value="timeline">타임라인</option>
          </NativeSelect>
        </SsooWorkspaceFilterField>
        </div>
      </SsooWorkspaceFilters>
      </SsooWorkspaceDisclosure>
      {settings.isError && <SsooErrorNotice as="p" compact>저장된 보기를 확인하지 못해 기본 보기를 표시합니다. <Button variant="outline" size="sm" onClick={() => settings.refetch()}>다시 확인</Button></SsooErrorNotice>}
      {view === 'board' ? <SsooWorkspaceCollection label="프로젝트 목록" viewport="workspace"
        items={projects} itemKey={project => project.id}
        loading={query.isLoading} error={query.error || (query.data && !query.data.success ? query.data.message : undefined)}
        errorActions={[{ label: '다시 시도', intent: 'retry', onClick: () => query.refetch() }]}
        empty={{ message: '선택한 범위에 프로젝트가 없습니다.', description: '조회 범위와 상태를 변경해 확인할 수 있습니다.' }}
        pagination={{ page, pageSize: 20, total: result?.total ?? 0, onPageChange: setPage }}
        renderItem={project => <ProjectCard project={project} onOpen={openProject} actionLabel={program ? `${program.label} 열기` : undefined} />}
      /> : <SsooWorkspaceResults>
        {query.isLoading ? <LoadingCards /> : query.error || !query.data?.success ? <ErrorState onRetry={query.refetch} /> : <ProjectViews projects={projects} view={view} onOpen={openProject} pagination={{ page, pageSize: 20, total: result?.total ?? 0, onPageChange: setPage }} />}
      </SsooWorkspaceResults>}

    </PageShell>
  );
}

function SignalCard({ signal }: { signal: PmsHomeSignal }) {
  const openTab = useOpenTabWithConfirm();
  const entry = homeProjectEntry({ ...signal, primaryAction: { targetTab: signal.targetTab } });
  const destination = getProjectProgram(entry.path)?.label ?? '프로젝트 상세';
  return <article className="space-y-2">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 className="text-sm font-semibold">{signal.projectName}</h2><span className="text-xs">{signal.label}</span>
    </div>
    <p className="text-xs text-muted-foreground">{STATUS_LABELS[signal.statusCode]} · {STAGE_LABELS[signal.stageCode]}</p>
    <p className="text-sm">{signal.reason}</p>
    <SsooProgramLink href={workspaceHref(entry)} onNavigate={() => openTab(entry)}>{destination} 열기</SsooProgramLink>
  </article>;
}

function OperationalQueue({ mode }: { mode: 'actions' | 'closeout' | 'operations' }) {
  const [recordStatus, setRecordStatus] = useTabValue<RecordStatus>('recordStatus', 'active');
  const [page, setPage] = useTabValue('page', 1);
  const [summaryOpen, setSummaryOpen] = useTabValue('operationsSummaryOpen', false);
  const query = usePmsWorkQueue(recordStatus);
  const summary = query.data?.data;
  const signals = useMemo(() => (summary?.signals ?? []).filter(signal => mode !== 'closeout' ||
    ['closeout-blocked', 'stage-transition-ready', 'deliverable-approval-pending', 'my-review-request', 'my-report-publication'].includes(signal.kind)), [summary, mode]);
  const totalPages = Math.max(1, Math.ceil(signals.length / 20));
  const currentPage = Math.min(page, totalPages);
  const title = mode === 'actions' ? '조치 필요' : mode === 'closeout' ? '종료/전환' : '전체 운영 현황';
  return <PageShell title={title} description="열람 가능한 전체 프로젝트의 업무 상태를 확인하고 담당 화면에서 처리합니다.">
    <div className="flex flex-wrap items-center gap-3">
      <RecordFilter value={recordStatus} onChange={value => { setRecordStatus(value); setPage(1); }} />
      <Button variant="outline" size="sm" onClick={() => query.refetch()}>새로고침</Button>
    </div>
    {summary && mode === 'operations' && <SsooWorkspaceDisclosure aria-label="프로젝트 운영 집계" open={summaryOpen} onToggle={event => setSummaryOpen(event.currentTarget.open)}
      summary={`운영 집계 · 진행 ${summary.metrics.active} · 정체 ${summary.metrics.stale} · 담당자 미지정 ${summary.signals.filter(signal => signal.kind === 'project-unowned').length} · 종료 조건 미충족 ${summary.riskReportSummary.closeoutBlockedProjects}`}>
      <SsooWorkspaceSummary label="프로젝트 운영 요약" items={[
      { id: 'active', label: '진행 중', value: summary.metrics.active, description: '선택 범위의 진행 중 프로젝트' },
      { id: 'stale', label: '정체', value: summary.metrics.stale, description: '7일 이상 업데이트 없는 진행 항목' },
      { id: 'owner', label: '담당자 미지정', value: summary.signals.filter(signal => signal.kind === 'project-unowned').length, description: '책임자 지정이 필요한 프로젝트' },
      { id: 'blocked', label: '종료 조건 미충족', value: summary.riskReportSummary.closeoutBlockedProjects, description: '현재 단계 종료 조건 확인 필요' },
    ]} /></SsooWorkspaceDisclosure>}
    <SsooWorkspaceCollection label={`${title} 항목`} viewport="workspace"
      description={summary ? `프로젝트 ${summary.portfolioDashboard.projectCount}개 · 확인 항목 ${signals.length}건` : undefined}
      items={signals.slice((currentPage - 1) * 20, currentPage * 20)} itemKey={signal => signal.id}
      loading={query.isLoading} error={query.error || (query.data && !summary ? query.data.message : undefined)}
      errorActions={[{ label: '다시 시도', intent: 'retry', onClick: () => query.refetch() }]}
      empty={{ message: '선택한 범위에 확인할 업무 항목이 없습니다.' }}
      pagination={{ page: currentPage, pageSize: 20, total: signals.length, onPageChange: setPage }}
      renderItem={signal => <SignalCard signal={signal} />} />

  </PageShell>;
}

export function ActionRequiredPage() { return <OperationalQueue mode="actions" />; }
export function CloseoutPage() { return <OperationalQueue mode="closeout" />; }
export function OperationsOverviewPage() { return <OperationalQueue mode="operations" />; }

export function WorkQueuePlaceholder() {
  return (
    <PageShell title="업무 큐" description="프로젝트를 횡단해 지금 확인해야 하는 항목을 모으는 PMS 업무 큐입니다.">
      <div className="rounded-lg border bg-card p-6 text-sm text-muted-foreground shadow-sm">
        <ListTodo className="mb-3 h-8 w-8 text-ssoo-primary" />
        세부 항목은 프로젝트 실행 데이터와 함께 확장됩니다.
      </div>
    </PageShell>
  );
}
