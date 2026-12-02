'use client';
import { SsooContextHelp, useSsooWorkspaceConfirm, useSsooWorkspaceView, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { getAdminBreadcrumb } from '@/components/layout/navigation';

import { AiJobsPanel } from './AiJobsPanel';
import { SsooErrorNotice, SsooDataGrid } from '@ssoo/web-shell';
import { EmbeddingSettingsPanel } from './EmbeddingSettingsPanel';
import { useState } from 'react';
import { Bot, Play, RefreshCcw } from 'lucide-react';
import { SsooWorkspacePage, SsooWorkspaceSection, SsooWorkspaceResults, SsooWorkspaceSummary, SsooWorkspaceDisclosure } from '@ssoo/web-shell';
import { Badge, NativeSelect } from '@ssoo/web-ui';
import { Button } from '@/components/ui/button';

import { useAiOperationsOverview, useRunAiJobs } from '@/hooks/queries/useAiOperations';

function formatDateTime(value?: string | null) {
  return value ? new Date(value).toLocaleString('ko-KR') : '-';
}

function StatusPill({ ready, label }: { ready: boolean; label?: string }) {
  return (
    <Badge variant={ready ? 'success' : 'danger'}>
      {label ?? (ready ? '사용 가능' : '설정 확인 필요')}
    </Badge>
  );
}

export function AiOperationsPage() {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const { readiness, sources, metrics, scheduler } = useAiOperationsOverview();
  const runMutation = useRunAiJobs();
  useSsooUnsavedChanges(false, runMutation.isPending);
  const [activeView, setActiveView] = useSsooWorkspaceView('view', 'queue', ['queue', 'readiness', 'sources'], { preservesDraft: true });
  const [batchLimit, setBatchLimit] = useState(20);
  const { confirm, dialog } = useSsooWorkspaceConfirm();

  const queries = [readiness, sources, metrics, scheduler];
  const isLoading = queries.some((query) => query.isLoading);
  const queryError = queries.find((query) => query.isError)?.error;

  const refresh = () => Promise.all(queries.map((query) => query.refetch()));
  const runJobs = async () => {
    if (runMutation.isPending || !metrics.data?.runnableCount) return;
    if (!await confirm({ title: '대기 색인 작업 실행', description: `실행 가능한 작업을 최대 ${batchLimit}건 처리합니다. 설정된 임베딩 제공자를 호출하며 외부 제공자는 비용이 발생할 수 있습니다.`, confirmLabel: '색인 작업 실행' })) return;
    await runMutation.mutateAsync(batchLimit).catch(() => undefined);
  };

  return (
    <SsooWorkspacePage compact
      breadcrumbItems={getAdminBreadcrumb("/ai-operations")} scrollBody
      title="AI 실행 운영"
      description="임베딩 제공자와 색인 작업의 상태를 확인하고 실행·재시도를 처리합니다."
      headerActions={{
        extraActions: [{
          label: '상태 새로고침',
          icon: <RefreshCcw className="h-4 w-4" />,
          variant: 'outline',
          onClick: () => { void refresh(); },
          disabled: queries.some((query) => query.isFetching),
        }],
        extraActionsPosition: 'right',
      }}
      viewTabs={{
        ariaLabel: 'AI 운영 항목 색인',
        items: [
          { id: 'queue', label: '작업·실행' },
          { id: 'readiness', label: '연결 준비 상태' },
          { id: 'sources', label: '색인 대상' },
        ],
        activeItemId: activeView, onItemSelect: (item) => setActiveView(item.id as typeof activeView),
      }}
    >
      {dialog}
      {isLoading && <SsooWorkspaceSection as="div" surface="panel">AI 운영 상태를 불러오는 중...</SsooWorkspaceSection>}
      {queryError && (
        <SsooErrorNotice className="p-4" error={queryError instanceof Error ? queryError.message : 'AI 운영 상태 조회에 실패했습니다.'} />
      )}

      {metrics.data && scheduler.data && (
        <SsooWorkspaceSection layout="workspace" hidden={activeView !== 'queue'} id="admin-ai-queue">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-center gap-2">
              <NativeSelect
                value={batchLimit}
                disabled={runMutation.isPending}
                onChange={(event) => setBatchLimit(Number(event.target.value))}

                aria-label="AI job 실행 수"
              >
                {[1, 10, 20, 50, 100].map((value) => <option key={value} value={value}>최대 {value}건</option>)}
              </NativeSelect>
              <Button onClick={runJobs} disabled={runMutation.isPending || metrics.data.runnableCount === 0}>
                <Play className="mr-1 h-4 w-4" /> {runMutation.isPending ? '실행 중...' : '대기 작업 실행'}
              </Button>
            </div>
          </div>
          <SsooWorkspaceSummary compactOnMobile label="색인 작업 현황" items={[
              ['전체', metrics.data.totalCount], ['실행 가능', metrics.data.runnableCount], ['재시도 대기', metrics.data.retryWaitingCount],
              ['실행 중', metrics.data.runningCount], ['실패', metrics.data.failedCount], ['재시도 소진', metrics.data.exhaustedCount],
            ].map(([label, value]) => ({ id: String(label), label, value }))} />
          {readiness.data && !readiness.data.embedding.ready && <div className="flex flex-wrap items-center gap-2 text-sm"><StatusPill ready={false} label="임베딩 연결 확인 필요" /><Button variant="outline" size="sm" onClick={() => setActiveView('readiness')}>연결 설정 확인</Button></div>}

          {runMutation.data && (
            <p className="text-sm text-ssoo-success">처리 {runMutation.data.processedCount}건 · 색인 완료 {runMutation.data.indexedCount} · 실패 {runMutation.data.failedCount}</p>
          )}
          {runMutation.isError && <SsooErrorNotice as="p" compact error={runMutation.error instanceof Error ? runMutation.error.message : 'AI 작업 실행에 실패했습니다.'} />}
          <AiJobsPanel initialStatus="pending" />
          <SsooWorkspaceDisclosure summary="자동 실행 상태·최근 실행">
            <p className="text-xs text-muted-foreground">집계 시각 {formatDateTime(metrics.data.generatedAt)}</p>
            {readiness.data && <div className="mb-2 flex flex-wrap items-center gap-2"><span>임베딩 연결: {readiness.data.embedding.ready ? '설정 준비됨' : '설정 확인 필요'}</span><Button variant="link" size="sm" onClick={() => setActiveView('readiness')}>연결 설정 보기</Button></div>}
            <div className="flex flex-wrap items-center gap-3">
              <StatusPill ready={scheduler.data.enabled} label={scheduler.data.enabled ? '자동 실행 켜짐' : '자동 실행 꺼짐'} />
              <span>실행 간격 {scheduler.data.intervalMs / 1000}초</span><span>회당 최대 {scheduler.data.batchLimit}건</span><span>자동 실행기: {scheduler.data.running ? '처리 중' : scheduler.data.enabled ? '다음 실행 대기' : '중지'}</span>
              <span>최근 완료 {formatDateTime(scheduler.data.lastFinishedAt)}</span>
            </div>
            {scheduler.data.lastErrorMessage && <SsooErrorNotice as="p" compact className="mt-2" error={scheduler.data.lastErrorMessage} />}
          </SsooWorkspaceDisclosure>
        </SsooWorkspaceSection>
      )}

      {readiness.data && (
        <SsooWorkspaceSection hidden={activeView !== 'readiness'} id="admin-ai-readiness">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold"><Bot className="h-4 w-4" /> AI 연결 상태</h2>
              <p className="mt-1 text-xs text-muted-foreground">점검 {formatDateTime(readiness.data.checkedAt)}</p>
            </div>
            <StatusPill ready={readiness.data.ready} />
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            {[
              ['검색용 임베딩', readiness.data.embedding],
              ['대화 생성', readiness.data.chat],
            ].map(([title, status]) => {
              const provider = status as typeof readiness.data.embedding;
              return (
                <SsooWorkspaceSection key={title as string} as="div" surface="panel">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium">{title as string}</h3>
                    <StatusPill ready={provider.ready} />
                  </div>
                  <dl className="mt-3 grid grid-cols-[8rem_minmax(0,1fr)] gap-1 text-xs [&>dd]:min-w-0 [&>dd]:break-words">
                    <dt className="text-muted-foreground">연결 제공자</dt><dd>{provider.providerCode}</dd>
                    <dt className="text-muted-foreground">배포 이름</dt><dd>{provider.deploymentName ?? '-'}</dd>
                    <dt className="text-muted-foreground">인증 방식</dt><dd>{provider.credentialMode ?? '-'}</dd>
                    <dt className="text-muted-foreground">상태 사유</dt><dd>{provider.reasonMessage ?? '-'}</dd>
                  </dl>
                </SsooWorkspaceSection>
              );
            })}
          </div>
          <SsooWorkspaceDisclosure summary="제공자·자동 실행 설정 안내">
            <p className="text-sm">{readiness.data.configurationBoundary.message} 저장된 비밀값은 조회할 수 없습니다.</p>
            <p className="text-sm">자동 실행은 서버의 AI_INDEX_WORKER_ENABLED 설정으로 관리합니다. 채팅 생성 배포와 검색용 임베딩은 별개입니다.</p>
          </SsooWorkspaceDisclosure>
        </SsooWorkspaceSection>
      )}

      <SsooWorkspaceSection layout="workspace" hidden={activeView !== 'readiness'}><EmbeddingSettingsPanel /></SsooWorkspaceSection>

      {sources.data && (
        <SsooWorkspaceSection layout="workspace" hidden={activeView !== 'sources'} id="admin-ai-sources" title="색인 대상" description="연결된 앱과 검색·색인 사용 상태">
          <SsooWorkspaceResults><SsooDataGrid<NonNullable<typeof sources.data>[number], unknown> gridId="admin.ai.sources" preferenceScope={gridUserId} getRowId={(row) => row.sourceApp} enableColumnFilters heightMode="fill" density="comfortable" enableSorting mobileSummaryColumns={['app', 'state', 'pending', 'failed']}
            data={sources.data} columns={[
              { id: 'app', accessorFn: source => source.label, dataType: 'text', header: '앱', size: 140, cell: ({row:{original:source}}) => source.label },
              { id: 'state', accessorFn: source => source.registered ? source.active ? '연결됨' : '연결 비활성' : '검색 연결 미등록', dataType: 'text', filterValues: [{ label: '연결됨', value: '연결됨' }, { label: '연결 비활성', value: '연결 비활성' }, { label: '검색 연결 미등록', value: '검색 연결 미등록' }], header: '연결 상태', size: 130, cell: ({row:{original:source}}) => <div className="flex items-center gap-1"><StatusPill ready={source.registered && source.active} label={source.registered ? source.active ? '연결됨' : '연결 비활성' : '검색 연결 미등록'} />{(!source.registered || !source.active) && <SsooContextHelp label={`${source.label} 검색 연결 상태`}>{!source.registered ? '이 앱의 검색 연결 모듈이 서버에 등록되지 않았습니다. 서버 배포 담당자가 해당 앱의 검색 연결 구성을 확인해야 합니다. 임베딩 설정을 저장해도 연결 모듈이 추가되지는 않습니다.' : '이 앱의 검색 연결이 비활성 상태입니다. 서버 운영 담당자가 해당 앱의 연결 설정을 확인해야 합니다.'}</SsooContextHelp>}</div> },
              { id: 'features', accessorFn: source => `색인 ${source.indexingEnabled ? '사용' : '중지'} · 의미 검색 ${source.semanticSearchEnabled ? '사용' : '중지'} · 답변 참조 ${source.ragContextEnabled ? '사용' : '중지'}`, dataType: 'text', header: '기능', size: 250, minSize: 210, flex: 1, cell: ({row:{original:source}}) => `색인 ${source.indexingEnabled ? '사용' : '중지'} · 의미 검색 ${source.semanticSearchEnabled ? '사용' : '중지'} · 답변 참조 ${source.ragContextEnabled ? '사용' : '중지'}` },
              { accessorKey: 'objectCount', dataType: 'number', header: '대상 수', size: 90 },
              { id: 'pending', accessorFn: source => source.pendingCount, dataType: 'number', header: '대기', size: 80, cell: ({row:{original:source}}) => source.pendingCount },
              { id: 'failed', accessorFn: source => source.failedCount, dataType: 'number', header: '실패', size: 80, cell: ({row:{original:source}}) => source.failedCount },
              { id: 'date', accessorFn: source => source.lastIndexedAt ?? null, dataType: 'dateString', header: '최근 색인', size: 180, cell: ({row:{original:source}}) => formatDateTime(source.lastIndexedAt) },
            ]} /></SsooWorkspaceResults>
        </SsooWorkspaceSection>
      )}


    </SsooWorkspacePage>
  );
}
