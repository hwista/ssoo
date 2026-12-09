'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { SsooEntityPickerField, SsooErrorNotice, type SsooEntityPickerFieldProps } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { pmsMasterApi } from '@/lib/api/endpoints/master';
import { customersApi } from '@/lib/api/endpoints/customers';
import { formatCustomerLookupCaption } from '@/lib/project-display';
import type { PmsEntityOption } from './PmsEntityPicker';

type MasterKind = 'customers' | 'sites' | 'catalogs' | 'instances';
interface Props {
  kind: MasterKind;
  label: string;
  scopeKey: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  excludeId?: string | null;
  span?: SsooEntityPickerFieldProps<PmsEntityOption>['span'];
}
const STALE_TIME = 5 * 60 * 1000;

async function readPage(kind: MasterKind, page: number, pageSize: number, search: string, signal: AbortSignal) {
  const params = { page, pageSize, search: search || undefined };
  const masterParams = { ...params, includeInactive: true };
  const response = kind === 'customers' ? await customersApi.list(params, signal)
    : kind === 'sites' ? await pmsMasterApi.sites(masterParams, signal)
      : kind === 'catalogs' ? await pmsMasterApi.systemCatalogs(masterParams, signal)
        : await pmsMasterApi.systemInstances(masterParams, signal);
  if (!response.success || !response.data) throw new Error(response.message || '선택 목록을 불러오지 못했습니다.');
  return { ...response.data, items: response.data.items.map(row => {
    if ('customerName' in row && 'id' in row) return { value: row.id, label: row.customerName, caption: formatCustomerLookupCaption(row) };
    if ('siteName' in row && 'siteCode' in row) return { value: row.siteId, label: row.siteName, caption: row.siteCode, disabled: !row.isActive };
    if ('catalogName' in row && 'catalogCode' in row) return { value: row.systemCatalogId, label: row.catalogName, caption: row.catalogCode, disabled: !row.isActive };
    if ('instanceName' in row) return { value: row.systemInstanceId, label: row.instanceName, caption: row.instanceCode, disabled: !row.isActive };
    throw new Error('선택 항목을 확인하지 못했습니다.');
  }) as PmsEntityOption[] };
}

async function resolveSelection(kind: MasterKind, id: string, signal: AbortSignal): Promise<PmsEntityOption | null> {
  if (kind === 'customers') {
    const response = await customersApi.getById(id, signal);
    if (!response.success || !response.data || response.data.id !== id) throw new Error(response.message || '현재 선택을 확인하지 못했습니다.');
    return { value: id, label: response.data.customerName, caption: formatCustomerLookupCaption(response.data) };
  }
  let total: number | undefined;
  for (let page = 1; ; page += 1) {
    signal.throwIfAborted();
    const result = await readPage(kind, page, 100, '', signal);
    if (total !== undefined && total !== result.total) throw new Error('조회 중 목록이 변경되었습니다. 다시 조회해 주세요.');
    total = result.total;
    const item = result.items.find(row => row.value === id);
    if (item) return item;
    if (page >= result.totalPages) return null;
  }
}

export function PmsMasterPicker(props: Props) {
  const userId = useAuthStore(state => state.user?.userId ?? 'anonymous');
  return <MasterPicker key={`${userId}:${props.scopeKey}`} {...props} scopeKey={`${userId}:${props.scopeKey}`} />;
}

function MasterPicker({ kind, label, scopeKey, value, onChange, required, disabled, excludeId, span }: Props) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const resource = kind === 'catalogs' ? 'system-catalogs' : kind === 'instances' ? 'system-instances' : kind;
  const selectedKey = ['pms-master', resource, 'picker-selection', scopeKey, value];
  const resultKey = ['pms-master', resource, 'picker-results', scopeKey, search, page];
  const selected = useQuery({ queryKey: selectedKey, queryFn: ({ signal }) => resolveSelection(kind, value, signal), enabled: Boolean(value), staleTime: STALE_TIME, retry: false });
  const results = useQuery({ queryKey: resultKey, queryFn: ({ signal }) => readPage(kind, page, 20, search, signal), enabled: open && !disabled, staleTime: 0, retry: false });
  const item = selected.data;
  const selection = value ? { key: value, title: item?.label ?? (selected.isFetching ? '현재 선택 확인 중…' : '현재 값 확인 필요'), detail: item?.caption ?? value, status: item?.disabled ? '비활성' : undefined } : null;
  return <SsooEntityPickerField label={label} scopeKey={scopeKey} selection={selection} required={required} disabled={disabled} span={span}
    error={item?.disabled ? '연결 대상이 비활성입니다. 사용 중인 대상으로 변경하거나 해당 기준정보의 전체 목록에서 재활성화한 후 저장하세요.' : undefined}
    hint={selected.isError ? <SsooErrorNotice error={selected.error} actions={[{ label: '현재 선택 다시 확인', onClick: () => selected.refetch(), intent: 'retry' }]} /> : undefined}
    open={open} onOpenChange={next => { if (!next) void queryClient.cancelQueries({ queryKey: resultKey, exact: true }); setOpen(next); if (next) { setQuery(''); setSearch(''); setPage(1); } }}
    query={query} onQueryChange={setQuery} onSearch={next => { const applied = next.trim(); if (applied === search && page === 1) void results.refetch(); else { setSearch(applied); setPage(1); } }}
    onClear={required ? undefined : () => onChange('')}
    onSelect={option => {
      const current = results.data?.items.find(row => row.value === option.value);
      if (disabled || results.isFetching || results.isError || !current || current.disabled || current.value === excludeId) return false;
      queryClient.setQueryData(['pms-master', resource, 'picker-selection', scopeKey, current.value], current);
      onChange(current.value);
    }} picker={{
      columnLabels: { title: label, detail: kind === 'customers' ? '고객 정보' : '코드', status: '상태' },
      items: results.data?.items.filter(option => option.value !== excludeId), itemKey: option => option.value,
      describe: option => ({ title: option.label, detail: option.caption, status: option.disabled ? '비활성' : undefined, disabled: option.disabled || option.value === excludeId, selectLabel: `${option.label} 선택` }),
      loading: results.isFetching, error: results.error,
      errorActions: [{ label: '다시 조회', onClick: () => results.refetch(), intent: 'retry' }],
      empty: { message: '선택할 항목이 없습니다.', description: '검색 조건을 바꾸어 다시 확인해 주세요.' },
      pagination: { page, pageSize: 20, total: results.data?.total ?? 0, onPageChange: setPage },
    }} />;
}
