'use client';

import { SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogForm, type SsooWorkspaceDialogSize } from '@ssoo/web-shell';

import * as React from 'react';
import {
  Dialog,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';

export interface EditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  isValid?: boolean;
  children: React.ReactNode;
  size?: SsooWorkspaceDialogSize;
  bodyLayout?: React.ComponentProps<typeof SsooWorkspaceDialogBody>['layout'];
  /** A nested preview temporarily owns interaction while this dialog stays mounted. */
  inactive?: boolean;
}

export function EditorDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = '확인',
  cancelLabel = '취소',
  onConfirm,
  isValid = true,
  children,
  size,
  bodyLayout = 'flow',
  inactive = false,
}: EditorDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SsooWorkspaceDialogContent size={size} aria-hidden={inactive || undefined} inert={inactive || undefined}>
        <SsooWorkspaceDialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </SsooWorkspaceDialogHeader>

        <SsooWorkspaceDialogForm onSubmit={event => { event.preventDefault(); if (isValid) onConfirm(); }}>
        <SsooWorkspaceDialogBody layout={bodyLayout}>
          {children}
        </SsooWorkspaceDialogBody>

        <SsooWorkspaceDialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button type="submit" disabled={!isValid}>
            {confirmLabel}
          </Button>
        </SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogForm>
      </SsooWorkspaceDialogContent>
    </Dialog>
  );
}
