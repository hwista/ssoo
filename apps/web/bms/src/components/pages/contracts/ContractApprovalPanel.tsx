'use client';
import { SsooField, SsooFormGrid, SsooWorkspacePicker } from '@ssoo/web-shell';

import { SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogHeader, SsooWorkspaceDialogContent, SsooErrorNotice } from '@ssoo/web-shell';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { Button, Dialog, DialogDescription, DialogTitle, Input, Textarea } from '@ssoo/web-ui';
import type { BmsContractApproval, BmsContractApprovalCandidates, BmsContractApprovalDecision, BmsContractApprovalInbox, BmsContractApprovalSource, BmsContractApprovalWorkspace } from '@ssoo/types/bms';
import { useAuthStore } from '@/stores/auth.store';

const base = '/api/bms/contract-approvals';
const statusLabel = { pending: '승인 대기', approved: '승인', rejected: '반려', withdrawn: '철회' } as const;
const time = (value: string) => new Date(value).toLocaleString('ko-KR');
async function api<T>(token: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${base}/${path}`, {
    method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success !== true) throw new Error(payload?.error?.message || payload?.message || '승인 정보를 처리하지 못했습니다. 다시 시도해 주세요.');
  return payload.data as T;
}

export function ContractApprovalInbox({ sectionId }: { sectionId?: string } = {}) {
  const token = useAuthStore(state => state.accessToken);
  const [data, setData] = useState<BmsContractApprovalInbox | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async (cursor?: string) => {
    if (!token) return;
    setBusy(true); setError('');
    try {
      const next = await api<BmsContractApprovalInbox>(token, `inbox${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
      setData(previous => ({ ...next, items: cursor ? [...(previous?.items ?? []), ...next.items] : next.items }));
    } catch (e) { setError(e instanceof Error ? e.message : '승인 대기 목록을 불러오지 못했습니다.'); }
    finally { setBusy(false); }
  }, [token]);
  useEffect(() => { void load(); }, [load]);
  return <section id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label="내 승인 대기" className="mb-4 min-w-0 rounded-xl border border-ssoo-border bg-ssoo-bg-card p-4">
    <div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold">내 승인 대기</h2><Button size="sm" variant="outline" disabled={busy} onClick={() => void load()}>대기 목록 새로고침</Button></div>
    {error && <SsooErrorNotice as="p" compact className="mt-2" error={error} />}
    {data?.items.length === 0 && <p className="mt-2 text-sm text-ssoo-text-muted">처리할 승인 요청이 없습니다.</p>}
    {!data && !error && <p role="status" className="mt-2 text-sm">승인 대기 목록을 불러오는 중입니다.</p>}
    <ul className="mt-2 space-y-2">{data?.items.map(row => <li key={row.id} className="text-sm break-words"><Link className="text-ssoo-primary underline" href={`/contracts?selected=${encodeURIComponent(row.contractCode)}`}>{row.contractName}</Link><span className="ml-2 text-ssoo-text-muted">{row.requesterName} 요청 · {time(row.requestedAt)}{!row.currentVersion ? ' · 원본 변경 또는 열람 불가' : ''}</span></li>)}</ul>
    {data?.nextCursor && <Button className="mt-3" size="sm" variant="outline" disabled={busy} onClick={() => void load(data.nextCursor!)}>대기 요청 더 보기</Button>}
  </section>;
}

export function ContractApprovalPanel({ contractCode, revision }: { contractCode: string; revision: string }) {
  const token = useAuthStore(state => state.accessToken);
  const fieldId = useId();
  const sequence = useRef(0);
  const requestIdentity = useRef<{ payload: string; key: string } | null>(null);
  const [data, setData] = useState<BmsContractApprovalWorkspace | null>(null);
  const [candidates, setCandidates] = useState<BmsContractApprovalCandidates | null>(null);
  const [approver, setApprover] = useState('');
  const [approverLabel, setApproverLabel] = useState('');
  const [approverOpen, setApproverOpen] = useState(false);
  const approverTrigger = useRef<HTMLButtonElement>(null);
  const [pendingApprover, setPendingApprover] = useState('');
  const [openedApproverScope, setOpenedApproverScope] = useState('');
  const approverScope = JSON.stringify([token, contractCode, revision, data?.source?.versionKey ?? null]);
  const approverScopeChanged = openedApproverScope !== approverScope;
  const currentApprover = candidates?.items.find(person => person.id === approver);
  const approverDisplay = currentApprover ? `${currentApprover.name} (${currentApprover.loginId})`
    : approver ? `${approverLabel || '현재 승인자'} · 후보 확인 필요` : '선택 안 함';
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<BmsContractApprovalSource | null>(null);
  const [reviewedVersion, setReviewedVersion] = useState('');
  const [reviewedRequest, setReviewedRequest] = useState('');
  const [reason, setReason] = useState('');
  const path = `contracts/${encodeURIComponent(contractCode)}`;
  const load = useCallback(async (cursor?: string) => {
    if (!token) return;
    const ticket = ++sequence.current;
    setBusy(true); setError('');
    try {
      const next = await api<BmsContractApprovalWorkspace>(token, `${path}${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`);
      if (ticket !== sequence.current) return;
      setData(previous => ({ ...next, items: cursor ? [...(previous?.items ?? []), ...next.items] : next.items }));
      if (!cursor) {
        setReviewedRequest('');
        setCandidates(null);
        if (next.canRequest) {
          const people = await api<BmsContractApprovalCandidates>(token, `${path}/candidates`);
          if (ticket === sequence.current) setCandidates(people);
        }
      }
    } catch (e) { if (ticket === sequence.current) setError(e instanceof Error ? e.message : '승인 정보를 불러오지 못했습니다.'); }
    finally { if (ticket === sequence.current) setBusy(false); }
  }, [token, path]);
  const invalidateLoad = useCallback(() => { sequence.current++; }, []);
  useEffect(() => { void load(); return invalidateLoad; }, [load, revision, invalidateLoad]);

  const run = async (operation: () => Promise<unknown>, message: string) => {
    setBusy(true); setError(''); setNotice('');
    try {
      await operation();
      setNotice(message); setReason(''); setReviewedRequest('');
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : '처리하지 못했습니다. 새로고침 후 확인해 주세요.'); }
    finally { setBusy(false); }
  };
  const request = () => {
    if (!token || !data?.source || !approver) return;
    const payload = JSON.stringify({ approverId: approver, versionKey: data.source.versionKey });
    if (requestIdentity.current?.payload !== payload) requestIdentity.current = { payload, key: crypto.randomUUID() };
    const requestKey = requestIdentity.current.key;
    void run(async () => {
      await api(token, path, { ...JSON.parse(payload), requestKey });
      requestIdentity.current = null;
    }, '승인을 요청했습니다.');
  };
  const openSnapshot = (row: BmsContractApproval) => {
    if (!token) return;
    setBusy(true); setError('');
    void api<BmsContractApprovalSource>(token, `${row.id}/snapshot`).then(value => {
      setPreview(value); setReviewedRequest(row.id);
    }).catch(e => setError(e instanceof Error ? e.message : '요청 당시 초안을 읽지 못했습니다.')).finally(() => setBusy(false));
  };
  const decide = (row: BmsContractApproval, action: BmsContractApprovalDecision['action']) => {
    if (!token) return;
    void run(() => api(token, `${row.id}/decision`, { action, ...(action === 'reject' ? { reason } : {}) }), action === 'approve' ? '승인했습니다.' : action === 'reject' ? '반려했습니다.' : '요청을 철회했습니다.');
  };
  const pending = data?.pending;
  return <section aria-label="계약 초안 승인" className="min-w-0 rounded-xl border border-ssoo-border bg-ssoo-bg-card p-4">
    <div className="flex items-center justify-between gap-2"><h2 className="font-semibold">계약 초안 승인</h2><Button size="sm" variant="outline" disabled={busy} onClick={() => { setNotice(''); void load(); }}>승인 새로고침</Button></div>
    <p className="mt-2 text-sm text-ssoo-text-muted">저장된 계약 초안을 한 명에게 요청하고, 지정된 승인자가 직접 처리합니다. 아래 승인은 요청 당시 초안에만 적용됩니다.</p>
    {error && <SsooErrorNotice as="p" compact className="mt-3" error={error} />}
    {notice && <p role="status" className="mt-3 text-sm text-ssoo-success">{notice}</p>}
    {busy && <p role="status" className="mt-2 text-sm text-ssoo-text-muted">처리 중입니다.</p>}
    {data?.sourceMessage && <p className="mt-3 text-sm text-ssoo-text-muted">{data.sourceMessage}</p>}
    {pending && <div className="mt-4 rounded-lg border border-ssoo-border p-3 text-sm">
      <p className="font-medium">승인 대기 · {pending.approverName}</p><p className="mt-1 text-ssoo-text-muted">{pending.requesterName} 요청 · {time(pending.requestedAt)}</p>
      {!pending.currentVersion && <SsooErrorNotice as="p" compact className="mt-2 text-ssoo-warning">원본이 변경되었거나 열람할 수 없어 처리할 수 없습니다. 요청자가 철회한 후 원본과 권한을 확인해 다시 요청해 주세요.</SsooErrorNotice>}
      <Button className="mt-3" size="sm" variant="outline" disabled={busy} onClick={() => openSnapshot(pending)}>요청 당시 초안 확인</Button>
      {pending.canDecide && <div className="mt-3 space-y-2">
        <p className="text-ssoo-text-muted">요청 당시 초안을 확인한 후 처리해 주세요.</p>
        <SsooFormGrid><SsooField label="반려 사유" span="full" htmlFor={`${fieldId}-reason`}>
        <Textarea id={`${fieldId}-reason`} value={reason} onChange={event => setReason(event.target.value)} maxLength={2000} disabled={busy} placeholder="반려할 때에는 사유를 입력해 주세요." /></SsooField></SsooFormGrid>
        <div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy || reviewedRequest !== pending.id} onClick={() => decide(pending, 'approve')}>승인</Button><Button size="sm" variant="outline" disabled={busy || reviewedRequest !== pending.id || !reason.trim()} onClick={() => decide(pending, 'reject')}>반려</Button></div>
      </div>}
      {pending.canWithdraw && <Button className="mt-3 ml-2" size="sm" variant="outline" disabled={busy} onClick={() => decide(pending, 'withdraw')}>요청 철회</Button>}
    </div>}
    {data?.canRequest && <div className="mt-4 space-y-3">
      <Button size="sm" variant="outline" disabled={busy || !data.source} onClick={() => { setPreview(data.source); setReviewedVersion(data.source!.versionKey); }}>승인 요청할 초안 확인</Button>
      <SsooFormGrid><SsooField label="승인자" htmlFor={`${fieldId}-approver`} group hint="계약과 해당 초안을 볼 권한이 있는 다른 사용자만 표시됩니다. 대상자가 없으면 원본 문서의 기존 공유 설정을 확인해 주세요."
        actions={<div className="flex flex-wrap gap-2">
          <Button ref={approverTrigger} type="button" variant="outline" disabled={busy} onClick={() => { setOpenedApproverScope(approverScope); setPendingApprover(approver); setApproverOpen(true); }}>승인자 선택</Button>
          <Button type="button" variant="outline" disabled={busy || !approver} onClick={() => { setApprover(''); setApproverLabel(''); }}>승인자 선택 해제</Button>
        </div>}>
        {control => <Input {...control} readOnly value={approverDisplay} title={approverDisplay} />}
      </SsooField></SsooFormGrid>
        <Dialog open={approverOpen} onOpenChange={setApproverOpen}>
          <SsooWorkspaceDialogContent size="detail" returnFocus={() => approverTrigger.current}>
            <SsooWorkspaceDialogHeader><DialogTitle>계약 초안 승인자 선택</DialogTitle><DialogDescription>현재 계약과 초안을 볼 수 있는 사용자를 선택하세요.</DialogDescription></SsooWorkspaceDialogHeader>
            <SsooWorkspaceDialogBody layout="picker">
              <SsooWorkspacePicker
                label="계약 승인자 후보" items={candidates?.items ?? []} itemKey={person => person.id}
                columnLabels={{ title: '승인자', detail: '계정', status: '상태' }}
                selectedKey={pendingApprover} showSelection
                selectionSummary={pendingApprover && pendingApprover === approver ? { title: approverLabel || currentApprover?.name || '현재 승인자', status: !currentApprover ? '후보 확인 필요' : undefined } : undefined}
                onSelect={person => { if (!busy && !approverScopeChanged && !error && candidates?.items.some(item => item.id === person.id)) setPendingApprover(person.id); }}
                loading={busy} error={error || undefined}
                errorActions={[{ label: '승인 새로고침', onClick: () => void load() }]}
                disabled={busy || approverScopeChanged || Boolean(error)}
                describe={person => ({ title: person.name, detail: person.loginId, selectLabel: `${person.name} (${person.loginId}) 선택` })}
                empty={{ message: candidates ? '현재 조회된 승인자 후보가 없습니다.' : '승인자 후보를 확인하지 못했습니다.' }}
                footer={<>
                  {candidates?.nextCursor && <Button size="sm" variant="outline" disabled={busy} onClick={() => { setBusy(true); setError(''); void (async () => {
        const next = await api<BmsContractApprovalCandidates>(token!, `${path}/candidates?cursor=${encodeURIComponent(candidates.nextCursor!)}`);
        setCandidates(previous => ({ ...next, items: [...(previous?.items ?? []), ...next.items] }));
      })().catch(e => setError(e instanceof Error ? e.message : '승인자를 불러오지 못했습니다.')).finally(() => setBusy(false)); }}>승인자 더 보기</Button>}
                </>}
              />
            </SsooWorkspaceDialogBody>
            <SsooWorkspaceDialogFooter feedback={approverScopeChanged ? <SsooErrorNotice error="계약 또는 초안이 바뀌었습니다. 선택을 취소하고 다시 확인해 주세요." /> : null}>
              <Button type="button" variant="outline" onClick={() => setApproverOpen(false)}>취소</Button>
              <Button type="button" disabled={busy || approverScopeChanged || Boolean(error) || !candidates?.items.some(person => person.id === pendingApprover)} onClick={() => {
                if (busy || approverScopeChanged || error) return;
                const person = candidates?.items.find(item => item.id === pendingApprover);
                if (!person) return;
                setApprover(person.id); setApproverLabel(`${person.name} (${person.loginId})`); setApproverOpen(false);
              }}>선택 확인</Button>
            </SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogContent>
        </Dialog>
      <Button size="sm" disabled={busy || !approver || !candidates?.items.some(person => person.id === approver) || reviewedVersion !== data.source?.versionKey} onClick={request}>승인 요청</Button>
    </div>}
    <div className="mt-4 border-t border-ssoo-border pt-3"><h3 className="text-sm font-medium">처리 이력</h3>
      {data?.items.length === 0 && <p className="mt-2 text-sm text-ssoo-text-muted">아직 승인 요청이 없습니다.</p>}
      <ol className="mt-2 space-y-3">{data?.items.filter(row => row.status !== 'pending').map(row => <li key={row.id} className="break-words rounded-lg border border-ssoo-border p-3 text-sm">
        <p className="font-medium">{statusLabel[row.status]} · {row.status === 'withdrawn' ? row.requesterName : row.approverName}</p>
        <p className="mt-1 text-xs text-ssoo-text-muted">요청: {row.requesterName} · {time(row.requestedAt)}</p><p className="mt-1 text-xs text-ssoo-text-muted">처리: {row.decidedAt ? time(row.decidedAt) : '미처리'}</p>
        {row.status === 'approved' && <p className="mt-2">{row.currentVersion ? '현재 초안 승인 완료' : '이전 초안의 승인 · 현재 초안에 적용되지 않습니다.'}</p>}
        {row.reason && <p className="mt-2 whitespace-pre-wrap">반려 사유: {row.reason}</p>}
        <Button size="sm" className="mt-2" variant="outline" disabled={busy} onClick={() => openSnapshot(row)}>요청 당시 초안 확인</Button>
      </li>)}</ol>
      {data?.nextCursor && <Button size="sm" className="mt-3" variant="outline" disabled={busy} onClick={() => void load(data.nextCursor!)}>이력 더 보기</Button>}
    </div>
    <Dialog open={Boolean(preview)} onOpenChange={open => { if (!open) setPreview(null); }}><SsooWorkspaceDialogContent size="workspace"><SsooWorkspaceDialogHeader><DialogTitle>계약 초안 내용</DialogTitle><DialogDescription>{preview?.title} · 이 내용에 대한 내부 승인입니다.</DialogDescription></SsooWorkspaceDialogHeader><SsooWorkspaceDialogBody><pre className="min-w-0 overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-ssoo-bg-secondary p-3 text-sm font-sans">{preview?.content}</pre></SsooWorkspaceDialogBody><SsooWorkspaceDialogFooter><Button type="button" onClick={() => setPreview(null)}>내용 확인 완료</Button></SsooWorkspaceDialogFooter></SsooWorkspaceDialogContent></Dialog>
  </section>;
}
