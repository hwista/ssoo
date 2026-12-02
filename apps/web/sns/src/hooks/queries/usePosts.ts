import { useQuery, useMutation, useQueryClient, useInfiniteQuery, useMutationState, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { dispatchSsooUserSurfaceChanged } from '@ssoo/web-auth';
import { postsApi } from '@/lib/api/endpoints/posts';
import { useAuthStore } from '@/stores/auth.store';

interface UseFeedOptions {
  feedType?: string;
  boardId?: string;
  authorUserId?: string;
  limit?: number;
}

const postKeys = {
  all: ['sns', 'posts'] as const,
  feed: (params: UseFeedOptions) => [
    ...postKeys.all,
    'feed',
    params.feedType ?? 'all',
    params.boardId ?? 'all-boards',
    params.authorUserId ?? 'all-authors',
    params.limit ?? 10,
  ] as const,
  lists: () => [...postKeys.all, 'list'] as const,
  list: (filters: Record<string, unknown>) => [...postKeys.lists(), filters] as const,
  details: () => [...postKeys.all, 'detail'] as const,
  detail: (id: string) => [...postKeys.details(), id] as const,
};

function normalizeFeedOptions(feedTypeOrOptions?: string | UseFeedOptions): UseFeedOptions {
  if (typeof feedTypeOrOptions === 'string') {
    return { feedType: feedTypeOrOptions };
  }

  return feedTypeOrOptions ?? {};
}

export function useFeed(feedTypeOrOptions?: string | UseFeedOptions, enabled = true) {
  const params = normalizeFeedOptions(feedTypeOrOptions);

  return useInfiniteQuery({
    queryKey: postKeys.feed(params),
    queryFn: ({ pageParam }) => postsApi.feed({
      cursor: pageParam as string | undefined,
      limit: params.limit ?? 10,
      feedType: params.feedType,
      boardId: params.boardId,
      authorUserId: params.authorUserId,
    }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.data?.data?.nextCursor ?? undefined,
    enabled,
  });
}

export function useProfileFeed(userId: string, enabled = true) {
  return useFeed({ authorUserId: userId }, enabled && Boolean(userId));
}

export function usePostDetail(id: string) {
  return useQuery({
    queryKey: postKeys.detail(id),
    queryFn: () => postsApi.detail(id),
    enabled: !!id,
  });
}

export function canUsePost(client: QueryClient, userId: string | undefined, postId: string) {
  return client.getQueryData(['sns', 'deleted-post', userId, postId]) !== true &&
    !client.getMutationCache().findAll({ mutationKey: ['sns', 'delete-post', userId], status: 'pending' })
      .some(mutation => mutation.state.variables === postId);
}

export function assertPostAvailable(client: QueryClient, userId: string | undefined, postId: string) {
  if (!canUsePost(client, userId, postId)) throw new Error('삭제 처리 중이거나 삭제된 게시물입니다.');
}

// This user-scoped cache marker lasts for the browser session, including after
// the deleting tab closes. It is not persisted; direct reload checks the server.
export function usePostDeletionState(postId: string) {
  const userId = useAuthStore((state) => state.user?.userId);
  const client = useQueryClient();
  const mutationKey = ['sns', 'delete-post', userId];
  const deletedKey = ['sns', 'deleted-post', userId, postId];
  const deleted = useQuery({ queryKey: deletedKey, queryFn: () => false, enabled: false, initialData: false, gcTime: Infinity });
  const states = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: mutation => mutation.state.variables === postId ? mutation.state.status : 'idle',
  });
  return {
    pending: states.includes('pending'),
    deleted: deleted.data,
    // SSE can arrive before React has rendered the pending mutation. Read the
    // current cache when Query decides whether a refetch is allowed.
    canQuery: () => canUsePost(client, userId, postId),
  };
}

export function useSharedPost(id: string, enabled: boolean) {
  const deletion = usePostDeletionState(id);
  const userId = useAuthStore((state) => state.user?.userId);
  const query = useQuery({
    queryKey: [...postKeys.all, 'shared', userId, id],
    queryFn: async ({ signal }) => {
      const response = await postsApi.sharedPost(id, signal);
      if (!response.data.success || !response.data.data) throw new Error('게시물을 불러오지 못했습니다.');
      return response.data.data;
    },
    enabled: () => enabled && Boolean(userId) && Boolean(id) && !deletion.pending && !deletion.deleted && deletion.canQuery(),
    staleTime: 0,
    refetchOnMount: 'always',
    refetchOnWindowFocus: true,
    retry: false,
  });
  return { ...query, refetch: (...args: Parameters<typeof query.refetch>) => deletion.canQuery() ? query.refetch(...args) : Promise.resolve(query) };
}

export function usePostList(
  params?: Parameters<typeof postsApi.list>[0],
  enabled = true,
) {
  return useQuery({
    queryKey: postKeys.list({
      page: params?.page ?? 1,
      pageSize: params?.pageSize ?? 20,
      boardId: params?.boardId ?? '',
      search: params?.search ?? '',
    }),
    queryFn: () => postsApi.list(params),
    enabled,
  });
}

export function useCreatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: postsApi.create,
    onSuccess: () => { qc.invalidateQueries({ queryKey: postKeys.all }); },
  });
}

export function useCreateImagePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: postsApi.createWithImages,
    onSuccess: () => { qc.invalidateQueries({ queryKey: postKeys.all }); },
  });
}

export function usePostImage(postId: string, imageId: string) {
  const deletion = usePostDeletionState(postId);
  const userId = useAuthStore((state) => state.user?.userId);
  const query = useQuery({
    queryKey: [...postKeys.all, 'image', userId, postId, imageId],
    queryFn: async ({ signal }) => (await postsApi.image(postId, imageId, signal)).data,
    enabled: () => Boolean(userId) && !deletion.pending && !deletion.deleted && deletion.canQuery(),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: true,
  });
  return { ...query, refetch: (...args: Parameters<typeof query.refetch>) => deletion.canQuery() ? query.refetch(...args) : Promise.resolve(query) };
}

function isPostResourceQuery(key: readonly unknown[], id: string) {
  return key[0] === 'sns' && (
    (key[1] === 'post-access' && key[3] === id) ||
    (key[1] === 'comments' && key[2] === id) ||
    (key[1] === 'posts' && ((key[2] === 'detail' && key[3] === id) ||
      (['shared', 'image'].includes(String(key[2])) && key[4] === id)))
  );
}

function isPostListQuery(key: readonly unknown[]) {
  return key[0] === 'sns' && key[1] === 'posts' && ['feed', 'list'].includes(String(key[2]));
}

function removeDeletedPostFromLists(client: QueryClient, id: string) {
  client.setQueriesData<InfiniteData<Awaited<ReturnType<typeof postsApi.feed>>>>(
    { queryKey: [...postKeys.all, 'feed'] },
    previous => {
      if (!previous) return previous;
      let changed = false;
      const pages = previous.pages.map(page => {
        const data = page.data.data;
        if (!data?.items.some(item => item.post.id === id)) return page;
        changed = true;
        return { ...page, data: { ...page.data, data: { ...data, items: data.items.filter(item => item.post.id !== id) } } };
      });
      // Keep each page's cursor and the other records stable, including drafts
      // in mounted cards. A later-page refetch failure must not restore the post.
      return changed ? { ...previous, pages } : previous;
    },
  );
  client.setQueriesData<Awaited<ReturnType<typeof postsApi.list>>>(
    { queryKey: postKeys.lists() },
    previous => {
      if (!previous?.data.data.some(post => post.id === id)) return previous;
      const total = Math.max(0, previous.data.meta.total - 1);
      return { ...previous, data: { ...previous.data,
        data: previous.data.data.filter(post => post.id !== id),
        meta: { ...previous.data.meta, total },
      } };
    },
  );
}

export function useDeletePost() {
  const qc = useQueryClient();
  const userId = useAuthStore((state) => state.user?.userId);
  return useMutation({
    mutationKey: ['sns', 'delete-post', userId],
    mutationFn: (id: string) => postsApi.remove(id),
    onMutate: async id => {
      const duplicate = qc.getMutationCache().findAll({ mutationKey: ['sns', 'delete-post', userId], status: 'pending' }).filter(mutation => mutation.state.variables === id).length > 1;
      if (duplicate || qc.getQueryData(['sns', 'deleted-post', userId, id]) === true) throw new Error('이미 삭제 처리 중이거나 삭제된 게시물입니다.');
      await qc.cancelQueries({ predicate: query => isPostResourceQuery(query.queryKey, id) });
    },
    onSuccess: async (_response, id) => {
      qc.setQueryData(['sns', 'deleted-post', userId, id], true);
      dispatchSsooUserSurfaceChanged({ type: 'sns.feed.changed', postId: id, deleted: true });
      qc.removeQueries({ predicate: query => isPostResourceQuery(query.queryKey, id) });
      await qc.cancelQueries({ predicate: query => isPostListQuery(query.queryKey) });
      removeDeletedPostFromLists(qc, id);
      void qc.invalidateQueries({ predicate: query => isPostListQuery(query.queryKey) });
    },
  });
}

export function useToggleReaction() {
  const qc = useQueryClient();
  const userId = useAuthStore(state => state.user?.userId);
  return useMutation({
    mutationFn: ({ postId, isLiked }: { postId: string; isLiked: boolean }) =>
      { assertPostAvailable(qc, userId, postId); return isLiked ? postsApi.removeReaction(postId) : postsApi.addReaction(postId); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: postKeys.all }); },
  });
}

export function useToggleBookmark() {
  const qc = useQueryClient();
  const userId = useAuthStore(state => state.user?.userId);
  return useMutation({
    mutationFn: ({ postId, isBookmarked }: { postId: string; isBookmarked: boolean }) =>
      { assertPostAvailable(qc, userId, postId); return isBookmarked ? postsApi.removeBookmark(postId) : postsApi.addBookmark(postId); },
    onSuccess: () => { qc.invalidateQueries({ queryKey: postKeys.all }); },
  });
}

export function useUpdatePost() {
  const qc = useQueryClient();
  const userId = useAuthStore(state => state.user?.userId);
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Parameters<typeof postsApi.update>[1] }) => { assertPostAvailable(qc, userId, id); return postsApi.update(id, data); },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: postKeys.all }); },
  });
}
