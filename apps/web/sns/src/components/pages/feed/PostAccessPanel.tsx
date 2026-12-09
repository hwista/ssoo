'use client';

import { useState } from 'react';
import type { SnsPostAccessRequest } from '@ssoo/types/sns';
import { Button, Dialog, DialogTitle, DialogDescription, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { SsooErrorNotice, SsooDataGrid, SsooField, SsooFormGrid, SsooWorkspaceDisclosure, SsooWorkspaceDialogContent, SsooWorkspaceDialogForm, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter, SsooWorkspaceSection, useSsooUnsavedChanges, useSsooEditorExit } from '@ssoo/web-shell';
import { usePostDeletionState } from '@/hooks/queries/usePosts';
import { usePostAccess, usePostAccessAction } from '@/hooks/queries/usePostAccess';

const statusLabels = { pending: '승인 대기', approved: '승인', expired: '만료', rejected: '반려', cancelled: '철회', revoked: '회수' };
type Decision = 'approve' | 'reject' | 'revoke' | 'cancel';
const decisionLabels = { approve: '승인', reject: '반려', revoke: '권한 회수', cancel: '신청 철회' };

export function PostAccessPanel({ postId, enabled = true }: { postId: string; enabled?: boolean }) {
  const deletion = usePostDeletionState(postId);
  const query = usePostAccess(postId, enabled);
  const state = query.data;
  const mutation = usePostAccessAction(postId);
  const busy = mutation.isPending || deletion.pending || deletion.deleted;
  const [message, setMessage] = useState('');
  const [role, setRole] = useState<'read' | 'write'>('write');
  const [history, setHistory] = useState(false);
  const [decision, setDecision] = useState<{ request: SnsPostAccessRequest; action: Decision } | null>(null);
  const [notice, setNotice] = useState('');
  useSsooUnsavedChanges(Boolean(message.trim()), busy);
  const status = (request: SnsPostAccessRequest) => request.statusCode === 'approved' && request.expiresAt && Date.parse(request.expiresAt) <= Date.now() ? 'expired' : request.effectiveStatus ?? request.statusCode;
  const past = state?.requests.filter(request => !['pending', 'approved'].includes(status(request))) ?? [];
  const items = state?.requests.filter(request => history || ['pending', 'approved'].includes(status(request)));
  return <SsooWorkspaceSection title="개별 공유" surface="panel" actions={<Button variant="outline" size="sm" disabled={query.isFetching || busy || query.deletionBlocked} onClick={() => void query.refetch()}>새로고침</Button>}>
    <p className="text-sm text-muted-foreground">게시물의 기본 공개 범위와 별도로 사용자별 권한을 승인합니다.</p>
    {state && !state.canManage ? <p className="text-sm">현재 내 권한: {state.canEdit ? '읽기·수정 가능' : state.canRead ? '읽기 가능' : '열람 승인 필요'}</p> : null}
    {notice ? <p role="status" className="text-sm">{notice}</p> : null}
    {mutation.error ? <SsooErrorNotice error={mutation.error} /> : null}
    {state && !state.canManage && !state.canEdit && !state.requests.some(request => request.statusCode === 'pending') ? <form className="space-y-2" onSubmit={event => {
      event.preventDefault(); mutation.mutate({ path: `/sns/post-access/${postId}/requests`, body: { role: state.canRead ? role : 'read', message } }, { onSuccess: () => { setMessage(''); setNotice('권한 신청을 보냈습니다.'); } });
    }}>
      <SsooFormGrid>{state.canRead ? <SsooField label="신청 권한"><NativeSelect value={role} onChange={event => setRole(event.target.value as 'read' | 'write')} disabled={busy}><option value="write">수정</option></NativeSelect></SsooField> : null}
        <SsooField label="공유 신청 사유" span="full"><Textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={500} disabled={busy} required /></SsooField></SsooFormGrid>
      <Button type="submit" size="sm" disabled={busy || !message.trim()}>권한 신청</Button>
    </form> : null}
    <SsooWorkspaceSection title="개별 공유 신청" actions={<Button variant="outline" size="sm" disabled={busy} onClick={() => setHistory(value => !value)}>{history ? '현재 신청·승인만 보기' : `지난 기록 보기 (${past.length})`}</Button>}>
      {query.error ? <SsooErrorNotice error={query.error} actions={[{ label: '공유 상태 다시 불러오기', onClick: () => void query.refetch() }]} /> : null}
      {query.isLoading || (items && (!query.error || items.length > 0)) ? <SsooDataGrid gridId="sns.post-access" data={items ?? []} getRowId={request => request.id} heightMode="content"
        loading={query.isLoading} enableSorting={false} enableColumnFilters={false}
        mobileSummaryColumns={['requester', 'role', 'status', 'expires', 'message', 'decision', 'actions']} mobileRowAction={false}
        emptyState="현재 대기 중이거나 승인된 개별 공유가 없습니다." columns={[
          { id: 'requester', header: '신청자', minSize: 160, flex: 1, enableHiding: false, cell: ({ row: { original: request } }) => <>{request.requester?.name ?? '신청자 정보 확인 필요'}{request.requester?.department ? ` · ${request.requester.department}` : ''}</> },
          { id: 'role', header: '신청 권한', accessorFn: request => request.requestedRole === 'write' ? '수정' : '읽기', minSize: 100 },
          { id: 'status', header: '상태', accessorFn: request => statusLabels[status(request)], minSize: 110 },
          { id: 'expires', header: '만료', accessorFn: request => request.expiresAt ? new Date(request.expiresAt).toLocaleString('ko-KR') : request.statusCode === 'approved' ? '기한 없음' : '-', minSize: 180 },
          { id: 'message', header: '신청 사유', accessorFn: request => request.requestMessage, cell: ({ row: { original: request } }) => <p className="whitespace-pre-wrap">{request.requestMessage}</p>, minSize: 220, flex: 2, wrapText: true, meta: { mobileSpan: 'full' } },
          { id: 'decision', header: '처리 사유', accessorFn: request => request.decisionMessage ?? '', minSize: 220, flex: 2, wrapText: true, meta: { mobileSpan: 'full' } },
          { id: 'actions', header: '처리', actions: 'group', enableHiding: false, minSize: 240, cell: ({ row: { original: request } }) => <div className="space-y-2"><div className="flex flex-wrap gap-2">
          {state?.canManage && request.statusCode === 'pending' ? <><Button size="gridAction" disabled={busy} onClick={() => setDecision({ request, action: 'approve' })}>승인</Button><Button size="gridAction" variant="outline" disabled={busy} onClick={() => setDecision({ request, action: 'reject' })}>반려</Button></> : null}
          {state?.canManage && request.statusCode === 'approved' ? <Button size="gridAction" variant="outline" disabled={busy} onClick={() => setDecision({ request, action: 'revoke' })}>권한 회수</Button> : null}
          {!state?.canManage && request.statusCode === 'pending' ? <Button size="gridAction" variant="outline" disabled={busy} onClick={() => setDecision({ request, action: 'cancel' })}>신청 철회</Button> : null}
        </div>
        <SsooWorkspaceDisclosure layout="inline" summary="신청 상세"><p>사용자 ID {request.requesterUserId} · 신청 {new Date(request.createdAt).toLocaleString('ko-KR')}</p></SsooWorkspaceDisclosure>
      </div> },
      ]} /> : null}
    </SsooWorkspaceSection>
    {decision ? <AccessDecision key={`${decision.request.id}:${decision.action}`} postId={postId} {...decision} onClose={() => setDecision(null)} onDone={() => { setNotice(`${decisionLabels[decision.action]} 처리했습니다.`); setDecision(null); }} /> : null}
  </SsooWorkspaceSection>;
}

function AccessDecision({ postId, request, action, onClose, onDone }: { postId: string; request: SnsPostAccessRequest; action: Decision; onClose: () => void; onDone: () => void }) {
  const [message, setMessage] = useState('');
  const [expires, setExpires] = useState('');
  const mutation = usePostAccessAction(postId);
  const deletion = usePostDeletionState(postId);
  const busy = mutation.isPending || deletion.pending || deletion.deleted;
  useSsooUnsavedChanges(Boolean(message || expires), busy);
  const { requestExit, dialog } = useSsooEditorExit({ scopeKey: `${postId}:${request.id}:${action}`, dirty: Boolean(message || expires), busy: busy, confirmation: { title: `${decisionLabels[action]} 작성 취소`, description: '작성 중인 처리 내용을 버리고 닫을까요?', confirmLabel: '입력 내용 버리기', cancelLabel: '계속 작성', destructive: true } });
  const close = () => requestExit(onClose);
  return <>{dialog}<Dialog open onOpenChange={open => { if (!open) void close(); }}><SsooWorkspaceDialogContent>
    <SsooWorkspaceDialogHeader><DialogTitle>{decisionLabels[action]}</DialogTitle><DialogDescription>{request.requester?.name ?? '신청자'} · {request.requestedRole === 'write' ? '수정 권한' : '읽기 권한'}</DialogDescription></SsooWorkspaceDialogHeader>
    <SsooWorkspaceDialogForm onSubmit={event => { event.preventDefault(); mutation.mutate({ path: `/sns/post-access/requests/${request.id}/decision`, body: { decision: action, message, ...(action === 'approve' && expires ? { expiresAt: new Date(expires).toISOString() } : {}) } }, { onSuccess: onDone }); }}>
      <SsooWorkspaceDialogBody>
        <SsooFormGrid>{action === 'approve' ? <SsooField label="승인 만료일시 (선택)" hint="비워 두면 기한 없이 승인합니다. SNS 이용 자격은 별도로 적용됩니다."><Input type="datetime-local" value={expires} onChange={event => setExpires(event.target.value)} disabled={busy} /></SsooField> : null}
          <SsooField label="처리 사유 (선택)" span="full"><Textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={500} disabled={busy} /></SsooField></SsooFormGrid>
        {action === 'revoke' ? <p className="text-sm">이 개별 승인을 회수합니다. 기본 공개 범위로 허용된 접근은 유지됩니다.</p> : null}
      </SsooWorkspaceDialogBody>
      <SsooWorkspaceDialogFooter feedback={mutation.error ? <SsooErrorNotice error={mutation.error} /> : null}><Button type="button" variant="outline" onClick={() => void close()} disabled={busy}>취소</Button><Button type="submit" disabled={busy || Boolean(expires && Date.parse(expires) <= Date.now())}>{decisionLabels[action]}</Button></SsooWorkspaceDialogFooter>
    </SsooWorkspaceDialogForm>
  </SsooWorkspaceDialogContent></Dialog></>;
}
