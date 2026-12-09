'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Share2 } from 'lucide-react';
import { SsooErrorNotice, SsooField, SsooFormGrid, SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter } from '@ssoo/web-shell';
import {
  Button, Dialog, DialogDescription,
  DialogTitle, DialogTrigger, Input,
} from '@ssoo/web-ui';

export function SharePostButton({ postId, disabled = false }: { postId: string; disabled?: boolean }) {
  const pathname = usePathname();
  const id = useId();
  const attempt = useRef(0);
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [copying, setCopying] = useState(false);

  useEffect(() => {
    attempt.current++;
    setOpen(false);
    setStatus('');
    setError('');
    setCopying(false);
  }, [pathname]);

  function changeOpen(next: boolean) {
    attempt.current++;
    setOpen(next);
    setStatus('');
    setError('');
    setCopying(false);
    if (next) setUrl(`${window.location.origin}/post/${encodeURIComponent(postId)}`);
  }

  async function copy() {
    if (disabled) return;
    const current = ++attempt.current;
    setCopying(true);
    setStatus('');
    setError('');
    try {
      await navigator.clipboard.writeText(url);
      if (attempt.current === current) setStatus('링크를 복사했습니다.');
    } catch {
      if (attempt.current === current) setError('자동으로 복사하지 못했습니다. 표시된 링크를 직접 복사해 주세요.');
    } finally {
      if (attempt.current === current) setCopying(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-1" disabled={disabled}>
          <Share2 className="h-4 w-4" />공유
        </Button>
      </DialogTrigger>
      <SsooWorkspaceDialogContent>
        <SsooWorkspaceDialogHeader>
          <DialogTitle>게시물 공유</DialogTitle>
          <DialogDescription>링크를 받은 사람도 로그인과 게시물 열람 권한이 필요합니다.</DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <SsooFormGrid><SsooField label="게시물 링크" htmlFor={id} span="full">
            <Input id={id} value={url} readOnly onFocus={(event) => event.currentTarget.select()} />
          </SsooField></SsooFormGrid>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={status || error ? <>
            <p role="status" aria-live="polite" className="text-body-sm">{status}</p>
            {error && <SsooErrorNotice message={error} />}
          </> : null}>
          <Button variant="outline" onClick={() => changeOpen(false)}>닫기</Button>
          <Button disabled={copying || disabled} onClick={() => void copy()}>{copying ? '복사 중...' : '링크 복사'}</Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog>
  );
}
