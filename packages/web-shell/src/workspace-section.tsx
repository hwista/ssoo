import * as React from 'react';
import { cn } from './cn';
import { SSOO_WORKSPACE_RESULT_HEIGHT } from './workspace-layout';

/** Remaining-height result slot. Its child owns record scrolling; the page
 * can still scroll when controls plus the minimum usable result exceed it. */
export function SsooWorkspaceResults({ children }: { children: React.ReactNode }) {
  return <div className={cn("flex min-w-0 flex-col [&>[data-ssoo-data-grid]]:flex-1", SSOO_WORKSPACE_RESULT_HEIGHT)} data-ssoo-workspace-results>{children}</div>;
}

/** Native disclosure behavior with shared surface/spacing. */
export function SsooWorkspaceDisclosure({ summary, children, layout = 'flow', summaryRef, disabled, ...attributes }: {
  summary: React.ReactNode;
  children: React.ReactNode;
  open?: boolean;
  layout?: 'flow' | 'workspace' | 'inline';
  summaryRef?: React.Ref<HTMLElement>;
  disabled?: boolean;
  id?: string;
  onToggle?: React.ReactEventHandler<HTMLDetailsElement>;
  'aria-label'?: string;
}) {
  return <details {...attributes} className={cn('min-w-0', layout === 'workspace'
    ? 'flex min-h-0 flex-1 flex-col gap-3 [&::details-content]:flex [&::details-content]:min-h-0 [&::details-content]:flex-1 [&::details-content]:flex-col'
    : layout === 'inline' ? 'space-y-3' : 'space-y-3 rounded-lg border border-ssoo-content-border bg-card p-4')} data-ssoo-workspace-disclosure data-ssoo-disclosure-layout={layout}>
    <summary ref={summaryRef} aria-disabled={disabled || undefined} aria-expanded={attributes.open}
      tabIndex={disabled ? -1 : undefined} onClick={disabled ? event => event.preventDefault() : undefined}
      className="shrink-0 cursor-pointer text-sm font-semibold focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">{summary}</summary>
    {children}
  </details>;
}

/** Section chrome only. Data, permissions, controls and state remain owner slots. */
export function SsooWorkspaceSection({ title, description, actions, children, footer, surface = 'plain', layout = 'flow', as: Element = 'section', ...attributes }: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  surface?: 'plain' | 'panel';
  /** workspace passes height to results; scroll owns a stable panel and inner scroller. */
  layout?: 'flow' | 'workspace' | 'scroll';
  footer?: React.ReactNode;
  as?: 'section' | 'article' | 'div';
  role?: React.AriaRole;
  id?: string;
  hidden?: boolean;
  'aria-label'?: string;
}) {
  const heading = title || description || actions ? <div className="flex flex-wrap items-start justify-between gap-3">
    <div className="min-w-0">
      {title ? <h2 className="text-label-strong">{title}</h2> : null}
      {description ? <div className="mt-1 text-caption text-muted-foreground">{description}</div> : null}
    </div>
    {actions ? <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div> : null}
  </div> : null;

  if (layout === 'scroll') {
    return <Element {...attributes}
      className={cn('flex min-w-0 flex-col overflow-hidden rounded-lg border border-ssoo-content-border bg-card', SSOO_WORKSPACE_RESULT_HEIGHT, attributes.hidden && 'hidden')}
      data-ssoo-workspace-section data-ssoo-section-surface="panel" data-ssoo-section-layout="scroll">
      {heading ? <div className="shrink-0 border-b border-ssoo-content-border px-4 py-3" data-ssoo-section-header>{heading}</div> : null}
      <div className="min-h-0 flex-1 space-y-3 overflow-auto p-4" data-ssoo-section-scroll>{children}</div>
      {footer ? <div className="shrink-0 border-t border-ssoo-content-border px-4 py-3" data-ssoo-section-footer>{footer}</div> : null}
    </Element>;
  }

  return <Element {...attributes} className={cn('min-w-0', layout === 'workspace' ? 'flex min-h-fit flex-1 flex-col gap-3 [&>*]:shrink-0' : 'space-y-3', surface === 'panel' && 'rounded-lg border border-ssoo-content-border bg-card p-4', attributes.hidden && 'hidden')} data-ssoo-workspace-section data-ssoo-section-surface={surface} data-ssoo-section-layout={layout}>
    {heading}
    {children}
    {footer}
  </Element>;
}

export interface SsooWorkspaceSummaryItem {
  id: string;
  label: React.ReactNode;
  value: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
}

/** One responsive summary recipe; callers supply facts, never card/column recipes. */
export function SsooWorkspaceSummary({ items, label, compactOnMobile = false }: { items: SsooWorkspaceSummaryItem[]; label: string; compactOnMobile?: boolean }) {
  return <dl aria-label={label} className={cn('grid min-w-0 gap-2', compactOnMobile && 'max-sm:!flex max-sm:flex-wrap max-sm:gap-x-4 max-sm:gap-y-1 max-sm:rounded-md max-sm:border max-sm:px-3 max-sm:py-2 max-sm:[&>div]:flex max-sm:[&>div]:items-baseline max-sm:[&>div]:gap-2 max-sm:[&>div]:border-0 max-sm:[&>div]:p-0 max-sm:[&_dd]:m-0 max-sm:[&_dd]:text-sm max-sm:[&_svg]:hidden')} style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 9rem), 1fr))' }} data-ssoo-workspace-summary>
    {items.map(item => <div key={item.id} className="min-w-0 rounded-lg border border-ssoo-content-border bg-card px-3 py-2">
      <dt className="flex items-center justify-between gap-2 text-caption text-muted-foreground"><span>{item.label}</span>{item.icon}</dt>
      <dd className="mt-1 break-words text-lg font-semibold">{item.value}</dd>
      {item.description ? <dd className="mt-1 text-caption text-muted-foreground">{item.description}</dd> : null}
    </div>)}
  </dl>;
}
