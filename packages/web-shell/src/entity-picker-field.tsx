'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { Button, Dialog, DialogDescription, DialogTitle, DialogTrigger, Input } from '@ssoo/web-ui';
import { SsooField, type SsooFieldControlProps } from './settings-fields';
import type { SsooFieldSpan } from './form-grid';
import { SsooSearchInput } from './search-input';
import { SsooWorkspaceFilters, SsooWorkspaceFilterField } from './workspace-filters';
import { SsooWorkspaceDialogBody, SsooWorkspaceDialogContent, SsooWorkspaceDialogFooter, SsooWorkspaceDialogHeader } from './workspace-dialog';
import { SsooWorkspacePicker, type SsooWorkspacePickerProps } from './workspace-picker';
import { SsooErrorNotice } from './error-recovery';

export interface SsooEntitySearchProps {
  label: string;
  query: string;
  onQueryChange: (query: string) => void;
  onSearch: (query: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/** Explicit lookup submission; query timing, paging and cancellation belong to the owner. */
export function SsooEntitySearch({ label, query, onQueryChange, onSearch, disabled, placeholder }: SsooEntitySearchProps) {
  const id = useId();
  return <SsooWorkspaceFilters label={`${label} 검색 조건`} actions={<>
    <Button type="button" disabled={disabled} onClick={() => onSearch(query)}>검색</Button>
    <Button type="button" variant="outline" disabled={disabled} onClick={() => { onQueryChange(''); onSearch(''); }}>지우기</Button>
  </>}>
    <SsooWorkspaceFilterField label={`${label} 검색`} htmlFor={id} size="wide">
      <SsooSearchInput id={id} name={id} ariaLabel={`${label} 검색`} intent="entity-lookup"
        value={query} disabled={disabled} placeholder={placeholder ?? '이름 또는 코드 검색'}
        onChange={event => onQueryChange(event.target.value)}
        onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          event.stopPropagation();
          if (!disabled) onSearch(query);
        }} />
    </SsooWorkspaceFilterField>
  </SsooWorkspaceFilters>;
}

export type SsooEntityPickerSelection = {
  key: string;
  detail?: ReactNode;
  status?: ReactNode;
} & ({ title: string; displayValue?: string } | { title: ReactNode; displayValue: string });

export type SsooEntityPickerResults<T> = Pick<SsooWorkspacePickerProps<T>,
  'items' | 'itemKey' | 'describe' | 'columns' | 'columnLabels' | 'loading' | 'loadingMessage' | 'error' | 'errorActions' | 'empty' | 'pagination' | 'footer'>;

export interface SsooEntityPickerFieldProps<T> extends SsooEntitySearchProps {
  /** Stable actor/program/field identity supplied by the owning program. */
  scopeKey: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selection: SsooEntityPickerSelection | null;
  onSelect: (item: T) => void | boolean | Promise<void | boolean>;
  onClear?: () => void | boolean | Promise<void | boolean>;
  /** Required presentation and clearing policy. Business/native form validation stays with the owner. */
  required?: boolean;
  /** Preserve a required field's existing clear-to-empty draft action; submission validation stays with its owner. */
  allowClearWhenRequired?: boolean;
  /** Use the shared two-row filter geometry when placed directly inside WorkspaceFilters. */
  layout?: 'field' | 'filter';
  /** Owner-defined empty meaning, for example an unfiltered scope rather than an absent relation. */
  emptyText?: string;
  hint?: ReactNode;
  error?: ReactNode;
  description?: ReactNode;
  span?: SsooFieldSpan;
  /** Preserve an existing automation identity on the actual field trigger. */
  triggerTestId?: string;
  /** Let the form owner focus the first invalid choice without a hidden native proxy. */
  triggerRef?: Ref<HTMLButtonElement>;
  picker: SsooEntityPickerResults<T>;
}

/** Domain-neutral field and nested picker. The owner supplies bounded results and exact selection eligibility. */
export function SsooEntityPickerField<T>({
  label, query, onQueryChange, onSearch, disabled = false, placeholder,
  scopeKey, open, onOpenChange, selection, onSelect, onClear, required, allowClearWhenRequired = false,
  layout = 'field', emptyText = '선택 안 함', hint, error, description, triggerTestId, triggerRef, picker, span,
}: SsooEntityPickerFieldProps<T>) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const bindTrigger = useCallback((element: HTMLButtonElement | null) => {
    trigger.current = element;
    if (typeof triggerRef === 'function') {
      const cleanup = triggerRef(element);
      if (typeof cleanup === 'function') return () => { trigger.current = null; cleanup(); };
      return;
    }
    if (triggerRef) triggerRef.current = element;
  }, [triggerRef]);
  const owner = useMemo(() => ({ scopeKey, open, disabled }), [scopeKey, open, disabled]);
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const mounted = useRef(false);
  type Operation = { owner: typeof owner };
  const operationRef = useRef<Operation | null>(null);
  const [operation, setOperation] = useState<Operation | null>(null);
  const [choiceError, setChoiceError] = useState<{ owner: typeof owner; error: unknown } | null>(null);
  const selecting = operation?.owner === owner;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; operationRef.current = null; };
  }, []);
  useEffect(() => { if (disabled && open) onOpenChange(false); }, [disabled, open, onOpenChange]);
  const changeOpen = (next: boolean) => {
    if (operationRef.current?.owner === currentOwner.current) return;
    if (!next || !disabled) onOpenChange(next);
  };
  const acceptChoice = async (action: () => void | boolean | Promise<void | boolean>) => {
    if (!open || disabled || operationRef.current?.owner === owner) return;
    const nextOperation = { owner };
    operationRef.current = nextOperation;
    setOperation(nextOperation);
    setChoiceError(null);
    const owns = () => mounted.current && currentOwner.current === owner && operationRef.current === nextOperation;
    try {
      const accepted = await action();
      if (owns() && accepted !== false) onOpenChange(false);
    } catch (failure) {
      if (owns()) setChoiceError({ owner, error: failure });
    } finally {
      if (operationRef.current === nextOperation) {
        operationRef.current = null;
        if (mounted.current) setOperation(null);
      }
    }
  };
  const select = (item: T) => {
    if (disabled || picker.loading || picker.error || picker.describe(item).disabled) return;
    void acceptChoice(() => onSelect(item));
  };
  const displayValue = selection ? selection.displayValue ?? (typeof selection.title === 'string' ? selection.title : '') : emptyText;
  const renderTrigger = (control: SsooFieldControlProps) => <DialogTrigger asChild><Button ref={bindTrigger} type="button" variant="outline"
    data-testid={triggerTestId} aria-label={`${label} ${selection ? '선택 변경' : '선택'}`}
    aria-describedby={control['aria-describedby']} aria-invalid={control['aria-invalid']}
    aria-haspopup="dialog" aria-controls={id} disabled={disabled}>
    {selection ? '변경' : '찾기'}
  </Button></DialogTrigger>;
  const renderValue = (control: SsooFieldControlProps) => <Input {...control} readOnly value={displayValue} title={displayValue} />;
  const filterControl: SsooFieldControlProps = {
    id: `${id}-control`, 'aria-labelledby': `${id}-filter-label`,
    'aria-describedby': error || hint ? `${id}-filter-message` : undefined,
    'aria-invalid': error ? true : undefined, 'aria-required': required, required,
  };
  return <Dialog open={open && !disabled} onOpenChange={changeOpen}>
    {layout === 'filter' ? <SsooWorkspaceFilterField group label={<span id={`${id}-filter-label`}>{label}{required ? <span className="ml-1 text-xs text-muted-foreground">(필수)</span> : null}</span>}>
      <span className="flex min-w-0 items-start gap-2"><span className="min-w-0 flex-1">{renderValue(filterControl)}</span><span className="shrink-0">{renderTrigger(filterControl)}</span></span>
      {error || hint ? <span id={`${id}-filter-message`} className="block text-xs text-muted-foreground">{error ? <SsooErrorNotice as="span" compact message={error} /> : hint}</span> : null}
    </SsooWorkspaceFilterField> : <SsooField label={label} required={required} hint={hint} error={error} group span={span} actions={renderTrigger}>
      {renderValue}
    </SsooField>}
    <SsooWorkspaceDialogContent id={id} size="workspace" returnFocus={() => trigger.current}
      descriptionMode={description ? 'automatic' : 'none'}>
      <SsooWorkspaceDialogHeader>
        <DialogTitle>{label} 선택</DialogTitle>
        {description ? <DialogDescription>{description}</DialogDescription> : null}
      </SsooWorkspaceDialogHeader>
      <SsooWorkspaceDialogBody layout="picker">
        <fieldset className="min-w-0" disabled={selecting}>
          <legend className="sr-only">{label} 선택 조건과 후보</legend>
          <SsooWorkspacePicker {...picker} label={label} selectedKey={selection?.key} selectionSummary={selection ?? undefined}
            showSelection onSelect={select} disabled={disabled || selecting || Boolean(picker.loading || picker.error)}
            filters={<SsooEntitySearch label={label} query={query} onQueryChange={onQueryChange} onSearch={onSearch} disabled={disabled || selecting} placeholder={placeholder} />} />
        </fieldset>
      </SsooWorkspaceDialogBody>
      <SsooWorkspaceDialogFooter feedback={<>
        {selecting ? <p role="status">선택을 확인하고 있습니다.</p> : null}
        {choiceError?.owner === owner ? <SsooErrorNotice error={choiceError.error} /> : error ? <SsooErrorNotice message={error} /> : null}
      </>} leading={onClear && (!required || allowClearWhenRequired) && selection ? <Button type="button" variant="outline" disabled={disabled || selecting}
        onClick={() => { void acceptChoice(onClear); }}>선택 해제</Button> : null}>
        <Button type="button" variant="outline" disabled={selecting} onClick={() => changeOpen(false)}>취소</Button>
      </SsooWorkspaceDialogFooter>
    </SsooWorkspaceDialogContent>
  </Dialog>;
}
