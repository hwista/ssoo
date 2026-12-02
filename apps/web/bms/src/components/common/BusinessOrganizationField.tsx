"use client";

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { NativeSelect } from '@ssoo/web-ui';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

export interface BmsBusinessOrganizationOptionsSnapshot {
  authorizationKey: string | null;
  status: 'loading' | 'ready' | 'unavailable';
  items: Array<{ id: string; name: string }>;
}

export function BusinessOrganizationFilter({ value = '', onOptionsChange }: {
  value?: string;
  onOptionsChange?: (snapshot: BmsBusinessOrganizationOptionsSnapshot) => void;
}) {
  const [selection, setSelection] = useState(value);
  useEffect(() => setSelection(value), [value]);
  return <BusinessOrganizationField name="ownerOrganizationId" purpose="filter" autoSelect={false} value={selection} onChange={setSelection} onOptionsChange={onOptionsChange} />;
}

/** BMS writes select an approved organization separately from the responsible person. */
export function BusinessOrganizationField({ value, onChange, readOnly = false, autoSelect = true, name, purpose = 'record', onOptionsChange }: {
  value: string; onChange: (value: string) => void; readOnly?: boolean; autoSelect?: boolean; name?: string; purpose?: 'record' | 'filter';
  onOptionsChange?: (snapshot: BmsBusinessOrganizationOptionsSnapshot) => void;
}) {
  const fieldId = useId();
  const accessToken = useAuthStore(state => state.accessToken);
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify([accessToken, retry]);
  const currentKey = useRef(requestKey);
  currentKey.current = requestKey;
  const optionsListener = useRef(onOptionsChange);
  optionsListener.current = onOptionsChange;
  const [result, setResult] = useState<{ key: string; items: Array<{ id: string; name: string }>; error: unknown; loading: boolean } | null>(null);
  const current = result?.key === requestKey ? result : null;
  const organizations = useMemo(() => current?.items ?? [], [current]);
  const error = current?.error ?? null;
  const loading = current?.loading ?? true;
  useEffect(() => {
    const controller = new AbortController();
    const publish = (status: BmsBusinessOrganizationOptionsSnapshot['status'], items: Array<{ id: string; name: string }> = [], cause: unknown = null) => {
      if (controller.signal.aborted || currentKey.current !== requestKey) return;
      setResult({ key: requestKey, items, error: cause, loading: status === 'loading' });
      optionsListener.current?.({ authorizationKey: accessToken, status, items });
    };
    publish('loading');
    if (!accessToken) return () => controller.abort();
    void fetch('/api/bms/business-organizations', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok || !payload?.success) throw new Error(payload?.error?.message ?? payload?.message ?? '업무 조직을 조회할 수 없습니다.');
        publish('ready', payload.data);
      })
      .catch(cause => publish('unavailable', [], cause));
    return () => controller.abort();
  }, [accessToken, requestKey]);
  useEffect(() => {
    if (autoSelect && !readOnly && !value && organizations.length === 1) onChange(organizations[0].id);
  }, [organizations, value, readOnly, autoSelect, onChange]);
  return <div className="mb-4 min-w-0 space-y-2">
    <label htmlFor={fieldId} className="block text-sm">업무 조직</label>
      <NativeSelect id={fieldId} name={name} value={value} disabled={readOnly || loading || Boolean(error)} onChange={event => onChange(event.target.value)} required={!readOnly && purpose === 'record'}>
        <option value="">{readOnly ? '기존 자료 · 조직 미지정' : loading ? '조직 확인 중…' : '업무 조직 선택'}</option>
        {value && !organizations.some(org => org.id === value) ? <option value={value}>조직 #{value}</option> : null}
        {organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
      </NativeSelect>
    <p className="text-xs text-muted-foreground">{purpose === 'filter' ? '선택한 조직을 기준으로 조회합니다. 새 계획과 보고 저장에는 업무 조직이 필요합니다.' : '담당자 변경과 관계없이 이 조직의 업무 자료로 유지됩니다.'}</p>
    {error ? <SsooErrorNotice error={error} actions={[{ label: '다시 시도', onClick: () => {
      optionsListener.current?.({ authorizationKey: accessToken, status: 'loading', items: [] });
      setRetry(count => count + 1);
    } }]} /> : null}
    {!loading && !error && !readOnly && organizations.length === 0 ? <p className="text-sm text-muted-foreground">온보딩에서 조직 소속과 BMS 이용 승인을 먼저 받아 주세요.</p> : null}
  </div>;
}
