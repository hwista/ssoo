"use client";

import { useEffect, useId, useRef, useState } from 'react';
import type { BmsExecutionTeamOptions } from '@ssoo/types/bms';
import { NativeSelect } from '@ssoo/web-ui';
import { SsooErrorNotice, SsooField } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

/**
 * Execution team of a new opportunity or stand-alone contract (BMS 조직 범위 1단계, 2026-12-11).
 * The choices follow the chosen division: a team member picks one of their own teams (required, a single team is
 * preselected); division-wide writers pick any BMS organization of the division or leave it empty. Changing the division
 * reloads the choices and keeps the current team only when it is still offered.
 */
export function ExecutionTeamField({ divisionId, value, onChange, readOnly = false }: {
  divisionId: string; value: string; onChange: (value: string) => void; readOnly?: boolean;
}) {
  const fieldId = useId();
  const accessToken = useAuthStore(state => state.accessToken);
  const [retry, setRetry] = useState(0);
  const requestKey = JSON.stringify([accessToken, divisionId, retry]);
  const currentKey = useRef(requestKey);
  currentKey.current = requestKey;
  const [result, setResult] = useState<{ key: string; options: BmsExecutionTeamOptions | null; error: unknown } | null>(null);
  const current = result?.key === requestKey ? result : null;
  const options = current?.options ?? null;
  const loading = Boolean(divisionId) && !current;
  useEffect(() => {
    if (!accessToken || !divisionId) return;
    const controller = new AbortController();
    void fetch(`/api/bms/execution-teams?divisionId=${encodeURIComponent(divisionId)}`, { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok || !payload?.success) throw new Error(payload?.error?.message ?? payload?.message ?? '실행 팀 후보를 조회할 수 없습니다.');
        return payload.data as BmsExecutionTeamOptions;
      })
      .then(data => { if (!controller.signal.aborted && currentKey.current === requestKey) setResult({ key: requestKey, options: data, error: null }); })
      .catch(cause => { if (!controller.signal.aborted && currentKey.current === requestKey) setResult({ key: requestKey, options: null, error: cause }); });
    return () => controller.abort();
  }, [accessToken, divisionId, requestKey]);
  const items = options?.items ?? [];
  const valid = items.some(item => item.id === value);
  const fallback = options?.required && items.length === 1 ? items[0].id : '';
  useEffect(() => {
    if (readOnly || !options) return;
    if (value && !valid) onChange(fallback);
    else if (!value && fallback) onChange(fallback);
  }, [readOnly, options, value, valid, fallback, onChange]);
  const error = current?.error ?? null;
  const hint = <>
    {!divisionId ? '사업부를 먼저 정해 주세요.' : options?.required ? '본인 팀 중에서 정합니다. 팀원은 실행 팀의 자료를 다룹니다.' : '이 자료를 수행하는 팀입니다. 비워 두면 사업부 작성자만 다룹니다.'}
    {options?.required && !items.length ? <span className="block text-destructive">이 사업부에 등록할 수 있는 본인 팀이 없습니다.</span> : null}
    {error ? <SsooErrorNotice as="span" compact error={error} actions={[{ label: '다시 시도', onClick: () => setRetry(count => count + 1) }]} /> : null}
  </>;
  return <SsooField group label={<label htmlFor={fieldId}>실행 팀{options?.required ? ' *' : ''}</label>} hint={hint}>
    <NativeSelect id={fieldId} value={valid ? value : ''} required={options?.required} disabled={readOnly || !divisionId || loading || Boolean(error) || !items.length}
      onChange={event => onChange(event.target.value)}>
      <option value="">{loading ? '실행 팀 확인 중…' : options?.required ? '실행 팀 선택' : '지정 안 함'}</option>
      {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </NativeSelect>
  </SsooField>;
}
