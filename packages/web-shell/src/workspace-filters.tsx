'use client';

import { Children, cloneElement, isValidElement, useId, type FormEventHandler, type ReactNode } from 'react';
import { Input, NativeSelect, Textarea } from '@ssoo/web-ui';

export const SSOO_FILTER_FIELD_WIDTHS = { standard: '12rem', wide: '20rem' } as const;

/** Shared filter geometry; values, query timing and reset semantics stay with the owner. */
export function SsooWorkspaceFilters({ children, actions, onSubmit, label = '검색 조건' }: {
  children: ReactNode;
  actions?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  label?: string;
}) {
  const content = <>{children}{actions ? <div className="flex min-w-0 flex-wrap items-center gap-2" data-ssoo-filter-actions>{actions}</div> : null}</>;
  const className = 'flex w-full min-w-0 flex-wrap items-end gap-3';
  return onSubmit
    ? <form className={className} aria-label={label} onSubmit={onSubmit} data-ssoo-workspace-filters>{content}</form>
    : <div className={className} role="group" aria-label={label} data-ssoo-workspace-filters>{content}</div>;
}

/** Fixed readable field widths, bounded by the available lane. No page-level flex stretching. */
export function SsooWorkspaceFilterField({ label, children, size = 'standard', htmlFor, group = false }: {
  label: ReactNode;
  children: ReactNode;
  size?: 'standard' | 'wide';
  htmlFor?: string;
  group?: boolean;
}) {
  const labelId = useId();
  const controls = Children.map(children, child => {
    if (group || !isValidElement<{ 'aria-label'?: string; 'aria-labelledby'?: string }>(child)
      || !([Input, NativeSelect, Textarea] as readonly unknown[]).includes(child.type)
      || child.props['aria-label'] || child.props['aria-labelledby']) return child;
    return cloneElement(child, { 'aria-labelledby': labelId });
  });
  if (group) return <div role="group" aria-labelledby={labelId} className="flex max-w-full min-w-0 flex-col gap-1 text-sm" style={{ width: SSOO_FILTER_FIELD_WIDTHS[size] }} data-ssoo-filter-field>
    <span id={labelId}>{label}</span>{children}
  </div>;
  return <label htmlFor={htmlFor} className="flex max-w-full min-w-0 flex-col gap-1 text-sm" style={{ width: SSOO_FILTER_FIELD_WIDTHS[size] }} data-ssoo-filter-field>
    <span id={labelId}>{label}</span>{controls}
  </label>;
}
