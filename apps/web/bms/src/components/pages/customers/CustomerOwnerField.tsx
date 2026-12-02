'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { BmsOwnerLookupItem } from '@ssoo/types/bms';
import { createSharedHttpError } from '@ssoo/web-auth';
import { SsooErrorNotice, SsooSearchInput, SsooWorkspaceDialogContent, SsooWorkspaceDisclosure, SsooWorkspacePicker } from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogHeader, DialogTitle, Input } from '@ssoo/web-ui';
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
  const [retry, setRetry] = useState(0);
  const [pendingId, setPendingId] = useState('');
  const [read, setRead] = useState<CandidateRead>({ key: '', items: [], error: null, ready: false });
  const contextKey = JSON.stringify([userId, scopeKey, lookupHref]);
  const requestKey = JSON.stringify([contextKey, accessToken, search, retry]);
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
    setRead({ key: requestKey, items: [], error: null, ready: false });
    void fetch(`${lookupHref}?limit=50&search=${encodeURIComponent(search)}`, {
      headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal: controller.signal,
    }).then(async response => {
      const payload = await response.json().catch(() => null) as { success?: boolean; data?: BmsOwnerLookupItem[] } | null;
      if (!response.ok || !payload?.success || !Array.isArray(payload.data)) throw createSharedHttpError(response, payload, '담당자 후보를 조회하지 못했습니다.');
      if (!controller.signal.aborted) setRead({ key: requestKey, items: payload.data, error: null, ready: true });
    }).catch((cause: unknown) => {
      if (!controller.signal.aborted) setRead({ key: requestKey, items: [], error: cause, ready: false });
    });
    return () => controller.abort();
  }, [accessToken, contextBlocked, lookupHref, open, requestKey, search]);

  const apply = () => {
    const current = latest.current;
    if (current.applyBlocked || current.openedScope !== current.contextKey) return;
    const selected = current.items.find(item => item.userId === pendingId);
    if (!selected) return;
    current.onChange({ ownerUserId: selected.userId, ownerName: getOwnerLookupDisplayName(selected) });
    setOpen(false);
  };

  return <div className="min-w-0 space-y-2">
    <label htmlFor={`${id}-name`} className="text-xs font-medium text-muted-foreground">담당자 <span aria-hidden="true">*</span></label>
    <div className="flex min-w-0 flex-wrap items-center gap-2">
      <Input id={`${id}-name`} required aria-required="true" maxLength={100} value={value.ownerName} disabled={disabled}
        className="min-w-0 flex-1" onChange={event => { if (!disabled) onChange({ ...value, ownerName: event.target.value }); }} />
      <Button ref={trigger} type="button" variant="outline" disabled={disabled || !lookupHref} onClick={() => {
        if (disabled || !lookupHref) return;
        setOpenedScope(contextKey); setPendingId(value.ownerUserId); setSearch(''); setRetry(count => count + 1); setOpen(true);
      }}>{label} 선택</Button>
    </div>
    <SsooWorkspaceDisclosure summary="담당자 연결 정보" open={false}>
      <label htmlFor={`${id}-user`} className="text-xs font-medium text-muted-foreground">담당자 ID</label>
      <Input id={`${id}-user`} value={value.ownerUserId} disabled={disabled}
        onChange={event => { if (!disabled) onChange({ ...value, ownerUserId: event.target.value }); }} />
      <p className="text-sm text-muted-foreground">사용자를 연결하지 않고 담당자 이름만 저장할 수 있습니다.</p>
      <Button type="button" variant="outline" disabled={disabled || !value.ownerUserId} onClick={() => {
        if (!disabled) onChange({ ...value, ownerUserId: '' });
      }}>사용자 연결 해제</Button>
    </SsooWorkspaceDisclosure>
    <Dialog open={open} onOpenChange={setOpen}>
      <SsooWorkspaceDialogContent size="form" returnFocus={() => trigger.current}>
        <DialogHeader><DialogTitle>{label} 선택</DialogTitle><DialogDescription>이름·계정·이메일·소속으로 검색해 담당자를 선택하세요.</DialogDescription></DialogHeader>
        <SsooSearchInput id={`${id}-search`} name="customer-owner-query" ariaLabel={`${label} 검색`} intent="entity-lookup"
          value={search} disabled={contextBlocked} onChange={event => setSearch(event.target.value)} />
        {contextBlocked ? <SsooErrorNotice error="현재 대상이나 변경 권한을 다시 확인해야 합니다. 선택창을 닫고 원래 화면에서 조회해 주세요." /> : null}
        <SsooWorkspacePicker label={`${label} 후보`} items={items} itemKey={item => item.userId}
          selectedKey={pendingId} onSelect={item => { if (!latest.current.applyBlocked) setPendingId(item.userId); }}
          loading={loading} error={error} disabled={applyBlocked}
          errorActions={[{ label: '담당자 다시 조회', onClick: () => setRetry(count => count + 1) }]}
          empty={{ message: '검색 조건에 맞는 담당자가 없습니다.', description: '이름·계정·이메일·소속 조건을 바꿔 조회해 주세요.' }}
          describe={item => ({ title: getOwnerLookupDisplayName(item), detail: [item.primaryOrganizationName || item.departmentCode, item.loginId ? `@${item.loginId}` : '', item.email].filter(Boolean).join(' · '), selectLabel: `${formatOwnerLookupLabel(item)} 선택` })} />
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOpen(false)}>취소</Button><Button type="button" disabled={applyBlocked || !items.some(item => item.userId === pendingId)} onClick={apply}>선택 확인</Button></div>
      </SsooWorkspaceDialogContent>
    </Dialog>
  </div>;
}
