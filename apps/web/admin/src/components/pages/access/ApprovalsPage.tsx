'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter } from '@ssoo/web-shell';
import { SsooField, SsooWorkspaceDialogContent, useSsooUnsavedChanges, useSsooWorkspaceConfirm, useSsooWorkspaceView, useSsooWorkspaceQueryValue, useSsooWorkspaceQueryUpdate } from '@ssoo/web-shell';
import { SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { getAdminBreadcrumb } from '@/components/layout/navigation';

import { RegistrationRequestsPanel } from '../auth/RegistrationRequestsPanel';
import { useRef, useState } from 'react';
import { useQueryClient, useIsFetching } from '@tanstack/react-query';
import { authAdminKeys } from '@/hooks/queries/useAuthAdmin';
import type { OnboardingRequest, OnboardingRequestKind, OnboardingRequestStatus, OnboardingRoleCode, OnboardingSnapshot } from '@ssoo/types/common';
import { usePlatformAccess } from '@ssoo/web-auth';
import { Button, Dialog, DialogDescription, DialogTitle, Input, NativeSelect } from '@ssoo/web-ui';
import { SsooErrorNotice, SsooWorkspacePage, SsooWorkspaceCollection, SsooWorkspaceSection } from '@ssoo/web-shell';
import { useApprovalReviews, useDecideParticipationRequest } from '@/hooks/queries/useParticipation';
import { REQUEST_STATUS_LABELS, ROLE_LABELS, SERVICE_LABELS, requestOrganizationLabel } from './RequestHistory';

export function ApprovalsPage({ path = '' }: { path?: string }) {
  const queryClient = useQueryClient();
  const targetRequestId = useSsooWorkspaceQueryValue('requestId');
  const updateQuery = useSsooWorkspaceQueryUpdate();
  const registrationFetching = useIsFetching({ queryKey: [...authAdminKeys.all, 'registration-requests'] });
  const requestedView = new URLSearchParams(path.split('?')[1]).get('view');
  const access = usePlatformAccess();
  const [view, setView] = useSsooWorkspaceView<'participation' | 'registration'>('view', access?.snapshot.isPlatformAdmin && requestedView === 'registration' ? 'registration' : 'participation', access?.snapshot.isPlatformAdmin ? ['participation', 'registration'] : ['participation'], { resetParameters: ['requestId'] });
  const [status, setStatus] = useState<OnboardingRequestStatus>('pending');
  const [kind, setKind] = useState<OnboardingRequestKind | ''>('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<OnboardingRequest | null>(null);
  const query = useApprovalReviews({ status, kind: kind || undefined, page: targetRequestId ? 1 : page, requestId: targetRequestId }, view === 'participation');
  if (!access) return null;
  const { snapshot } = access;
  const total = query.data?.meta.total ?? 0;
  return <SsooWorkspacePage compact breadcrumbItems={getAdminBreadcrumb("/approvals")} scrollBody title="공통 신청 처리" description="담당 조직·서비스의 신청을 승인하거나 반려하고 처리 내역을 확인합니다."
    viewTabs={snapshot.isPlatformAdmin ? { ariaLabel: '승인 업무 선택', items: [{ id: 'participation', label: '조직·서비스 신청' }, { id: 'registration', label: '계정 가입 신청' }], activeItemId: view, onItemSelect: item => setView(item.id as typeof view) } : undefined}
    headerActions={{ extraActions: [{ label: '승인함 새로고침', variant: 'outline', onClick: () => { if (view === 'registration') void queryClient.refetchQueries({ queryKey: [...authAdminKeys.all, 'registration-requests'], type: 'active' }); else void query.refetch(); }, disabled: (view === 'registration' ? registrationFetching > 0 : query.isFetching) || !snapshot.canReview }] }}>
    {snapshot.isPlatformAdmin && view === 'registration' ? <RegistrationRequestsPanel refreshInHeader /> : !snapshot.canReview ? <SsooErrorNotice message="담당 범위의 승인 권한이 없습니다. 플랫폼 관리자에게 승인 권한 위임을 요청해 주세요." /> : <>
      <SsooWorkspaceCollection viewport="workspace" label="조직·서비스 신청 목록"
        description="현재 승인 권한이 있는 범위만 조회됩니다. 본인 신청은 다른 승인자가 처리합니다."
        filters={<SsooWorkspaceFilters>
        {targetRequestId ? <><span className="text-sm">선택한 신청 #{targetRequestId} · 현재 상태</span><Button variant="outline" onClick={() => { updateQuery({ requestId: undefined }); setPage(1); }}>신청 대상 조건 해제</Button></> : <>
        <SsooWorkspaceFilterField label={<> 처리 상태 </>}> <NativeSelect value={status} onChange={(event) => { setStatus(event.target.value as OnboardingRequestStatus); setPage(1); }}>{Object.entries(REQUEST_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooWorkspaceFilterField>
        <SsooWorkspaceFilterField label={<> 신청 유형 </>}> <NativeSelect value={kind} onChange={(event) => { setKind(event.target.value as typeof kind); setPage(1); }}><option value="">전체 유형</option><option value="membership">조직 소속</option><option value="organization">조직 생성</option><option value="service">서비스 이용</option></NativeSelect></SsooWorkspaceFilterField>
        </>}
        </SsooWorkspaceFilters>}
        items={query.data?.data} itemKey={request => request.id}
        renderItem={request => <ApprovalRow request={request} snapshot={snapshot} onDecide={() => setSelected(request)} />}
        loading={query.isPending} loadingMessage="신청 내역을 불러오고 있습니다…"
        error={query.error} errorActions={[{ label: '다시 조회', onClick: () => query.refetch() }]}
        empty={{ message: targetRequestId ? '이 신청을 찾을 수 없거나 현재 승인 권한 범위에 없습니다.' : status === 'pending' ? '현재 조건에 처리할 대기 신청이 없습니다.' : '현재 조건에 해당하는 처리 내역이 없습니다.',
          description: targetRequestId ? '대상 조건을 해제해 담당 범위의 신청을 확인할 수 있습니다.' : '처리 상태나 신청 유형을 바꿔 다른 내역을 확인할 수 있습니다.',
          actions: !targetRequestId && status === 'pending' ? <Button variant="outline" onClick={() => { setStatus('approved'); setPage(1); }}>승인 완료 내역 보기</Button> : null }}
        pagination={{ page: targetRequestId ? 1 : page, pageSize: query.data?.meta.limit ?? 20, total, onPageChange: setPage, disabled: query.isFetching }}
      />
    </>}
    {selected && <ApprovalDecision key={selected.id} request={query.data?.data.find(item => item.id === selected.id) ?? selected} snapshot={snapshot} onRecheck={() => Promise.all([access.refresh(), query.refetch()])} rechecking={access.refreshing || query.isFetching} onClose={() => setSelected(null)} />}
  </SsooWorkspacePage>;
}

function ApprovalRow({ request, snapshot, onDecide }: { request: OnboardingRequest; snapshot: OnboardingSnapshot; onDecide: () => void }) {
  return <SsooWorkspaceSection as="article" aria-label={`${request.userName} ${request.serviceCode ? SERVICE_LABELS[request.serviceCode] : '조직'} 신청`}>
    <h2 className="break-words font-semibold">{request.userName} · {requestOrganizationLabel(request, snapshot)} · {request.serviceCode ? SERVICE_LABELS[request.serviceCode] : request.kind === 'organization' ? '조직 생성' : '조직 소속'}</h2>
    <p>{REQUEST_STATUS_LABELS[request.status]} · 신청 {new Date(request.createdAt).toLocaleString('ko-KR')}</p>
    <p className="break-words">신청 사유: {request.message}</p>
    {request.decisionMessage ? <p className="break-words">처리 사유: {request.decisionMessage}</p> : null}
    {request.decidedAt ? <p>처리 {new Date(request.decidedAt).toLocaleString('ko-KR')}</p> : null}
    {request.status === 'pending' && <Button onClick={onDecide}>승인·반려</Button>}
  </SsooWorkspaceSection>;
}

function ApprovalDecision({ request: initialRequest, snapshot, onClose, onRecheck: refreshList, rechecking: listRefreshing }: { request: OnboardingRequest; snapshot: OnboardingSnapshot; onClose: () => void; onRecheck: () => void | Promise<unknown>; rechecking: boolean }) {
  const current = useApprovalReviews({ requestId: initialRequest.id, status: 'pending', page: 1 });
  const currentRequest = current.data?.data.find(item => item.id === initialRequest.id);
  const request = currentRequest ?? initialRequest;
  const verifiedPending = !current.isError && currentRequest?.status === 'pending';
  const rechecking = listRefreshing || current.isFetching;
  const onRecheck = () => Promise.all([refreshList(), current.refetch()]);
  const decision = useDecideParticipationRequest();
  const [message, setMessage] = useState('');
  const [role, setRole] = useState<OnboardingRoleCode>('user');
  const canAct = snapshot.canReview && verifiedPending && request.status === 'pending' && !rechecking;
  const canActRef = useRef(canAct);
  canActRef.current = canAct;
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const dirty = Boolean(message) || role !== 'user';
  useSsooUnsavedChanges(dirty, decision.isPending);
  const close = async () => {
    if (decision.isPending || (dirty && !await confirm({ title: '신청 처리 입력 취소', description: '작성한 처리 사유와 역할 선택을 버릴까요?', confirmLabel: '입력 버리기', cancelLabel: '계속 작성', destructive: true }))) return;
    onClose();
  };
  const submit = async (value: 'approve' | 'reject') => {
    if (decision.isPending || !canAct || !message.trim()) return;
    const label = value === 'approve' ? '승인' : '반려';
    if (!await confirm({ title: `신청 ${label}`, description: `${request.userName} 님의 ${requestOrganizationLabel(request, snapshot)} 신청을 ${label}합니다.`, confirmLabel: `${label} 실행` })) return;
    if (!canActRef.current) return;
    decision.mutate({ id: request.id, decision: value, message: message.trim(), ...(value === 'approve' ? { roleCode: role } : {}) }, { onSuccess: onClose });
  };
  return <><Dialog open onOpenChange={open => { if (!open) void close(); }}><SsooWorkspaceDialogContent size="detail">
    <DialogHeader><DialogTitle>신청 승인·반려</DialogTitle><DialogDescription>{request.userName} · {requestOrganizationLabel(request, snapshot)} · {request.serviceCode ? SERVICE_LABELS[request.serviceCode] : request.kind === 'organization' ? '조직 생성' : '조직 소속'}</DialogDescription></DialogHeader>

    <DialogBody><SsooFormGrid>
      <SsooFormRegion><p className="break-words text-sm">신청 사유: {request.message}</p></SsooFormRegion>
      {request.status !== 'pending' && <SsooFormRegion><p role="status">이미 {REQUEST_STATUS_LABELS[request.status]} 처리된 신청입니다. 작성한 입력을 확인한 뒤 닫아 주세요.</p></SsooFormRegion>}

      <SsooFormRegion><p className="text-sm text-muted-foreground">승인하면 신청한 {request.kind === 'service' ? '서비스 이용권' : request.kind === 'membership' ? '조직 소속' : '조직'}이 반영됩니다. 반려하면 사유와 함께 처리가 종료됩니다.</p></SsooFormRegion>
      {request.kind === 'service' ? <SsooField label="부여할 서비스 역할"><NativeSelect disabled={decision.isPending || !canAct} value={role} onChange={(event) => setRole(event.target.value as OnboardingRoleCode)}>{Object.entries(ROLE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooField> : null}
      <SsooField span="full" label="승인·반려 사유"><Input disabled={decision.isPending || !canAct} name={`approval-decision-${request.id}`} autoComplete="off" required maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} /></SsooField>
    </SsooFormGrid></DialogBody>
    <DialogFooter feedback={(current.error || (snapshot.canReview && !current.error && !rechecking && !verifiedPending && request.status === 'pending') || !snapshot.canReview || decision.error) ? <>{current.error ? <SsooErrorNotice error={current.error} actions={[{ label: '신청 상태 다시 확인', onClick: () => { void onRecheck(); }, disabled: rechecking }]} /> : null}{snapshot.canReview && !current.error && !rechecking && !verifiedPending && request.status === 'pending' && <SsooErrorNotice message="대기 목록에서 이 신청의 현재 상태를 확인할 수 없습니다. 다시 조회한 후 처리해 주세요. 입력은 유지됩니다." actions={[{ label: '신청 상태 다시 확인', onClick: onRecheck, disabled: rechecking }]} />}{!snapshot.canReview && <SsooErrorNotice message="승인 권한이 변경되어 실행할 수 없습니다. 작성한 입력은 유지됩니다." actions={[{ label: rechecking ? '확인 중…' : '승인 권한 다시 확인', onClick: onRecheck, disabled: rechecking }]} />}{decision.error ? <SsooErrorNotice error={decision.error} /> : null}</> : null}><Button type="button" variant="outline" disabled={decision.isPending || rechecking} onClick={() => { void onRecheck(); }}>상태 새로고침</Button><Button type="button" variant="outline" disabled={decision.isPending} onClick={() => { void close(); }}>닫기</Button><Button type="button" disabled={decision.isPending || !canAct || !message.trim()} onClick={() => { void submit('approve'); }}>승인</Button><Button type="button" variant="outline" disabled={decision.isPending || !canAct || !message.trim()} onClick={() => { void submit('reject'); }}>반려</Button>
    </DialogFooter>

  </SsooWorkspaceDialogContent></Dialog>{dialog}</>;
}
