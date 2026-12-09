'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter } from '@ssoo/web-shell';
import { useSsooWorkspaceConfirm, useSsooUnsavedChanges, SsooField } from '@ssoo/web-shell';
import { SsooDataWorkspaceToolbar, SsooWorkspaceResults, SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

import { useState } from 'react';
import { SsooGridText, SsooWorkspaceDisclosure, SsooErrorNotice, SsooDataGrid, SsooWorkspaceSection, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogTitle, NativeSelect, Textarea } from '@ssoo/web-ui';
import { useAiJobDetail, useAiJobs, useRetryAiJob } from '@/hooks/queries/useAiOperations';

const statuses: Record<string, string> = { pending: '대기', running: '실행 중', indexed: '완료', skipped: '생략', failed: '실패', cancelled: '취소' };
const date = (value?: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '—';

export function AiJobsPanel({ initialStatus = '' }: { initialStatus?: string }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState(initialStatus);
  const [sourceApp, setSourceApp] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const query = useAiJobs({ page, pageSize: 20, status: status || undefined, sourceApp: sourceApp || undefined });
  const columns: SsooDataGridColumnDef<NonNullable<typeof query.data>['items'][number]>[] = [

    { id: 'target', accessorFn: job => `${job.targetTitle ?? ''} ${job.id} ${job.sourceApp} ${job.entityType} ${job.entityId}`, dataType: 'text', header: '작업·대상', size: 240, minSize: 200, flex: 1, cell: ({row:{original:job}}) => <SsooGridText primary={job.targetTitle || '대상 이름 미수집'} secondary={<>#{job.id} · {job.sourceApp.toUpperCase()} · {job.entityType} · {job.entityId}</>} /> },
    { id: 'status', accessorFn: job => statuses[job.status] || job.status, dataType: 'text', header: '상태', size: 110, cell: ({row:{original:job}}) => statuses[job.status] || job.status },
    { id: 'attempts', accessorFn: job => job.attemptCount, dataType: 'number', header: '시도', size: 90, cell: ({row:{original:job}}) => `${job.attemptCount} / ${job.maxAttempts}` },
    { id: 'date', accessorFn: job => job.requestedAt ?? null, dataType: 'dateString', header: '요청일', size: 190, cell: ({row:{original:job}}) => date(job.requestedAt) },
    { id: 'actions', actions: 'single', header: '확인', cell: ({row:{original:job}}) => <Button variant="outline" size="gridAction" onClick={() => setSelected(job.id)}>작업 상세</Button> },
  ];
  return <SsooWorkspaceSection layout="workspace" aria-label="AI 개별 작업 관리">
    <SsooDataWorkspaceToolbar filterSummary={`${sourceApp ? sourceApp.toUpperCase() : '전체 앱'} · ${status ? statuses[status] : '전체 상태'}`} collapseOnMobile filterSlot={<SsooWorkspaceFilters>
      <SsooWorkspaceFilterField label={<> 작업 앱 </>}> <NativeSelect value={sourceApp} onChange={event => { setSourceApp(event.target.value); setPage(1); }}><option value="">전체 앱</option>{['admin','bms','pms','dms','sns'].map(app => <option key={app} value={app}>{app.toUpperCase()}</option>)}</NativeSelect></SsooWorkspaceFilterField>
      <SsooWorkspaceFilterField label={<> 작업 상태 </>}> <NativeSelect value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">전체 상태</option>{Object.entries(statuses).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooWorkspaceFilterField>
      <Button variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>작업 새로고침</Button>
    </SsooWorkspaceFilters>} />
    <SsooWorkspaceResults><SsooDataGrid gridId="admin.ai.jobs" preferenceScope={gridUserId} selectionScopeKey={`${page}:${status}:${sourceApp}`} getRowId={(row) => row.id} enableColumnFilters={false} columns={columns} data={query.data?.items ?? []} loading={query.isLoading} error={query.error} onRetry={() => { void query.refetch(); }} heightMode="fill" density="comfortable" mobileSummaryColumns={['target', 'status', 'actions']} enableSorting={false} emptyState="해당하는 작업이 없습니다."
      pagination={{page, pageSize: 20, total: query.data?.total ?? 0, onPageChange: setPage, disabled: query.isFetching}} /></SsooWorkspaceResults>
    {selected && <AiJobDetail key={selected} id={selected} onSelect={setSelected} onClose={() => setSelected(null)} />}
  </SsooWorkspaceSection>;
}

function AiJobDetail({ id, onSelect, onClose }: { id: string; onSelect: (id: string) => void; onClose: () => void }) {
  const query = useAiJobDetail(id);
  const retry = useRetryAiJob();
  const [reason, setReason] = useState('');
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  useSsooUnsavedChanges(reason.length > 0, retry.isPending);
  const leave = async (next?: string) => {
    if (retry.isPending) return;
    if (reason.length > 0 && !await confirm({ title: next ? '다른 작업을 확인할까요?' : '작업 상세를 닫을까요?', description: '입력한 재시도 사유를 버립니다. 기존 작업 기록은 유지됩니다.', confirmLabel: next ? '입력 버리고 이동' : '입력 버리고 닫기', cancelLabel: '계속 작성', destructive: true })) return;
    if (next) onSelect(next); else onClose();
  };
  const job = query.data;
  const submit = async () => {
    if (!job || !job.canRetry || retry.isPending || !reason.trim() || !await confirm({ title: '실패 작업 재등록', description: `작업 #${job.id}의 기존 기록은 유지하고 같은 대상의 후속 작업을 대기열에 등록합니다.`, confirmLabel: '실패 작업 재등록' })) return;
    try { const next = await retry.mutateAsync({ id: job.id, reason: reason.trim(), expectedRevision: job.revision }); onSelect(next.id); } catch { /* Keep the failed operation and reason visible. */ }
  };
  return <><Dialog open onOpenChange={open => { if (!open) void leave(); }}><SsooWorkspaceDialogContent size="detail">
    <DialogHeader><DialogTitle>AI 작업 상세</DialogTitle><DialogDescription>실행 결과를 확인하고 실패한 작업을 다시 등록합니다.</DialogDescription></DialogHeader>

    <DialogBody>
      {!job ? (query.isError ? null : <p role="status">작업 상세를 불러오는 중...</p>) : <div className="min-w-0 space-y-3 break-words text-sm"><SsooFormGrid>
        <SsooFormRegion><p className="font-medium">{job.targetTitle || '대상 이름 미수집'}</p></SsooFormRegion>
        {!job.targetTitle && <SsooFormRegion><p className="text-xs text-muted-foreground">소유 앱의 검색 자료에 대상 이름이 아직 없습니다. 아래 식별자로 원본 대상을 확인하세요.</p></SsooFormRegion>}
        <SsooFormRegion><SsooWorkspaceDisclosure summary="작업·대상 식별자"><p>#{job.id} · {job.sourceApp.toUpperCase()} · {job.entityType} · {job.entityId}</p></SsooWorkspaceDisclosure></SsooFormRegion>
        <SsooFormRegion><p>{statuses[job.status] || job.status} · {job.attemptCount} / {job.maxAttempts}회 시도</p></SsooFormRegion>
        <SsooFormRegion><p>요청 {date(job.requestedAt)} · 요청자 {job.requestedBy || '—'}</p></SsooFormRegion><SsooFormRegion><p>시작 {date(job.startedAt)} · 종료 {date(job.finishedAt)}</p></SsooFormRegion><SsooFormRegion><p>자동 재시도 예정 {date(job.nextRetryAt)}</p></SsooFormRegion>
        {job.lastError && <SsooFormRegion><SsooErrorNotice error={job.lastError} /></SsooFormRegion>}
        {job.reason && <SsooFormRegion><p>등록 사유: {job.reason}</p></SsooFormRegion>}
        <SsooFormRegion><div className="flex flex-wrap gap-2">{job.retryOfJobId && <Button type="button" variant="outline" disabled={retry.isPending} onClick={() => { void leave(job.retryOfJobId!); }}>이전 실패 작업 #{job.retryOfJobId}</Button>}{job.retryJobId && <Button type="button" variant="outline" disabled={retry.isPending} onClick={() => { void leave(job.retryJobId!); }}>후속 작업 #{job.retryJobId}</Button>}<Button type="button" variant="outline" disabled={retry.isPending || query.isFetching} onClick={() => query.refetch()}>상세 새로고침</Button></div></SsooFormRegion>
        {(job.canRetry || reason.length > 0 || retry.error) && <>{!job.canRetry && <SsooFormRegion><p className="text-sm">현재 상태에서는 다시 등록할 수 없습니다. 작성한 사유는 유지했습니다. 처리 상태와 후속 작업을 확인하세요.</p></SsooFormRegion>}<SsooFormRegion><p className="text-xs text-muted-foreground">기존 실패 기록은 유지하고 같은 대상의 새 작업을 등록합니다. 실행은 기존 자동 실행 설정을 따릅니다.</p></SsooFormRegion><SsooField span="full" label="AI 작업 재시도 사유" required><Textarea value={reason} maxLength={2000} onChange={event => setReason(event.target.value)} disabled={retry.isPending || !job.canRetry} /></SsooField></>}
      </SsooFormGrid></div>}
    </DialogBody>
    <DialogFooter feedback={(query.isError || (job && (job.canRetry || reason.length > 0 || retry.error) && retry.error)) ? <>{query.isError && <SsooErrorNotice error={query.error} actions={[{ label: '상세 다시 조회', onClick: () => query.refetch() }]} />}{job && (job.canRetry || reason.length > 0 || retry.error) && <>{retry.error && <SsooErrorNotice error={retry.error} />}</>}</> : null}><Button type="button" variant="outline" disabled={retry.isPending} onClick={() => { void leave(); }}>닫기</Button>{job && (job.canRetry || reason.length > 0 || retry.error) && <Button type="button" disabled={!job.canRetry || retry.isPending || !reason.trim()} onClick={submit}>실패 작업 재등록</Button>}
    </DialogFooter>

  </SsooWorkspaceDialogContent></Dialog>{dialog}</>;
}
