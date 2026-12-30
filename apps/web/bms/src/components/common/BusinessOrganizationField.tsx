"use client";

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useBusinessDivision, useDivisionOptions } from '@/hooks/queries/useOrganizations';
import type { DivisionOption } from '@/lib/api/endpoints/organizations';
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
  const division = useBusinessDivision(pending);
  // 확인에 실패하거나 사업부가 하나로 정해지지 않으면 기본값 없이(서버 범위) 진행한다.
  const done = division.isSuccess || (division.isError && !division.isFetching);
  const current = useMemo(() => (done
    ? { divisionId: division.isSuccess && division.data.length === 1 ? division.data[0].id : null }
    : null), [done, division.isSuccess, division.data]);
  const bindRef = useRef(bind);
  bindRef.current = bind;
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
  const optionsListener = useRef(onOptionsChange);
  optionsListener.current = onOptionsChange;
  const mine = useBusinessDivision(Boolean(accessToken) && bindDefault);
  const readable = useDivisionOptions(Boolean(accessToken));
  // 다시 시도 중(오류 뒤 다시 조회)은 이전처럼 확인 중으로 본다.
  const waiting = (query: typeof mine) => query.isPending || (query.isError && query.isFetching);
  const loadingNow = !accessToken || (bindDefault && waiting(mine)) || waiting(readable);
  const current = useMemo((): { items: DivisionOption[]; defaultId: string; error: unknown; status: BmsBusinessOrganizationOptionsSnapshot['status'] } => {
    if (loadingNow) return { items: [], defaultId: '', error: null, status: 'loading' };
    const cause = (bindDefault ? mine.error : null) ?? readable.error;
    if (cause || !readable.data || (bindDefault && !mine.data)) return { items: [], defaultId: '', error: cause, status: 'unavailable' };
    if (!bindDefault) return { items: readable.data, defaultId: '', error: null, status: 'ready' };
    const mineItems = mine.data ?? [];
    let defaultId = mineItems.length === 1 ? mineItems[0].id : '';
    const items = purpose === 'record' ? readable.data.filter(option => option.canWrite || option.id === defaultId) : [...readable.data];
    if (defaultId && !items.some(option => option.id === defaultId)) items.unshift(mineItems[0]);
    if (!defaultId && items.length === 1) defaultId = items[0].id;
    if (!items.length) {
      return { items: [], defaultId: '', status: 'unavailable', error: new Error(purpose === 'record'
        ? '자료를 등록할 수 있는 사업부가 없습니다. 소속·직책과 BMS 이용 승인을 확인해 주세요.'
        : '로그인 계정의 기본 사업부를 확인할 수 없습니다. 소속과 BMS 이용 승인을 확인해 주세요.') };
    }
    return { items, defaultId, error: null, status: 'ready' };
  }, [loadingNow, bindDefault, purpose, mine.data, mine.error, readable.data, readable.error]);
  const organizations = current.items;
  const error = current.error;
  const loading = current.status === 'loading';
  // 화면은 스냅샷의 authorizationKey를 현재 토큰과 비교한다. 토큰이 갱신되면 같은 결과를 새 토큰으로 다시 알린다.
  useEffect(() => {
    optionsListener.current?.({ authorizationKey: accessToken, status: current.status, items: current.items.map(({ id, name: label }) => ({ id, name: label })) });
  }, [accessToken, current]);
  const defaultDivision = current.defaultId;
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
      if (bindDefault) void mine.refetch();
      void readable.refetch();
    } }]} /> : null}</>;
  return <>
    {purpose === 'filter'
      ? <SsooWorkspaceFilterField group label={<label htmlFor={fieldId}>사업부</label>}>{control}<span className="text-xs text-muted-foreground">{help}</span></SsooWorkspaceFilterField>
      : <SsooField group label={<label htmlFor={fieldId}>사업부</label>} hint={help}>{control}</SsooField>}
    {name ? <Input type="hidden" name={name} value={selection} disabled={readOnly || loading || Boolean(error) || !selection} /> : null}
  </>;
}
