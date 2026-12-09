'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { SsooEntityPickerField, type SsooEntityPickerFieldProps } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

export interface PmsEntityOption {
  value: string;
  label: string;
  caption?: string | null;
  disabled?: boolean;
}

export interface PmsEntityPickerProps {
  label: string;
  scopeKey: string;
  value?: string | number | null;
  options: readonly PmsEntityOption[];
  onChange: (value: string) => boolean | void | Promise<boolean | void>;
  required?: boolean;
  clearable?: boolean;
  disabled?: boolean;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  clearValue?: string;
  hint?: ReactNode;
  selectedLabel?: string;
  triggerTestId?: string;
  triggerRef?: SsooEntityPickerFieldProps<PmsEntityOption>['triggerRef'];
  allowClearWhenRequired?: boolean;
  /** Preserve Select change semantics where selecting the same ID must not reset owner drafts. */
  changeOnly?: boolean;
  fieldError?: ReactNode;
  span?: SsooEntityPickerFieldProps<PmsEntityOption>['span'];
}

/** Loaded project collection only. Fetch ownership and eligibility remain at the caller. */
export function PmsEntityPicker(props: PmsEntityPickerProps) {
  const userId = useAuthStore(state => state.user?.userId ?? 'anonymous');
  return <LoadedPicker key={`${userId}:${props.scopeKey}`} {...props} scopeKey={`${userId}:${props.scopeKey}`} />;
}

function LoadedPicker({ label, scopeKey, value, options, onChange, required, clearable = true, disabled, loading, error, onRetry, clearValue = '', hint, selectedLabel, fieldError, triggerTestId, triggerRef, allowClearWhenRequired = false, changeOnly = false, span }: PmsEntityPickerProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);
  const selectedKey = value == null || String(value) === clearValue ? '' : String(value);
  const choices = useMemo(() => options.filter(option => option.value !== clearValue && option.value !== ''), [options, clearValue]);
  const selected = choices.find(option => option.value === selectedKey);
  const filtered = useMemo(() => {
    const search = appliedQuery.trim().toLocaleLowerCase();
    return search ? choices.filter(option => `${option.label} ${option.caption ?? ''} ${option.value}`.toLocaleLowerCase().includes(search)) : choices;
  }, [choices, appliedQuery]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 20)));
  const items = filtered.slice((currentPage - 1) * 20, currentPage * 20);
  const selection = selectedKey ? { key: selectedKey, title: selected?.label ?? selectedLabel ?? '현재 값 확인 필요', detail: selected?.caption ?? selectedKey, status: selected?.disabled ? '현재 선택 불가' : undefined } : null;
  const picker: SsooEntityPickerFieldProps<PmsEntityOption>['picker'] = {
    columnLabels: { title: label, detail: '참조 정보', status: '상태' },
    items, itemKey: option => option.value,
    describe: option => ({ title: option.label, detail: option.caption, disabled: option.disabled, selectLabel: `${option.label} 선택` }),
    loading, error, errorActions: onRetry ? [{ label: '다시 조회', onClick: onRetry, intent: 'retry' }] : undefined,
    empty: { message: '선택할 항목이 없습니다.', description: appliedQuery ? '검색 조건을 바꾸어 다시 확인해 주세요.' : undefined },
    pagination: { page: currentPage, pageSize: 20, total: filtered.length, onPageChange: setPage },
    footer: '현재 조회된 후보 안에서 검색합니다.',
  };
  return <SsooEntityPickerField triggerTestId={triggerTestId} triggerRef={triggerRef} label={label} scopeKey={scopeKey} open={open} onOpenChange={next => { setOpen(next); if (next) { setQuery(''); setAppliedQuery(''); setPage(1); } }}
    query={query} onQueryChange={setQuery} onSearch={next => { setAppliedQuery(next); setPage(1); }}
    selection={selection} required={required} allowClearWhenRequired={allowClearWhenRequired} disabled={disabled} hint={hint} error={fieldError} span={span}
    picker={picker} onSelect={option => {
      const current = choices.find(item => item.value === option.value);
      if (disabled || loading || error || !current || current.disabled) return false;
      if (changeOnly && current.value === selectedKey) return;
      return onChange(current.value);
    }} onClear={(required && !allowClearWhenRequired) || !clearable ? undefined : () => onChange(clearValue)} />;
}
