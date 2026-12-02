'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { Button } from '@ssoo/web-ui';
import { SsooErrorPanel, SsooWorkspacePage, SsooWorkspaceCollection, useSsooWorkspaceQueryValue } from '@ssoo/web-shell';
import { getSnsReturnPath } from '@/lib/utils/return-path';
import { ApiError } from '@/lib/api/client';
import { useBoardDetail } from '@/hooks/queries/useBoards';
import { useFeed } from '@/hooks/queries/usePosts';
import { useAccessStore, useTabStore } from '@/stores';
import { ComposeBox } from '../feed/ComposeBox';
import { PostCard } from '../feed/PostCard';

export function BoardDetailPage({ boardId }: { boardId: string }) {
  const from = useSsooWorkspaceQueryValue('from');
  const safeFrom = getSnsReturnPath(from, '/board');
  const back = safeFrom.split('?')[0] === '/board' ? safeFrom : '/board';
  const returnTo = `/board/${boardId}?from=${encodeURIComponent(back)}`;
  const canRead = useAccessStore(state => state.snapshot?.features.canReadFeed ?? false);
  const boardQuery = useBoardDetail(boardId);
  const posts = useFeed({ boardId }, canRead && Boolean(boardQuery.data?.data.data));
  const board = boardQuery.data?.data.data;
  const items = posts.data?.pages.flatMap(page => page.data.data?.items ?? []) ?? [];
  useEffect(() => {
    if (!board) return;
    const store = useTabStore.getState();
    for (const tab of store.tabs) if (tab.path.split('?')[0] === `/board/${boardId}`) store.updateTabTitle(tab.id, board.boardName);
  }, [board, boardId]);
  if (!canRead) return <SsooErrorPanel kind="forbidden" title="게시판 접근 권한이 없습니다" actions={[{ label: '다른 서비스·계정으로 이동', href: '/recovery' }]} />;
  return <SsooWorkspacePage title={board?.boardName ?? '게시판'} breadcrumb={['SNS', '게시판']} scrollBody
    description={board?.description ?? undefined} headerActions={{ viewerRightSlot: <Button asChild variant="outline" size="pageAction"><Link href={back}>게시판 목록</Link></Button> }}>
    {boardQuery.isError ? <SsooErrorPanel error={boardQuery.error} title={boardQuery.error instanceof ApiError && boardQuery.error.status === 400 ? '게시판 주소가 올바르지 않습니다' : boardQuery.error instanceof ApiError && boardQuery.error.status === 404 ? '게시판을 찾을 수 없습니다' : '게시판을 불러오지 못했습니다'} actions={[{ label: '게시판 목록으로 이동', href: back }]} onRetry={boardQuery.error instanceof ApiError && [400, 404].includes(boardQuery.error.status ?? 0) ? undefined : () => boardQuery.refetch()} /> : !board ? <p role="status">게시판을 불러오는 중…</p> : <>
      <ComposeBox boardId={boardId} boardName={board.boardName} />
      <SsooWorkspaceCollection label="게시판 게시물" viewport="content" title="게시물" items={items} itemKey={item => item.post.id}
        renderItem={item => <PostCard item={item} surface="plain" returnTo={returnTo} />} loading={posts.isLoading} error={posts.error}
        errorActions={[{ label: '목록 새로고침', onClick: () => void posts.refetch() }]}
        empty={{ message: '아직 게시물이 없습니다.', description: '위 작성 영역에서 이 게시판의 첫 글을 작성할 수 있습니다.' }}
        footer={posts.hasNextPage ? <Button variant="outline" disabled={posts.isFetchingNextPage} onClick={() => void posts.fetchNextPage()}>{posts.isFetchingNextPage ? '불러오는 중…' : '게시물 더 보기'}</Button> : undefined} />
      <details><summary className="cursor-pointer text-sm text-muted-foreground">게시판 정보</summary><p className="text-sm">코드: {board.boardCode} · 정렬 순서: {board.sortOrder}</p></details>
    </>}
  </SsooWorkspacePage>;
}
