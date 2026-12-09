'use client';
import { SsooField, SsooFormRegion } from '@ssoo/web-shell';

import { useEffect, useId, useRef, useState } from 'react';
import type { BmsOwnerLookupItem } from '@ssoo/types/bms';
import { createSharedHttpError } from '@ssoo/web-auth';
import { SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogHeader, SsooErrorNotice, SsooEntitySearch, SsooWorkspaceDialogContent, SsooWorkspaceDisclosure, SsooWorkspacePicker } from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogTitle, Input } from '@ssoo/web-ui';
import { formatOwnerLookupLabel, getOwnerLookupDisplayName } from '@/lib/bmsOwnerLookup';
import { useAuthStore } from '@/stores/auth.store';

type OwnerValue = { ownerName: string; ownerUserId: string };
type CandidateRead = { key: string; items: BmsOwnerLookupItem[]; error: unknown; ready: boolean };

/** Customer and activity drafts retain ownership of the selected name and user link. */
export function CustomerOwnerField({ label, scopeKey, lookupHref, value, disabled, onChange }: {
  label: string;
  scopeKey: string;
  lookupHref: string | null;
  value: OwnerValue;
  disabled: boolean;
  onChange: (value: OwnerValue) => void;
}) {
  const id = useId();
  const accessToken = useAuthStore(state => state.accessToken);
  const userId = useAuthStore(state => state.user?.userId);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [openedScope, setOpenedScope] = useState('');
  const [search, setSearch] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const lookupPending = useRef(false);
  const [retry, setRetry] = useState(0);
  const [pendingId, setPendingId] = useState('');
  const [read, setRead] = useState<CandidateRead>({ key: '', items: [], error: null, ready: false });
  const contextKey = JSON.stringify([userId, scopeKey, lookupHref]);
  const requestKey = JSON.stringify([contextKey, accessToken, submittedSearch, retry]);
  const contextBlocked = disabled || !lookupHref || !accessToken || openedScope !== contextKey;
  const currentRead = read.key === requestKey;
  const items = currentRead ? read.items : [];
  const error = currentRead ? read.error : null;
  const loading = open && !contextBlocked && (!currentRead || !read.ready && !read.error);
  const applyBlocked = contextBlocked || !currentRead || !read.ready || Boolean(error);
  const latest = useRef({ contextKey, openedScope, applyBlocked, items, onChange });
  latest.current = { contextKey, openedScope, applyBlocked, items, onChange };

  useEffect(() => {
    if (!open || contextBlocked || !lookupHref || !accessToken) return;
    const controller = new AbortController();
    lookupPending.current = true;
    setRead({ key: requestKey, items: [], error: null, ready: false });
    void fetch(`${lookupHref}?limit=50&search=${encodeURIComponent(submittedSearch)}`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      const payload = await response.json().catch(() => null) as { success?: boolean; data?: BmsOwnerLookupItem[] } | null;
      if (!response.ok || !payload?.success || !Array.isArray(payload.data)) throw createSharedHttpError(response, payload, '담당자 후보를 조회하지 못했습니다.');
      if (!controller.signal.aborted) setRead({ key: requestKey, items: payload.data, error: null, ready: true });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setRead({ key: requestKey, items: [], error: cause, ready: false });
    }).finally(() => {
      if (!controller.signal.aborted) lookupPending.current = false;
    });
    return () => { controller.abort(); lookupPending.current = false; };
  }, [accessToken, contextBlocked, lookupHref, open, requestKey, submittedSearch]);

  const searchOwners = (query: string) => {
    if (!open || contextBlocked || loading || lookupPending.current) return;
    lookupPending.current = true;
    setSubmittedSearch(query.trim());
    setRetry(count => count + 1);
  };

  const apply = () => {
    const current = latest.current;
    if (current.applyBlocked || current.openedScope !== current.contextKey) return;
    const selected = current.items.find(item => item.userId === pendingId);
    if (!selected) return;
    current.onChange({ ownerUserId: selected.userId, ownerName: getOwnerLookupDisplayName(selected) });
    setOpen(false);
  };

  return <>
    <SsooField label={<label htmlFor={`${id}-name`}>담당자</label>} required group>
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Input id={`${id}-name`} required aria-required="true" maxLength={100} value={value.ownerName} disabled={disabled}
        className="min-w-0 flex-1" onChange={event => { if (!disabled) onChange({ ...value, ownerName: event.target.value }); }} />
      <Button ref={trigger} type="button" variant="outline" disabled={disabled || !lookupHref} onClick={() => {
        if (disabled || !lookupHref) return;
        setOpenedScope(contextKey); setPendingId(value.ownerUserId); setSearch(''); setSubmittedSearch(''); setRetry(count => count + 1); setOpen(true);
      }}>{label} 선택</Button>
    </div>
    </SsooField>
    <SsooFormRegion><SsooWorkspaceDisclosure summary="담당자 연결 정보" layout="inline" open={false}>
      <label htmlFor={`${id}-user`} className="text-xs font-medium text-muted-foreground">담당자 ID</label>
      <Input id={`${id}-user`} value={value.ownerUserId} disabled={disabled}
        onChange={event => { if (!disabled) onChange({ ...value, ownerUserId: event.target.value }); }} />
      <p className="text-sm text-muted-foreground">사용자를 연결하지 않고 담당자 이름만 저장할 수 있습니다.</p>
      <Button type="button" variant="outline" disabled={disabled || !value.ownerUserId} onClick={() => {
        if (!disabled) onChange({ ...value, ownerUserId: '' });
      }}>사용자 연결 해제</Button>
    </SsooWorkspaceDisclosure></SsooFormRegion>
    <Dialog open={open} onOpenChange={setOpen}>
      <SsooWorkspaceDialogContent size="detail" returnFocus={() => trigger.current}>
        <SsooWorkspaceDialogHeader><DialogTitle>{label} 선택</DialogTitle><DialogDescription>이름·계정·이메일·소속으로 검색해 담당자를 선택하세요.</DialogDescription></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody layout="picker">
        <SsooWorkspacePicker columnLabels={{ title: '담당자', detail: '소속·계정·이메일', status: '상태' }} label={`${label} 후보`} items={items} itemKey={item => item.userId}
          filters={<SsooEntitySearch label={label} query={search} onQueryChange={setSearch} onSearch={searchOwners} disabled={contextBlocked || loading} placeholder="이름, 계정, 이메일, 소속" />}
          footer={<div className="space-y-1 text-sm text-muted-foreground"><p>한 번에 최대 50명까지 조회합니다.</p>{currentRead && read.ready && !error ? <><p>조회 조건: {submittedSearch || '검색어 없음'}</p>{items.length === 50 ? <p>조건에 맞는 다른 담당자가 있을 수 있습니다. 계정이나 이메일로 범위를 좁혀 검색하세요.</p> : null}</> : null}</div>}
          showSelection selectionSummary={pendingId === value.ownerUserId ? { title: value.ownerName || '담당자' } : undefined}
          selectedKey={pendingId} onSelect={item => { if (!latest.current.applyBlocked) setPendingId(item.userId); }}
          loading={loading} error={error} disabled={applyBlocked}
          errorActions={[{ label: '담당자 다시 조회', onClick: () => searchOwners(submittedSearch) }]}
          empty={{ message: '검색 조건에 맞는 담당자가 없습니다.', description: '이름·계정·이메일·소속 조건을 바꿔 조회해 주세요.' }}
          describe={item => ({ title: getOwnerLookupDisplayName(item), detail: [item.primaryOrganizationName || item.departmentCode, item.loginId ? `@${item.loginId}` : '', item.email].filter(Boolean).join(' · '), selectLabel: `${formatOwnerLookupLabel(item)} 선택` })} />
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={contextBlocked ? <SsooErrorNotice error="현재 대상이나 변경 권한을 다시 확인해야 합니다. 선택창을 닫고 원래 화면에서 조회해 주세요." /> : null}><Button type="button" variant="outline" onClick={() => setOpen(false)}>취소</Button><Button type="button" disabled={applyBlocked || !items.some(item => item.userId === pendingId)} onClick={apply}>선택 확인</Button></SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog>
  </>;
}
