'use client';
import { SsooField, SsooSearchableSelect, useSsooUnsavedChanges, useSsooWorkspaceConfirm } from '@ssoo/web-shell';
import { SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { SsooWorkspaceSection } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { ProgramContext } from '../access/ProgramContext';
import { periodIssue, programPath } from '../access/program-context';
import { useTabStore } from '@/stores/tab.store';
import { getAdminTabOptions } from '@/components/layout/navigation';
import { getAdminBreadcrumb } from '@/components/layout/navigation';

import { OperationHistoryButton } from '../access/OperationHistoryButton';
import { useState, type FormEvent } from 'react';
import { SsooGridText, SsooGridActions, SsooErrorNotice, SsooDataWorkspaceToolbar, SsooDataGrid, type SsooDataGridColumnDef, SsooDataWorkspacePage, type SsooWorkspacePageProps } from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import type { CommonPermissionTarget, ManagedCommonPermission } from '@ssoo/types/common';
import { useCommonPermissions, useChangeCommonPermission } from '@/hooks/queries/useCommonPermissions';
import { usePermissionCatalog } from '@/hooks/queries/useAccessOps';
import { useUserList } from '@/hooks/queries/useUsers';
import { useOrganizationList } from '@/hooks/queries/useOrganizations';
import { toIsoInput, toLocalInput } from '../access/ParticipationTargets';

type Editor = { mode: 'create' | 'update' | 'revoke'; row?: ManagedCommonPermission };
const formatDate = (value: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '제한 없음';

export function CommonPermissionsPanel({ kind, fixedTargetId, onNavigate, showHeading = true, standalone = false, viewTabs }: { kind: CommonPermissionTarget; fixedTargetId?: string; onNavigate?: () => void; showHeading?: boolean; standalone?: boolean; viewTabs?: SsooWorkspacePageProps['viewTabs'] }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const openTab = useTabStore(state => state.openTab);
  const title = kind === 'organization' ? '조직 공통 권한' : '사용자 공통 권한 예외';
  const [targetFilter, setTargetFilter] = useState(fixedTargetId ?? '');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'all' | 'active' | 'inactive'>('active');
  const users = useUserList({ page: 1, limit: 100 }, true);
  const organizations = useOrganizationList(true);
  const catalog = usePermissionCatalog();
  const query = useCommonPermissions(kind, { targetId: targetFilter || undefined, page, status });
  const mutation = useChangeCommonPermission(kind);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [targetId, setTargetId] = useState('');
  const [permissionCode, setPermissionCode] = useState('');
  const [effect, setEffect] = useState<'grant' | 'revoke'>('grant');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [editorBaseline, setEditorBaseline] = useState('');
  const draftKey = JSON.stringify({ targetId, permissionCode, effect, from, to, reason });
  const dirty = !!editor && draftKey !== editorBaseline;
  useSsooUnsavedChanges(dirty, mutation.isPending);
  const { confirm, dialog: discardDialog } = useSsooWorkspaceConfirm();
  const closeEditor = async () => {
    if (mutation.isPending) return;
    if (dirty && !await confirm({ title: '권한 편집 취소', description: '저장하지 않은 권한 설정과 변경 사유를 버릴까요?', confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true })) return;
    setEditor(null);
  };
  const dateIssue = editor && editor.mode !== 'revoke' ? periodIssue(kind === 'organization' ? from : '', to, true) : null;
  const targets = kind === 'organization' ? (organizations.data?.data ?? []).filter(item => item.orgClass === 'permanent').map(item => ({ id: item.orgId, name: `${item.orgName} · ${item.orgCode}`, active: item.isActive }))
    : (users.data?.data ?? []).map(item => ({ id: item.id, name: `${item.userName} · ${item.loginId}`, active: item.isActive }));
  const permissions = (catalog.data?.groups ?? []).filter(group => group.owner === 'admin-platform').flatMap(group => group.items).filter(item => item.permissionCode !== 'system.override');
  const targetError = kind === 'organization' ? organizations.error : users.error;

  const open = (value: Editor) => {
    setEditorBaseline(JSON.stringify({ targetId: value.row?.targetId ?? targetFilter, permissionCode: value.row?.permissionCode ?? '', effect: value.row?.effect ?? 'grant', from: toLocalInput(value.row?.effectiveFrom ?? null), to: toLocalInput(value.row?.effectiveTo ?? null), reason: '' }));
    mutation.reset(); setNotice(''); setEditor(value); setTargetId(value.row?.targetId ?? targetFilter);
    setPermissionCode(value.row?.permissionCode ?? ''); setEffect(value.row?.effect ?? 'grant');
    setFrom(toLocalInput(value.row?.effectiveFrom ?? null)); setTo(toLocalInput(value.row?.effectiveTo ?? null)); setReason('');
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editor || !reason.trim() || dateIssue) return;
    try {
      if (editor.mode === 'revoke' && editor.row) await mutation.mutateAsync({ mode: 'revoke', id: editor.row.id, value: { reason: reason.trim(), expectedUpdatedAt: editor.row.updatedAt } });
      else {
        const value = { targetId, permissionCode, effect, effectiveFrom: kind === 'organization' ? toIsoInput(from) : null, effectiveTo: toIsoInput(to), reason: reason.trim() };
        if (editor.row) await mutation.mutateAsync({ mode: 'update', id: editor.row.id, value: { ...value, expectedUpdatedAt: editor.row.updatedAt } });
        else await mutation.mutateAsync({ mode: 'create', value });
      }
      setNotice(`${title} ${editor.mode === 'revoke' ? '회수' : '저장'} 처리가 완료되었습니다.`); setEditor(null);
    } catch { /* Keep the entered values and the server's actionable error in the dialog. */ }
  };
  const targetOptions = targets.map(item => ({ value: item.id, label: `${item.name}${!item.active ? ' (중지)' : ''}` }));

  const columns: SsooDataGridColumnDef<ManagedCommonPermission>[] = [
    { accessorKey: 'targetName', header: '대상', size: 170 },
    { id: 'permission', accessorFn: row => row.permissionName, dataType: 'text', header: '권한', size: 210, minSize: 180, flex: 1, cell: ({ row: { original: row } }) => <>{row.permissionName}<span className="sr-only">{row.permissionCode}</span></> },
    { id: 'effect', accessorFn: row => row.effect === 'grant' ? '허용' : '차단', dataType: 'text', header: '효과', size: 80, cell: ({ row: { original: row } }) => row.effect === 'grant' ? '허용' : '차단' },
    { id: 'status', accessorFn: row => row.effective ? '적용 기간 내' : row.inactiveReason, dataType: 'text', header: '기록 상태', size: 200, cell: ({ row: { original: row } }) => <SsooGridText primary={row.effective ? '적용 기간 내' : row.inactiveReason} secondary={row.reason} /> },
    { id: 'period', header: '기간', size: 190, cell: ({ row: { original: row } }) => <SsooGridText primary={formatDate(row.effectiveFrom)} secondary={<>~ {formatDate(row.effectiveTo)}</>} /> },
    { id: 'actions', actions: 'group', header: '작업', cell: ({ row: { original: row } }) => <SsooGridActions primary={<Button variant="outline" size="gridAction" onClick={() => open({ mode: 'update', row })}>{row.isActive ? '변경' : '재부여'}</Button>}>{row.isActive ? <Button variant="link" size="gridLink" onClick={() => open({ mode: 'revoke', row })}>회수</Button> : null}<OperationHistoryButton size="gridAction" filter={{ category: kind === 'organization' ? 'organization-permission' : 'user-exception', subjectId: row.id }} onNavigate={onNavigate} /></SsooGridActions> },
  ];
  const description = kind === 'organization'
    ? '해당 조직의 유효 구성원에게 직접 적용합니다. 상위·하위 조직으로 상속하지 않습니다.'
    : '공통 기능 권한의 허용·차단 예외입니다. 동일 권한의 차단은 허용보다 우선합니다.';
  const toolbar = { collapseOnMobile: true, filterSummary: `${targets.find(item => item.id === targetFilter)?.name ?? '전체 대상'} · ${status === 'all' ? '전체 기록' : status === 'active' ? '미회수 기록' : '회수 기록'}`, actions: [
    ...(kind === 'user' && targetFilter ? [{ label: '유효 권한 진단 열기', href: programPath('/access-diagnosis', { userId: targetFilter }), variant: 'link' as const, onClick: () => openTab(getAdminTabOptions(programPath('/access-diagnosis', { userId: targetFilter }))) }] : []),
    { label: '새로고침', variant: 'outline' as const, onClick: () => { void query.refetch(); }, disabled: query.isFetching },
    { label: '권한 추가', onClick: () => open({ mode: 'create' }) },
  ], filterSlot: (
    <SsooWorkspaceFilters><SsooWorkspaceFilterField group size="wide" label={<> {kind === 'organization' ? '조직' : '사용자'} 필터 </>}> <SsooSearchableSelect label={kind === 'organization' ? '조직' : '사용자'} value={targetFilter} disabled={!!fixedTargetId} onChange={value => { setTargetFilter(value); setPage(1); }} emptyLabel="전체 대상" options={targetOptions} /></SsooWorkspaceFilterField>
      <SsooWorkspaceFilterField label={<> 기록 상태 </>}> <NativeSelect value={status} onChange={event => { setStatus(event.target.value as typeof status); setPage(1); }}><option value="all">전체 기록</option><option value="active">미회수 기록</option><option value="inactive">회수 기록</option></NativeSelect></SsooWorkspaceFilterField></SsooWorkspaceFilters>
  ) };
  const table = { gridId: `admin.permissions.${kind}`, preferenceScope: gridUserId, selectionScopeKey: `${targetFilter}:${page}:${status}`, getRowId: (row: ManagedCommonPermission) => row.id, enableColumnFilters: false, columns, data: query.data?.items ?? [], fitViewport: true, heightMode: 'bounded' as const, density: 'comfortable' as const, mobileSummaryColumns: ['targetName', 'permission', 'effect', 'period', 'status', 'actions'], enableSorting: false, loading: query.isLoading, error: query.error,
    onRetry: () => { void query.refetch(); }, emptyState: '조회 조건에 해당하는 공통 권한 기록이 없습니다.',
    pagination: { page, pageSize: query.data?.pageSize ?? 20, total: query.data?.total ?? 0, onPageChange: setPage, disabled: query.isFetching } };
  const feedback = <>
    {fixedTargetId && <ProgramContext context={kind === 'organization' ? { organizationId: fixedTargetId } : { userId: fixedTargetId }} basePath={kind === 'organization' ? '/organization-permissions' : '/user-permissions'} />}

    {targetError || catalog.error ? <SsooErrorNotice message="대상 또는 권한 목록을 불러오지 못했습니다." actions={[{ label: '다시 시도', intent: 'retry', onClick: () => Promise.all([kind === 'organization' ? organizations.refetch() : users.refetch(), catalog.refetch()]) }]} /> : null}
    {notice ? <p role="status" className="text-sm text-ssoo-success">{notice}</p> : null}
  </>;
  return <>
    {standalone ? <SsooDataWorkspacePage compact title={kind === 'organization' ? '조직 공통 권한' : '사용자 권한 예외'} description={`${description} 앱 전용 권한과 플랫폼 관리자 전체 권한은 여기서 편집하지 않습니다. 실제 접근 여부는 유효 권한 진단에서 확인합니다.`}
      breadcrumbItems={getAdminBreadcrumb(kind === 'organization' ? '/organization-permissions' : '/user-permissions')} viewTabs={viewTabs} toolbar={toolbar} statusSlot={feedback} table={{ ...table, heightMode: 'fill' }} />
      : <SsooWorkspaceSection aria-label={title} >
        {showHeading ? <h2 className="text-base font-semibold">{title}</h2> : null}
    <p className="text-sm text-muted-foreground">{kind === 'organization' ? '해당 조직의 유효 구성원에게 직접 적용합니다. 상위·하위 조직으로 상속하지 않습니다.' : '공통 기능 권한에 대한 허용·차단 예외입니다. 동일 권한에 차단 예외가 있으면 허용보다 우선합니다.'}</p>
    <p className="text-xs text-muted-foreground">앱 전용 권한과 플랫폼 관리자 전체 권한은 여기서 편집하지 않습니다. 실제 접근 여부는 권한 조회에서 확인합니다.</p>
        <SsooDataWorkspaceToolbar {...toolbar} />{feedback}
        <div className="min-w-0"><SsooDataGrid {...table} /></div>
      </SsooWorkspaceSection>}
    <Dialog open={!!editor} onOpenChange={value => { if (!value) void closeEditor(); }}><SsooWorkspaceDialogContent><DialogHeader><DialogTitle>{title} {editor?.mode === 'revoke' ? '회수' : '편집'}</DialogTitle><DialogDescription>{kind === 'organization' ? '선택한 조직의 유효 구성원에게 직접 적용하며 상위·하위 조직으로 상속하지 않습니다.' : editor?.mode === 'revoke' ? '차단 예외를 회수하면 다른 경로의 허용 권한이 다시 적용될 수 있습니다.' : '같은 기능에 허용과 차단이 겹치면 차단이 우선합니다.'}</DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-3">
        {editor?.mode !== 'revoke' ? <><SsooField group required label="대상"><SsooSearchableSelect label="대상" required value={targetId} disabled={!!fixedTargetId || !!editor?.row || mutation.isPending} onChange={setTargetId} options={editor?.row && !targets.some(item => item.id === targetId) ? [...targetOptions, { value: targetId, label: editor.row.targetName }] : targetOptions} /></SsooField>
          <SsooField required label="공통 권한"><NativeSelect required value={permissionCode} disabled={!!editor?.row || mutation.isPending} onChange={event => setPermissionCode(event.target.value)}><option value="">권한 선택</option>{editor?.row && !permissions.some(item => item.permissionCode === permissionCode) ? <option value={permissionCode}>{editor.row.permissionName} (중지)</option> : null}{permissions.map(item => <option key={item.permissionCode} value={item.permissionCode}>{item.permissionName} · {item.permissionCode}</option>)}</NativeSelect></SsooField>
          {kind === 'user' ? <SsooField label="예외 효과"><NativeSelect value={effect} disabled={mutation.isPending} onChange={event => setEffect(event.target.value as typeof effect)}><option value="grant">허용</option><option value="revoke">차단</option></NativeSelect></SsooField> : <SsooField label="적용 시작"><Input type="datetime-local" value={from} onChange={event => setFrom(event.target.value)} disabled={mutation.isPending} /></SsooField>}
          <SsooField label="적용 종료 (비워 두면 제한 없음)"><Input type="datetime-local" value={to} onChange={event => setTo(event.target.value)} disabled={mutation.isPending} /></SsooField>
        </> : <p className="text-sm">{editor.row?.targetName} · {editor.row?.permissionName} · {editor.row?.effect === 'grant' ? '허용' : '차단'} 기록을 회수합니다.</p>}
        <SsooField required label="변경 사유"><Textarea required maxLength={2000} value={reason} onChange={event => setReason(event.target.value)} disabled={mutation.isPending} /></SsooField>
        {dateIssue ? <SsooErrorNotice message={dateIssue} /> : null}
        {mutation.isError ? <SsooErrorNotice error={mutation.error} /> : null}
        <DialogFooter><Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => { void closeEditor(); }}>취소</Button><Button type="submit" disabled={mutation.isPending || !!dateIssue || !targetId || !permissionCode || !reason.trim()}>{mutation.isPending ? '처리 중...' : editor?.mode === 'revoke' ? '회수 실행' : '저장'}</Button></DialogFooter>
      </form>
    </SsooWorkspaceDialogContent></Dialog>{discardDialog}
  </>;
}
