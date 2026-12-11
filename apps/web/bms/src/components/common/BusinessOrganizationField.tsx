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

/**
 * Workspace queries default to the account's division (2026-12-04), the same value the filter shows.
 * While an unscoped query waits for that division it returns true so the caller holds its first load;
 * `bind` then moves the query to the division. Without a resolvable division the unscoped query proceeds
 * as before (server-side scope) and the filter keeps showing its own error and retry.
 */
export function useBmsDivisionQueryDefault({ active, ownerOrganizationId, bind }: {
  active: boolean; ownerOrganizationId?: string; bind: (divisionId: string) => void;
}): boolean {
  const accessToken = useAuthStore(state => state.accessToken);
  const pending = active && Boolean(accessToken) && !ownerOrganizationId;
  const [resolved, setResolved] = useState<{ token: string; divisionId: string | null } | null>(null);
  const current = resolved?.token === accessToken ? resolved : null;
  const bindRef = useRef(bind);
  bindRef.current = bind;
  useEffect(() => {
    if (!pending || !accessToken || current) return;
    const controller = new AbortController();
    void fetch('/api/bms/business-division', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json().catch(() => null);
        return response.ok && payload?.success && Array.isArray(payload.data) && payload.data.length === 1 ? String(payload.data[0].id) : null;
      })
      .catch(() => null)
      .then(divisionId => { if (!controller.signal.aborted) setResolved({ token: accessToken, divisionId }); });
    return () => controller.abort();
  }, [pending, accessToken, current]);
  useEffect(() => {
    if (pending && current?.divisionId) bindRef.current(current.divisionId);
  }, [pending, current]);
  return pending && (!current || Boolean(current.divisionId));
}

export function BusinessOrganizationFilter({ value = '', onOptionsChange }: {
  value?: string;
  onOptionsChange?: (snapshot: BmsBusinessOrganizationOptionsSnapshot) => void;
}) {
  const [selection, setSelection] = useState(value);
  useEffect(() => setSelection(value), [value]);
  return <BusinessOrganizationField name="ownerOrganizationId" purpose="filter" autoSelect={false} value={selection} onChange={setSelection} onOptionsChange={onOptionsChange} />;
}

interface DivisionOption { id: string; name: string; canWrite?: boolean }

async function readDivisionList(url: string, accessToken: string, signal: AbortSignal): Promise<DivisionOption[]> {
  const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal });
  const payload = await response.json();
  if (!response.ok || !payload?.success) throw new Error(payload?.error?.message ?? payload?.message ?? '사업부를 조회할 수 없습니다.');
  if (!Array.isArray(payload.data)) throw new Error('사업부를 조회할 수 없습니다.');
  return payload.data.map((item: DivisionOption) => ({ id: String(item.id), name: String(item.name), canWrite: item.canWrite }));
}

/**
 * New records and filters start at the account's division; existing records retain their owner.
 * People who read several divisions (upper leaders, administrators, 2026-12-11) choose among them: filters offer every
 * readable division, new records the divisions the person may register in (division-wide writers, or their own division).
 */
export function BusinessOrganizationField({ value, onChange, readOnly = false, autoSelect = true, name, purpose = 'record', onOptionsChange }: {
  value: string; onChange: (value: string) => void; readOnly?: boolean; autoSelect?: boolean; name?: string; purpose?: 'record' | 'filter';
  onOptionsChange?: (snapshot: BmsBusinessOrganizationOptionsSnapshot) => void;
}) {
  const fieldId = useId();
  const accessToken = useAuthStore(state => state.accessToken);
  const bindDefault = purpose === 'filter' || autoSelect;
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify([accessToken, retry, bindDefault, purpose]);
  const currentKey = useRef(requestKey);
  currentKey.current = requestKey;
  const optionsListener = useRef(onOptionsChange);
  optionsListener.current = onOptionsChange;
  const [result, setResult] = useState<{ key: string; items: DivisionOption[]; defaultId: string; error: unknown; loading: boolean } | null>(null);
  const current = result?.key === requestKey ? result : null;
  const organizations = useMemo(() => current?.items ?? [], [current]);
  const error = current?.error ?? null;
  const loading = current?.loading ?? true;
  useEffect(() => {
    const controller = new AbortController();
    const publish = (status: BmsBusinessOrganizationOptionsSnapshot['status'], items: DivisionOption[] = [], defaultId = '', cause: unknown = null) => {
      if (controller.signal.aborted || currentKey.current !== requestKey) return;
      setResult({ key: requestKey, items, defaultId, error: cause, loading: status === 'loading' });
      optionsListener.current?.({ authorizationKey: accessToken, status, items: items.map(({ id, name: label }) => ({ id, name: label })) });
    };
    publish('loading');
    if (!accessToken) return () => controller.abort();
    void Promise.all([
      bindDefault ? readDivisionList('/api/bms/business-division', accessToken, controller.signal) : Promise.resolve([]),
      readDivisionList('/api/bms/division-options', accessToken, controller.signal),
    ])
      .then(([mine, readable]) => {
        let defaultId = mine.length === 1 ? mine[0].id : '';
        if (!bindDefault) return publish('ready', readable);
        const items = purpose === 'record' ? readable.filter(option => option.canWrite || option.id === defaultId) : readable;
        if (defaultId && !items.some(option => option.id === defaultId)) items.unshift(mine[0]);
        if (!defaultId && items.length === 1) defaultId = items[0].id;
        if (!items.length) {
          throw new Error(purpose === 'record'
            ? '자료를 등록할 수 있는 사업부가 없습니다. 소속·직책과 BMS 이용 승인을 확인해 주세요.'
            : '로그인 계정의 기본 사업부를 확인할 수 없습니다. 소속과 BMS 이용 승인을 확인해 주세요.');
        }
        publish('ready', items, defaultId);
      })
      .catch(cause => publish('unavailable', [], '', cause));
    return () => controller.abort();
  }, [accessToken, requestKey, bindDefault, purpose]);
  const defaultDivision = current?.defaultId ?? '';
  const choosable = bindDefault && !readOnly && organizations.length > 1;
  const selection = !bindDefault ? value : choosable && organizations.some(org => org.id === value) ? value : defaultDivision;
  useEffect(() => {
    if (bindDefault && !readOnly && !loading && value !== selection) onChange(selection);
  }, [bindDefault, selection, value, readOnly, loading, onChange]);
  const control = <NativeSelect id={fieldId} value={selection} disabled={!choosable} aria-readonly={choosable ? undefined : 'true'} onChange={event => onChange(event.target.value)}>
        <option value="" disabled={choosable}>{loading ? '사업부 확인 중…' : choosable ? '사업부 선택' : !bindDefault ? '기존 자료 · 사업부 미지정' : '사업부 확인 필요'}</option>
        {selection && !organizations.some(org => org.id === selection) ? <option value={selection}>사업부 #{selection}</option> : null}
        {organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
      </NativeSelect>;
  const help = <>{!bindDefault ? '이 자료의 사업부는 변경할 수 없습니다.' : choosable ? (purpose === 'record' ? '자료를 등록할 사업부를 고릅니다.' : '볼 수 있는 사업부 중에서 고릅니다.') : '로그인 계정의 소속 사업부입니다.'}{error ? <SsooErrorNotice as="span" compact error={error} actions={[{ label: '다시 시도', onClick: () => {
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
