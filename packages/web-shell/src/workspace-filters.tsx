'use client';

import { Children, Fragment, cloneElement, isValidElement, useId, type FormEventHandler, type ReactNode } from 'react';
import { Button, Input, NativeSelect, Textarea } from '@ssoo/web-ui';

export const SSOO_FILTER_FIELD_WIDTHS = { standard: '12rem', wide: '20rem' } as const;

function FilterActions({ children }: { children: ReactNode }) {
  return <div className="min-w-0 [@container_ssoo-filters_(min-width:25rem)]:grid [@container_ssoo-filters_(min-width:25rem)]:grid-rows-subgrid [@container_ssoo-filters_(min-width:25rem)]:gap-1" data-ssoo-filter-actions>
    <span aria-hidden="true" className="hidden [@container_ssoo-filters_(min-width:25rem)]:block" />
    <div className="flex min-w-0 flex-wrap items-start gap-2 self-start">{children}</div>
  </div>;
}

function composeFilterChildren(children: ReactNode): ReactNode {
  return Children.map(children, child => {
    if (!isValidElement<{ children?: ReactNode }>(child)) return child;
    if (child.type === Fragment) return cloneElement(child, {}, composeFilterChildren(child.props.children));
    return child.type === Button ? <FilterActions>{child}</FilterActions> : child;
  });
}

/** Shared filter geometry; values, query timing and reset semantics stay with the owner. */
export function SsooWorkspaceFilters({ children, actions, onSubmit, action, label = '검색 조건' }: {
  children: ReactNode;
  actions?: ReactNode;
  onSubmit?: FormEventHandler<HTMLFormElement>;
  action?: string;
  label?: string;
}) {
  const content = <div className="grid min-w-0 grid-cols-1 items-end gap-3 [&>*]:row-span-2 [&>[data-ssoo-filter-actions]]:row-span-1 [&>[data-ssoo-filter-field]]:!w-auto [&>[data-ssoo-filter-field]]:grid [&>[data-ssoo-filter-field]]:grid-rows-subgrid [@container_ssoo-filters_(min-width:25rem)]:[grid-template-columns:repeat(auto-fit,12rem)] [@container_ssoo-filters_(min-width:25rem)]:[&>[data-ssoo-filter-size=wide]]:col-span-2 [@container_ssoo-filters_(min-width:25rem)]:[&>[data-ssoo-filter-actions]]:row-span-2">
    {composeFilterChildren(children)}
    {actions ? <FilterActions>{actions}</FilterActions> : null}
  </div>;
  const className = 'w-full min-w-0 [container-type:inline-size] [container-name:ssoo-filters]';
  return onSubmit
    ? <form className={className} action={action} aria-label={label} onSubmit={onSubmit} data-ssoo-workspace-filters>{content}</form>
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
  if (group) return <div role="group" aria-labelledby={labelId} className="flex max-w-full min-w-0 flex-col gap-1 text-sm" style={{ width: SSOO_FILTER_FIELD_WIDTHS[size] }} data-ssoo-filter-field data-ssoo-filter-size={size}>
    <span id={labelId} className="min-h-5">{label}</span><span className="block min-w-0">{children}</span>
  </div>;
  return <label htmlFor={htmlFor} className="flex max-w-full min-w-0 flex-col gap-1 text-sm" style={{ width: SSOO_FILTER_FIELD_WIDTHS[size] }} data-ssoo-filter-field data-ssoo-filter-size={size}>
    <span id={labelId} className="min-h-5">{label}</span><span className="block min-w-0">{controls}</span>
  </label>;
}
