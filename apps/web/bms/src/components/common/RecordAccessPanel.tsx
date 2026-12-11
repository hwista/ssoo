'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BmsExecutionTeamOptions, BmsOwnerLookupItem, BmsParticipantOrganizationOption, BmsRecordAccessEntry, BmsRecordAccessLevel,
  BmsRecordAccessList, BmsRecordAccessTargetType,
} from '@ssoo/types/bms';
import { Button, NativeSelect } from '@ssoo/web-ui';
import { SsooEntityPickerField, SsooErrorNotice, SsooField, SsooFormGrid, useSsooWorkspaceConfirm } from '@ssoo/web-shell';
import { formatOwnerLookupLabel, getOwnerLookupDisplayName } from '@/lib/bmsOwnerLookup';
import { useAuthStore } from '@/stores/auth.store';

const KIND_LABEL: Record<BmsRecordAccessEntry['kind'], string> = { execution_team: '실행 팀', participant_org: '참여 조직', assigned_user: '할당 직원' };
const LEVEL_LABEL: Record<BmsRecordAccessLevel, string> = { read: '조회', write: '수정' };
const date = (value: string) => new Date(value).toLocaleDateString('ko-KR');

async function call<T>(token: string, path: string, init?: { method: 'PUT' | 'POST' | 'DELETE'; body?: unknown }): Promise<T> {
  const response = await fetch(`/api/bms/${path}`, {
    method: init?.method ?? 'GET', cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(init?.body !== undefined ? { 'Content-Type': 'application/json' } : {}) },
    ...(init?.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success !== true) throw new Error(payload?.error?.message || payload?.message || '공유 대상을 처리하지 못했습니다. 다시 시도해 주세요.');
  return payload.data as T;
}

/**
 * Who sees one opportunity group or contract beyond its division (BMS 조직 범위 1단계): the execution team, participant
 * organizations (only their AM sees the record) and assigned users, each at 조회 or 수정. People with division-wide write
 * scope on the owning division change it; everyone else who sees the record reads the list.
 */
export function RecordAccessPanel({ targetType, targetKey }: { targetType: BmsRecordAccessTargetType; targetKey: string }) {
  const token = useAuthStore(state => state.accessToken);
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const scope = JSON.stringify([token, targetType, targetKey]);
  const currentScope = useRef(scope);
  currentScope.current = scope;
  const path = `record-access/${targetType}/${encodeURIComponent(targetKey)}`;
  const [data, setData] = useState<{ scope: string; value: BmsRecordAccessList } | null>(null);
  const [error, setError] = useState<{ scope: string; error: unknown } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const list = data?.scope === scope ? data.value : null;
  const loadError = error?.scope === scope ? error.error : null;

  const load = useCallback(async () => {
    if (!token) return;
    const owner = scope;
    setError(null);
    try {
      const value = await call<BmsRecordAccessList>(token, path);
      if (currentScope.current === owner) setData({ scope: owner, value });
    } catch (cause) {
      if (currentScope.current === owner) setError({ scope: owner, error: cause });
    }
  }, [token, path, scope]);
  useEffect(() => { setNotice(''); void load(); }, [load]);

  const run = async (action: () => Promise<BmsRecordAccessList>, done: string) => {
    const owner = scope;
    setBusy(true); setNotice(''); setError(null);
    try {
      const value = await action();
      if (currentScope.current === owner) { setData({ scope: owner, value }); setNotice(done); }
      return true;
    } catch (cause) {
      if (currentScope.current === owner) setError({ scope: owner, error: cause });
      return false;
    } finally { setBusy(false); }
  };

  const executionTeam = list?.entries.find(entry => entry.kind === 'execution_team') ?? null;
  const shares = list?.entries.filter(entry => entry.kind !== 'execution_team') ?? [];
  const inheritedFromOpportunity = Boolean(list?.sourceOpportunityGroupCode);
  const canManage = Boolean(list?.canManage) && !busy;

  const remove = async (entry: BmsRecordAccessEntry) => {
    if (!token || !await confirm({
      title: '공유 해제', confirmLabel: '해제',
      description: `${KIND_LABEL[entry.kind]} ${entry.orgName ?? entry.userName ?? ''}의 ${LEVEL_LABEL[entry.accessLevel]} 공유를 해제합니다. 해제하면 공유로 보던 사람은 바로 볼 수 없습니다. 해제 이력은 남습니다.`,
    })) return;
    await run(() => call(token, `${path}/shares/${encodeURIComponent(entry.id)}`, { method: 'DELETE' }), '공유를 해제했습니다.');
  };

  return <section aria-label="자료 공유" className="min-w-0 rounded-xl border border-ssoo-border bg-ssoo-bg-card p-4">
    <div className="flex items-center justify-between gap-2">
      <h2 className="text-sm font-semibold">자료 공유</h2>
      <Button size="sm" variant="outline" disabled={busy} onClick={() => { setNotice(''); void load(); }}>공유 새로고침</Button>
    </div>
    <p className="mt-2 text-sm text-ssoo-text-muted">소유 사업부의 작성 범위가 있는 사람 외에, 실행 팀 구성원과 아래 공유 대상이 이 자료를 봅니다. 참여 조직은 그 조직의 AM만 봅니다.</p>
    {loadError ? <SsooErrorNotice as="p" compact className="mt-3" error={loadError} actions={[{ label: '공유 다시 조회', onClick: () => void load() }]} /> : null}
    {notice ? <p role="status" className="mt-3 text-sm text-ssoo-success">{notice}</p> : null}
    {!list && !loadError ? <p role="status" className="mt-3 text-sm text-ssoo-text-muted">공유 대상을 확인하는 중입니다.</p> : null}
    {list ? <>
      <dl className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
        <dt className="text-ssoo-text-muted">실행 팀</dt>
        <dd className="min-w-0 break-words">{executionTeam ? `${executionTeam.orgName ?? `조직 #${executionTeam.orgId}`} · ${date(executionTeam.assignedAt)}부터` : '지정 안 함'}{inheritedFromOpportunity ? ' · 원천 영업기회에서 정합니다' : ''}</dd>
      </dl>
      {list.canManage && !inheritedFromOpportunity && list.ownerOrganizationId
        ? <ExecutionTeamEditor token={token} divisionId={list.ownerOrganizationId} current={executionTeam?.orgId ?? ''} disabled={!canManage}
          onSave={orgId => run(() => call(token!, `${path}/execution-team`, { method: 'PUT', body: { orgId: orgId || null } }), '실행 팀을 바꿨습니다.')} />
        : null}
      <h3 className="mt-4 text-sm font-medium">공유 대상</h3>
      {shares.length === 0 ? <p className="mt-2 text-sm text-ssoo-text-muted">공유한 참여 조직이나 할당 직원이 없습니다.</p> : null}
      <ul className="mt-2 space-y-2">{shares.map(entry => <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ssoo-border p-3 text-sm">
        <span className="min-w-0 break-words">
          <span className="font-medium">{entry.orgName ?? entry.userName ?? (entry.orgId ? `조직 #${entry.orgId}` : `사용자 #${entry.userId}`)}</span>
          <span className="ml-2 text-ssoo-text-muted">{KIND_LABEL[entry.kind]} · {LEVEL_LABEL[entry.accessLevel]} · {date(entry.assignedAt)}부터{entry.inherited ? ' · 원천 영업기회의 공유' : ''}</span>
        </span>
        {list.canManage && !entry.inherited ? <Button size="sm" variant="outline" disabled={!canManage} aria-label={`${entry.orgName ?? entry.userName ?? ''} 공유 해제`} onClick={() => void remove(entry)}>해제</Button> : null}
      </li>)}</ul>
      {list.canManage ? <ShareEditor token={token} scopeKey={scope} disabled={!canManage}
        onAdd={request => run(() => call(token!, `${path}/shares`, { method: 'POST', body: request }), '공유 대상을 추가했습니다.')} /> : null}
    </> : null}
    {dialog}
  </section>;
}

function ExecutionTeamEditor({ token, divisionId, current, disabled, onSave }: {
  token: string | null; divisionId: string; current: string; disabled: boolean; onSave: (orgId: string) => Promise<boolean>;
}) {
  const [options, setOptions] = useState<{ key: string; value: BmsExecutionTeamOptions | null; error: unknown } | null>(null);
  const key = JSON.stringify([token, divisionId]);
  const [choice, setChoice] = useState(current);
  useEffect(() => setChoice(current), [current]);
  useEffect(() => {
    if (!token) return;
    let active = true;
    call<BmsExecutionTeamOptions>(token, `execution-teams?divisionId=${encodeURIComponent(divisionId)}`)
      .then(value => { if (active) setOptions({ key, value, error: null }); })
      .catch(error => { if (active) setOptions({ key, value: null, error }); });
    return () => { active = false; };
  }, [token, divisionId, key]);
  const loaded = options?.key === key ? options : null;
  const items = loaded?.value?.items ?? [];
  return <div className="mt-3"><SsooFormGrid><SsooField label="실행 팀 변경" group
    hint={loaded?.error ? <SsooErrorNotice as="span" compact error={loaded.error} /> : '같은 사업부의 BMS 조직 중에서 고릅니다. 바꾸면 이전 실행 팀 구성원은 이 자료를 볼 수 없습니다.'}
    actions={<Button type="button" size="sm" variant="outline" disabled={disabled || !loaded?.value || choice === current} onClick={() => void onSave(choice)}>실행 팀 저장</Button>}>
    {control => <NativeSelect {...control} value={choice} disabled={disabled || !loaded?.value} onChange={event => setChoice(event.target.value)}>
      <option value="">{loaded ? '지정 안 함' : '실행 팀 후보 확인 중…'}</option>
      {current && !items.some(item => item.id === current) ? <option value={current}>현재 실행 팀 · 후보 밖</option> : null}
      {items.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </NativeSelect>}
  </SsooField></SsooFormGrid></div>;
}

function ShareEditor({ token, scopeKey, disabled, onAdd }: {
  token: string | null; scopeKey: string; disabled: boolean;
  onAdd: (request: { kind: 'participant_org' | 'assigned_user'; orgId?: string; userId?: string; accessLevel: BmsRecordAccessLevel }) => Promise<boolean>;
}) {
  const [kind, setKind] = useState<'participant_org' | 'assigned_user'>('participant_org');
  const [level, setLevel] = useState<BmsRecordAccessLevel>('read');
  const [target, setTarget] = useState<{ key: string; title: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [organizations, setOrganizations] = useState<{ items: BmsParticipantOrganizationOption[] | null; error: unknown } | null>(null);
  const [users, setUsers] = useState<{ query: string; items: BmsOwnerLookupItem[] | null; error: unknown; loading: boolean } | null>(null);
  useEffect(() => { setTarget(null); setSearch(''); setQuery(''); }, [kind, scopeKey]);
  useEffect(() => {
    if (!open || kind !== 'participant_org' || !token || organizations?.items) return;
    let active = true;
    call<BmsParticipantOrganizationOption[]>(token, 'record-access/participant-organizations')
      .then(items => { if (active) setOrganizations({ items, error: null }); })
      .catch(error => { if (active) setOrganizations({ items: null, error }); });
    return () => { active = false; };
  }, [open, kind, token, organizations?.items]);
  useEffect(() => {
    if (!open || kind !== 'assigned_user' || !token) return;
    let active = true;
    setUsers({ query, items: null, error: null, loading: true });
    const params = new URLSearchParams({ limit: '50', ...(query ? { search: query } : {}) });
    call<BmsOwnerLookupItem[]>(token, `record-access/user-candidates?${params}`)
      .then(items => { if (active) setUsers({ query, items, error: null, loading: false }); })
      .catch(error => { if (active) setUsers({ query, items: null, error, loading: false }); });
    return () => { active = false; };
  }, [open, kind, token, query]);
  const lowered = query.toLocaleLowerCase();
  const organizationItems = (organizations?.items ?? []).filter(item => `${item.name} ${item.parentName ?? ''}`.toLocaleLowerCase().includes(lowered));
  const submit = async () => {
    if (!target) return;
    const added = await onAdd({ kind, accessLevel: level, ...(kind === 'participant_org' ? { orgId: target.key } : { userId: target.key }) });
    if (added) setTarget(null);
  };
  const common = {
    query: search, onQueryChange: setSearch, onSearch: setQuery, scopeKey: `${scopeKey}:${kind}`, open, onOpenChange: setOpen,
    selection: target, onClear: () => setTarget(null), disabled, required: true, allowClearWhenRequired: true, emptyText: '대상을 고르세요',
  };
  return <div className="mt-4 border-t border-ssoo-border pt-3">
    <h3 className="text-sm font-medium">공유 추가</h3>
    <div className="mt-2"><SsooFormGrid>
      <SsooField label="공유 대상 종류">{control => <NativeSelect {...control} value={kind} disabled={disabled} onChange={event => setKind(event.target.value as typeof kind)}>
        <option value="participant_org">참여 조직 (그 조직의 AM이 봄)</option>
        <option value="assigned_user">할당 직원</option>
      </NativeSelect>}</SsooField>
      <SsooField label="접근 수준" hint="수정은 이 자료의 수정·확정 같은 작업을 허용합니다.">{control => <NativeSelect {...control} value={level} disabled={disabled} onChange={event => setLevel(event.target.value as BmsRecordAccessLevel)}>
        <option value="read">조회</option>
        <option value="write">수정</option>
      </NativeSelect>}</SsooField>
      {kind === 'participant_org'
        ? <SsooEntityPickerField<BmsParticipantOrganizationOption> {...common} label="참여 조직" placeholder="조직 이름 또는 상위 조직"
          onSelect={item => setTarget({ key: item.id, title: item.parentName ? `${item.name} (${item.parentName})` : item.name })}
          picker={{
            items: organizationItems, itemKey: item => item.id, loading: open && !organizations, error: organizations?.error ?? undefined,
            columnLabels: { title: '조직', detail: '상위 조직', status: '유형' },
            describe: item => ({ title: item.name, detail: item.parentName ?? '최상위', status: item.orgType, selectLabel: `${item.name} 선택` }),
            empty: { message: '검색 조건에 맞는 조직이 없습니다.' },
          }} />
        : <SsooEntityPickerField<BmsOwnerLookupItem> {...common} label="할당 직원" placeholder="이름, 계정, 이메일, 소속"
          onSelect={item => setTarget({ key: item.userId, title: formatOwnerLookupLabel(item) })}
          picker={{
            items: users?.items ?? [], itemKey: item => item.userId, loading: users?.loading, error: users?.error ?? undefined,
            columnLabels: { title: '직원', detail: '소속·계정·이메일' },
            describe: item => ({ title: getOwnerLookupDisplayName(item), detail: [item.primaryOrganizationName || item.departmentCode, item.loginId ? `@${item.loginId}` : '', item.email].filter(Boolean).join(' · '), selectLabel: `${formatOwnerLookupLabel(item)} 선택` }),
            empty: { message: '검색 결과가 없습니다.' },
            footer: <p className="text-sm text-muted-foreground">한 번에 최대 50명까지 조회합니다. 할당 직원도 BMS 이용 승인이 있어야 자료를 봅니다.</p>,
          }} />}
    </SsooFormGrid></div>
    <Button className="mt-3" size="sm" disabled={disabled || !target} onClick={() => void submit()}>공유 추가</Button>
  </div>;
}
