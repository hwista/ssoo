import { apiClient } from '../client';
import type { ApiResponse } from '../types';

export interface CommentItem {
  id: string;
  postId: string;
  authorUserId: string;
  parentCommentId: string | null;
  content: string;
  depth: number;
  createdAt: string;
  author?: {
    id: string;
    userName: string;
    displayName: string | null;
    avatarUrl: string | null;
  };
}

export const commentsApi = {
  list: (postId: string, signal?: AbortSignal) =>
    apiClient.get<ApiResponse<CommentItem[]>>(
      `/sns/posts/${postId}/comments`, { signal }
    ),

  create: (
    postId: string,
    data: { content: string; parentCommentId?: string }
  ) =>
    apiClient.post<ApiResponse<CommentItem>>(
      `/sns/posts/${postId}/comments`,
      data
    ),

  update: (id: string, data: { content: string }) =>
    apiClient.put<ApiResponse<CommentItem>>(`/sns/comments/${id}`, data),

  remove: (id: string) =>
    apiClient.delete<ApiResponse<void>>(`/sns/comments/${id}`),
};
