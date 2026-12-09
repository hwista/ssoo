'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { BmsBusinessPlan } from '@ssoo/types/bms';
import { createSharedHttpError } from '@ssoo/web-auth';
import { Button, Input } from '@ssoo/web-ui';
import { SsooErrorNotice, SsooField, SsooFormGrid, SsooWorkspaceSection } from '@ssoo/web-shell';

interface ImportPreview {
  planId: string;
  organizationId: string;
  baseYear: number;
  rowCount: number;
  totals: Array<{ year: number; revenue: number; externalCost: number }>;
}
type Action = 'template' | 'validate' | 'import';
const MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const won = (value: number) => `${value.toLocaleString('ko-KR')}원`;

/** File/preview state belongs to this exact editor lifetime. The existing grid owns accepted rows. */
export function BusinessPlanImport({ plan, owner, active, accessToken, disabled, hasLocalRows, draftDirty, onBusyChange, onAccept, onReload }: {
  plan: BmsBusinessPlan;
  owner: object;
  active: boolean;
  accessToken: string | null;
  disabled: boolean;
  hasLocalRows: boolean;
  draftDirty: boolean;
  onBusyChange: (busy: boolean) => void;
  onAccept: (plan: BmsBusinessPlan) => boolean;
  onReload: () => Promise<unknown>;
}) {
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<{ owner: object; token: string; file: File; value: ImportPreview } | null>(null);
  const [feedback, setFeedback] = useState<{ owner: object; error?: unknown; notice?: string; retry: Action | 'reload' } | null>(null);
  const [pendingAction, setPendingAction] = useState<Action | null>(null);
  const [receipt, setReceipt] = useState<{ owner: object; count: number } | null>(null);
  const pending = useRef<{ owner: object; action: Action; controller: AbortController; finish: () => void } | null>(null);
  const mounted = useRef(false);
  const latest = useRef({ owner, active, accessToken, disabled, hasLocalRows, plan, file, preview, onAccept, onReload, onBusyChange });
  latest.current = { owner, active, accessToken, disabled, hasLocalRows, plan, file, preview, onAccept, onReload, onBusyChange };
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; const operation = pending.current; pending.current = null; operation?.controller.abort(); operation?.finish(); };
  }, []);
  useEffect(() => {
    const operation = pending.current;
    if (operation && operation.owner !== owner) { pending.current = null; operation.controller.abort(); operation.finish(); }
    setPendingAction(null); setFile(null); setPreview(null); setFeedback(null); setReceipt(null);
    if (input.current) input.current.value = '';
  }, [owner]);
  useEffect(() => {
    setPreview(null);
    const operation = pending.current;
    if (operation && operation.action !== 'import') { pending.current = null; operation.controller.abort(); operation.finish(); setPendingAction(null); }
  }, [accessToken]);
  useEffect(() => {
    if (draftDirty) { setReceipt(null); setFeedback(null); setPreview(null); }
  }, [draftDirty]);
  const acceptedPreview = preview?.owner === owner && preview.token === accessToken && preview.file === file ? preview.value : null;
  const currentReceipt = receipt?.owner === owner ? receipt : null;
  const currentFeedback = feedback?.owner === owner ? feedback : null;
  const empty = plan.rows.length === 0 && plan.rowCount === 0;
  const unavailable = disabled || !active || !accessToken || !plan.ownerOrganizationId || !empty || hasLocalRows;

  const run = async (action: Action) => {
    const before = latest.current;
    if (!mounted.current || pending.current || !before.active || !before.accessToken || before.disabled || before.hasLocalRows || before.plan.rows.length || before.plan.rowCount || !before.plan.ownerOrganizationId) return;
    if (action !== 'template' && !before.file) return;
    if (action === 'import' && !(before.preview?.owner === before.owner && before.preview.token === before.accessToken && before.preview.file === before.file)) return;
    const controller = new AbortController();
    const operation = { owner: before.owner, action, controller, finish: () => before.onBusyChange(false) };
    pending.current = operation;
    before.onBusyChange(true); setPendingAction(action); setFeedback(null);
    if (action !== 'template') setPreview(null);
    const owns = () => mounted.current && pending.current === operation && latest.current.owner === before.owner && !controller.signal.aborted;
    let saved = false;
    try {
      const form = new FormData();
      if (before.file) form.append('file', before.file);
      const suffix = action === 'template' ? '/template' : action === 'validate' ? '/validate' : '';
      const response = await fetch(`/api/bms/business-plan/plans/${encodeURIComponent(before.plan.id)}/import${suffix}`, {
        method: action === 'template' ? 'GET' : 'POST', cache: 'no-store', signal: controller.signal,
        headers: { Authorization: `Bearer ${before.accessToken}` }, ...(action === 'template' ? {} : { body: form }),
      });
      if (action === 'template' && response.ok) {
        if (response.headers.get('content-type')?.split(';')[0] !== MIME) throw new Error('표준 양식 응답을 확인하지 못했습니다. 다시 받아 주세요.');
        const blob = await response.blob();
        if (!owns()) return;
        if (!blob.size) throw new Error('양식 파일이 비어 있습니다. 다시 받아 주세요.');
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url; anchor.download = `사업계획_${before.plan.baseYear}_${before.plan.version}차_표준양식.xlsx`;
        document.body.append(anchor); anchor.click(); anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        setFeedback({ owner: before.owner, notice: '표준 양식 저장을 시작했습니다. 브라우저 다운로드를 확인해 주세요.', retry: 'template' });
      } else {
        const payload = await response.json().catch(() => null);
        if (!owns()) return;
        if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, action === 'validate' ? '파일을 검증하지 못했습니다.' : '임포트 결과를 확인하지 못했습니다. 현재 계획을 다시 조회해 주세요.');
        if (action === 'validate') {
          const value = payload.data as ImportPreview;
          if (value?.planId !== before.plan.id || value.organizationId !== before.plan.ownerOrganizationId || value.baseYear !== before.plan.baseYear || !Number.isInteger(value.rowCount) || value.rowCount < 1 || value.rowCount > 500 || !Array.isArray(value.totals) || value.totals.length !== 3
            || !value.totals.every((total, index) => total.year === before.plan.baseYear + index && Number.isSafeInteger(total.revenue) && Number.isSafeInteger(total.externalCost))) throw new Error('파일 검증 대상 또는 합계가 일치하지 않습니다.');
          if (latest.current.accessToken === before.accessToken) setPreview({ owner: before.owner, token: before.accessToken, file: before.file!, value });
        } else {
          const value = payload.data as BmsBusinessPlan;
          if (value?.id !== before.plan.id || value.ownerOrganizationId !== before.plan.ownerOrganizationId || value.baseYear !== before.plan.baseYear || !Array.isArray(value.rows) || value.rows.length !== before.preview?.value.rowCount) throw new Error('등록 결과의 대상을 확인하지 못했습니다. 다시 조회한 뒤 확인해 주세요.');
          if (!latest.current.onAccept(value)) throw new Error('등록 응답을 받았지만 현재 입력에 반영하지 못했습니다. 사업계획을 다시 조회해 주세요.');
          setReceipt({ owner: before.owner, count: value.rows.length });
          setFile(null); if (input.current) input.current.value = '';
          saved = true;
        }
      }
    } catch (error) {
      if (owns()) setFeedback({ owner: before.owner, error, retry: action === 'import' ? 'reload' : action });
    } finally {
      if (pending.current === operation) { pending.current = null; operation.finish(); if (mounted.current) setPendingAction(null); }
    }
    // A failed follow-up GET must never turn an accepted import into a failed write.
    if (saved && mounted.current && latest.current.owner === before.owner) {
      try { await latest.current.onReload(); }
      catch (error) { if (mounted.current && latest.current.owner === before.owner) setFeedback({ owner: before.owner, error, retry: 'reload' }); }
    }
  };
  const reload = async () => {
    const before = latest.current;
    if (!mounted.current || pending.current || !before.active) return;
    setPreview(null);
    try { await before.onReload(); if (mounted.current && latest.current.owner === before.owner) setFeedback(null); }
    catch (error) { if (mounted.current && latest.current.owner === before.owner) setFeedback({ owner: before.owner, error, retry: 'reload' }); }
  };

  if (!empty && !currentReceipt && !currentFeedback) return null;
  return <SsooWorkspaceSection title="표준 엑셀 임포트" surface="panel" description={`${plan.planName} · ${plan.baseYear}년 · ${plan.version}차`}>
    {currentReceipt ? <p role="status" className="text-sm text-ssoo-success">{currentReceipt.count}개 사업계획 행을 등록했습니다.</p> : null}
    {currentFeedback?.error ? <SsooErrorNotice error={currentFeedback.error} actions={[{ label: currentFeedback.retry === 'reload' ? '사업계획 다시 조회' : currentFeedback.retry === 'template' ? '양식 다시 받기' : '파일 다시 검증', onClick: currentFeedback.retry === 'reload' ? reload : () => run(currentFeedback.retry as Action), disabled: Boolean(pendingAction) || !active || (currentFeedback.retry !== 'reload' && (unavailable || (currentFeedback.retry === 'validate' && !file))) }]} /> : null}
    {currentFeedback?.notice ? <p role="status" className="text-sm text-ssoo-info">{currentFeedback.notice}</p> : null}
    {empty && !currentReceipt ? <>
      <p className="text-sm text-muted-foreground">빈 미확정 계획에 최대 500행을 등록합니다. 금액은 원 단위 정수이며 빈 금액은 0입니다.</p>
      {hasLocalRows ? <p className="text-sm text-ssoo-warning">화면에 입력한 행이 있습니다. 입력을 유지하려면 기존 행 저장을 이용해 주세요.</p> : null}
      <Button type="button" variant="outline" disabled={unavailable || Boolean(pendingAction)} onClick={() => void run('template')}>표준 양식 받기</Button>
      <SsooFormGrid><SsooField label="작성한 표준 양식" htmlFor={inputId}>
        <Input id={inputId} ref={input} type="file" accept=".xlsx" disabled={unavailable || Boolean(pendingAction)} onChange={event => {
          const selected = event.target.files?.[0] ?? null;
          setPreview(null); setFeedback(null); setFile(null);
          if (selected && (!/\.xlsx$/i.test(selected.name) || selected.size > 5 * 1024 * 1024)) { setFeedback({ owner, error: '5MiB 이하의 표준 .xlsx 파일을 선택해 주세요.', retry: 'validate' }); event.target.value = ''; return; }
          setFile(selected);
        }} />
      </SsooField></SsooFormGrid>
      <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" disabled={unavailable || !file || Boolean(pendingAction)} onClick={() => void run('validate')}>파일 검증</Button>
        <Button type="button" disabled={unavailable || !acceptedPreview || Boolean(pendingAction)} onClick={() => void run('import')}>사업계획 임포트</Button></div>
      {pendingAction ? <p role="status" className="text-sm text-ssoo-info">{pendingAction === 'import' ? '사업계획을 등록하고 있습니다.' : pendingAction === 'validate' ? '파일을 검증하고 있습니다.' : '양식을 준비하고 있습니다.'}</p> : null}
      {acceptedPreview ? <div role="status" className="space-y-1 text-sm"><p>{acceptedPreview.rowCount}행 검증 완료 · 아직 저장하지 않았습니다.</p>{acceptedPreview.totals.map(total => <p key={total.year}>{total.year}년 매출 {won(total.revenue)} · 외부원가 {won(total.externalCost)}</p>)}</div> : null}
    </> : null}
  </SsooWorkspaceSection>;
}
