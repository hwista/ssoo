'use client';

import { Children, cloneElement, isValidElement, useId, type ReactNode, type Ref } from 'react';
import { Checkbox, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { SsooErrorNotice } from './error-recovery';
import type { SsooFieldSpan } from './form-grid';

const FIELD_WIDTHS = { short: '12rem', standard: '20rem', wide: '32rem' } as const;

/** Pass these attributes to the actual input/trigger, not its controller or layout wrapper. */
export interface SsooFieldControlProps {
  id: string;
  'aria-labelledby': string;
  'aria-describedby'?: string;
  'aria-required'?: boolean;
  'aria-invalid'?: boolean;
  required?: boolean;
}
type FieldActions = ReactNode | ((controlProps: SsooFieldControlProps) => ReactNode);

/** Field rows use readable control widths instead of stretching to the page edge.
 * Labels, values, validation and submission remain with the owning program. */
export function SsooSettingsFields({ children, size = 'standard' }: {
  children: ReactNode;
  size?: keyof typeof FIELD_WIDTHS;
}) {
  const width = FIELD_WIDTHS[size];
  return <div className="grid min-w-0 items-start gap-3 [&>[data-ssoo-field]]:row-span-3 [&>[data-ssoo-field]]:grid-rows-subgrid [&>[data-ssoo-span=full]]:col-span-full" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(min(100%, ${width}), ${width}))` }} data-ssoo-settings-fields={size}>
    {children}
  </div>;
}

/** Label, control and guidance occupy explicit shared rows; business validation stays with the caller. */
export function SsooField({ label, children, hint, error, required, htmlFor, group = false, actions, span = 1, id }: {
  label: ReactNode; children: ReactNode | ((controlProps: SsooFieldControlProps) => ReactNode); hint?: ReactNode; error?: ReactNode; required?: boolean; htmlFor?: string; group?: boolean; actions?: FieldActions; span?: SsooFieldSpan; id?: string;
}) {
  const labelId = useId();
  const messageId = `${labelId}-message`;
  const renderControl = typeof children === 'function';
  const controlId = htmlFor ?? `${labelId}-control`;
  const fieldRequired = required ?? (!renderControl && Children.toArray(children).some(child =>
    isValidElement<{ required?: boolean }>(child)
    && ([Input, NativeSelect, Textarea] as readonly unknown[]).includes(child.type)
    && child.props.required === true) ? true : undefined);
  const controlProps: SsooFieldControlProps = {
    id: controlId,
    'aria-labelledby': labelId,
    'aria-describedby': error || hint ? messageId : undefined,
    'aria-required': required,
    'aria-invalid': error ? true : undefined,
    required,
  };
  const actionContent = typeof actions === 'function' ? actions(controlProps) : actions;
  const controls = renderControl ? children(controlProps) : Children.map(children, child => {
    if (group || !isValidElement<{ required?: boolean; 'aria-required'?: boolean; 'aria-invalid'?: boolean; 'aria-describedby'?: string; 'aria-labelledby'?: string; 'aria-label'?: string }>(child)
      || !([Input, NativeSelect, Textarea] as readonly unknown[]).includes(child.type)) return child;
    return cloneElement(child, {
      required: required ?? child.props.required,
      'aria-required': required ?? child.props['aria-required'] ?? child.props.required,
      'aria-labelledby': child.props['aria-labelledby'] ?? (child.props['aria-label'] ? undefined : labelId),
      'aria-invalid': error ? true : child.props['aria-invalid'],
      'aria-describedby': [child.props['aria-describedby'], error || hint ? messageId : null].filter(Boolean).join(' ') || undefined,
    });
  });
  const content = <>
    <span id={labelId} className="min-h-5 font-medium">{label}{fieldRequired ? <span className="ml-1 text-xs text-muted-foreground">(필수)</span> : null}</span>
    <span className="block min-w-0">{actionContent ? <span className="flex min-w-0 flex-wrap items-start gap-2"><span className="min-w-0 flex-1 basis-32">{controls}</span><span className="shrink-0">{actionContent}</span></span> : controls}</span>
    <span id={messageId} className="text-xs text-muted-foreground">{error ? <SsooErrorNotice as="span" compact message={error} /> : hint}</span>
  </>;
  return group || actions
    ? <div id={id} role={group ? 'group' : undefined} aria-labelledby={group ? labelId : undefined} className="grid min-w-0 scroll-mt-4 content-start gap-1 text-sm" data-ssoo-field data-ssoo-span={span} style={span === 'full' ? { gridColumn: '1 / -1' } : undefined}>{content}</div>
    : <label id={id} htmlFor={renderControl ? controlId : htmlFor} className="grid min-w-0 scroll-mt-4 content-start gap-1 text-sm" data-ssoo-field data-ssoo-span={span} style={span === 'full' ? { gridColumn: '1 / -1' } : undefined}>{content}</label>;
}

/** A readable, focusable value. Mutation and lookup actions remain owner slots. */
export function SsooReadonlyField({ label, value, emptyText = '없음', hint, error, required, span, id, htmlFor, actions, inputRef }: {
  label: ReactNode;
  value: string | null | undefined;
  emptyText?: string;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  span?: SsooFieldSpan;
  id?: string;
  htmlFor?: string;
  actions?: FieldActions;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return <SsooField label={label} hint={hint} error={error} required={required} span={span} id={id} htmlFor={htmlFor} actions={actions} group>
    {control => <Input {...control} ref={inputRef} readOnly value={value || emptyText} title={value || emptyText} />}
  </SsooField>;
}

export function SsooToggleField({ label, checked, onChange, disabled, hint }: {
  label: string; checked: boolean; onChange: (checked: boolean) => void; disabled?: boolean; hint?: ReactNode;
}) {
  return <SsooField label={label} hint={hint}><span className="flex h-control-h items-center gap-2 rounded-md border border-input px-3">
    <Checkbox aria-label={label} checked={checked} onCheckedChange={value => onChange(value === true)} disabled={disabled} />
    <span>{checked ? '사용' : '사용 안 함'}</span>
  </span></SsooField>;
}
