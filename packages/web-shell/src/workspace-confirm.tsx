'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, Button } from '@ssoo/web-ui';
import { restoreWorkspaceFocus } from './workspace-focus';

export interface SsooWorkspaceConfirmation {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

/** The caller names the business action; the shell owns keyboard/focus and cancellation. */
export function useSsooWorkspaceConfirm() {
  const cancelButton = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLElement | null>(null);
  const [request, setRequest] = useState<SsooWorkspaceConfirmation | null>(null);
  const pending = useRef<((answer: boolean) => void) | null>(null);
  const finish = useCallback((answer: boolean) => {
    pending.current?.(answer);
    pending.current = null;
    setRequest(null);
  }, []);
  useEffect(() => () => { pending.current?.(false); pending.current = null; }, []);
  const confirm = useCallback((options: string | SsooWorkspaceConfirmation) => new Promise<boolean>(resolve => {
    if (pending.current) { resolve(false); return; }
    origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    pending.current = resolve;
    setRequest(typeof options === 'string'
      ? { title: '작업 확인', description: options, confirmLabel: '계속 진행' }
      : options);
  }), []);
  const dialog = <AlertDialog open={request !== null} onOpenChange={open => { if (!open) finish(false); }}>
    <AlertDialogContent onOpenAutoFocus={event => { event.preventDefault(); cancelButton.current?.focus(); }}
      onCloseAutoFocus={event => {
        event.preventDefault();
        if (pending.current) return;
        const target = origin.current;
        origin.current = null;
        restoreWorkspaceFocus(target, event.target);
      }}>
      <AlertDialogHeader>
        <AlertDialogTitle>{request?.title}</AlertDialogTitle>
        <AlertDialogDescription>{request?.description}</AlertDialogDescription>
      </AlertDialogHeader>
      <AlertDialogFooter>
        <Button ref={cancelButton} variant="outline" onClick={() => finish(false)}>{request?.cancelLabel ?? '취소'}</Button>
        {request?.confirmLabel && <Button variant={request.destructive ? 'destructive' : 'default'} onClick={() => finish(true)}>{request.confirmLabel}</Button>}
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>;
  return { confirm, dialog };
}
