'use client';

import { ServiceOrganizationSelect } from '@ssoo/web-auth';
import { SsooErrorNotice, SsooField, useSsooUnsavedChanges, useSsooEditorExit } from '@ssoo/web-shell';
import { useEffect, useId, useRef, useState } from 'react';
import { Send, ImageIcon } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { SnsVisibilityScopeCode } from '@ssoo/types/sns';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { APP_HOME_PATH } from '@/lib/constants/routes';
import { useAccessStore, useAuthStore } from '@/stores';
import { useCreatePost, useCreateImagePost } from '@/hooks/queries/usePosts';
import { AttachLinkButton } from './AttachLinkButton';
import { ImageDrafts } from './ImageDrafts';
import { Input, NativeSelect } from '@ssoo/web-ui';

const VISIBILITY_OPTIONS: Array<{
  value: SnsVisibilityScopeCode;
  label: string;
}> = [
  { value: 'public', label: '전체 공개' },
  { value: 'organization', label: '내 조직' },
  { value: 'followers', label: '팔로워' },
  { value: 'self', label: '나만 보기' },
];

export function ComposeBox({ boardId, boardName }: { boardId?: string; boardName?: string } = {}) {
  const userId = useAuthStore((state) => state.user?.userId);
  return <ComposeDraft key={`${userId ?? 'anonymous'}:${boardId ?? 'feed'}`} boardId={boardId} boardName={boardName} />;
}

function ComposeDraft({ boardId, boardName }: { boardId?: string; boardName?: string }) {
  const { user, accessToken } = useAuthStore();
  const [targetOrgId, setTargetOrgId] = useState('');
  const router = useRouter();
  const visibilityId = useId();
  const searchParams = useSearchParams();
  const accessSnapshot = useAccessStore((state) => state.snapshot);
  const [content, setContent] = useState('');
  const [isExpanded, setIsExpanded] = useState(false);
  const [visibilityScopeCode, setVisibilityScopeCode] =
    useState<SnsVisibilityScopeCode>('public');
  const createPost = useCreatePost();
  const createImagePost = useCreateImagePost();
  const [images, setImages] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const picker = useRef<HTMLInputElement>(null);
  const submitting = useRef(false);
  const pending = createPost.isPending || createImagePost.isPending;
  // Preserve the exact request after an ambiguous response; retry must not create a second post.
  const locked = pending || submissionId !== null;
  const pickImages = (selected: File[]) => {
    if (images.length + selected.length > 4) { setError('사진은 최대 4장까지 첨부할 수 있습니다.'); return; }
    if (selected.some((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size === 0 || file.size > 5_000_000)) {
      setError('사진은 JPEG·PNG·WebP 형식으로 장당 5MB 이하를 선택해 주세요.'); return;
    }
    setImages((previous) => [...previous, ...selected]);
    setError('');
  };
  const dirty = Boolean(content || images.length || visibilityScopeCode !== 'public' || targetOrgId);
  useSsooUnsavedChanges(dirty, pending);
  const { requestExit, dialog } = useSsooEditorExit({ scopeKey: isExpanded ? `compose:${user?.userId}:${boardId ?? 'feed'}` : null, dirty, busy: pending, confirmation: { title: '게시물 작성 취소', description: '작성 중인 본문과 첨부를 버립니다.', confirmLabel: '작성 내용 버리기', cancelLabel: '계속 작성', destructive: true } });
  const canCreatePost = accessSnapshot?.features.canCreatePost ?? false;

  useEffect(() => {
    if (boardId || searchParams.get('compose') !== '1') {
      return;
    }

    if (canCreatePost) {
      setIsExpanded(true);
    }

    router.replace(APP_HOME_PATH, { scroll: false });
  }, [boardId, canCreatePost, router, searchParams]);

  const handleSubmit = async () => {
    if (!canCreatePost || !content.trim() || submitting.current) return;
    if (content.length > 20000) { setError('게시물 내용은 20,000자 이하로 입력해 주세요.'); return; }
    if (visibilityScopeCode === 'organization' && !targetOrgId) { setError('공개 대상 조직을 선택해 주세요.'); return; }
    submitting.current = true;
    setError('');
    try {
      if (images.length) {
        const requestId = submissionId ?? crypto.randomUUID();
        setSubmissionId(requestId);
        await createImagePost.mutateAsync({ boardId, content: content.trim(), visibilityScopeCode, targetOrgId: visibilityScopeCode === 'organization' ? targetOrgId : undefined, submissionId: requestId, images });
      } else {
        await createPost.mutateAsync({ boardId, content: content.trim(), visibilityScopeCode, targetOrgId: visibilityScopeCode === 'organization' ? targetOrgId : undefined });
      }
      setContent('');
      setImages([]);
      setSubmissionId(null);
      setVisibilityScopeCode('public');
      setTargetOrgId('');
      setIsExpanded(false);
    } catch (cause) {
      const status = (cause as { status?: number }).status;
      if (status && status >= 400 && status < 500 && status !== 409) setSubmissionId(null);
      setError(cause instanceof Error ? cause.message : '게시하지 못했습니다. 다시 시도해 주세요.');
    } finally { submitting.current = false; }
  };

  const initials = user?.displayName?.slice(0, 2) || user?.userName?.slice(0, 2) || user?.loginId?.slice(0, 2) || '?';

  return (
    <Card>
      {dialog}
      <CardContent className="p-4">
        {boardName ? <p className="mb-3 text-sm font-medium">{boardName}에 게시물 작성</p> : null}
        <div className="flex gap-3">
          <Avatar className="h-10 w-10 shrink-0">
            <AvatarImage src={user?.avatarUrl || undefined} />
            <AvatarFallback className="bg-ssoo-primary text-primary-foreground text-sm">{initials}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            {isExpanded ? (
              <div className="space-y-3">
                <SsooField label="게시물 내용" required hint="최대 20,000자">
                <Textarea
                  placeholder="무슨 생각을 하고 계신가요?"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  disabled={locked}
                  rows={4}
                  maxLength={20000}
                  autoFocus
                  className="resize-none"
                />
                </SsooField>
                <div className="flex flex-wrap items-center gap-2">
                  <label
                    htmlFor={visibilityId}
                    className="text-xs font-medium text-muted-foreground"
                  >
                    공개 범위
                  </label>
                  <NativeSelect
                    disabled={locked}
                    id={visibilityId}
                    value={visibilityScopeCode}
                    onChange={(e) => setVisibilityScopeCode(e.target.value as SnsVisibilityScopeCode)}
                    className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                  >
                    {VISIBILITY_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </NativeSelect>
            {visibilityScopeCode === 'organization' ? <ServiceOrganizationSelect service="sns" accessToken={accessToken} value={targetOrgId} onChange={setTargetOrgId} disabled={locked} /> : null}
                </div>
                <ImageDrafts files={images} disabled={locked} onRemove={(index) => setImages((previous) => previous.filter((_, i) => i !== index))} />
                {error && <SsooErrorNotice as="p" compact error={error} />}
                {submissionId && !pending && <p className="text-body-sm text-muted-foreground">이전 게시 결과를 확인하려면 다시 시도해 주세요. 재시도 중에는 같은 내용을 유지합니다.</p>}
                <div className="flex items-center justify-between">
                  <div className="flex gap-1">
                    <Input ref={picker} type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label="첨부 사진 선택" className="sr-only" tabIndex={-1} disabled={locked} onChange={(event) => { pickImages(Array.from(event.target.files ?? [])); event.target.value = ''; }} />
                    <Button variant="ghost" size="icon" disabled={locked} aria-label="이미지 첨부" onClick={() => picker.current?.click()}>
                      <ImageIcon className="h-4 w-4" />
                    </Button>
                    <AttachLinkButton disabled={locked} onAdd={(url) => setContent((previous) => `${previous}${previous && !previous.endsWith('\n') ? '\n' : ''}${url}`)} />
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={pending}
                      onClick={() => void requestExit(() => {
                        setImages([]);
                        setSubmissionId(null);
                        setError('');
                        setIsExpanded(false);
                        setContent('');
                        setVisibilityScopeCode('public');
                        setTargetOrgId('');
                      })}
                    >
                      취소
                    </Button>
                    <Button
                      size="sm"
                      onClick={() => void handleSubmit()}
                      disabled={!canCreatePost || !content.trim() || content.length > 20000 || pending}
                    >
                      <Send className="mr-1 h-4 w-4" />
                      {pending ? '게시 중...' : submissionId ? '다시 시도' : '게시'}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
                <Button variant="plain" size="plain"
                  disabled={!canCreatePost}
                  className="w-full text-left px-4 py-3 rounded-full border border-input text-muted-foreground hover:bg-muted/50 transition-colors text-sm"
                  onClick={() => setIsExpanded(true)}
                >
                  {canCreatePost ? '게시물 작성' : '게시물 작성 권한이 없습니다.'}
                </Button>
              )}
            </div>
        </div>
      </CardContent>
    </Card>
  );
}
