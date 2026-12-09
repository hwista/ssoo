'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { OnboardingServiceCode } from '@ssoo/types/common';
import { SsooEntityPickerField, SsooErrorNotice } from '@ssoo/web-shell';
import { createSharedAxiosApiClient } from './axios-api-client';
import { getCommonSearchApiBaseUrl } from './search-routing';

type Organization = { id: string; name: string };
interface Props {
  service: OnboardingServiceCode;
  accessToken?: string | null;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Compatibility input; both values use the common entity picker. */
  presentation?: 'inline' | 'picker';
  /** Program/record identity for a popup consumer; never a credential. */
  scopeKey?: string;
}

/** The owner remains an individual; this selects the approved sharing audience. */
export function ServiceOrganizationSelect({ service, accessToken, value, onChange, disabled = false, scopeKey }: Props) {
  const id = useId();
  const owner = useMemo(() => ({ service, accessToken }), [service, accessToken]);
  const current = useRef({ owner, generation: 0 });
  if (current.current.owner !== owner) current.current = { owner, generation: current.current.generation + 1 };
  const [read, setRead] = useState<{ owner: typeof owner; organizations: Organization[]; error: unknown; loading: boolean } | null>(null);
  const [retry, setRetry] = useState(0);
  const owned = read?.owner === owner;
  const organizations = owned ? read.organizations : [];
  const error = owned ? read.error : null;
  const loading = !owned || read.loading;
  const refetch = () => setRetry(count => count + 1);
  useEffect(() => {
    const controller = new AbortController();
    setRead({ owner, organizations: [], error: null, loading: true });
    if (!accessToken) return () => controller.abort();
    const api = createSharedAxiosApiClient({ baseURL: getCommonSearchApiBaseUrl() });
    void api.get<{ success: boolean; data: Organization[] }>(`/onboarding/business-organizations?service=${service}`, {
      headers: { Authorization: `Bearer ${accessToken}` }, signal: controller.signal,
    }).then(result => {
      if (!result.data.success) throw new Error('공개 대상 조직을 조회할 수 없습니다.');
      if (!controller.signal.aborted && current.current.owner === owner) setRead({ owner, organizations: result.data.data, error: null, loading: false });
    }).catch(cause => {
      if (!controller.signal.aborted && current.current.owner === owner) setRead({ owner, organizations: [], error: cause, loading: false });
    });
    return () => controller.abort();
  }, [accessToken, service, owner, retry]);
  const pickerScope = `${scopeKey ?? `${service}:${id}`}:${current.current.generation}`;
  return <OrganizationPicker key={pickerScope} scopeKey={pickerScope} value={value} onChange={onChange}
    disabled={disabled} organizations={organizations} error={error} loading={loading} refetch={refetch} />;
}

/** Local browsing of the complete approved array; no additional domain read or write. */
function OrganizationPicker({ scopeKey, value, onChange, disabled, organizations, error, loading, refetch }: {
  scopeKey: string; value: string; onChange: (value: string) => void; disabled: boolean;
  organizations: Organization[]; error: unknown; loading: boolean; refetch: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [applied, setApplied] = useState('');
  const [page, setPage] = useState(1);
  const selected = organizations.find(org => org.id === value);
  const filtered = useMemo(() => {
    const search = applied.trim().toLocaleLowerCase();
    return search ? organizations.filter(org => `${org.name} ${org.id}`.toLocaleLowerCase().includes(search)) : organizations;
  }, [organizations, applied]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 20)));
  return <SsooEntityPickerField label="공개 대상 조직" scopeKey={scopeKey} open={open}
    onOpenChange={next => { setOpen(next); if (next) { setQuery(''); setApplied(''); setPage(1); } }}
    query={query} onQueryChange={setQuery} onSearch={next => { setApplied(next); setPage(1); }}
    disabled={disabled} selection={value ? { key: value, title: selected?.name ?? `조직 #${value}`, detail: selected ? `조직 ID ${selected.id}` : undefined } : null}
    hint={!open && error ? <SsooErrorNotice error={error} actions={[{ label: '다시 시도', onClick: refetch }]} />
      : !open && !loading && !error && organizations.length === 0 ? '소속과 서비스 이용 승인을 받은 조직이 없습니다.' : undefined}
    onSelect={org => {
      const candidate = organizations.find(item => item.id === org.id);
      if (disabled || loading || error || !candidate) return false;
      onChange(candidate.id);
    }} onClear={loading || error ? undefined : () => { if (!disabled) onChange(''); }}
    picker={{ columnLabels: { title: '조직명', detail: '조직 식별정보' }, items: filtered.slice((currentPage - 1) * 20, currentPage * 20), itemKey: org => org.id,
      describe: org => ({ title: org.name, detail: `조직 ID ${org.id}`, selectLabel: `${org.name} 조직 ${org.id} 선택` }),
      loading, loadingMessage: '조직 확인 중…', error, errorActions: [{ label: '다시 시도', onClick: refetch }],
      empty: { message: organizations.length === 0 ? '소속과 서비스 이용 승인을 받은 조직이 없습니다.' : '검색 결과가 없습니다.' },
      pagination: { page: currentPage, pageSize: 20, total: filtered.length, onPageChange: setPage },
      footer: '현재 조회된 공개 대상 조직 안에서 검색합니다.',
    }} />;
}
