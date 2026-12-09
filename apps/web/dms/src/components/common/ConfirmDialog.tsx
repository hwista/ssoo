'use client';

import { SsooWorkspaceAlertDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody } from '@ssoo/web-shell';

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useEffect } from 'react';
import { useConfirmStore } from '@/stores/confirm.store';

/**
 * 전역 Confirm Dialog 컴포넌트
 *
 * 레이아웃에 한 번만 배치하면 어디서든 useConfirmStore().confirm()으로 호출 가능
 */
export function ConfirmDialog() {
  const { isOpen, options, handleConfirm, handleCancel, returnFocus } = useConfirmStore();

  useEffect(() => () => useConfirmStore.getState().reset(), []);

  if (!options) return null;

  return (
    <AlertDialog open={isOpen} onOpenChange={(open) => !open && handleCancel()}>
      <SsooWorkspaceAlertDialogContent returnFocus={returnFocus ?? (() => null)}>
        <SsooWorkspaceDialogHeader>
          <AlertDialogTitle>{options.title}</AlertDialogTitle>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          {options.description && (
            <AlertDialogDescription>{options.description}</AlertDialogDescription>
          )}
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter>
          <AlertDialogCancel onClick={handleCancel}>
            {options.cancelText ?? '취소'}
          </AlertDialogCancel>
          <AlertDialogAction onClick={handleConfirm}>
            {options.confirmText ?? '확인'}
          </AlertDialogAction>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceAlertDialogContent>
    </AlertDialog>
  );
}
