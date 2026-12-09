'use client';

import { useState } from 'react';
import { ServiceOrganizationSelect } from '@ssoo/web-auth';
import { SsooErrorNotice, SsooField, SsooFormGrid, SsooFormRegion, SsooWorkspaceDialogContent, SsooWorkspaceDialogForm, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter, useSsooUnsavedChanges, useSsooEditorExit } from '@ssoo/web-shell';
import { Button, Dialog, DialogTitle, DialogDescription, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import type { SnsVisibilityScopeCode } from '@ssoo/types/sns';
import type { PostItem } from '@/lib/api/endpoints/posts';
import { useUpdatePost, usePostDeletionState } from '@/hooks/queries/usePosts';
import { useAuthStore } from '@/stores';

export function PostEditor({ post, canManage, onClose, onSaved }: { post: PostItem; canManage: boolean; onClose: () => void; onSaved: () => void }) {
  const [baseline] = useState(post);
  const [title, setTitle] = useState(post.title ?? '');
  const [content, setContent] = useState(post.content);
  const [scope, setScope] = useState(post.visibilityScopeCode);
  const [orgId, setOrgId] = useState(post.targetOrgId ?? '');
  const token = useAuthStore(state => state.accessToken);
  const mutation = useUpdatePost();
  const deletion = usePostDeletionState(post.id);
  const busy = mutation.isPending || deletion.pending || deletion.deleted;
  const dirty = title !== (baseline.title ?? '') || content !== baseline.content || scope !== baseline.visibilityScopeCode || orgId !== (baseline.targetOrgId ?? '');
  useSsooUnsavedChanges(dirty, busy);
  const { requestExit, dialog } = useSsooEditorExit({ scopeKey: `post:${post.id}`, dirty, busy, confirmation: { title: '게시물 편집 취소', description: '저장하지 않은 게시물 변경을 버릴까요?', confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true } });
  const close = () => requestExit(onClose);
  const save = () => mutation.mutate({ id: post.id, data: {
    title: title.trim(), content: content.trim(), ...(canManage ? { visibilityScopeCode: scope, targetOrgId: scope === 'organization' ? orgId : undefined } : {}),
  } }, { onSuccess: onSaved });
  return <>{dialog}<Dialog open onOpenChange={open => { if (!open) void close(); }}><SsooWorkspaceDialogContent size="detail">
    <SsooWorkspaceDialogHeader><DialogTitle>게시물 수정</DialogTitle><DialogDescription>기존 댓글과 첨부는 유지됩니다.</DialogDescription></SsooWorkspaceDialogHeader>
    <SsooWorkspaceDialogForm onSubmit={event => { event.preventDefault(); save(); }}>
      <SsooWorkspaceDialogBody>
        <SsooFormGrid><SsooField label="제목" span="full"><Input value={title} onChange={event => setTitle(event.target.value)} maxLength={300} disabled={busy} /></SsooField>
          <SsooField label="내용" span="full"><Textarea value={content} onChange={event => setContent(event.target.value)} rows={8} maxLength={20000} required disabled={busy} /></SsooField>
          {canManage ? <><SsooField label="공개 범위"><NativeSelect value={scope} onChange={event => setScope(event.target.value as SnsVisibilityScopeCode)} disabled={busy}>
            <option value="public">전체 공개</option><option value="organization">내 조직</option><option value="followers">팔로워</option><option value="self">나만 보기</option>
          </NativeSelect></SsooField>{scope === 'organization' ? <ServiceOrganizationSelect presentation="picker" scopeKey={`sns-post:${post.id}`} service="sns" accessToken={token} value={orgId} onChange={setOrgId} disabled={busy} /> : null}
            {scope !== post.visibilityScopeCode || orgId !== (post.targetOrgId ?? '') ? <SsooFormRegion><p className="text-sm text-muted-foreground">저장 후 새 공개 범위가 적용됩니다. 별도로 승인한 개별 공유 권한은 유지됩니다.</p></SsooFormRegion> : null}</> : null}</SsooFormGrid>
      </SsooWorkspaceDialogBody>
      <SsooWorkspaceDialogFooter feedback={mutation.error ? <SsooErrorNotice error={mutation.error} /> : null}><Button type="button" variant="outline" disabled={busy} onClick={() => void close()}>취소</Button><Button type="submit" disabled={busy || !content.trim() || (canManage && scope === 'organization' && !orgId)}>{mutation.isPending ? '저장 중…' : '변경 저장'}</Button></SsooWorkspaceDialogFooter>
    </SsooWorkspaceDialogForm>
  </SsooWorkspaceDialogContent></Dialog></>;
}
