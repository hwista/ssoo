'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooField } from '@ssoo/web-shell';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { CodeItem, CodeUsage } from '@ssoo/types/common';
import { getSharedAccessToken, resolveCommonSearchResultHref } from '@ssoo/web-auth';
import { SsooWorkspaceDialogForm, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogHeader, useSsooWorkspaceQueryUpdate, useSsooEditorExit, useSsooEditorDraft, useSsooUnsavedChanges, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspaceDialogContent, SsooGridActions, SsooDataWorkspacePage, SsooErrorNotice, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogTitle, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { useAuthStore } from '@/stores/auth.store';
import { useTabStore } from '@/stores/tab.store';
import { useBmsDomainAccess } from '@/hooks/queries/useDomainAccess';
import { useQueryClient } from '@tanstack/react-query';
import { commonCodeKeys } from '@/hooks/queries/useCommonCodes';

const groups = { payment_term: '수금조건', biz_type: '사업구분', group_type: '계열구분', labor_grade: '인력등급' };
type Group = keyof typeof groups;
type EditorScope = { path: string; userId: string | undefined };
type Editor = { kind: 'edit' | 'toggle' | 'remove'; item?: CodeItem; group: Group; scope: EditorScope };
type ReadScope = { group: Group; token: string | null };
const isGroup = (value: string | null): value is Group => value !== null && Object.prototype.hasOwnProperty.call(groups, value);
async function request<T>(path: string, method = 'GET', body?: unknown, token = getSharedAccessToken()): Promise<T> {
  const response = await fetch('/api/codes' + path, { method, cache: 'no-store', headers: { Authorization: `Bearer ${token ?? ''}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json() as { success: boolean; data: T; error?: { message?: string }; message?: string };
  if (!response.ok || !result.success) throw new Error(result.error?.message || result.message || '코드 요청에 실패했습니다.');
  return result.data;
}

export function BmsCodeManagement({ path = '', active = true }: { path?: string; active?: boolean }) {
  const token = useAuthStore(state => state.accessToken);
  const gridPreferenceScope = useAuthStore(state => state.user?.userId);
  const { access, error: accessError, retry: retryAccess, isLoading: accessLoading } = useBmsDomainAccess(token, undefined, active);
  const queryClient = useQueryClient();
  const canManage = access?.policy.hasSystemOverride === true;
  const openTab = useTabStore(state => state.openTab);
  const updateQuery = useSsooWorkspaceQueryUpdate();
  const params = new URLSearchParams(path.split('?')[1]);
  const requestedGroup = params.get('codeGroup');
  const group: Group = isGroup(requestedGroup) ? requestedGroup : 'payment_term';
  const requestedStatus = params.get('codeStatus');
  const status = requestedStatus === 'active' || requestedStatus === 'inactive' || requestedStatus === 'all'
    ? requestedStatus : params.has('codeGroup') ? 'all' : 'active';
  const scope = useMemo(() => ({ path, userId: gridPreferenceScope }), [path, gridPreferenceScope]);
  const readScope = useMemo(() => ({ group, token }), [group, token]);
  const loadVersion = useRef(0);
  const mounted = useRef(true);
  const [snapshot, setSnapshot] = useState<{ scope: ReadScope; items: CodeItem[] } | null>(null);
  const [readState, setReadState] = useState<{ scope: ReadScope; loading: boolean; error: string | null } | null>(null);
  const [feedback, setFeedback] = useState<{ scope: EditorScope; message: string } | null>(null);
  const [editorState, setEditor] = useState<Editor | null>(null);
  const [usageState, setUsage] = useState<{ scope: EditorScope; item: CodeItem } | null>(null);
  const editor = editorState?.scope === scope ? editorState : null;
  const usage = usageState?.scope === scope ? usageState.item : null;
  const items = snapshot?.scope === readScope ? snapshot.items : [];
  const loading = !!token && (readState?.scope !== readScope || readState.loading);
  const error = readState?.scope === readScope ? readState.error : null;
  const notice = feedback?.scope === scope ? feedback.message : '';
  const listReady = !!token && snapshot?.scope === readScope && !loading && !error;
  const latest = useRef({ scope, readScope, active, token, editor });
  latest.current = { scope, readScope, active, token, editor };
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; loadVersion.current += 1; }; }, []);
  useEffect(() => { setEditor(null); setUsage(null); setFeedback(null); }, [scope]);
  const load = useCallback(async () => {
    if (!mounted.current || !readScope.token || !latest.current.active || latest.current.readScope !== readScope) return;
    const version = ++loadVersion.current;
    const ownsRead = () => mounted.current && latest.current.active && latest.current.readScope === readScope && version === loadVersion.current;
    setReadState({ scope: readScope, loading: true, error: null });
    try {
      const result = await request<CodeItem[]>('?codeGroup=' + readScope.group, 'GET', undefined, readScope.token);
      if (ownsRead()) setSnapshot({ scope: readScope, items: result });
    } catch (cause) {
      if (ownsRead()) setReadState({ scope: readScope, loading: true, error: cause instanceof Error ? cause.message : '조회에 실패했습니다.' });
    } finally {
      if (ownsRead()) setReadState(current => current?.scope === readScope ? { ...current, loading: false } : current);
    }
  }, [readScope]);
  const reload = useRef(load);
  reload.current = load;
  useEffect(() => { if (active) void load(); return () => { loadVersion.current += 1; }; }, [load, active]);
  const changeFilters = (nextGroup: Group, nextStatus: string) => {
    if (!latest.current.active || editor || usage) return;
    updateQuery({ codeGroup: nextGroup, codeStatus: nextStatus });
  };
  const openEditor = (kind: Editor['kind'], item?: CodeItem) => {
    if (!active || !canManage || !listReady || editor || usage) return;
    setEditor({ kind, item, group, scope });
  };
  const permissionNotice = <>{accessLoading && <p role="status" className="text-sm">접근 권한을 확인하고 있습니다.</p>}{accessError && <SsooErrorNotice error={accessError} actions={[{ label: '권한 다시 확인', onClick: retryAccess }]} />}{access && !canManage && <p className="text-sm">조회 전용 · 코드 변경에는 플랫폼 관리 권한이 필요합니다. <Button type="button" variant="outline" size="sm" onClick={retryAccess}>권한 다시 확인</Button></p>}</>;
  const columns: SsooDataGridColumnDef<CodeItem>[] = [
    { accessorKey: 'displayNameKo', header: '코드명', size: 200, minSize: 160, flex: 1, dataType: 'text' },
    { accessorKey: 'codeValue', header: '코드값', size: 140, minSize: 120, dataType: 'text' },
    { accessorKey: 'sortOrder', header: '순서', size: 80, dataType: 'number' },
    { id: 'status', dataType: 'text', filterValues: ['활성', '비활성'].map(value => ({ label: value, value })), header: '상태', size: 100, accessorFn: item => item.isActive ? '활성' : '비활성', cell: ({row:{original:item}}) => item.isActive ? '활성' : '비활성' },
    { id: 'actions', align: 'left', header: '작업', size: 320, minSize: 300, enableSorting: false, enableColumnFilter: false, enableHiding: false, cell: ({row:{original:item}}) => <SsooGridActions><Button size="gridAction" disabled={!canManage || !listReady} onClick={() => openEditor('edit', item)}>정보 수정</Button><Button size="gridAction" variant="outline" disabled={!canManage || !listReady} onClick={() => openEditor('toggle', item)}>{item.isActive ? '비활성화' : '재활성화'}</Button><Button size="gridAction" variant="outline" disabled={!canManage || !listReady} onClick={() => setUsage({ scope, item })}>참조·이력</Button>{!item.isActive && <Button size="gridAction" variant="outline" disabled={!canManage || !listReady} onClick={() => openEditor('remove', item)}>영구 삭제</Button>}</SsooGridActions> },
  ];
  return <>
    <SsooDataWorkspacePage compact title="BMS 업무 코드" description="수금조건·사업구분·계열구분·인력등급을 관리합니다. 변경 사항은 BMS 입력 항목에 적용됩니다."
      breadcrumbItems={[{ label: 'BMS 설정' }, { label: '업무 코드' }]}
      toolbar={{ filterSummary: `${groups[group]} · ${status === 'all' ? '전체 상태' : status === 'active' ? '활성' : '비활성'}`, actions: [{ label: '코드 추가', onClick: () => openEditor('edit'), disabled: !canManage || !listReady }, { label: '새로고침', variant: 'outline', onClick: () => void load(), disabled: loading }, { label: 'BMS 시스템 설정 ↗', variant: 'outline', onClick: () => openTab({ title: 'BMS 시스템 설정', path: '/operations/settings' }) }],
        filterSlot: <SsooWorkspaceFilters><SsooWorkspaceFilterField label="코드 유형"><NativeSelect value={group} disabled={!active || !!editor || !!usage} onChange={e => { if (isGroup(e.target.value)) changeFilters(e.target.value, status); }}>{Object.entries(groups).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooWorkspaceFilterField><SsooWorkspaceFilterField label="상태"><NativeSelect value={status} disabled={!active || !!editor || !!usage} onChange={e => { if (['active', 'inactive', 'all'].includes(e.target.value)) changeFilters(group, e.target.value); }}><option value="active">활성</option><option value="inactive">비활성</option><option value="all">전체</option></NativeSelect></SsooWorkspaceFilterField></SsooWorkspaceFilters>
      }}
      statusSlot={<>{!editor && permissionNotice}{notice && <p role="status" className="text-sm">{notice}</p>}</>}
      table={{ gridId: 'bms-codes', density: 'compact', preferenceScope: gridPreferenceScope, getRowId: item => item.id, selectionScopeKey: `${group}:${status}`, enableColumnFilters: true, exportOptions: { fileName: `bms-codes-${group}`, columns: [{ id: 'displayNameKo', label: '코드명' }, { id: 'codeValue', label: '코드값' }, { id: 'sortOrder', label: '순서' }, { id: 'status', label: '상태' }], scopes: ['filtered'] }, columns, data: items.filter(item => status === 'all' || (status === 'active' ? item.isActive : !item.isActive)), loading, error: error ? new Error(error) : undefined, onRetry: () => void load(), fitViewport: true, mobileSummaryColumns: ['displayNameKo', 'codeValue', 'status', 'actions'], emptyState: '이 조건의 코드가 없습니다.', enableSorting: true }} />
    {editor && <CodeEditor key={`${editor.group}:${editor.kind}:${editor.item?.id ?? 'new'}`} editor={editor} group={editor.group} canManage={canManage} permissionNotice={permissionNotice} onClose={() => setEditor(null)} onSaved={async () => {
      if (!mounted.current || !latest.current.token || latest.current.scope !== editor.scope || latest.current.editor !== editor) return;
      setEditor(null); setFeedback({ scope: editor.scope, message: '코드 변경이 적용되었습니다.' });
      void queryClient.invalidateQueries({ queryKey: commonCodeKeys.all }); await reload.current();
    }} />}
    {usage && <CodeReferences item={usage} onClose={() => setUsage(null)} />}
  </>;
}

function CodeEditor({ editor, group, canManage, permissionNotice, onClose, onSaved }: { editor: Editor; group: Group; canManage: boolean; permissionNotice: ReactNode; onClose: () => void; onSaved: () => Promise<void> }) {
  const item = editor.item;
  const draft = useSsooEditorDraft({ value: item?.codeValue ?? '', name: item?.displayNameKo ?? '', sort: String(item?.sortOrder ?? 0), reason: '' });
  const { value, name, sort, reason } = draft.value;
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const latestCanManage = useRef(canManage);
  latestCanManage.current = canManage;
  const inputBlocked = busy || !canManage;
  const updateField = (field: 'value' | 'name' | 'sort' | 'reason', next: string) => {
    if (!latestCanManage.current || busyRef.current) return;
    draft.setField(field, next);
  };
  useSsooUnsavedChanges(draft.dirty, busy);
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: `${group}:${editor.kind}:${item?.id ?? 'new'}`,
    dirty: draft.dirty, busy,
    confirmation: { title: '코드 입력을 취소할까요?', description: '저장하지 않은 코드 정보와 변경 사유가 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true },
  });
  const [error, setError] = useState<string | null>(null);
  const title = editor.kind === 'remove' ? '코드 영구 삭제' : editor.kind === 'toggle' ? item?.isActive ? '코드 비활성화' : '코드 재활성화' : item ? '코드 정보 수정' : '코드 추가';
  const submit = async (event: FormEvent) => {
    event.preventDefault(); if (!latestCanManage.current || busyRef.current || !reason.trim()) return;
    if (editor.kind === 'edit' && (!sort.trim() || !Number.isSafeInteger(Number(sort)) || Number(sort) < -2147483648 || Number(sort) > 2147483647)) { setError('정렬 순서는 정수로 입력하세요.'); return; }
    busyRef.current = true; setBusy(true); setError(null);
    try {
      const audit = { reason: reason.trim(), expectedUpdatedAt: item?.updatedAt };
      if (editor.kind === 'remove' && item) await request(`/${item.id}/permanent`, 'DELETE', audit);
      else if (editor.kind === 'toggle' && item) await request(`/${item.id}`, item.isActive ? 'DELETE' : 'PUT', { ...audit, ...(!item.isActive ? { isActive: true } : {}) });
      else await request(item ? `/${item.id}` : '', item ? 'PUT' : 'POST', { ...audit, codeGroup: group, codeValue: value.trim(), displayNameKo: name.trim(), sortOrder: Number(sort) });
      await onSaved();
    } catch (cause) { setError(cause instanceof Error ? cause.message : '저장에 실패했습니다.'); } finally { busyRef.current = false; setBusy(false); }
  };
  return <><Dialog open onOpenChange={open => { if (!open) void requestExit(onClose); }}><SsooWorkspaceDialogContent><SsooWorkspaceDialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{groups[group]}{item ? ` · ${item.displayNameKo}` : ''}</DialogDescription></SsooWorkspaceDialogHeader><SsooWorkspaceDialogForm onSubmit={submit}><SsooWorkspaceDialogBody><SsooFormGrid>{permissionNotice ? <SsooFormRegion>{permissionNotice}</SsooFormRegion> : null}
    {editor.kind === 'edit' ? <><SsooField label={<>코드값</>}><Input required value={value} disabled={inputBlocked} onChange={e => updateField('value', e.target.value)} /></SsooField><SsooField label={<>코드명</>}><Input required value={name} disabled={inputBlocked} onChange={e => updateField('name', e.target.value)} /></SsooField><SsooField label={<>정렬 순서</>}><Input required type="number" value={sort} disabled={inputBlocked} onChange={e => updateField('sort', e.target.value)} /></SsooField></> : <SsooFormRegion><p className="text-sm">{editor.kind === 'remove' ? '비활성 코드를 영구 삭제합니다. 기존 업무 자료의 사용 여부를 확인하세요. 감사 이력은 남습니다.' : item?.isActive ? '새 입력에서 선택되지 않도록 비활성화합니다. 기존 업무 자료의 사용 여부를 확인하세요.' : '새 입력에서 다시 선택할 수 있게 합니다.'}</p></SsooFormRegion>}
    <SsooField label={<>변경 사유</>} span="full"><Textarea required value={reason} disabled={inputBlocked} maxLength={2000} onChange={e => updateField('reason', e.target.value)} /></SsooField></SsooFormGrid></SsooWorkspaceDialogBody><SsooWorkspaceDialogFooter feedback={error ? <SsooErrorNotice error={error} /> : null}><Button type="button" variant="outline" disabled={busy} onClick={() => void requestExit(onClose)}>취소</Button><Button type="submit" disabled={inputBlocked || !reason.trim()}>{busy ? '처리 중…' : title}</Button></SsooWorkspaceDialogFooter>
  </SsooWorkspaceDialogForm></SsooWorkspaceDialogContent></Dialog>{exitConfirmation}</>;
}

function CodeReferences({ item, onClose }: { item: CodeItem; onClose: () => void }) {
  const [usage, setUsage] = useState<CodeUsage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => { setError(null); try { setUsage(await request<CodeUsage>(`/${item.id}/usage`)); } catch (cause) { setError(cause instanceof Error ? cause.message : '참조 조회 실패'); } }, [item.id]);
  useEffect(() => { void load(); }, [load]);
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><SsooWorkspaceDialogContent size="detail"><SsooWorkspaceDialogHeader><DialogTitle>코드 참조·이력</DialogTitle><DialogDescription>{item.displayNameKo} · {item.codeValue}</DialogDescription></SsooWorkspaceDialogHeader><SsooWorkspaceDialogBody>{error ? null : usage ? <div className="space-y-2 text-sm"><p>확인한 공통 직접 참조 {usage.total}건</p>{usage.references.map(entry => <p key={entry.name}>{entry.name}: {entry.count}건</p>)}<p>{usage.coverage}</p></div> : <p>참조 조회 중…</p>}</SsooWorkspaceDialogBody><SsooWorkspaceDialogFooter feedback={error ? <SsooErrorNotice error={error} actions={[{ label: '참조 다시 조회', onClick: () => void load() }]} /> : null}><a className="text-sm underline" href={resolveCommonSearchResultHref({ sourceApp: 'admin', target: { sourceApp: 'admin', path: `/operation-history?category=code&subjectId=${encodeURIComponent(item.id)}` } }) || undefined}>공통 변경 이력 ↗</a></SsooWorkspaceDialogFooter></SsooWorkspaceDialogContent></Dialog>;
}
