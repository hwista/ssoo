'use client';

import { SsooFormGrid, SsooField, SsooFormRegion } from '@ssoo/web-shell';
import { useConfirmStore } from '@/stores/confirm.store';
import { useSettingsStore } from '@/stores/settings.store';
import { useAuthStore } from '@/stores/auth.store';

import { SsooGridText, SsooGridActions, SsooDataGrid, SsooErrorNotice } from '@ssoo/web-shell';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Archive, Check, Loader2, Play, RefreshCcw, RotateCcw, X } from 'lucide-react';
import { Badge, NativeSelect, Textarea } from '@ssoo/web-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ingestApi, type IngestJobClient, type IngestQueueMetricsClient } from '@/lib/api/storageApi';
import { toast } from '@/lib/toast';

const STATUS_LABEL: Record<IngestJobClient['status'], string> = {
  draft: '초안',
  pending_confirm: '승인 대기',
  processing: '처리 중',
  published: '게시 완료',
  failed: '실패',
  cancelled: '취소',
};

function formatDateTime(value?: string) {
  return value ? new Date(value).toLocaleString('ko-KR') : '-';
}

function responseError(error: string | undefined, fallback: string) {
  return error ?? fallback;
}

export function IngestOperationsSurface({ isActive, tabPath }: { isActive: boolean; tabPath: string }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const authenticated = useAuthStore(state => Boolean(state.accessToken));
  const owner = useMemo(() => ({ userId: gridUserId, authenticated, isActive, tabPath }), [gridUserId, authenticated, isActive, tabPath]);
  const ownerRef = useRef(owner);
  ownerRef.current = owner;
  const mounted = useRef(false);
  const pending = useRef(false);
  const confirmation = useRef<AbortController | null>(null);
  const latest = useRef<{jobs: IngestJobClient[]; metrics: IngestQueueMetricsClient | null; loadError: string; isLoading: boolean}>({jobs: [], metrics: null, loadError: '', isLoading: true});
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; confirmation.current?.abort(); };
  }, []);
  useEffect(() => { confirmation.current?.abort(); }, [owner]);
  const owns = (requestOwner: typeof owner) => mounted.current && requestOwner.isActive && ownerRef.current === requestOwner && Boolean(useAuthStore.getState().accessToken) && useAuthStore.getState().user?.userId === requestOwner.userId;
  const canOperate = () => {
    const settings = useSettingsStore.getState();
    return Boolean(ownerRef.current.isActive && settings.access?.canManageSystem && !settings.isLoading && !settings.error && !latest.current.isLoading && !latest.current.loadError);
  };
  const [jobs, setJobs] = useState<IngestJobClient[]>([]);
  const [metrics, setMetrics] = useState<IngestQueueMetricsClient | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [activeAction, setActiveAction] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | IngestJobClient['status']>('all');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  latest.current = {jobs, metrics, loadError, isLoading};

  const readSequence = useRef(0);
  const load = useCallback(async (quiet = false) => {
    const requestOwner = owner;
    if (!mounted.current || ownerRef.current !== requestOwner || !requestOwner.isActive || !requestOwner.authenticated) return;
    const sequence = ++readSequence.current;
    const accepts = () => mounted.current && ownerRef.current === requestOwner && readSequence.current === sequence;
    if (!quiet) setIsLoading(true);
    try {
      const [jobsResponse, metricsResponse] = await Promise.all([ingestApi.jobs(), ingestApi.metrics()]);
      if (!accepts()) return;
      if (!jobsResponse.success || !jobsResponse.data) {
        throw new Error(responseError(jobsResponse.error, '수집 작업 목록 조회에 실패했습니다.'));
      }
      if (!metricsResponse.success || !metricsResponse.data) {
        throw new Error(responseError(metricsResponse.error, '수집 큐 지표 조회에 실패했습니다.'));
      }
      setJobs(jobsResponse.data.jobs);
      setMetrics(metricsResponse.data);
      setLoadError('');
    } catch (error) {
      if (accepts()) setLoadError(error instanceof Error ? error.message : quiet ? '수집 큐를 갱신하지 못했습니다. 기존 목록은 유지됩니다.' : '수집 큐 조회에 실패했습니다.');
    } finally {
      if (accepts()) setIsLoading(false);
    }
  }, [owner]);

  useEffect(() => {
    if (!owner.isActive || !owner.authenticated) return;
    void load();
    const timer = window.setInterval(() => { void load(true); }, 15_000);
    return () => {
      window.clearInterval(timer);
      readSequence.current += 1;
    };
  }, [load, owner]);

  const filteredJobs = useMemo(
    () => statusFilter === 'all' ? jobs : jobs.filter((job) => job.status === statusFilter),
    [jobs, statusFilter],
  );

  const runAction = async (job: IngestJobClient, action: 'confirm' | 'retry' | 'cancel') => {
    if (pending.current || !canOperate()) return;
    const requestOwner = ownerRef.current;
    const actionLabel = action === 'confirm' ? '게시 승인' : action === 'retry' ? '재시도' : '취소';
    const controller = new AbortController();
    confirmation.current = controller;
    pending.current = true;
    setActiveAction(`${job.id}:${action}`);
    try {
      const accepted = await useConfirmStore.getState().confirm({ title: `수집 작업 ${actionLabel}`, description: `${job.title} 작업을 ${actionLabel}할까요?`, confirmText: actionLabel, signal: controller.signal });
      if (!accepted || !owns(requestOwner) || !canOperate()) return;
      const current = latest.current.jobs.find(item => item.id === job.id);
      const statuses = action === 'confirm' ? ['pending_confirm'] : action === 'retry' ? ['failed'] : ['draft', 'pending_confirm', 'failed'];
      if (!current || current.updatedAt !== job.updatedAt || current.status !== job.status || !statuses.includes(current.status)) {
        toast.warning('작업 상태가 변경되었습니다. 현재 목록에서 다시 확인하세요.');
        return;
      }
      // ingestApi resolves shared authentication at request time, after confirmation.
      const response = await ingestApi[action](current.id);
      if (!owns(requestOwner)) return;
      if (!response.success) throw new Error(responseError(response.error, `${actionLabel}에 실패했습니다.`));
      toast.success(`수집 작업을 ${actionLabel}했습니다.`);
      await load(true);
    } catch (error) {
      if (owns(requestOwner)) toast.error(error instanceof Error ? error.message : `${actionLabel}에 실패했습니다.`);
    } finally {
      if (confirmation.current === controller) {
        confirmation.current = null;
        pending.current = false;
        if (mounted.current) setActiveAction('');
      }
    }
  };

  const submitSmokeJob = async () => {
    if (pending.current || !canOperate()) return;
    const requestOwner = ownerRef.current;
    if (!title.trim() || !content.trim()) {
      toast.warning('제목과 내용을 입력하세요.');
      return;
    }
    pending.current = true;
    setActiveAction('submit');
    try {
      const response = await ingestApi.submit({ title: title.trim(), content, origin: 'manual' });
      if (!owns(requestOwner)) return;
      if (!response.success) throw new Error(responseError(response.error, '수집 작업 등록에 실패했습니다.'));
      setTitle('');
      setContent('');
      toast.success('수집 작업을 등록했습니다.');
      await load(true);
    } catch (error) {
      if (owns(requestOwner)) toast.error(error instanceof Error ? error.message : '수집 작업 등록에 실패했습니다.');
    } finally {
      pending.current = false;
      if (mounted.current) setActiveAction('');
    }
  };

  const cleanup = async () => {
    if (!metrics || pending.current || !canOperate()) return;
    const requestOwner = ownerRef.current;
    const retentionDays = metrics.retentionDays;
    const controller = new AbortController();
    confirmation.current = controller;
    pending.current = true;
    setActiveAction('cleanup');
    try {
      const accepted = await useConfirmStore.getState().confirm({ title: '완료 이력 정리', description: `${retentionDays}일이 지난 게시·취소 작업 이력을 정리할까요? 게시된 문서 자체는 삭제하지 않습니다.`, confirmText: '이력 정리', signal: controller.signal });
      if (!accepted || !owns(requestOwner) || !canOperate()) return;
      if (latest.current.metrics?.retentionDays !== retentionDays) {
        toast.warning('보존 기간이 변경되었습니다. 현재 지표에서 다시 확인하세요.');
        return;
      }
      const response = await ingestApi.cleanup();
      if (!owns(requestOwner)) return;
      if (!response.success || !response.data) throw new Error(responseError(response.error, '큐 정리에 실패했습니다.'));
      toast.success(`${response.data.removedCount}건의 완료 이력을 정리했습니다.`);
      await load(true);
    } catch (error) {
      if (owns(requestOwner)) toast.error(error instanceof Error ? error.message : '큐 정리에 실패했습니다.');
    } finally {
      if (confirmation.current === controller) {
        confirmation.current = null;
        pending.current = false;
        if (mounted.current) setActiveAction('');
      }
    }
  };

  return (
    <section className="mt-3 space-y-3 pb-20">
      <article className="rounded-lg border border-ssoo-content-border bg-card p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-badge text-ssoo-primary/70">수집 작업 운영 제어</p>
            <h3 className="mt-1 text-label-strong text-ssoo-primary">수집 작업 처리</h3>
            <p className="mt-1 text-body-sm text-ssoo-primary/75">승인·재시도·취소·보존 정리를 큐 상태와 함께 수행합니다.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => void load()} disabled={isLoading}>
              <RefreshCcw className="mr-1 h-4 w-4" /> 새로고침
            </Button>
            <Button variant="outline" size="sm" onClick={cleanup} disabled={!metrics || Boolean(activeAction)}>
              <Archive className="mr-1 h-4 w-4" /> 완료 이력 정리
            </Button>
          </div>
        </div>

        {loadError && <SsooErrorNotice as="p" compact className="mt-3 p-3" error={loadError} />}
        {metrics && (
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[
              ['전체', metrics.totalCount], ['승인 대기', metrics.counts.pending_confirm], ['처리 중', metrics.counts.processing],
              ['실패', metrics.counts.failed], ['동시 처리', `${metrics.activeJobs}/${metrics.maxConcurrentJobs}`], ['보존', `${metrics.retentionDays}일`],
            ].map(([label, value]) => (
              <div key={label as string} className="rounded-md border p-3">
                <p className="text-badge text-ssoo-primary/60">{label as string}</p>
                <p className="mt-1 text-label-strong text-ssoo-primary">{value as string | number}</p>
              </div>
            ))}
          </div>
        )}
        {metrics?.latestFailure && (
          <SsooErrorNotice as="p" compact className="mt-3 p-3">
            최근 실패 {metrics.latestFailure.jobId} · {formatDateTime(metrics.latestFailure.at)} · <span>{metrics.latestFailure.error}</span>
          </SsooErrorNotice>
        )}
      </article>



      <article className="rounded-lg border border-ssoo-content-border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <h3 className="text-label-strong text-ssoo-primary">작업 이력</h3>
          <NativeSelect
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
            className="h-9 rounded-md border bg-background px-3 text-sm"
            aria-label="수집 작업 상태 필터"
          >
            <option value="all">전체 상태</option>
            {Object.entries(STATUS_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </NativeSelect>
        </div>
        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-8 text-sm text-ssoo-primary/60"><Loader2 className="h-4 w-4 animate-spin" /> 불러오는 중...</div>
        ) : filteredJobs.length === 0 ? (
          <div className="p-8 text-center text-sm text-ssoo-primary/60">조건에 맞는 작업이 없습니다.</div>
        ) : (
          <div className="overflow-x-auto">
            <SsooDataGrid<IngestJobClient, unknown> fitViewport heightMode="bounded" density="compact" gridId="dms.ingest.jobs" preferenceScope={gridUserId} selectionScopeKey={statusFilter} getRowId={(row) => row.id} data={filteredJobs} columns={[{ id: 'title', header: '작업', size: 230, minSize: 180, flex: 1, dataType: 'text', accessorFn: (job) => job.title, cell: ({ row: { original: job } }) => <SsooGridText primary={job.title} secondary={<>{job.id} · {job.requestedBy}</>} /> },{ id: 'status', header: '상태', size: 110, minSize: 100, dataType: 'text', filterValues: Object.values(STATUS_LABEL).map(value => ({ label: value, value })), accessorFn: (job) => STATUS_LABEL[job.status], cell: ({ row: { original: job } }) => <><Badge variant={job.status === 'failed' ? 'danger' : job.status === 'published' ? 'success' : 'muted'}>{STATUS_LABEL[job.status]}</Badge></> },{ id: 'attemptCount', header: '시도', size: 80, minSize: 75, dataType: 'number', accessorFn: (job) => job.attemptCount, cell: ({ row: { original: job } }) => <>{job.attemptCount}</> },{ id: 'dates', header: '요청/갱신', size: 175, minSize: 160, dataType: 'dateString', accessorFn: (job) => job.createdAt, cell: ({ row: { original: job } }) => <SsooGridText primary={formatDateTime(job.createdAt)} secondary={formatDateTime(job.updatedAt)} /> },{ id: 'result', header: '결과', size: 230, minSize: 180, flex: 1, dataType: 'text', accessorFn: (job) => [job.docPath, job.error, job.publishedBranch, job.commitHash, job.lastOperatedBy].filter(Boolean).join(' '), cell: ({ row: { original: job } }) => <SsooGridText primary={job.docPath ?? (job.error ? <SsooErrorNotice compact error={job.error} /> : '-')} secondary={job.commitHash
                          ? `${job.publishedBranch ?? 'Git'} · ${job.commitHash.slice(0, 7)}`
                          : job.lastOperatedBy ?? '-'} /> },{ id: 'actions', header: '제어', size: 192, minSize: 192, enableSorting: false, enableColumnFilter: false, enableHiding: false, cell: ({ row: { original: job } }) => <>
                      <SsooGridActions>
                        {job.status === 'pending_confirm' && <Button variant="outline" size="gridAction" onClick={() => void runAction(job, 'confirm')} disabled={Boolean(activeAction)}><Check className="h-3.5 w-3.5" /> 승인</Button>}
                        {job.status === 'failed' && <Button variant="outline" size="gridAction" onClick={() => void runAction(job, 'retry')} disabled={Boolean(activeAction)}><RotateCcw className="h-3.5 w-3.5" /> 재시도</Button>}
                        {['draft', 'pending_confirm', 'failed'].includes(job.status) && <Button variant="outline" size="gridAction" onClick={() => void runAction(job, 'cancel')} disabled={Boolean(activeAction)}><X className="h-3.5 w-3.5" /> 취소</Button>}
                        {job.status === 'cancelled' && <span className="text-xs text-muted-foreground">취소 완료</span>}
                        {job.status === 'published' && <span className="text-xs text-muted-foreground">게시 완료</span>}
                        {job.status === 'processing' && <span className="text-xs text-muted-foreground">처리 중 · 제어 불가</span>}
                      </SsooGridActions>
                    </> }]} enableClientPagination mobileSummaryColumns={['title', 'status', 'result', 'actions']} enableColumnFilters={true} />
          </div>
        )}
      </article>
      <article className="rounded-lg border border-ssoo-content-border bg-card p-4 [container-type:inline-size]">
        <h3 className="text-label-strong text-ssoo-primary">수동 점검 작업 등록</h3>
        <p className="mt-1 text-body-sm text-ssoo-primary/70">운영자가 수집 → 승인 → 문서 게시 흐름을 확인할 때 사용합니다.</p>
        <div className="mt-3"><SsooFormGrid>
          <SsooField label="수집 작업 제목"><Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="수집 작업 제목" maxLength={240} /></SsooField>
          <SsooField label="문서 내용" span="full"><Textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="테스트 문서 내용" className="min-h-20" /></SsooField>
          <SsooFormRegion><Button onClick={submitSmokeJob} disabled={Boolean(activeAction)}>
            <Play className="mr-1 h-4 w-4" /> 작업 등록
          </Button></SsooFormRegion>
        </SsooFormGrid></div>
      </article>
    </section>
  );
}
