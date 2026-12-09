'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter } from '@ssoo/web-shell';
import { SsooField, SsooWorkspaceDisclosure } from '@ssoo/web-shell';
import { SsooWorkspaceResults, SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent, useSsooUnsavedChanges, useSsooWorkspaceConfirm } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

import { useState } from 'react';
import type { AuthEmailDeliveryMessageSummary } from '@ssoo/types/common';
import { SsooErrorNotice, SsooDataGrid, SsooWorkspaceSection, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogTitle, NativeSelect, Textarea } from '@ssoo/web-ui';
import { useEmailMessages, useRetryEmailDelivery } from '@/hooks/queries/useAuthAdmin';
import { OperationHistoryButton } from '../access/OperationHistoryButton';

const labels: Record<string, string> = { pending: '대기', processing: '전송 중', sent: '발송 서버 수락', failed: '실패', superseded: '대체됨', consumed: '사용 완료' };
const date = (value?: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '—';

export function EmailMessagesPanel({ ready }: { ready: boolean }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const details = useEmailMessageDetails(ready);
  const query = useEmailMessages({ page, pageSize: 20, status: status || undefined });
  const columns: SsooDataGridColumnDef<AuthEmailDeliveryMessageSummary>[] = [

    { id: 'status', accessorFn: message => message.deliveryTarget === 'local' && message.statusCode === 'sent' ? '로컬 수신함 보관' : labels[message.statusCode] || message.statusCode, dataType: 'text', header: '상태', size: 170, cell: ({row:{original:message}}) => message.deliveryTarget === 'local' && message.statusCode === 'sent' ? '로컬 수신함 보관' : labels[message.statusCode] || message.statusCode },
    { accessorKey: 'recipient', header: '수신자', size: 180, minSize: 180, flex: 1, dataType: 'text' },
    { id: 'templateCode', accessorFn: message => message.templateCode === 'auth.password-reset' ? '비밀번호 복구' : '기타 인증 메일', wrapText: true, header: '유형', size: 160 },
    { id: 'date', accessorFn: message => message.createdAt ?? null, dataType: 'dateString', header: '요청 시각', size: 190, cell: ({row:{original:message}}) => date(message.createdAt) },
    { id: 'actions', actions: 'single', header: '작업', cell: ({row:{original:message}}) => <Button variant="outline" size="gridAction" onClick={() => details.open(message)}>메일 상세</Button> },
  ];
  return <SsooWorkspaceSection layout="workspace" aria-label="인증 메일 전체 기록" title="인증 메일 전체 기록">
    <SsooWorkspaceFilters><SsooWorkspaceFilterField label={<> 메일 처리 상태 </>}> <NativeSelect value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">전체</option>{Object.entries(labels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooWorkspaceFilterField><Button variant="outline" disabled={query.isFetching} onClick={() => query.refetch()}>메일 기록 새로고침</Button></SsooWorkspaceFilters>
    {!ready && <p className="text-sm text-muted-foreground">메일 연결과 발송 작업이 준비된 뒤 실패 메일을 재시도할 수 있습니다. 만료된 비밀번호 복구는 사용자 관리에서 새로 요청하세요.</p>}
    <SsooWorkspaceResults><SsooDataGrid gridId="admin.email.history" preferenceScope={gridUserId} selectionScopeKey={`${page}:${status}`} getRowId={(row) => row.messageId} enableColumnFilters={false} columns={columns} data={query.data?.items ?? []} loading={query.isLoading} error={query.error} onRetry={() => { void query.refetch(); }} heightMode="fill" density="comfortable" mobileSummaryColumns={['recipient', 'status', 'actions']} enableSorting={false} emptyState="해당하는 메일 기록이 없습니다."
      pagination={{page, pageSize: 20, total: query.data?.total ?? 0, onPageChange: setPage, disabled: query.isFetching}} /></SsooWorkspaceResults>
    {details.dialog}
  </SsooWorkspaceSection>;
}

export function useEmailMessageDetails(ready: boolean) {
  const [selected, setSelected] = useState<AuthEmailDeliveryMessageSummary | null>(null);
  return { open: setSelected, dialog: selected ? <EmailMessageDialog key={selected.messageId} message={selected} ready={ready} onClose={() => setSelected(null)} /> : null };
}

function EmailMessageDialog({ message, ready, onClose }: { message: AuthEmailDeliveryMessageSummary; ready: boolean; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const retry = useRetryEmailDelivery();
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  useSsooUnsavedChanges(Boolean(reason), retry.isPending);
  const canLeave = async () => !retry.isPending && (!reason || await confirm({ title: '입력한 사유 취소', description: '저장하지 않은 재시도 사유를 버릴까요?', confirmLabel: '사유 버리기', cancelLabel: '계속 편집', destructive: true }));
  const close = async () => { if (await canLeave()) onClose(); };
  const submit = async () => {
    if (!ready || retry.isPending || !reason.trim()) return;
    try { await retry.mutateAsync({ messageId: message.messageId, reason: reason.trim(), expectedUpdatedAt: message.updatedAt }); onClose(); } catch { /* Preserve the failed action for correction. */ }
  };
  return <><Dialog open onOpenChange={value => { if (!value) void close(); }}><SsooWorkspaceDialogContent size="detail">
    <DialogHeader><DialogTitle>인증 메일 상세</DialogTitle><DialogDescription>전달 상태와 실패 원인을 확인합니다.</DialogDescription></DialogHeader>

    <DialogBody>
      <div className="space-y-3 break-words text-sm"><SsooFormGrid><SsooFormRegion><p>{message.recipient} · {message.templateCode === 'auth.password-reset' ? '비밀번호 복구' : '기타 인증 메일'}</p></SsooFormRegion><SsooFormRegion><p>{message.deliveryTarget === 'local' && message.statusCode === 'sent' ? '로컬 수신함 보관' : labels[message.statusCode] || message.statusCode}</p></SsooFormRegion><SsooFormRegion><SsooWorkspaceDisclosure summary="메일 식별 정보"><p>유형 코드: {message.templateCode}</p><p>메일 번호: {message.messageId}</p></SsooWorkspaceDisclosure></SsooFormRegion><SsooFormRegion><p>생성 {date(message.createdAt)} · 전달 {date(message.sentAt)} · 실패 {date(message.failedAt)}</p></SsooFormRegion>{message.failReason && <SsooFormRegion><SsooErrorNotice error={message.failReason} /></SsooFormRegion>}<SsooFormRegion><OperationHistoryButton filter={{ category: 'email', subjectId: message.messageId }} beforeNavigate={canLeave} onNavigate={() => onClose()} /></SsooFormRegion>
        {message.statusCode === 'failed' && <>{!ready && <SsooFormRegion><p>발송 설정이 준비되지 않아 실패 상태를 유지합니다.</p></SsooFormRegion>}<SsooField span="full" label="메일 재시도 사유"><Textarea required value={reason} maxLength={2000} disabled={retry.isPending} onChange={event => setReason(event.target.value)} /></SsooField></>}
      </SsooFormGrid></div>
    </DialogBody>
    <DialogFooter feedback={(message.statusCode === 'failed' && retry.error) ? <>{message.statusCode === 'failed' && <>{retry.error && <SsooErrorNotice error={retry.error} />}</>}</> : null}><Button type="button" variant="outline" disabled={retry.isPending} onClick={() => { void close(); }}>닫기</Button>{message.statusCode === 'failed' && <Button type="button" disabled={!ready || !reason.trim() || retry.isPending} onClick={submit}>이 메일 재시도</Button>}
    </DialogFooter>

  </SsooWorkspaceDialogContent></Dialog>{dialog}</>;
}
