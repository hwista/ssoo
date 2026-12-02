'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCommonNotificationEventStream } from '@ssoo/web-auth';
import type { SnsPostAccessState } from '@ssoo/types/sns';
import { apiClient } from '@/lib/api/client';
import type { ApiResponse } from '@/lib/api/types';
import { useAuthStore } from '@/stores';
import { usePostDeletionState, assertPostAvailable, canUsePost } from './usePosts';

export function usePostAccess(postId: string, enabled = true) {
  const deletion = usePostDeletionState(postId);
  const available = enabled && !deletion.pending && !deletion.deleted;
  const userId = useAuthStore(state => state.user?.userId);
  const client = useQueryClient();
  const queryKey = ['sns', 'post-access', userId, postId];
  const query = useQuery({ queryKey, enabled: () => enabled && Boolean(userId) && !deletion.pending && !deletion.deleted && deletion.canQuery(), retry: false, staleTime: 0,
    queryFn: async ({ signal }) => {
      const response = await apiClient.get<ApiResponse<SnsPostAccessState>>(`/sns/post-access/${encodeURIComponent(postId)}`, { signal });
      if (!response.data.success || !response.data.data) throw new Error('공유 상태를 불러오지 못했습니다.');
      return response.data.data;
    },
  });
  useCommonNotificationEventStream('sns', { enabled: available && Boolean(userId), onDomainEvent: event => {
    if (!deletion.canQuery()) return;
    if (['sns.post-access.changed', 'sns.feed.changed'].includes(event.domainEvent?.type ?? '') && (!event.domainEvent?.payload?.postId || event.domainEvent.payload.postId === postId)) {
      void client.invalidateQueries({ queryKey: ['sns', 'post-access', userId, postId] });
      void client.invalidateQueries({ queryKey: ['sns', 'posts'] });
    }
  } });
  return { ...query, deletionBlocked: deletion.pending || deletion.deleted, refetch: (...args: Parameters<typeof query.refetch>) => deletion.canQuery() ? query.refetch(...args) : Promise.resolve(query) };
}

export function usePostAccessAction(postId: string) {
  const userId = useAuthStore(state => state.user?.userId);
  const client = useQueryClient();
  return useMutation({ mutationKey: ['sns', 'post-access', postId], mutationFn: ({ path, body }: { path: string; body: object }) => { assertPostAvailable(client, userId, postId); return apiClient.post(path, body); },
    onSettled: async () => { if (!canUsePost(client, userId, postId)) return; await Promise.all([client.invalidateQueries({ queryKey: ['sns', 'post-access'] }), client.invalidateQueries({ queryKey: ['sns', 'posts'] })]); },
  });
}
