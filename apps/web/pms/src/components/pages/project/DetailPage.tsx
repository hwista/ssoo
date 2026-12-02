'use client';
import { resolveSsooError, useSsooEditorExit } from '@ssoo/web-shell';
import { SsooWorkspaceSection } from '@ssoo/web-shell';

import { NativeSelect } from '@ssoo/web-ui';

import { SsooErrorPanel, SsooWorkspacePage } from '@ssoo/web-shell';
import { ProjectRecordEditorScope } from './RecordEditDialog';
import { OverviewTab } from './tabs/OverviewTab';
import { PROJECT_WORK, projectWorkParams } from '@/lib/project-navigation';
import type { ProjectProgram } from '@/lib/project-programs';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';
import { QueryReadState } from './QueryReadState';
import { useMemo, useRef, useState, useEffect } from 'react';
import { useProjectMutationBusy } from '@/hooks/useProjectMutationBusy';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { useProjectAccess, useProjectDetail } from '@/hooks/queries';
import { LoadingState } from '@/components/common/StateDisplay';
import { Button } from '@/components/ui/button';
import { Users, ListTodo, Flag, AlertCircle, FileOutput, ClipboardCheck, Handshake, MessageSquareText } from 'lucide-react';
import { useTabStore } from '@/stores';
import { MembersTab } from './tabs/MembersTab';
import { TasksTab } from './tabs/TasksTab';
import { MilestonesTab } from './tabs/MilestonesTab';
import { ControlsTab } from './tabs/ControlsTab';
import { DeliverablesTab } from './tabs/DeliverablesTab';
import { CloseConditionsTab } from './tabs/CloseConditionsTab';
import { HandoffsTab } from './tabs/HandoffsTab';
import { ReviewSummaryTab } from './tabs/ReviewSummaryTab';
import type { Project, ProjectStatusCode } from '@/lib/api/endpoints/projects';
import type { LucideIcon } from 'lucide-react';

type ManagementTabKey =
  | 'overview'
  | 'members'
  | 'tasks'
  | 'milestones'
  | 'controls'
  | 'deliverables'
  | 'closeConditions'
  | 'handoffs'
  | 'review';

const MANAGEMENT_TABS: { key: ManagementTabKey; label: string; icon: LucideIcon }[] = [
  { key: 'overview', label: '개요·단계', icon: ClipboardCheck },
  { key: 'members', label: '멤버', icon: Users },
  { key: 'tasks', label: '작업·공수', icon: ListTodo },
  { key: 'milestones', label: '목표·일정', icon: Flag },
  { key: 'controls', label: '통제', icon: AlertCircle },
  { key: 'deliverables', label: '산출물', icon: FileOutput },
  { key: 'closeConditions', label: '종료조건', icon: ClipboardCheck },
  { key: 'handoffs', label: '인수인계', icon: Handshake },
  { key: 'review', label: '리뷰', icon: MessageSquareText },
];

const STATUS_TABS: { key: ProjectStatusCode; label: string }[] = [
  { key: 'request', label: '요청' },
  { key: 'proposal', label: '제안 참조' },
  { key: 'execution', label: '수행' },
  { key: 'transition', label: '전환' },
];

function isManagementTabKey(value?: string): value is ManagementTabKey { return MANAGEMENT_TABS.some(tab => tab.key === value); }

function useVisited(current: string) {
  const [visited, setVisited] = useState(() => new Set([current]));
  useEffect(() => { setVisited(previous => previous.has(current) ? previous : new Set([...previous, current])); }, [current]);
  return new Set([...visited, current]);
}

export function ProjectDetailPage({ program }: { program?: ProjectProgram } = {}) {
  const tab = useCurrentTab();
  const openWork = useProjectWorkNavigation();
  const openTab = useOpenTabWithConfirm();
  const projectId = Number(tab?.params?.id);
  const dirty = useTabStore(state => Boolean(tab && state.isTabModified(tab.id)));
  const busy = useTabStore(state => Boolean(tab && state.isTabBusy(tab.id)));
  useProjectMutationBusy();
  const projectExit = useSsooEditorExit({ scopeKey: tab ? `${tab.id}:${projectId}` : null, dirty, busy });
  const requestedManagementTab = tab?.params?.managementTab;
  const currentManagementTab = isManagementTabKey(requestedManagementTab) ? requestedManagementTab : 'overview';
  const visited = useVisited(currentManagementTab);
  const managementSectionRef = useRef<HTMLDivElement>(null);
  const updateParams = (params: Record<string, string>) => { if (tab) useTabStore.getState().updateTabParams(tab.id, params); };

  const projectQuery = useProjectDetail(projectId);
  const accessQuery = useProjectAccess(projectId);
  const accessFeatures = accessQuery.data?.data?.features;
  const isReadOnly = !accessQuery.isError && accessFeatures?.canViewProject
    && Object.entries(accessFeatures).every(([feature, allowed]) => feature === 'canViewProject' || !allowed);
  const { data: response, isLoading, error, refetch } = projectQuery;
  const project: Project | null = useMemo(() => {
    if (!response?.success || !response.data) return null;
    return response.data;
  }, [response]);

  useEffect(() => {
    if (tab && project?.projectName && Number(project.id) === projectId && tab.contextLabel !== project.projectName) {
      useTabStore.getState().updateTab(tab.id, { contextLabel: project.projectName });
    }
  }, [tab, project?.projectName, project?.id, projectId]);

  const targetStatus = STATUS_TABS.find(item => item.key === tab?.params?.targetStatusCode)?.key ?? project?.statusCode ?? 'request';
  const visitedCloseoutStatuses = useVisited(targetStatus);

  if (!projectId) {
    return <SsooErrorPanel kind="not-found" description="프로젝트 ID가 없습니다."
      actions={[{ label: '프로젝트 목록으로', intent: 'exit', onClick: () => { openTab({ menuCode: 'my-projects', menuId: 'my-projects', title: '내 프로젝트', path: '/my-projects', closable: true }); } }]} />;
  }

  if (isLoading) {
    return <LoadingState message="프로젝트 정보를 불러오는 중..." fullHeight />;
  }

  if (!project) {
    const missing = !error || resolveSsooError(error).kind === 'not-found';
    return (
      <SsooErrorPanel error={error} kind={error ? undefined : 'not-found'}
        title={missing ? '프로젝트를 찾을 수 없습니다' : '프로젝트 정보를 불러오지 못했습니다'}
        description={missing ? '삭제되었거나 현재 조회할 수 없는 프로젝트입니다. 목록에서 대상을 다시 선택해 주세요.' : undefined} onRetry={() => refetch()}
        actions={[{ label: '프로젝트 목록으로', intent: 'exit', onClick: () => { openTab({ menuCode: 'my-projects', menuId: 'my-projects', title: '내 프로젝트', path: '/my-projects', closable: true }); } }]} />
    );
  }

  const handleBack = () => {
    let params: Record<string, string> = {};
    try { params = JSON.parse(tab?.params?.returnParams ?? '{}'); } catch { /* old saved tab */ }
    const source = useTabStore.getState().tabs.find(item => item.id === tab?.params?.returnTabId);
    // A function tab can select a different project while this destination stays open.
    if (source && (!params.id || source.params?.id === params.id)) { useTabStore.getState().activateTab(source.id); return; }
    void openTab({ menuCode: tab?.params?.returnMenuCode ?? 'my-projects', menuId: tab?.params?.returnMenuCode ?? 'my-projects',
      title: tab?.params?.returnTitle ?? '내 프로젝트', path: tab?.params?.returnPath ?? '/my-projects', params });
  };

  const handleOpenManagementTab = (managementTab: ManagementTabKey, itemCode = '', statusCode = '') => {
    if (program) { openWork(managementTab, managementTab === 'overview' ? 'status' : undefined, itemCode, statusCode); return; }
    if (itemCode) openWork(managementTab, undefined, itemCode, statusCode);
    else updateParams({ managementTab, targetItemCode: itemCode, targetStatusCode: statusCode, workReturn: '' });
    requestAnimationFrame(() => managementSectionRef.current?.firstElementChild?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  };

  return (
    <ProjectRecordEditorScope key={projectId}>
    <QueryReadState queries={[projectQuery]} className="h-full">
    <SsooWorkspacePage scrollBody compact
      title={<>{program ? `${program.label} · ` : ''}{project.projectName}</>}
      status={<span>{STATUS_TABS.find(status => status.key === project.statusCode)?.label} · {{ waiting: '대기', in_progress: '진행중', done: '완료' }[project.stageCode]}</span>}
      contentDataAttributes={{ 'data-testid': 'pms-project-detail' }}
      headerActions={{ extraActions: [
        { label: `${tab?.params?.returnTitle ?? '내 프로젝트'} 돌아가기`, variant: 'ghost', onClick: handleBack },
        ...(program ? [{ label: '프로젝트 다시 선택', variant: 'outline' as const, onClick: () => {
          void projectExit.requestExit(() => updateParams({ id: '', targetItemCode: '', workReturn: '' }), {
            title: '프로젝트 변경', description: '입력한 변경을 버리고 프로젝트 선택으로 돌아갈까요?',
            confirmLabel: '변경 버리고 이동', cancelLabel: '계속 작업', destructive: true,
          });
        } }] : []),
        ...(currentManagementTab !== 'overview' ? [{ label: '단계 작업 열기', variant: 'ghost' as const, onClick: () => { if (program) openWork('overview', 'status'); else updateParams(projectWorkParams('overview', 'status')); } }] : []),
      ] }}>

      {isReadOnly && <p role="status" className="shrink-0 text-sm text-muted-foreground">조회 전용 · 현재 권한으로 프로젝트 업무를 변경할 수 없습니다.</p>}
      {tab?.params?.workReturn && <Button variant="ghost" size="sm" className="self-start" onClick={() => {
        try { const previous: unknown = JSON.parse(tab.params?.workReturn ?? '{}');
          if (previous && typeof previous === 'object' && Object.values(previous).every(value => typeof value === 'string')) updateParams({ ...(previous as Record<string, string>), workReturn: '' });
        } catch { updateParams({ workReturn: '' }); }
      }}>이전 업무로</Button>}
        <div ref={managementSectionRef} className="contents"><SsooWorkspaceSection layout="workspace">
          {!program && <div className="border-b px-3">
            <label className="flex items-center gap-2 py-2 text-sm sm:hidden">프로젝트 업무
              <NativeSelect aria-label="프로젝트 업무" className="min-w-0 flex-1" value={currentManagementTab}
                onChange={event => handleOpenManagementTab(event.target.value as ManagementTabKey)}>
                {PROJECT_WORK.map(work => <option key={work.value} value={work.value}>{work.label}</option>)}
              </NativeSelect>
            </label>
            <div className="hidden flex-wrap gap-1 sm:flex">
              {MANAGEMENT_TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <Button variant="plain" size="plain"
                    key={tab.key}
                    data-testid={`pms-management-tab-${tab.key}`}
                    onClick={() => handleOpenManagementTab(tab.key)}
                    className={`flex shrink-0 items-center gap-1.5 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                      currentManagementTab === tab.key
                        ? 'border-ssoo-info-border text-ssoo-info'
                        : 'border-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {tab.label}
                  </Button>
                );
              })}
            </div>
          </div>}
          <SsooWorkspaceSection layout="workspace">
            <SsooWorkspaceSection layout="workspace" hidden={currentManagementTab !== 'overview'}>
              <OverviewTab project={project} onUpdated={() => refetch()} onOpenManagementTab={handleOpenManagementTab} />
            </SsooWorkspaceSection>
            {visited.has('members') && <SsooWorkspaceSection layout="workspace" hidden={currentManagementTab !== 'members'}><MembersTab projectId={projectId} /></SsooWorkspaceSection>}
            {visited.has('tasks') && <SsooWorkspaceSection layout="workspace" hidden={currentManagementTab !== 'tasks'}><TasksTab projectId={projectId} /></SsooWorkspaceSection>}
            {visited.has('milestones') && <SsooWorkspaceSection layout="workspace" hidden={currentManagementTab !== 'milestones'}><MilestonesTab projectId={projectId} /></SsooWorkspaceSection>}
            {visited.has('controls') && <SsooWorkspaceSection layout="workspace" hidden={currentManagementTab !== 'controls'}><ControlsTab projectId={projectId} /></SsooWorkspaceSection>}
            {(['deliverables', 'closeConditions'] as const).map(kind => visited.has(kind) && <SsooWorkspaceSection layout="workspace" key={kind} hidden={currentManagementTab !== kind}>
              <label className="mb-3 flex flex-wrap items-center gap-2 text-sm">업무 단계
                <NativeSelect className="w-auto min-w-40 rounded border bg-background p-2" value={targetStatus} onChange={event => updateParams({ targetStatusCode: event.target.value, targetItemCode: '' })}>
                  {STATUS_TABS.map(status => <option key={status.key} value={status.key}>{status.label}</option>)}
                </NativeSelect>
              </label>
              {STATUS_TABS.filter(status => visitedCloseoutStatuses.has(status.key)).map(status => <SsooWorkspaceSection layout="workspace" key={status.key} hidden={targetStatus !== status.key}>
                {kind === 'deliverables' ? <DeliverablesTab projectId={projectId} statusCode={status.key} targetItemCode={targetStatus === status.key ? tab?.params?.targetItemCode : undefined} />
                  : <CloseConditionsTab projectId={projectId} statusCode={status.key} targetItemCode={targetStatus === status.key ? tab?.params?.targetItemCode : undefined} />}
              </SsooWorkspaceSection>)}
            </SsooWorkspaceSection>)}
            {visited.has('handoffs') && <SsooWorkspaceSection layout="workspace" hidden={currentManagementTab !== 'handoffs'}><HandoffsTab projectId={projectId} project={project} /></SsooWorkspaceSection>}
            {visited.has('review') && <SsooWorkspaceSection layout="workspace" hidden={currentManagementTab !== 'review'}><ReviewSummaryTab projectId={projectId} /></SsooWorkspaceSection>}
          </SsooWorkspaceSection>
        </SsooWorkspaceSection></div>


    </SsooWorkspacePage>
    {projectExit.dialog}
    </QueryReadState>
    </ProjectRecordEditorScope>
  );
}
