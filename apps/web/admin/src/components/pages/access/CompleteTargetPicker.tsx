'use client';
import { SsooFormRegion } from '@ssoo/web-shell';

import { useMemo, useState, type Ref } from 'react';
import { SsooEntityPickerField, SsooErrorNotice } from '@ssoo/web-shell';

export interface CompleteTargetOption {
  id: string;
  title: string;
  detail?: string;
  status?: string;
  searchText?: string;
  disabled?: boolean;
}

/** Admin complete-list lookup. The caller owns eligibility and the selected ID. */
export function CompleteTargetPicker(props: {
  label: string;
  scopeKey: string;
  value: string;
  options: readonly CompleteTargetOption[];
  fallback?: string;
  onChange: (id: string) => void;
  disabled?: boolean;
  required?: boolean;
  validationError?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  loading: boolean;
  error: unknown;
  onRetry: () => unknown;
}) {
  return <CompleteTargetPickerBody key={props.scopeKey} {...props} />;
}

function CompleteTargetPickerBody({ label, scopeKey, value, options, fallback, onChange, disabled, required, validationError, triggerRef, loading, error, onRetry }: Parameters<typeof CompleteTargetPicker>[0]) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [request, setRequest] = useState({ query: '', page: 1 });
  const selected = options.find(item => item.id === value);
  const matches = useMemo(() => {
    const text = request.query.trim().toLocaleLowerCase();
    return options.filter(item => (item.searchText ?? `${item.title} ${item.detail ?? ''}`).toLocaleLowerCase().includes(text));
  }, [options, request.query]);
  const page = Math.min(request.page, Math.max(1, Math.ceil(matches.length / 20)));
  const selection = value ? { key: value, title: selected?.title ?? fallback ?? `선택한 대상 #${value}`, detail: selected?.detail, status: selected?.status ?? (!selected ? '현재 목록에서 확인되지 않은 대상' : undefined) } : null;
  const choose = (item: CompleteTargetOption) => {
    const current = options.find(option => option.id === item.id);
    if (disabled || loading || error || !current || current.disabled) return false;
    onChange(current.id);
  };
  return <>
    <SsooEntityPickerField label={label} scopeKey={scopeKey} open={open} onOpenChange={setOpen}
      selection={selection} onSelect={choose} disabled={disabled} required={required} triggerRef={triggerRef}
      query={query} onQueryChange={setQuery} onSearch={text => setRequest({ query: text.trim(), page: 1 })}
      onClear={required ? undefined : () => onChange('')}
      error={validationError}
      picker={{ columnLabels: { title: label, detail: label === '사용자' ? '이메일' : label === '조직' ? '상위 조직' : '대상 정보', status: '활성 상태' }, items: matches.slice((page - 1) * 20, page * 20), itemKey: item => item.id,
        describe: item => ({ title: item.title, detail: item.detail, status: item.status, disabled: item.disabled, selectLabel: `${item.title} 선택` }),
        loading, error, errorActions: [{ label: '다시 시도', onClick: () => { void onRetry(); } }],
        empty: { message: '검색 결과가 없습니다.' },
        pagination: { page, pageSize: 20, total: matches.length, disabled: loading || !!error, onPageChange: next => setRequest(current => ({ ...current, page: next })) } }} />
    {error && !open ? <SsooFormRegion><SsooErrorNotice error={error} actions={[{ label: '다시 시도', onClick: () => { void onRetry(); } }]} /></SsooFormRegion> : null}

  </>;
}
