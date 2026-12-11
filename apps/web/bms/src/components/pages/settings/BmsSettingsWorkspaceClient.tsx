'use client';
import { SsooField, SsooFormRegion, SsooToggleField } from '@ssoo/web-shell';

import { SsooWorkspaceAlertDialogContent, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogHeader, useSsooUnsavedChanges, SsooSettingsFields, SsooSettingsPage, SsooWorkspaceSection, SsooGridActions, SsooDataGrid, SsooErrorNotice } from '@ssoo/web-shell';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, ArrowUpRight, Building2, Database, FileText, History, RefreshCw, RotateCcw, Save } from 'lucide-react';
import type {
  BmsOperationsAccessSnapshot,
  BmsSettings,
  BmsSettingsHistoryItem,
  BmsSettingsUpdateRequest,
} from '@ssoo/types/bms';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogDescription,
  AlertDialogTitle,
  Badge,
  Button,
  Input,
  NativeSelect,
  Textarea,
} from '@ssoo/web-ui';

import { useTabStore } from '@/stores/tab.store';
import { useAuthStore } from '@/stores/auth.store';
import { BmsOrganizationMapping } from './BmsOrganizationMapping';

interface BackendSuccessResponse<T> {
  success: true;
  data: T;
}

interface BackendErrorResponse {
  success?: false;
  error?: { message?: string };
  message?: string;
}

interface OperationsOverview {
  access: BmsOperationsAccessSnapshot;
  settings: BmsSettings;
}

const settingsHistoryEventLabels: Record<BmsSettingsHistoryItem['eventType'], string> = {
  C: '등록',
  U: '변경',
  D: '삭제',
};

function backendMessage(payload: BackendErrorResponse | null, fallback: string): string {
  return payload?.error?.message || payload?.message || fallback;
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value));
}

function toUpdateRequest(settings: BmsSettings): BmsSettingsUpdateRequest {
  return {
    expectedRevision: settings.revision,
    quoteTemplateKey: settings.quoteTemplateKey,
    contractTemplateKey: settings.contractTemplateKey,
    dmsHandoffEnabled: settings.dmsHandoffEnabled,
    pmsHandoffEnabled: settings.pmsHandoffEnabled,
    accountingHandoffEnabled: settings.accountingHandoffEnabled,
    accountingProviderMode: settings.accountingProviderMode,
    stalledAfterMinutes: settings.stalledAfterMinutes,
    attemptRetentionDays: settings.attemptRetentionDays,
    memo: settings.memo,
  };
}

export function BmsSettingsWorkspaceClient() {
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);

  const openTab = useTabStore(state => state.openTab);
  const accessToken = useAuthStore((state) => state.accessToken);
  const [settings, setSettings] = useState<BmsSettings | null>(null);
  const [draft, setDraft] = useState<BmsSettingsUpdateRequest | null>(null);
  const [access, setAccess] = useState<BmsOperationsAccessSnapshot | null>(null);
  const [history, setHistory] = useState<BmsSettingsHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const draftIsDirtyRef = useRef(false);
  const [restoreTarget, setRestoreTarget] = useState<BmsSettingsHistoryItem | null>(null);
  const restoreTriggerId = useRef<string | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!accessToken) return;
    setIsLoading(true);
    setError(null);
    try {
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [overviewResponse, historyResponse] = await Promise.all([
        fetch('/api/bms/operations/overview', { cache: 'no-store', headers }),
        fetch('/api/bms/settings/history?limit=30', { cache: 'no-store', headers }),
      ]);
      const overviewPayload = await overviewResponse.json().catch(() => null) as BackendSuccessResponse<OperationsOverview> | BackendErrorResponse | null;
      const historyPayload = await historyResponse.json().catch(() => null) as BackendSuccessResponse<BmsSettingsHistoryItem[]> | BackendErrorResponse | null;
      if (!overviewResponse.ok || overviewPayload?.success !== true) {
        throw new Error(backendMessage(overviewPayload as BackendErrorResponse | null, 'BMS 설정을 불러오지 못했습니다.'));
      }
      if (!historyResponse.ok || historyPayload?.success !== true) {
        throw new Error(backendMessage(historyPayload as BackendErrorResponse | null, 'BMS 설정 이력을 불러오지 못했습니다.'));
      }
      setSettings(overviewPayload.data.settings);
      setDraft(current => draftIsDirtyRef.current && current ? current : toUpdateRequest(overviewPayload.data.settings));
      setAccess(overviewPayload.data.access);
      setHistory(historyPayload.data);
    } catch (cause) {
      // Keep the last successful snapshot and local input for recovery.
      // A failed access refresh must still disable changes until retry succeeds.
      setAccess(null);
      setError(cause instanceof Error ? cause.message : 'BMS 설정 조회에 실패했습니다.');
    } finally {
      setIsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void load();
  }, [load]);

  const canManage = access?.features.canManageSettings === true;
  const isDirty = useMemo(() => Boolean(settings && draft && JSON.stringify(toUpdateRequest(settings)) !== JSON.stringify(draft)), [draft, settings]);
  useSsooUnsavedChanges(isDirty, isSaving);
  useEffect(() => { draftIsDirtyRef.current = isDirty; }, [isDirty]);

  const save = async (payload = draft, successMessage = 'BMS 운영 설정이 저장되었습니다.') => {
    if (!accessToken || !payload || !canManage) return;
    setIsSaving(true);
    setError(null);
    setNotice(null);
    try {
      const response = await fetch('/api/bms/settings', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const responsePayload = await response.json().catch(() => null) as BackendSuccessResponse<BmsSettings> | BackendErrorResponse | null;
      if (!response.ok || responsePayload?.success !== true) {
        throw new Error(backendMessage(responsePayload as BackendErrorResponse | null, 'BMS 설정 저장에 실패했습니다.'));
      }
      setSettings(responsePayload.data);
      setDraft(toUpdateRequest(responsePayload.data));
      setNotice(successMessage);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'BMS 설정 저장에 실패했습니다.');
    } finally {
      setIsSaving(false);
    }
  };

  const restore = async (item: BmsSettingsHistoryItem) => {
    if (!settings) return;
    await save({
      ...toUpdateRequest(item),
      expectedRevision: settings.revision,
    }, `${item.revision}차 설정을 새 변경차수로 복원했습니다.`);
  };

  const updateDraft = <K extends keyof BmsSettingsUpdateRequest>(key: K, value: BmsSettingsUpdateRequest[K]) => {
    setDraft((current) => current ? { ...current, [key]: value } : current);
  };

  return (
    <SsooSettingsPage title="BMS 시스템 설정" headerActions={{
      compact: true, viewerRightSlot: <><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => openTab({ title: 'BMS 업무 코드', path: '/operations/settings?view=codes' })}>업무 코드 관리 ↗</Button>
            <Button variant="outline" size="sm" type="button" onClick={() => void load()} disabled={!accessToken || isLoading || isSaving}>
              <RefreshCw className="h-4 w-4" /> 새로고침
            </Button>
        {isDirty && settings ? <Button variant="outline" size="pageAction" type="button" disabled={isSaving} onClick={() => setDraft(toUpdateRequest(settings))}>변경 취소</Button> : null}
        <Button size="sm" type="button" onClick={() => void save()} disabled={!canManage || !isDirty || isSaving}>
              <Save className="h-4 w-4" /> {isSaving ? '저장 중' : '저장'}
            </Button>
      </div></>
    }}>
      <SsooWorkspaceSection layout="scroll" aria-label="BMS 시스템 설정 본문">
        <div ref={surfaceRef} tabIndex={-1}>
          {error ? (
          <SsooErrorNotice className="gap-2 px-3 py-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </SsooErrorNotice>
        ) : null}
          {notice ? <div role="status" className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-sm text-ssoo-success">{notice}</div> : null}
          {!isLoading && access && !canManage ? (
          <div className="rounded-md border bg-card px-4 py-3 text-sm text-muted-foreground">현재 계정은 운영 조회 전용입니다. 설정 변경과 이력 복원은 BMS 관리자에게 요청하세요.</div>
        ) : null}
          {isLoading && !draft ? <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">BMS 설정을 확인하는 중입니다.</div> : null}
          {draft && settings ? (
          <>
              <SsooWorkspaceSection surface="panel" >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
                <div>
                  <h2 className="text-sm font-semibold text-foreground">문서·외부 경계 설정</h2>
                  <p className="mt-1 text-xs text-muted-foreground">DMS 템플릿 key와 선택 연동 활성 상태를 관리합니다.</p>
                </div>
                <Badge variant="outline">변경차수 {settings.revision}</Badge>
              </div>
                <SsooSettingsFields>
                <Field label="견적 DMS 템플릿 key">
                  <Input value={draft.quoteTemplateKey} disabled={!canManage} maxLength={120} onChange={(event) => updateDraft('quoteTemplateKey', event.target.value)} />
                </Field>
                <Field label="계약 DMS 템플릿 key">
                  <Input value={draft.contractTemplateKey} disabled={!canManage} maxLength={120} onChange={(event) => updateDraft('contractTemplateKey', event.target.value)} />
                </Field>
                <ToggleField label="DMS 문서 인계" description="BMS 런칭 핵심 경계로 유지합니다." checked={draft.dmsHandoffEnabled} disabled />
                <ToggleField label="PMS 계약 인계" description="활성화하면 성공 probe가 readiness 필수가 됩니다." checked={draft.pmsHandoffEnabled} disabled={!canManage} onChange={(checked) => updateDraft('pmsHandoffEnabled', checked)} />
                <ToggleField label="회계·지급 인계" description="활성화하면 external API evidence가 필요합니다." checked={draft.accountingHandoffEnabled} disabled={!canManage} onChange={(checked) => setDraft((current) => current ? { ...current, accountingHandoffEnabled: checked, accountingProviderMode: checked ? 'external-api' : 'disabled' } : current)} />
                <Field label="회계 provider mode">
                  <NativeSelect value={draft.accountingProviderMode} disabled={!canManage} onChange={(event) => {
                    const mode = event.target.value as BmsSettingsUpdateRequest['accountingProviderMode'];
                    setDraft((current) => current ? { ...current, accountingProviderMode: mode, accountingHandoffEnabled: mode === 'external-api' } : current);
                  }}>
                    <option value="disabled">비활성</option>
                    <option value="external-api">외부 API</option>
                  </NativeSelect>
                </Field>
                </SsooSettingsFields>
              </SsooWorkspaceSection>

            <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border bg-card px-5 py-4">
              <div className="flex items-start gap-3">
                <Building2 className="mt-0.5 h-5 w-5 text-muted-foreground" />
                <div><h2 className="text-sm font-semibold text-foreground">공급자 회사정보·CI</h2><p className="mt-1 text-xs text-muted-foreground">기존 북마크와 권한 동선을 유지하며 견적·계약 공통 법정정보와 CI를 관리합니다.</p></div>
              </div>
              <Button asChild variant="outline" size="sm"><a href="/quote-settings">견적 설정 열기 <ArrowUpRight className="h-4 w-4" /></a></Button>
            </section>

            <BmsOrganizationMapping canManage={canManage} gridPreferenceScope={gridPreferenceScope} />

              <SsooWorkspaceSection surface="panel" >
              <div className="border-b px-5 py-4">
                <h2 className="text-sm font-semibold text-foreground">운영 임계값·provenance</h2>
              </div>
                <SsooSettingsFields>
                <Field label="정체 판정 시간(분)">
                  <Input type="number" min={5} max={1440} value={draft.stalledAfterMinutes} disabled={!canManage} onChange={(event) => updateDraft('stalledAfterMinutes', Number(event.target.value))} />
                </Field>
                <Field label="attempt 보존 기간(일)">
                  <Input type="number" min={7} max={3650} value={draft.attemptRetentionDays} disabled={!canManage} onChange={(event) => updateDraft('attemptRetentionDays', Number(event.target.value))} />
                </Field>
                  <SsooFormRegion>
                  <SsooField label="운영 메모">
                    <Textarea value={draft.memo ?? ''} disabled={!canManage} maxLength={4000} rows={3} onChange={(event) => updateDraft('memo', event.target.value)} />
                  </SsooField>
                </SsooFormRegion>
                <SsooFormRegion><ProvenanceItem label="저장소" value="database" icon={<Database className="h-4 w-4" />} /></SsooFormRegion>
                <SsooFormRegion><ProvenanceItem label="마지막 변경" value={`${formatDateTime(settings.updatedAt)} · ${settings.source.lastActivity ?? '-'}`} icon={<FileText className="h-4 w-4" />} /></SsooFormRegion>
                </SsooSettingsFields>
              </SsooWorkspaceSection>

            <section className="overflow-hidden rounded-md border bg-card">
              <div className="flex items-center gap-2 border-b px-5 py-4">
                <History className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold text-foreground">설정 변경 이력</h2>
              </div>
              <div className="overflow-x-auto">
<SsooDataGrid<BmsSettingsHistoryItem, unknown> fitViewport heightMode="content" density="compact" gridId="bms-settings-history" dataScopeLabel={`최근 최대 30건 중 ${history.length}건 · 조회 범위에서 정렬`} preferenceScope={gridPreferenceScope} getRowId={(item) => item.historySequence} selectionScopeKey={"bms-settings-history"} data={history} columns={[
        { id: 'eventAt', dataType: 'dateString', header: "시각", size: 140, accessorFn: (item) => item.eventAt, cell: ({ row: { original: item } }) => (<div>{formatDateTime(item.eventAt)}</div>) },
        { id: 'revision', dataType: 'number', align: 'right', header: "변경차수", size: 100, minSize: 90, accessorFn: (item) => item.revision, cell: ({ row: { original: item } }) => (<div>{item.revision}</div>) },
        { id: 'eventType', dataType: 'text', header: "변경 유형", size: 140, accessorFn: (item) => settingsHistoryEventLabels[item.eventType] ?? item.eventType, cell: ({ row: { original: item } }) => (<div>{settingsHistoryEventLabels[item.eventType] ?? item.eventType}</div>) },
        { id: 'template', dataType: 'text', header: "템플릿", size: 240, minSize: 240, flex: 1, accessorFn: (item) => item.quoteTemplateKey + item.contractTemplateKey, cell: ({ row: { original: item } }) => (<div>{item.quoteTemplateKey} / {item.contractTemplateKey}</div>) },
        { id: 'eventBy', dataType: 'text', header: "수정자", size: 140, accessorFn: (item) => item.eventBy, cell: ({ row: { original: item } }) => (<div>{item.eventBy ?? '-'}</div>) },
        { id: 'actions', align: 'left', header: "복원", size: 100, minSize: 100, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => (<SsooGridActions>
                          <Button variant="outline" size="gridAction" data-bms-restore-id={item.historySequence} disabled={!canManage || isSaving} onClick={() => { restoreTriggerId.current = String(item.historySequence); setRestoreTarget(item); }}><RotateCcw className="h-3.5 w-3.5"/> 복원</Button>
                        </SsooGridActions>) }
    ]} loading={isSaving} enableColumnFilters={false} mobileSummaryColumns={["eventAt", "revision", "eventType", "actions"]} emptyState="기록된 변경 이력이 없습니다."/>
              </div>
            </section>
          </>
        ) : null}
</div>
</SsooWorkspaceSection>
<AlertDialog open={restoreTarget !== null} onOpenChange={open => { if (!open) setRestoreTarget(null); }}>
        <SsooWorkspaceAlertDialogContent onCloseAutoFocus={event => {
          event.preventDefault();
          const trigger = restoreTriggerId.current
            ? surfaceRef.current?.querySelector<HTMLButtonElement>(`[data-bms-restore-id="${CSS.escape(restoreTriggerId.current)}"]`)
            : null;
          (trigger ?? surfaceRef.current)?.focus({ preventScroll: true });
        }}>
          <SsooWorkspaceDialogHeader>
            <AlertDialogTitle>이 설정으로 복원할까요?</AlertDialogTitle>
          </SsooWorkspaceDialogHeader>
          <SsooWorkspaceDialogBody>
            <AlertDialogDescription>{restoreTarget?.revision}차 설정을 새 변경차수로 저장합니다. 기존 이력은 삭제되지 않습니다.</AlertDialogDescription>
          </SsooWorkspaceDialogBody>
          <SsooWorkspaceDialogFooter>
            <AlertDialogCancel>취소</AlertDialogCancel>
            <AlertDialogAction disabled={!canManage || isSaving} onClick={() => { if (restoreTarget) void restore(restoreTarget); }}>복원 실행</AlertDialogAction>
          </SsooWorkspaceDialogFooter>
        </SsooWorkspaceAlertDialogContent>
      </AlertDialog>
</SsooSettingsPage>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <SsooField label={label}>{children}</SsooField>;
}

function ToggleField({ label, description, checked, disabled, onChange }: { label: string; description: string; checked: boolean; disabled?: boolean; onChange?: (checked: boolean) => void }) {
  return <SsooToggleField label={label} hint={description} checked={checked} disabled={disabled} onChange={value => onChange?.(value)} />;
}

function ProvenanceItem({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return <div className="flex min-w-0 items-start gap-3 rounded-md border bg-muted/40 px-4 py-3 text-sm"><span className="mt-0.5 text-muted-foreground">{icon}</span><span className="min-w-0 break-words"><span className="block text-xs text-muted-foreground">{label}</span><span className="mt-1 block font-medium text-foreground">{value}</span></span></div>;
}
