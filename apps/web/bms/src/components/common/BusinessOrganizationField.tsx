"use client";

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Input, NativeSelect } from '@ssoo/web-ui';
import { SsooErrorNotice, SsooField, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

export interface BmsBusinessOrganizationOptionsSnapshot {
  authorizationKey: string | null;
  status: 'loading' | 'ready' | 'unavailable';
  items: Array<{ id: string; name: string }>;
}

export function isBmsDivisionFormReady(form: HTMLFormElement): boolean {
  const field = form.elements.namedItem('ownerOrganizationId');
  return field instanceof HTMLInputElement && !field.disabled && Boolean(field.value);
}

export function BusinessOrganizationFilter({ value = '', onOptionsChange }: {
  value?: string;
  onOptionsChange?: (snapshot: BmsBusinessOrganizationOptionsSnapshot) => void;
}) {
  const [selection, setSelection] = useState(value);
  useEffect(() => setSelection(value), [value]);
  return <BusinessOrganizationField name="ownerOrganizationId" purpose="filter" autoSelect={false} value={selection} onChange={setSelection} onOptionsChange={onOptionsChange} />;
}

/** New records and filters use the account's division; existing records retain their owner. */
export function BusinessOrganizationField({ value, onChange, readOnly = false, autoSelect = true, name, purpose = 'record', onOptionsChange }: {
  value: string; onChange: (value: string) => void; readOnly?: boolean; autoSelect?: boolean; name?: string; purpose?: 'record' | 'filter';
  onOptionsChange?: (snapshot: BmsBusinessOrganizationOptionsSnapshot) => void;
}) {
  const fieldId = useId();
  const accessToken = useAuthStore(state => state.accessToken);
  const bindDefault = purpose === 'filter' || autoSelect;
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify([accessToken, retry, bindDefault]);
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
    void fetch(bindDefault ? '/api/bms/business-division' : '/api/bms/business-organizations', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok || !payload?.success) throw new Error(payload?.error?.message ?? payload?.message ?? '사업부를 조회할 수 없습니다.');
        if (!Array.isArray(payload.data) || (bindDefault && payload.data.length !== 1)) throw new Error('로그인 계정의 기본 사업부를 확인할 수 없습니다. 소속과 BMS 이용 승인을 확인해 주세요.');
        publish('ready', payload.data);
      })
      .catch(cause => publish('unavailable', [], cause));
    return () => controller.abort();
  }, [accessToken, requestKey, bindDefault]);
  const defaultDivision = organizations[0]?.id ?? '';
  const selection = bindDefault ? defaultDivision : value;
  useEffect(() => {
    if (bindDefault && !readOnly && defaultDivision && value !== defaultDivision) onChange(defaultDivision);
  }, [bindDefault, defaultDivision, value, readOnly, onChange]);
  const control = <NativeSelect id={fieldId} value={selection} disabled aria-readonly="true">
        <option value="">{loading ? '사업부 확인 중…' : !bindDefault ? '기존 자료 · 사업부 미지정' : '사업부 확인 필요'}</option>
        {selection && !organizations.some(org => org.id === selection) ? <option value={selection}>사업부 #{selection}</option> : null}
        {organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
      </NativeSelect>;
  const help = <>{bindDefault ? '로그인 계정의 소속 사업부입니다.' : '이 자료의 사업부는 변경할 수 없습니다.'}{error ? <SsooErrorNotice as="span" compact error={error} actions={[{ label: '다시 시도', onClick: () => {
      optionsListener.current?.({ authorizationKey: accessToken, status: 'loading', items: [] });
      setRetry(count => count + 1);
    } }]} /> : null}</>;
  return <>
    {purpose === 'filter'
      ? <SsooWorkspaceFilterField group label={<label htmlFor={fieldId}>사업부</label>}>{control}<span className="text-xs text-muted-foreground">{help}</span></SsooWorkspaceFilterField>
      : <SsooField group label={<label htmlFor={fieldId}>사업부</label>} hint={help}>{control}</SsooField>}
    {name ? <Input type="hidden" name={name} value={selection} disabled={readOnly || loading || Boolean(error) || !selection} /> : null}
  </>;
}
