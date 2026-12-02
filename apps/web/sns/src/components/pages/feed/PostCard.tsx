'use client';

import { useId, useState } from 'react';
import Link from 'next/link';
import { SsooErrorNotice, SsooWorkspaceSection } from '@ssoo/web-shell';
import { Heart, MessageCircle, Bookmark } from 'lucide-react';
import type { SnsVisibilityScopeCode } from '@ssoo/types/sns';
import { getSsooUserSurfaceTabPath } from '@ssoo/web-auth';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { useToggleReaction, useToggleBookmark, usePostDeletionState } from '@/hooks/queries/usePosts';
import { useAccessStore } from '@/stores';
import type { FeedItem } from '@/lib/api/endpoints/posts';
import { PostComments } from './PostComments';
import { PostContent } from './PostContent';
import { PostImages } from './PostImages';
import { SharePostButton } from './SharePostButton';

interface PostCardProps {
  item: FeedItem;
  detail?: boolean;
  surface?: 'plain' | 'panel';
  returnTo?: string;
}

const VISIBILITY_BADGE_LABELS: Partial<Record<SnsVisibilityScopeCode, string>> = {
  organization: '내 조직',
  followers: '팔로워',
  self: '나만 보기',
};

export function PostCard({ item, detail = false, surface = 'panel', returnTo = '/' }: PostCardProps) {
  const { post, author, reactionCount, commentCount, isLiked, isBookmarked, tags } = item;
  const accessSnapshot = useAccessStore((state) => state.snapshot);
  const [showComments, setShowComments] = useState(false);
  const commentsId = useId();
  const deletion = usePostDeletionState(post.id);
  const toggleReaction = useToggleReaction();
  const toggleBookmark = useToggleBookmark();
  const blocked = deletion.pending || deletion.deleted;
  const canReact = accessSnapshot?.features.canReact ?? false;
  const canComment = accessSnapshot?.features.canComment ?? false;
  const canReadFeed = accessSnapshot?.features.canReadFeed ?? false;

  const initials = author.displayName?.slice(0, 2) || author.userName.slice(0, 2);
  const timeAgo = getTimeAgo(post.createdAt);
  const authorProfilePath = getSsooUserSurfaceTabPath('user-profile', author.id);

  return (
    <SsooWorkspaceSection as="article" surface={surface}>
        {/* Author Header */}
        <div className="flex items-start gap-3 mb-3">
          <Link href={authorProfilePath} className="shrink-0 rounded-full outline-none focus:ring-2 focus:ring-ssoo-primary">
            <Avatar className="h-10 w-10">
              <AvatarImage src={author.avatarUrl || undefined} />
              <AvatarFallback className="bg-ssoo-primary text-primary-foreground text-sm">{initials}</AvatarFallback>
            </Avatar>
          </Link>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <Link
                href={authorProfilePath}
                className="truncate text-sm font-semibold hover:text-ssoo-primary hover:underline"
              >
                {author.displayName || author.userName}
              </Link>
              {author.positionCode && (
                <span className="text-xs text-muted-foreground">· {author.positionCode}</span>
              )}
            </div>
            {author.departmentCode && (
              <p className="text-xs text-muted-foreground">{author.departmentCode}</p>
            )}
            <div className="flex items-center gap-2">
              <p className="text-xs text-muted-foreground">{timeAgo}</p>
              {VISIBILITY_BADGE_LABELS[post.visibilityScopeCode] && (
                <Badge variant="outline" className="text-caption-xs">
                  {VISIBILITY_BADGE_LABELS[post.visibilityScopeCode]}
                </Badge>
              )}
            </div>
          </div>
          {!detail ? <Button asChild variant="outline" size="sm"><Link href={`/post/${post.id}?from=${encodeURIComponent(returnTo)}`} aria-label="게시물 상세 보기">게시물 보기</Link></Button> : null}
        </div>

        {/* Content */}
        {post.title && <h3 className="font-semibold mb-2">{post.title}</h3>}
        <p className="text-sm text-foreground whitespace-pre-wrap mb-3"><PostContent content={post.content} /></p>
        <PostImages postId={post.id} images={post.attachments ?? []} />

        {/* Tags */}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-3">
            {tags.map((tag) => (
              <Badge key={tag} variant="secondary" className="text-xs">
                #{tag}
              </Badge>
            ))}
          </div>
        )}

        {/* Stats */}
        {(reactionCount > 0 || commentCount > 0) && (
          <div className="flex items-center gap-4 text-xs text-muted-foreground mb-2">
            {reactionCount > 0 && <span>좋아요 {reactionCount}</span>}
            {commentCount > 0 && (
              <Button variant="plain" size="plain" className="hover:underline" onClick={() => setShowComments(!showComments)}
                aria-expanded={showComments} aria-controls={commentsId} disabled={!canReadFeed || blocked}>
                댓글 {commentCount}
              </Button>
            )}
          </div>
        )}

        <Separator className="my-2" />

        {/* Action Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            className={cn('gap-1', isLiked && 'text-ssoo-danger')}
            onClick={() => {
              if (!canReact) {
                return;
              }
              toggleReaction.mutate({ postId: post.id, isLiked });
            }}
            disabled={!canReact || toggleReaction.isPending || blocked}
          >
            <Heart className={cn('h-4 w-4', isLiked && 'fill-current')} />
            좋아요
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1"
            onClick={() => setShowComments(!showComments)}
            disabled={!canReadFeed || blocked}
            aria-expanded={showComments}
            aria-controls={commentsId}
          >
            <MessageCircle className="h-4 w-4" />
            댓글
          </Button>
          <SharePostButton postId={post.id} disabled={blocked} />
          <Button
            variant="ghost"
            size="sm"
            className={cn('gap-1', isBookmarked && 'text-ssoo-primary')}
            disabled={!canReadFeed || toggleBookmark.isPending || blocked}
            onClick={() => toggleBookmark.mutate({ postId: post.id, isBookmarked })}
          >
            <Bookmark className={cn('h-4 w-4', isBookmarked && 'fill-current')} />
            저장
          </Button>
        </div>
        {toggleReaction.error ? <SsooErrorNotice error={toggleReaction.error} actions={[{ label: '좋아요 다시 시도', disabled: toggleReaction.isPending || blocked, onClick: () => toggleReaction.mutate({ postId: post.id, isLiked }) }]} /> : null}
        {toggleBookmark.error ? <SsooErrorNotice error={toggleBookmark.error} actions={[{ label: '저장 다시 시도', disabled: toggleBookmark.isPending || blocked, onClick: () => toggleBookmark.mutate({ postId: post.id, isBookmarked }) }]} /> : null}
        {canReadFeed && <PostComments id={commentsId} postId={post.id} open={showComments} canWrite={canComment} />}
    </SsooWorkspaceSection>
  );
}

function getTimeAgo(dateStr: string): string {
  const now = Date.now();
  const past = new Date(dateStr).getTime();
  const diffMs = now - past;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return '방금 전';
  if (diffMin < 60) return `${diffMin}분 전`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}시간 전`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}일 전`;
  return new Date(dateStr).toLocaleDateString('ko-KR');
}
