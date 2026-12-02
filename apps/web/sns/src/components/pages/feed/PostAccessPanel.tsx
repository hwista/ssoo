'use client';

import { useState } from 'react';
import type { SnsPostAccessRequest } from '@ssoo/types/sns';
import { Button, Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { SsooErrorNotice, SsooWorkspaceCollection, SsooWorkspaceDialogContent, SsooWorkspaceSection, useSsooUnsavedChanges, useSsooEditorExit } from '@ssoo/web-shell';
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
      {state.canRead ? <label className="block text-sm">신청 권한<NativeSelect value={role} onChange={event => setRole(event.target.value as 'read' | 'write')} disabled={busy}><option value="write">수정</option></NativeSelect></label> : null}
      <label className="block space-y-1"><span className="text-sm">공유 신청 사유</span><Textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={500} disabled={busy} required /></label>
      <Button type="submit" size="sm" disabled={busy || !message.trim()}>권한 신청</Button>
    </form> : null}
    <SsooWorkspaceCollection label="개별 공유 신청" viewport="content" items={items} itemKey={request => request.id} loading={query.isLoading} error={query.error}
      errorActions={[{ label: '공유 상태 다시 불러오기', onClick: () => void query.refetch() }]}
      actions={<Button variant="outline" size="sm" disabled={busy} onClick={() => setHistory(value => !value)}>{history ? '현재 신청·승인만 보기' : `지난 기록 보기 (${past.length})`}</Button>}
      empty={{ message: '현재 대기 중이거나 승인된 개별 공유가 없습니다.' }} renderItem={request => <>
        <p className="font-medium">{request.requester?.name ?? '신청자 정보 확인 필요'}{request.requester?.department ? ` · ${request.requester.department}` : ''}</p>
        <p>{request.requestedRole === 'write' ? '수정' : '읽기'} · {statusLabels[status(request)]}{request.expiresAt ? ` · 만료 ${new Date(request.expiresAt).toLocaleString('ko-KR')}` : request.statusCode === 'approved' ? ' · 기한 없음' : ''}</p>
        <p className="whitespace-pre-wrap">{request.requestMessage}</p>
        {request.decisionMessage ? <p>처리 사유: {request.decisionMessage}</p> : null}
        <div className="flex flex-wrap gap-2">
          {state?.canManage && request.statusCode === 'pending' ? <><Button size="sm" disabled={busy} onClick={() => setDecision({ request, action: 'approve' })}>승인</Button><Button size="sm" variant="outline" disabled={busy} onClick={() => setDecision({ request, action: 'reject' })}>반려</Button></> : null}
          {state?.canManage && request.statusCode === 'approved' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => setDecision({ request, action: 'revoke' })}>권한 회수</Button> : null}
          {!state?.canManage && request.statusCode === 'pending' ? <Button size="sm" variant="outline" disabled={busy} onClick={() => setDecision({ request, action: 'cancel' })}>신청 철회</Button> : null}
        </div>
        <details><summary className="cursor-pointer text-xs text-muted-foreground">신청 상세</summary><p>사용자 ID {request.requesterUserId} · 신청 {new Date(request.createdAt).toLocaleString('ko-KR')}</p></details>
      </>} />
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
    <DialogHeader><DialogTitle>{decisionLabels[action]}</DialogTitle><DialogDescription>{request.requester?.name ?? '신청자'} · {request.requestedRole === 'write' ? '수정 권한' : '읽기 권한'}</DialogDescription></DialogHeader>
    <form className="space-y-3" onSubmit={event => { event.preventDefault(); mutation.mutate({ path: `/sns/post-access/requests/${request.id}/decision`, body: { decision: action, message, ...(action === 'approve' && expires ? { expiresAt: new Date(expires).toISOString() } : {}) } }, { onSuccess: onDone }); }}>
      {action === 'approve' ? <label className="block space-y-1"><span>승인 만료일시 (선택)</span><Input type="datetime-local" value={expires} onChange={event => setExpires(event.target.value)} disabled={busy} /><span className="text-sm text-muted-foreground">비워 두면 기한 없이 승인합니다. SNS 이용 자격은 별도로 적용됩니다.</span></label> : null}
      <label className="block space-y-1"><span>처리 사유 (선택)</span><Textarea value={message} onChange={event => setMessage(event.target.value)} maxLength={500} disabled={busy} /></label>
      {action === 'revoke' ? <p className="text-sm">이 개별 승인을 회수합니다. 기본 공개 범위로 허용된 접근은 유지됩니다.</p> : null}
      {mutation.error ? <SsooErrorNotice error={mutation.error} /> : null}
      <DialogFooter><Button type="button" variant="outline" onClick={() => void close()} disabled={busy}>취소</Button><Button type="submit" disabled={busy || Boolean(expires && Date.parse(expires) <= Date.now())}>{decisionLabels[action]}</Button></DialogFooter>
    </form>
  </SsooWorkspaceDialogContent></Dialog></>;
}
