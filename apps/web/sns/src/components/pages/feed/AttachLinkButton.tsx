'use client';

import { SsooErrorNotice, SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter, SsooField, SsooFormGrid, useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { useId, useState } from 'react';
import { Link2 } from 'lucide-react';
import { Button, Dialog, DialogDescription, DialogTitle, DialogTrigger, Input } from '@ssoo/web-ui';
import { parsePostUrl } from '@/lib/utils/post-links';

export function AttachLinkButton({ disabled, onAdd }: { disabled: boolean; onAdd: (url: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  useSsooUnsavedChanges(open && Boolean(value), open && disabled);
  const { requestExit, dialog } = useSsooEditorExit({ scopeKey: open ? id : null, dirty: Boolean(value), busy: disabled,
    confirmation: { title: '링크 첨부 취소', description: '입력한 웹 주소를 버립니다. 게시물 본문과 사진은 유지됩니다.', confirmLabel: '웹 주소 버리기', cancelLabel: '계속 입력', destructive: true } });
  function reset(next: boolean) {
    setOpen(next); setValue(''); setError('');
  }
  function changeOpen(next: boolean) {
    if (next) reset(true);
    else void requestExit(() => reset(false));
  }
  function add() {
    if (disabled) return;
    const url = parsePostUrl(value);
    if (!url) {
      setError('http:// 또는 https://로 시작하는 올바른 웹 주소를 입력해 주세요.');
      return;
    }
    onAdd(url);
    reset(false);
  }
  return (
    <>{dialog}<Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild><Button variant="ghost" size="icon" disabled={disabled} aria-label="링크 첨부"><Link2 className="h-4 w-4" /></Button></DialogTrigger>
      <SsooWorkspaceDialogContent>
        <SsooWorkspaceDialogHeader><DialogTitle>링크 첨부</DialogTitle><DialogDescription>웹 주소를 작성 중인 본문 끝에 추가합니다.</DialogDescription></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <SsooFormGrid><SsooField label="웹 주소" htmlFor={id} required span="full">
            <Input id={id} value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.nativeEvent.isComposing) { event.preventDefault(); add(); } }} aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} autoComplete="off" />
            {error && <SsooErrorNotice as="p" compact id={`${id}-error`} error={error} />}
          </SsooField></SsooFormGrid>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter><Button variant="outline" onClick={() => changeOpen(false)}>취소</Button><Button onClick={add} disabled={disabled}>추가</Button></SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></>
  );
}
