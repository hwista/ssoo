'use client';

import * as React from 'react';
import { DialogContent } from '@ssoo/web-ui';
import { restoreWorkspaceFocus } from './workspace-focus';

/** Workflow popup viewport policy, shared by all Admin editors and details. */
export const SsooWorkspaceDialogContent = React.forwardRef<
  React.ElementRef<typeof DialogContent>,
  Omit<React.ComponentPropsWithoutRef<typeof DialogContent>, 'className' | 'style'> & {
    size?: 'form' | 'detail' | 'workspace';
    /** Resolve a remounted domain trigger; visibility and newer-popup focus remain shared policy. */
    returnFocus?: () => HTMLElement | null;
  }
>(function SsooWorkspaceDialogContent({ size = 'form', returnFocus, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) {
  const origin = React.useRef<HTMLElement | null>(null);
  return <DialogContent {...props} ref={ref} data-ssoo-workspace-dialog={size}
    onOpenAutoFocus={event => {
      origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      onOpenAutoFocus?.(event);
    }}
    onCloseAutoFocus={event => {
      onCloseAutoFocus?.(event);
      if (!event.defaultPrevented) {
        event.preventDefault();
        restoreWorkspaceFocus(returnFocus ? returnFocus() : origin.current, event.target);
      }
      origin.current = null;
    }}
    className={`max-h-[90dvh] w-[calc(100%-2rem)] min-w-0 grid-cols-1 overflow-y-auto ${size === 'workspace' ? 'max-w-5xl' : size === 'detail' ? 'max-w-2xl' : 'max-w-lg'}`} />;
});
