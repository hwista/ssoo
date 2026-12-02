'use client';

import { useId, useState } from 'react';
import { NativeSelect } from '@ssoo/web-ui';
import { SsooSearchInput } from './search-input';

/** Filters an owner-supplied complete option set. Selection remains visible when the query changes. */
export function SsooSearchableSelect({ label, value, onChange, options, emptyLabel = '선택', disabled, required }: {
  label: string; value: string; onChange: (value: string) => void;
  options: readonly { value: string; label: string; disabled?: boolean }[];
  emptyLabel?: string; disabled?: boolean; required?: boolean;
}) {
  const id = useId();
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLocaleLowerCase();
  const matched = options.filter(option => option.label.toLocaleLowerCase().includes(normalized));
  const selected = options.find(option => option.value === value);
  const visible = selected && !matched.includes(selected) ? [selected, ...matched] : matched;
  return <span className="grid min-w-0 gap-1">
    <SsooSearchInput id={`${id}-query`} name={`${id}-query`} ariaLabel={`${label} 검색`} intent="entity-lookup" value={query} onChange={event => setQuery(event.target.value)} disabled={disabled} placeholder={`${label} 이름 검색`} />
    <NativeSelect aria-label={`${label} 선택`} value={value} onChange={event => onChange(event.target.value)} disabled={disabled} required={required}>
      <option value="">{emptyLabel}</option>
      {visible.map(option => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
    </NativeSelect>
    {normalized ? <span className="text-caption text-muted-foreground" role="status">검색 {matched.length}건{selected && !matched.includes(selected) ? ' · 현재 선택 유지' : ''}</span> : null}
  </span>;
}
