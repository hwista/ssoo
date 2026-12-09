'use client';

import * as React from 'react';
import { AlertDialogContent, DialogContent } from '@ssoo/web-ui';
import { restoreWorkspaceFocus } from './workspace-focus';

export type SsooWorkspaceDialogSize = 'form' | 'detail' | 'workspace' | 'media';

const surface = 'flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] min-w-0 flex-col gap-0 overflow-y-auto overscroll-contain rounded-lg p-0 text-left';
const sizes: Record<SsooWorkspaceDialogSize, string> = {
  form: 'max-w-2xl',
  detail: 'max-w-3xl',
  workspace: 'max-w-6xl',
  media: 'h-[calc(100dvh-2rem)] max-w-6xl',
};
type RegionProps = Omit<React.HTMLAttributes<HTMLDivElement>, 'className' | 'style'>;

type WorkspaceDialogContentProps = Omit<React.ComponentPropsWithoutRef<typeof DialogContent>, 'className' | 'style'> & {
    size?: SsooWorkspaceDialogSize;
    /** Opt into Radix's Description ID, or explicitly omit an absent description. Unset preserves caller ARIA. */
    descriptionMode?: 'automatic' | 'none';
    /** Resolve a remounted domain trigger; visibility and newer-popup focus remain shared policy. */
    returnFocus?: () => HTMLElement | null;
  };
/** Explicit regions share geometry; data, submission and dismissal remain with the owner. */
export const SsooWorkspaceDialogContent: React.ForwardRefExoticComponent<WorkspaceDialogContentProps & React.RefAttributes<HTMLDivElement>> = React.forwardRef<HTMLDivElement, WorkspaceDialogContentProps>(function SsooWorkspaceDialogContent({ size = 'form', descriptionMode, returnFocus, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) {
  const origin = React.useRef<HTMLElement | null>(null);
  const contentProps = { ...props };
  if (descriptionMode === 'automatic') delete contentProps['aria-describedby'];
  else if (descriptionMode === 'none') contentProps['aria-describedby'] = undefined;
  return <DialogContent {...contentProps} ref={ref} data-ssoo-workspace-dialog={size}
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
    className={`${surface} ${sizes[size]}`} />;
});

/** Alert semantics (including forced recovery) remain Radix/caller-owned. */
type WorkspaceAlertDialogContentProps = Omit<React.ComponentPropsWithoutRef<typeof AlertDialogContent>, 'className' | 'style'> & {
  /** Caller-owned entry point for confirmations opened without a Radix trigger. */
  returnFocus?: () => HTMLElement | null;
};
export const SsooWorkspaceAlertDialogContent: React.ForwardRefExoticComponent<WorkspaceAlertDialogContentProps & React.RefAttributes<HTMLDivElement>> = React.forwardRef<HTMLDivElement, WorkspaceAlertDialogContentProps>(function SsooWorkspaceAlertDialogContent({ returnFocus, onCloseAutoFocus, ...props }, ref) {
  return <AlertDialogContent {...props} ref={ref} data-ssoo-workspace-dialog="confirm"
    onCloseAutoFocus={event => {
      onCloseAutoFocus?.(event);
      if (!event.defaultPrevented && returnFocus) {
        event.preventDefault();
        restoreWorkspaceFocus(returnFocus(), event.target);
      }
    }}
    className={`${surface} max-w-lg [--ssoo-dialog-body-min:3rem]`} />;
});

export function SsooWorkspaceDialogHeader(props: RegionProps) {
  return <div {...props} data-ssoo-dialog-header
    className="flex max-h-[25dvh] shrink-0 flex-col gap-1.5 overflow-y-auto break-words border-b px-6 py-4 pr-12 text-left" />;
}

/** The small minimum preserves a usable body; extreme heights fall back to surface scrolling.
 * picker admits one bounded result grid to the direct dialog body's available capacity. */
export const SsooWorkspaceDialogBody = React.forwardRef<HTMLDivElement, RegionProps & { layout?: 'flow' | 'media' | 'picker' }>(
  function SsooWorkspaceDialogBody({ layout = 'flow', ...props }, ref) {
    return <div {...props} ref={ref} data-ssoo-dialog-body={layout}
      className={`min-h-[min(var(--ssoo-dialog-body-min,8rem),20dvh)] min-w-0 flex-auto overflow-y-auto px-6 py-4 ${layout === 'media' ? 'flex items-center justify-center' : 'space-y-4'}`} />;
  }
);

export function SsooWorkspaceDialogFooter({ feedback, leading, children, ...props }: RegionProps & {
  feedback?: React.ReactNode;
  leading?: React.ReactNode;
}) {
  return <div {...props} data-ssoo-dialog-footer className="flex shrink-0 flex-col gap-3 border-t px-6 py-4 [&_button]:h-auto [&_button]:min-h-control-h [&_button]:whitespace-normal [&_button]:break-words">
    {feedback ? <div data-ssoo-dialog-feedback className="max-h-[25dvh] overflow-y-auto break-words empty:hidden">{feedback}</div> : null}
    {leading || children ? <div data-ssoo-dialog-actions className="flex min-w-0 flex-wrap items-center justify-end gap-2 [&>*]:max-w-full">
      {leading ? <div className="mr-auto flex min-w-0 flex-wrap items-center gap-2">{leading}</div> : null}
      {children}
    </div> : null}
  </div>;
}

/** Keep Body and Footer in the same form. Portal submissions must not submit an ancestor form. */
export const SsooWorkspaceDialogForm = React.forwardRef<HTMLFormElement,
  Omit<React.FormHTMLAttributes<HTMLFormElement>, 'className' | 'style'>>(
  function SsooWorkspaceDialogForm({ onSubmit, ...props }, ref) {
    return <form {...props} ref={ref} data-ssoo-dialog-form className="flex min-h-0 min-w-0 flex-auto flex-col"
      onSubmit={event => { event.stopPropagation(); onSubmit?.(event); }} />;
  }
);
