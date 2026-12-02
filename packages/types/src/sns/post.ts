export type SnsVisibilityScopeCode = 'public' | 'organization' | 'followers' | 'self';

export interface Post {
  id: string;
  authorUserId: string;
  attachments?: Array<{ id: string; fileName: string; mimeType: string; fileSize: string }>;
  boardId: string | null;
  categoryId: string | null;
  title: string | null;
  content: string;
  contentType: string;
  visibilityScopeCode: SnsVisibilityScopeCode;
  targetOrgId: string | null;
  isPinned: boolean;
  viewCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePostDto {
  title?: string;
  content: string;
  contentType?: string;
  boardId?: string;
  categoryId?: string;
  visibilityScopeCode?: SnsVisibilityScopeCode;
  targetOrgId?: string;
  tagNames?: string[];
}

export interface UpdatePostDto {
  title?: string;
  content?: string;
  contentType?: string;
  boardId?: string | null;
  categoryId?: string | null;
  visibilityScopeCode?: SnsVisibilityScopeCode;
  targetOrgId?: string;
  isPinned?: boolean;
}
