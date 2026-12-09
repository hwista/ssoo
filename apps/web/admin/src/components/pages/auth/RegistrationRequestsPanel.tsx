'use client';
import { SsooFormGrid, SsooFormRegion, SsooEntityPickerField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter } from '@ssoo/web-shell';
import { useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooField, useSsooWorkspaceQueryValue, useSsooWorkspaceQueryUpdate } from '@ssoo/web-shell';
import { SsooWorkspaceResults, SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

import { useRef, useState } from 'react';
import type { AuthRegistrationRequestItem } from '@ssoo/types/common';
import { SsooGridText, SsooErrorNotice, SsooDataGrid, SsooWorkspaceSection, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogTitle, NativeSelect, Textarea } from '@ssoo/web-ui';
import { useApproveRegistrationRequest, useAssignableRoles, useRegistrationRequests, useRejectRegistrationRequest } from '@/hooks/queries/useAuthAdmin';
import { OperationHistoryButton } from '../access/OperationHistoryButton';

const labels: Record<string, string> = { pending: '대기', approved: '승인', rejected: '반려', expired: '만료' };
const date = (value?: string | null) => value ? new Date(value).toLocaleString('ko-KR') : '—';

/** The same registration program is available from authentication settings and the approval inbox. */
export function RegistrationRequestsPanel({ refreshInHeader = false }: { refreshInHeader?: boolean }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const targetRequestId = useSsooWorkspaceQueryValue('requestId');
  const updateQuery = useSsooWorkspaceQueryUpdate();
  const [status, setStatus] = useState('pending');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<AuthRegistrationRequestItem | null>(null);
  const query = useRegistrationRequests({ page: targetRequestId ? 1 : page, limit: 20, statusCode: status || undefined, requestId: targetRequestId });
  const total = query.data?.data?.total ?? 0;
  const items = query.data?.data?.data ?? [];
  const columns: SsooDataGridColumnDef<AuthRegistrationRequestItem>[] = [

    { id: 'status', accessorFn: item => labels[item.statusCode] ?? item.statusCode, dataType: 'text', header: '상태', size: 90, cell: ({row:{original:item}}) => labels[item.statusCode] },
    { id: 'name', accessorFn: item => `${item.email} ${item.displayName ?? ''}`, dataType: 'text', header: '이메일·표시명', size: 240, minSize: 200, flex: 1, cell: ({row:{original:item}}) => <SsooGridText primary={item.email} secondary={item.displayName || '—'} /> },
    { id: 'provider', header: '제공자·Tenant', size: 220, cell: ({row:{original:item}}) => <SsooGridText primary={item.providerCode} secondary={item.tenantId || '—'} /> },
    { id: 'date', accessorFn: item => item.requestedAt ?? null, dataType: 'dateString', header: '신청일', size: 190, cell: ({row:{original:item}}) => date(item.requestedAt) },
    { id: 'actions', actions: 'single', header: '작업', cell: ({row:{original:item}}) => <Button variant="outline" size="gridAction" onClick={() => setSelected(item)}>상세·처리</Button> },
  ];
  return <SsooWorkspaceSection layout="workspace" aria-label="가입 신청 관리" title="가입 신청" description="외부 계정 연결·생성을 승인합니다. 플랫폼 참여와 조직·서비스 이용 승인은 별도로 처리합니다.">
    <SsooWorkspaceFilters>
      {targetRequestId ? <><span className="text-sm">선택한 가입 신청 · 현재 상태</span><Button variant="outline" onClick={() => { updateQuery({ requestId: undefined }); setPage(1); }}>신청 대상 조건 해제</Button></> : <SsooWorkspaceFilterField label="가입 처리 상태"><NativeSelect value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}><option value="">전체</option>{Object.entries(labels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooWorkspaceFilterField>}
      {!refreshInHeader && <Button variant="outline" disabled={query.isFetching} onClick={() => query.refetch()}>가입 신청 새로고침</Button>}
    </SsooWorkspaceFilters>
    <SsooWorkspaceResults><SsooDataGrid gridId="admin.registration" preferenceScope={gridUserId} selectionScopeKey={`${page}:${status}`} getRowId={(row) => row.registrationRequestId} enableColumnFilters={false} columns={columns} data={items} loading={query.isLoading} error={query.error} onRetry={() => { void query.refetch(); }} heightMode="fill" density="comfortable" mobileSummaryColumns={['name', 'status', 'actions']} enableSorting={false} emptyState={targetRequestId ? "이 가입 신청을 찾을 수 없습니다. 대상 조건을 해제해 다른 신청을 확인하세요." : "해당하는 가입 신청이 없습니다."}
      pagination={{page: targetRequestId ? 1 : page, pageSize: 20, total: total, onPageChange: setPage, disabled: query.isFetching}} /></SsooWorkspaceResults>
    {selected && <RegistrationDecision key={selected.registrationRequestId} request={items.find(item => item.registrationRequestId === selected.registrationRequestId) ?? selected} onDone={() => setSelected(null)} />}
  </SsooWorkspaceSection>;
}

function RegistrationDecision({ request: initialRequest, onDone }: { request: AuthRegistrationRequestItem; onDone: () => void }) {
  const current = useRegistrationRequests({ page: 1, limit: 1, requestId: initialRequest.registrationRequestId });
  const currentRequest = current.data?.data?.data.find(item => item.registrationRequestId === initialRequest.registrationRequestId);
  const request = currentRequest ?? initialRequest;
  const verifiedPending = !current.isError && currentRequest?.statusCode === 'pending';
  const rechecking = current.isFetching;
  const onRecheck = () => current.refetch();
  const roles = useAssignableRoles();
  const actor = useAuthStore(state => state.user?.userId);
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const approve = useApproveRegistrationRequest();
  const reject = useRejectRegistrationRequest();
  const [roleCode, setRoleCode] = useState('user');
  const [memo, setMemo] = useState('');
  const pending = approve.isPending || reject.isPending;
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const dirty = memo.length > 0 || roleCode !== 'user';
  const canAct = verifiedPending && request.statusCode === 'pending' && !rechecking;
  const canActRef = useRef(canAct);
  canActRef.current = canAct;
  useSsooUnsavedChanges(dirty, pending);
  const canLeave = async () => !pending && (!dirty || await confirm({ title: '가입 신청 처리를 닫을까요?', description: '저장하지 않은 역할 선택과 처리 사유를 버립니다. 신청 상태는 변경하지 않습니다.', confirmLabel: '입력 버리고 닫기', cancelLabel: '계속 작성', destructive: true }));
  const close = async () => { if (await canLeave()) onDone(); };
  const decide = async (approved: boolean) => {
    if (pending || !canAct || !memo.trim() || !await confirm({ title: approved ? '가입 신청 승인' : '가입 신청 반려', description: `${request.email}의 신청을 ${approved ? '승인' : '반려'}합니다.`, confirmLabel: approved ? '가입 승인' : '가입 반려' })) return;
    if (!canActRef.current) return;
    try {
      const data = { roleCode, memo: memo.trim(), expectedUpdatedAt: request.updatedAt };
      if (approved) await approve.mutateAsync({ id: request.registrationRequestId, data });
      else await reject.mutateAsync({ id: request.registrationRequestId, data });
      onDone();
    } catch { /* The mutation error remains visible with the entered reason. */ }
  };
  return <><Dialog open onOpenChange={open => { if (!open) void close(); }}><SsooWorkspaceDialogContent size="detail">
    <DialogHeader><DialogTitle>가입 신청 상세</DialogTitle><DialogDescription>신청자 정보와 처리 결과를 확인하고 승인 또는 반려합니다.</DialogDescription></DialogHeader>

    <DialogBody>
      <div className="min-w-0 space-y-4 text-sm"><SsooFormGrid>
        <SsooFormRegion><dl className="space-y-2 break-words"><dt>신청자</dt><dd>{request.displayName || '—'} · {request.email}</dd><dt>외부 계정</dt><dd>{request.providerCode} · {request.tenantId} · {request.subjectId}</dd><dt>상태·시각</dt><dd>{labels[request.statusCode]} · 신청 {date(request.requestedAt)} · 처리 {date(request.decidedAt)}</dd><dt>처리 사유·운영자</dt><dd>{request.decisionMemo || '—'} · {request.decidedByUserId || '—'}</dd>{request.createdUserId && <><dt>연결 사용자</dt><dd>#{request.createdUserId}</dd></>}</dl></SsooFormRegion>
        <SsooFormRegion><OperationHistoryButton filter={{ category: 'registration', subjectId: request.registrationRequestId }} beforeNavigate={canLeave} onNavigate={onDone} /></SsooFormRegion>
        <SsooFormRegion><Button type="button" variant="outline" disabled={pending || rechecking} onClick={() => { void onRecheck(); }}>가입 신청 상태 새로고침</Button></SsooFormRegion>

        {request.statusCode !== 'pending' && dirty ? <SsooFormRegion><p role="status">이미 {labels[request.statusCode] ?? request.statusCode} 처리된 가입 신청입니다. 작성한 입력을 확인한 뒤 닫아 주세요.</p></SsooFormRegion> : null}
        {(request.statusCode === 'pending' || dirty) && <>
          {roles.isError && <SsooFormRegion><SsooErrorNotice error={roles.error} actions={[{ label: '승인 역할 다시 조회', onClick: () => roles.refetch() }]} /></SsooFormRegion>}
          <SsooEntityPickerField label="신규 계정의 플랫폼 기본 역할"
            scopeKey={`registration-role:${actor ?? ''}:${request.registrationRequestId}:${request.statusCode}`}
            open={rolePickerOpen} onOpenChange={value => { setRolePickerOpen(value); if (value) { setRoleSearch(''); setRoleQuery(''); } }}
            disabled={pending || !canAct || roles.isLoading}
            selection={{ key: roleCode, title: `${roles.data?.data?.find(item => item.roleCode === roleCode)?.roleName ?? '현재 역할 · 확인 필요'} (${roleCode})` }}
            query={roleSearch} onQueryChange={setRoleSearch} onSearch={setRoleQuery} placeholder="역할 이름 또는 코드"
            onSelect={role => { if (pending || !canActRef.current || !roles.data?.data?.some(item => item.roleCode === role.roleCode)) return false; if (role.roleCode === roleCode) return; setRoleCode(role.roleCode); }}
            picker={{
              items: (roles.data?.data ?? []).filter(item => `${item.roleName} ${item.roleCode}`.toLocaleLowerCase().includes(roleQuery.toLocaleLowerCase())),
              itemKey: item => item.roleCode, columnLabels: { title: '플랫폼 기본 역할', detail: '역할 코드' },
              describe: role => ({ title: role.roleName, detail: role.roleCode, selectLabel: `${role.roleName} 선택` }),
              loading: roles.isFetching, error: roles.error, errorActions: [{ label: '승인 역할 다시 조회', onClick: () => roles.refetch() }],
              empty: { message: '선택할 수 있는 플랫폼 기본 역할이 없습니다.' },
            }}
          />
          <SsooFormRegion><p className="text-xs text-muted-foreground">같은 이메일의 기존 계정에 연결하는 경우 기존 역할은 유지됩니다. 중지된 계정은 사용자 관리에서 상태를 먼저 확인하세요.</p></SsooFormRegion>
          <SsooField span="full" label="가입 승인·반려 사유" required><Textarea value={memo} onChange={event => setMemo(event.target.value)} maxLength={1000} disabled={pending || !canAct} /></SsooField>

        </>}
      </SsooFormGrid></div>
    </DialogBody>
    <DialogFooter feedback={(current.error || (request.statusCode === 'pending' && !current.error && !rechecking && !verifiedPending) || ((request.statusCode === 'pending' || dirty) && (approve.error || reject.error))) ? <>{current.error ? <SsooErrorNotice error={current.error} actions={[{ label: '가입 신청 상태 다시 확인', onClick: () => { void onRecheck(); }, disabled: rechecking }]} /> : null}{request.statusCode === 'pending' && !current.error && !rechecking && !verifiedPending ? <SsooErrorNotice message="대기 목록에서 이 가입 신청의 현재 상태를 확인할 수 없습니다. 다시 조회한 후 처리해 주세요. 입력은 유지됩니다." actions={[{ label: '가입 신청 상태 다시 확인', onClick: () => { void onRecheck(); }, disabled: rechecking }]} /> : null}{(request.statusCode === 'pending' || dirty) && <>{(approve.error || reject.error) && <SsooErrorNotice error={approve.error || reject.error} actions={[{ label: '가입 신청 상태 다시 확인', onClick: () => { void onRecheck(); }, disabled: pending || rechecking }]} />}</>}</> : null}>{request.statusCode === 'pending' || dirty ? <><Button type="button" disabled={pending || !canAct || !memo.trim() || !roles.data?.data?.some(role => role.roleCode === roleCode)} onClick={() => decide(true)}>가입 승인</Button><Button type="button" variant="outline" disabled={pending || !canAct || !memo.trim()} onClick={() => decide(false)}>가입 반려</Button><Button type="button" variant="outline" disabled={pending} onClick={() => { void close(); }}>취소</Button></> : <Button type="button" variant="outline" disabled={pending} onClick={() => { void close(); }}>닫기</Button>}
    </DialogFooter>

  </SsooWorkspaceDialogContent></Dialog>{dialog}</>;
}
