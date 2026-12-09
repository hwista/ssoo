'use client';

import {
  SsooFormGrid, SsooErrorNotice, SsooField, SsooWorkspaceDialogContent, SsooWorkspaceDialogForm, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter, useSsooUnsavedChanges, useSsooEditorExit } from '@ssoo/web-shell';
import { useId, useRef, useState, type FormEvent } from 'react';
import {
  Button, Dialog, DialogDescription,
  DialogTitle, Input, NativeSelect, Textarea,
} from '@ssoo/web-ui';
import { useCreateBoard } from '@/hooks/queries/useBoards';
import { ApiError } from '@/lib/api/client';
import type { BoardItem } from '@/lib/api/endpoints/boards';
import { BOARD_TYPES, toCreateBoardInput } from '@/lib/validations/board';

interface CreateBoardDialogProps {
  onClose: () => void;
  onCreated: (board: BoardItem) => void;
}

export function CreateBoardDialog({ onClose, onCreated }: CreateBoardDialogProps) {
  const id = useId();
  const mutation = useCreateBoard();
  const submitting = useRef(false);
  const [draft, setDraft] = useState({ boardCode: '', boardName: '', boardType: 'general', description: '' });
  const [error, setError] = useState<string | null>(null);

  const dirty = Boolean(draft.boardCode || draft.boardName || draft.description || draft.boardType !== 'general');
  useSsooUnsavedChanges(dirty, mutation.isPending);
  const { requestExit, dialog } = useSsooEditorExit({ scopeKey: id, dirty, busy: mutation.isPending, confirmation: { title: '게시판 작성 취소', description: '작성 중인 게시판 내용을 버리고 닫을까요?', confirmLabel: '작성 내용 버리기', cancelLabel: '계속 작성', destructive: true } });
  const close = () => requestExit(onClose);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    setError(null);
    submitting.current = true;
    try {
      const board = await mutation.mutateAsync(toCreateBoardInput(draft));
      onCreated(board);
    } catch (cause) {
      setError(cause instanceof ApiError && cause.status === 409
        ? '이미 사용 중인 게시판 코드입니다. 다른 코드를 입력하세요.'
        : cause instanceof Error ? cause.message : '게시판을 만들지 못했습니다. 다시 시도해 주세요.');
    } finally {
      submitting.current = false;
    }
  }

  return (
    <>
    {dialog}
    <Dialog open onOpenChange={(open) => { if (!open) void close(); }}>
      <SsooWorkspaceDialogContent>
        <SsooWorkspaceDialogHeader>
          <DialogTitle>새 게시판</DialogTitle>
          <DialogDescription>코드·이름·유형은 필수이며, 설명은 선택 항목입니다.</DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogForm onSubmit={submit} aria-busy={mutation.isPending}>
          <SsooWorkspaceDialogBody>
            <fieldset disabled={mutation.isPending} className="min-w-0" aria-describedby={error ? `${id}-error` : undefined}>
                <SsooFormGrid>
                  <SsooField label="게시판 코드" htmlFor={`${id}-code`}>
                    <Input id={`${id}-code`} value={draft.boardCode} required maxLength={50} autoComplete="off"
                      onChange={(event) => setDraft({ ...draft, boardCode: event.target.value })} />
                  </SsooField>
                  <SsooField label="게시판 이름" htmlFor={`${id}-name`}>
                    <Input id={`${id}-name`} value={draft.boardName} required maxLength={200} autoComplete="off"
                      onChange={(event) => setDraft({ ...draft, boardName: event.target.value })} />
                  </SsooField>
                  <SsooField label="게시판 유형" htmlFor={`${id}-type`}>
                    <NativeSelect id={`${id}-type`} value={draft.boardType} required
                      onChange={(event) => setDraft({ ...draft, boardType: event.target.value })}>
                      {BOARD_TYPES.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                    </NativeSelect>
                  </SsooField>
                  <SsooField span="full" label="설명" htmlFor={`${id}-description`}>
                    <Textarea id={`${id}-description`} value={draft.description} maxLength={1000}
                      onChange={(event) => setDraft({ ...draft, description: event.target.value })} />
                  </SsooField>
                </SsooFormGrid>
            </fieldset>
          </SsooWorkspaceDialogBody>
          <SsooWorkspaceDialogFooter feedback={error ? <SsooErrorNotice as="p" compact id={`${id}-error`} error={error} /> : null}>
            <Button type="button" variant="outline" onClick={() => void close()} disabled={mutation.isPending}>취소</Button>
            <Button type="submit" disabled={mutation.isPending}>{mutation.isPending ? '생성 중...' : '생성'}</Button>
          </SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogForm>
      </SsooWorkspaceDialogContent>
    </Dialog>
    </>
  );
}
