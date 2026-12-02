'use client';
import { Button } from '@ssoo/web-ui';
import { SsooErrorPanel, SsooWorkspacePage, SsooWorkspaceCollection } from '@ssoo/web-shell';
import { useFeed } from '@/hooks/queries/usePosts';
import { useAccessStore } from '@/stores';
import { PostCard } from '../feed/PostCard';

export function BookmarksPage() {
  const canRead = useAccessStore(state => state.snapshot?.features.canReadFeed ?? false);
  const query = useFeed({ feedType: 'bookmarked' }, canRead);
  const items = query.data?.pages.flatMap(page => page.data.data?.items ?? []) ?? [];
  if (!canRead) return <SsooErrorPanel kind="forbidden" title="저장한 게시물을 볼 권한이 없습니다" />;
  return <SsooWorkspacePage title="저장한 게시물" breadcrumb={['SNS', '저장한 게시물']} scrollBody>
    <SsooWorkspaceCollection label="저장한 게시물 목록" viewport="content" items={items} itemKey={item => item.post.id} renderItem={item => <PostCard item={item} surface="plain" returnTo="/bookmarks" />}
      loading={query.isLoading} error={query.error} errorActions={[{ label: '목록 새로고침', onClick: () => void query.refetch() }]}
      empty={{ message: '현재 열람할 수 있는 저장한 게시물이 없습니다.', description: '피드에서 저장한 글을 이곳에서 다시 볼 수 있습니다.' }}
      footer={query.hasNextPage ? <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>저장한 게시물 더 보기</Button> : undefined} />
  </SsooWorkspacePage>;
}
