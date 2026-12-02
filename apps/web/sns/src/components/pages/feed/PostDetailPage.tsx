'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { SsooErrorPanel, SsooErrorNotice, SsooWorkspacePage, useSsooWorkspaceConfirm, useSsooWorkspaceQueryValue, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { getSnsReturnPath } from '@/lib/utils/return-path';
import { Button } from '@ssoo/web-ui';
import { LoadingState } from '@/components/common/StateDisplay';
import { useSharedPost, useDeletePost, usePostDeletionState } from '@/hooks/queries/usePosts';
import { usePostAccess } from '@/hooks/queries/usePostAccess';
import { ApiError } from '@/lib/api/client';
import { useAccessStore, useAuthStore, useTabStore } from '@/stores';
import { PostCard } from './PostCard';
import { PostAccessPanel } from './PostAccessPanel';
import { PostEditor } from './PostEditor';

export function PostDetailPage({ postId }: { postId: string }) {
  const features = useAccessStore(state => state.snapshot?.features);
  const userId = useAuthStore(state => state.user?.userId);
  const tabPath = useTabStore(state => state.tabs.find(tab => tab.id === state.activeTabId)?.path ?? '');
  const active = tabPath.split('?')[0] === `/post/${postId}`;
  const query = useSharedPost(postId, Boolean(features?.canReadFeed && active));
  const access = usePostAccess(postId, Boolean(features?.canReadFeed && active));
  const remove = useDeletePost();
  const [editing, setEditing] = useState(false);
  const { deleted, pending: deleting, canQuery } = usePostDeletionState(postId);
  useSsooUnsavedChanges(false, remove.isPending || deleting);
  const [notice, setNotice] = useState('');
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const latest = useRef({ postId, userId, active, busy: remove.isPending, canManage: access.data?.canManage });
  latest.current = { postId, userId, active, busy: remove.isPending, canManage: access.data?.canManage };
  const unavailable = !features?.canReadFeed || (query.error instanceof ApiError && [403, 404].includes(query.error.status ?? 0));
  const lastBoard = useRef<{ postId: string; boardId: string | null }>({ postId, boardId: null });
  if (query.data) lastBoard.current = { postId, boardId: query.data.post.boardId };
  const boardId = lastBoard.current.postId === postId ? lastBoard.current.boardId : null;
  const from = useSsooWorkspaceQueryValue('from');
  const back = getSnsReturnPath(from, boardId ? `/board/${boardId}` : '/');
  const backLabel = back.startsWith('/board') ? '게시판으로 돌아가기' : back.startsWith('/__user') ? '프로필로 돌아가기' : back.startsWith('/ssoo/search') ? '통합 검색으로 돌아가기' : back.startsWith('/search') ? '검색으로 돌아가기' : back.startsWith('/bookmarks') ? '저장한 게시물로 돌아가기' : '피드로 이동';
  const deletePost = async () => {
    if (remove.isPending || !canQuery()) return;
    if (!await confirm({ title: '게시물 삭제', description: `${query.data?.post.title || '이 게시물'}을 삭제하면 글과 첨부를 열람할 수 없습니다.`, confirmLabel: '게시물 삭제', cancelLabel: '취소', destructive: true })) return;
    const current = latest.current;
    if (!canQuery() || current.postId !== postId || current.userId !== userId || !current.active || !current.canManage || current.busy) return;
    current.busy = true;
    remove.mutate(postId, { onSuccess: () => { setEditing(false); }, onSettled: () => { latest.current.busy = false; } });
  };
  return <SsooWorkspacePage title="게시물" breadcrumb={['SNS', '게시물']} scrollBody headerActions={{
    viewerRightSlot: <Button asChild variant="outline" size="pageAction"><Link href={back}>{backLabel}</Link></Button>,
    onEdit: !deleted && !deleting && access.data?.canEdit ? () => setEditing(true) : undefined,
    extraActions: !deleted && access.data?.canManage && features?.canCreatePost ? [{ label: '게시물 삭제', onClick: () => void deletePost(), disabled: remove.isPending || deleting }] : undefined,
  }}>
    {dialog}
    {deleted ? <div role="status" className="space-y-3"><p>게시물을 삭제했습니다.</p><Button asChild><Link href={back}>{backLabel}</Link></Button></div> : <>
      {notice ? <p role="status">{notice}</p> : null}
      {remove.error ? <SsooErrorNotice error={remove.error} /> : null}
      {unavailable ? <SsooErrorPanel kind="forbidden" title="게시물을 볼 수 없습니다." description="게시물이 없거나 열람할 수 없습니다." actions={[{ label: '피드로 이동', href: '/' }]} />
        : query.isError ? <SsooErrorPanel error={query.error} title="게시물을 불러오지 못했습니다." onRetry={() => query.refetch()} retrying={query.isFetching} />
        : !query.data ? <LoadingState message="게시물을 불러오는 중입니다." /> : <PostCard key={`post:${userId}:${postId}`} item={query.data} detail />}
      {editing && query.data && access.data?.canEdit ? <PostEditor post={query.data.post} canManage={access.data.canManage} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); setNotice('게시물을 수정했습니다.'); }} /> : null}
      {features?.canReadFeed ? <PostAccessPanel key={`access:${userId}:${postId}`} postId={postId} enabled={active} /> : null}
    </>}
  </SsooWorkspacePage>;
}
