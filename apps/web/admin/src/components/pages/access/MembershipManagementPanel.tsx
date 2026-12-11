'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter, SsooWorkspaceDialogForm as DialogForm } from '@ssoo/web-shell';
import { useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooField } from '@ssoo/web-shell';
import { SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { SsooWorkspaceSection } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { getAdminBreadcrumb } from '@/components/layout/navigation';

import { ProgramContext } from './ProgramContext';
import { periodIssue, programPath } from './program-context';
import { useTabStore } from '@/stores/tab.store';
import { getAdminTabOptions } from '@/components/layout/navigation';
import { useRef, useState, type FormEvent } from 'react';
import type { ManagedMembership, ParticipationFilter } from '@ssoo/types/common';
import { Badge, Button, Checkbox, Dialog, DialogDescription, DialogTitle, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { SsooGridText, SsooGridActions, SsooErrorNotice, SsooSearchInput, SsooDataWorkspacePage, SsooDataWorkspaceToolbar, SsooDataGrid, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { useManagedMemberships, useParticipationCommand } from '@/hooks/queries/useParticipationManagement';
import { useCodesByGroup } from '@/hooks/queries/useCodes';
import { OperationHistoryButton } from './OperationHistoryButton';
import { ParticipationTargets, toIsoInput, toLocalInput } from './ParticipationTargets';

type MembershipAction = 'create' | 'edit' | 'transfer' | 'end';
const labels: Record<MembershipAction, string> = { create: '소속 배치', edit: '소속 변경', transfer: '조직 이동', end: '소속 종료' };

export function MembershipManagementPanel({ userId, organizationId, onNavigate, standalone = false }: { userId?: string; organizationId?: string; onNavigate?: () => void; standalone?: boolean }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const openTab = useTabStore(state => state.openTab);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<ParticipationFilter['status']>('active');
  const [editor, setEditor] = useState<{ action: MembershipAction; row?: ManagedMembership } | null>(null);
  const [notice, setNotice] = useState('');
  const list = useManagedMemberships({ userId, organizationId, search, page, status });
  const columns: SsooDataGridColumnDef<ManagedMembership>[] = [
    { accessorKey: 'userName', header: '사용자', size: 150 },
    { accessorKey: 'organizationName', header: '조직', size: 180, minSize: 160, flex: 1, dataType: 'text' },
    { id: 'status', accessorFn: row => row.effective ? '유효' : row.inactiveReason || (!row.isActive ? '소속 종료' : '현재 유효하지 않음'), dataType: 'text', header: '상태', size: 150, minSize: 150, cell: ({ row: { original: row } }) => <Badge variant={row.effective ? 'default' : 'outline'}>{row.effective ? '유효' : row.inactiveReason || (!row.isActive ? '소속 종료' : '현재 유효하지 않음')}</Badge> },
    { id: 'kind', header: '구분', size: 120, cell: ({ row: { original: row } }) => <>{row.isPrimary ? '주 소속' : '겸직'}{row.isLeader ? ' · 리더' : ''}{row.positionCode ? ` · ${row.positionCode}` : ''}</> },
    { id: 'period', header: '유효기간', size: 200, cell: ({ row: { original: row } }) => <SsooGridText primary={row.effectiveFrom ? new Date(row.effectiveFrom).toLocaleString('ko-KR') : '시작 제한 없음'} secondary={row.effectiveTo ? new Date(row.effectiveTo).toLocaleString('ko-KR') : '종료 제한 없음'} /> },
    { id: 'actions', actions: 'group', header: '작업', cell: ({ row: { original: row } }) => <SsooGridActions primary={<Button variant="outline" size="gridAction" disabled={list.isFetching} onClick={() => setEditor({ action: row.isActive ? 'edit' : 'create', row })}>{row.isActive ? labels.edit : '다시 배치'}</Button>}>{row.isActive ? (['transfer', 'end'] as const).map(action => <Button key={action} variant="link" size="gridLink" disabled={list.isFetching} onClick={() => setEditor({ action, row })}>{labels[action]}</Button>) : null}<OperationHistoryButton size="gridAction" filter={{ category: 'membership', subjectId: row.id }} onNavigate={onNavigate} /></SsooGridActions> },
  ];
  const toolbar = { collapseOnMobile: true, filterSummary: [search ? `검색: ${search}` : '', status === 'active' ? '미종료 기록 (실제 유효 상태는 목록에서 확인)' : status === 'inactive' ? '종료·회수 기록' : '전체 기록'].filter(Boolean).join(' · '), actions: [
    { label: '새로고침', variant: 'outline' as const, onClick: () => { void list.refetch(); }, disabled: list.isFetching },
    ...(userId ? [{ label: '서비스 이용권 관리 열기', href: programPath('/service-grants', { userId, organizationId }), variant: 'link' as const, onClick: () => openTab(getAdminTabOptions(programPath('/service-grants', { userId, organizationId }))) }] : []),
    { label: '소속 배치', onClick: () => setEditor({ action: 'create' }), disabled: list.isFetching || list.isError },
  ], filterSlot: <SsooWorkspaceFilters>
    <SsooWorkspaceFilterField label="사용자 검색" size="wide"><SsooSearchInput id={`membership-search-${userId ?? organizationId ?? 'all'}`} name="membership-directory-query" ariaLabel="소속 사용자 또는 조직 검색" intent="data-filter" placeholder="사용자 또는 조직 이름" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} /></SsooWorkspaceFilterField>
    <SsooWorkspaceFilterField label="기록 상태"><NativeSelect aria-label="소속 기록 상태" value={status} onChange={event => { setStatus(event.target.value as ParticipationFilter['status']); setPage(1); }}><option value="all">전체 기록</option><option value="active">미종료 기록</option><option value="inactive">종료 기록</option></NativeSelect></SsooWorkspaceFilterField>
  </SsooWorkspaceFilters> };
  const table = { gridId: "admin.memberships", preferenceScope: gridUserId, selectionScopeKey: `${userId}:${organizationId}:${search}:${page}:${status}`, getRowId: (row: ManagedMembership) => row.id, enableColumnFilters: false, columns, data: list.data?.items ?? [], fitViewport: true, heightMode: 'bounded' as const, density: 'comfortable' as const, mobileSummaryColumns: ['userName', 'organizationName', 'kind', 'period', 'status', 'actions'], loading: list.isLoading, error: list.error, onRetry: () => { void list.refetch(); }, enableSorting: false,
    pagination: { page, pageSize: 20, total: list.data?.total ?? 0, onPageChange: setPage, disabled: list.isFetching }, emptyState: '조건에 맞는 소속이 없습니다.' };
  const feedback = <>{(userId || organizationId) && <ProgramContext context={{ userId, organizationId }} basePath="/memberships" />}{notice ? <p role="status" className="text-sm">{notice}</p> : null}</>;
  const dialog = editor ? <MembershipEditor {...editor} userId={userId} organizationId={organizationId} onClose={() => setEditor(null)} onSaved={() => { setNotice(`${labels[editor.action]} 처리가 완료되었습니다.`); setEditor(null); }} /> : null;
  return <>
    {standalone ? <SsooDataWorkspacePage compact title="사용자 소속 관리" description="사용자와 조직의 소속을 조회하고 배치·겸직·조직 이동·종료를 처리합니다." breadcrumbItems={getAdminBreadcrumb('/memberships')} toolbar={toolbar} statusSlot={feedback}>
      <SsooDataGrid {...table} heightMode="fill" />
    </SsooDataWorkspacePage> : <SsooWorkspaceSection  aria-label="사용자 소속 관리" title="사용자 소속"><p className="text-sm text-muted-foreground">배치·겸직·조직 이동과 소속 종료를 관리합니다.</p><SsooDataWorkspaceToolbar {...toolbar} />{feedback}<div className="min-w-0"><SsooDataGrid {...table} /></div></SsooWorkspaceSection>}
    {dialog}
  </>;
}

function MembershipEditor({ action, row, userId: fixedUser, organizationId: fixedOrganization, onClose, onSaved }: {
  action: MembershipAction; row?: ManagedMembership; userId?: string; organizationId?: string; onClose: () => void; onSaved: () => void;
}) {
  const command = useParticipationCommand();
  const [userId, setUserId] = useState(row?.userId ?? fixedUser ?? '');
  const [organizationId, setOrganizationId] = useState(action === 'transfer' ? '' : row?.organizationId ?? fixedOrganization ?? '');
  const [targetErrors, setTargetErrors] = useState<{ user?: string; organization?: string }>({});
  const userTrigger = useRef<HTMLButtonElement>(null);
  const organizationTrigger = useRef<HTMLButtonElement>(null);
  const [primary, setPrimary] = useState(row?.isPrimary ?? false);
  const [leader, setLeader] = useState(row?.isLeader ?? false);
  const [position, setPosition] = useState(row?.positionCode ?? '');
  const dutyCodes = useCodesByGroup('ORG_DUTY');
  const dutyOptions = (dutyCodes.data?.data ?? []).filter(code => code.isActive).sort((left, right) => left.sortOrder - right.sortOrder);
  const [from, setFrom] = useState(toLocalInput(action === 'create' ? null : row?.effectiveFrom ?? null));
  const [to, setTo] = useState(toLocalInput(action === 'create' ? null : row?.effectiveTo ?? null));
  const [reason, setReason] = useState('');
  const [baseline] = useState(() => JSON.stringify([userId, organizationId, primary, leader, position, from, to, reason]));
  const dirty = JSON.stringify([userId, organizationId, primary, leader, position, from, to, reason]) !== baseline;
  useSsooUnsavedChanges(dirty, command.isPending);
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const close = async () => {
    if (command.isPending) return;
    if (dirty && !await confirm({ title: '작성 중인 변경을 닫을까요?', description: '저장하지 않은 대상·기간·처리 사유를 버립니다.', confirmLabel: '변경 버리고 닫기', cancelLabel: '계속 편집', destructive: true })) return;
    onClose();
  };
  const dateIssue = action === 'create' || action === 'edit' ? periodIssue(from, to) : null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (command.isPending || ((action === 'create' || action === 'edit') && periodIssue(from, to))) return;
    if (action === 'create' || action === 'transfer') {
      const errors = { user: !userId ? '사용자를 선택해 주세요.' : undefined, organization: !organizationId ? '조직을 선택해 주세요.' : undefined };
      setTargetErrors(errors);
      if (errors.user || errors.organization) {
        (errors.user ? userTrigger : organizationTrigger).current?.focus();
        return;
      }
    }
    const fields = { isPrimary: primary, isLeader: leader, positionCode: position || null, effectiveFrom: toIsoInput(from), effectiveTo: toIsoInput(to), reason };
    try {
      if (action === 'create') await command.mutateAsync({ kind: 'membership.create', data: { ...fields, userId, organizationId } });
      else if (row && action === 'edit') await command.mutateAsync({ kind: 'membership.update', id: row.id, data: { ...fields, expectedUpdatedAt: row.updatedAt } });
      else if (row && action === 'end') await command.mutateAsync({ kind: 'membership.end', id: row.id, data: { reason, expectedUpdatedAt: row.updatedAt } });
      else if (row) await command.mutateAsync({ kind: 'membership.transfer', id: row.id, data: { organizationId, reason, expectedUpdatedAt: row.updatedAt } });
      onSaved();
    } catch { /* Preserve the form and mutation error for correction or refresh. */ }
  };
  return <><Dialog open onOpenChange={(open) => { if (!open) void close(); }}><SsooWorkspaceDialogContent size="detail">
    <DialogHeader><DialogTitle>{labels[action]}</DialogTitle><DialogDescription>{row ? `${row.userName} · ${row.organizationName}` : '활성 사용자와 조직을 선택해 소속을 배치합니다.'}</DialogDescription></DialogHeader>

    <DialogForm onSubmit={submit}><DialogBody><SsooFormGrid>
      {action !== 'end' ? <ParticipationTargets userId={userId} organizationId={organizationId} onUser={value => { setUserId(value); setTargetErrors(current => ({ ...current, user: undefined })); }} onOrganization={value => { setOrganizationId(value); setTargetErrors(current => ({ ...current, organization: undefined })); }} userError={targetErrors.user} organizationError={targetErrors.organization} userTriggerRef={userTrigger} organizationTriggerRef={organizationTrigger} lockUser={Boolean(row || fixedUser)} lockOrganization={action === 'edit' || (action === 'create' && Boolean(fixedOrganization))} disabled={command.isPending} /> : null}{action === 'create' || action === 'edit' ? <>
        <SsooFormRegion><div className="flex flex-wrap gap-4 text-sm"><label className="flex items-center gap-2"><Checkbox checked={primary} disabled={command.isPending} onCheckedChange={(value) => setPrimary(value === true)} />주 소속</label><label className="flex items-center gap-2"><Checkbox checked={leader} disabled={command.isPending} onCheckedChange={(value) => setLeader(value === true)} />조직 리더</label></div></SsooFormRegion>
        <SsooField label="조직 내 직책 (선택)" hint={<>{dutyCodes.isError ? <SsooErrorNotice as="span" compact error={dutyCodes.error} actions={[{ label: '직책 목록 다시 조회', onClick: () => { void dutyCodes.refetch(); } }]} /> : 'AM은 BMS에서 소속 사업부 전체를 봅니다. 직급은 사용자 정보에서 관리합니다.'}</>}>
          {control => <NativeSelect {...control} value={position} disabled={command.isPending || dutyCodes.isLoading || dutyCodes.isError} onChange={(event) => setPosition(event.target.value)}>
            <option value="">{dutyCodes.isLoading ? '직책 목록 확인 중…' : '직책 없음'}</option>
            {position && !dutyOptions.some(code => code.codeValue === position) ? <option value={position}>{position} · 기존 값(목록에 없음)</option> : null}
            {dutyOptions.map(code => <option key={code.codeValue} value={code.codeValue}>{code.displayNameKo}</option>)}
          </NativeSelect>}
        </SsooField>
        <><SsooField label="시작일시"><Input type="datetime-local" value={from} disabled={command.isPending} onChange={(event) => setFrom(event.target.value)} /></SsooField><SsooField label="종료일시"><Input type="datetime-local" value={to} disabled={command.isPending} onChange={(event) => setTo(event.target.value)} /></SsooField></>
      </> : <SsooFormRegion><p className="text-sm">기존 소속을 종료하고 해당 조직의 이용권과 승인 위임을 회수합니다.{action === 'transfer' ? ' 새 조직의 서비스 이용권은 별도로 부여해 주세요.' : ' 다른 조직 소속과 업무 기록은 유지합니다.'}</p></SsooFormRegion>}<SsooField span="full" label="처리 사유"><Textarea required maxLength={2000} value={reason} disabled={command.isPending} onChange={(event) => setReason(event.target.value)} /></SsooField>{dateIssue ? <SsooFormRegion><SsooErrorNotice message={dateIssue} /></SsooFormRegion> : null}
    </SsooFormGrid></DialogBody>
      <DialogFooter feedback={command.isError ? <SsooErrorNotice error={command.error} /> : null}><Button type="button" variant="outline" disabled={command.isPending} onClick={() => { void close(); }}>닫기</Button><Button type="submit" disabled={command.isPending || !!dateIssue || !reason.trim() || (action === 'edit' && (!userId || !organizationId))}>{command.isPending ? '처리 중…' : labels[action]}</Button>
      </DialogFooter>
    </DialogForm>

  </SsooWorkspaceDialogContent></Dialog>{dialog}</>;
}
