'use client';

import { SsooFormGrid, SsooField, SsooWorkspaceDisclosure, SsooEntityPickerField, SsooErrorNotice } from '@ssoo/web-shell';
import { SsooGridText, SsooDataGrid } from '@ssoo/web-shell';

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Clock3, Eye, EyeOff, FileText, Inbox, Loader2, ShieldCheck, Trash2, UserCheck, Users, XCircle } from 'lucide-react';
import type {
  CreateDmsDocumentDirectGrantPayload,
  DmsDocumentAccessRequestRole,
  DmsDocumentAccessRequestSummary,
  DmsManagedDocumentSummary,
  DocumentPermissionGrant,
  DocumentVisibilityScope,
} from '@ssoo/types/dms';
import { EmptyState, ErrorState, LoadingState } from '@/components/common/StateDisplay';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import {
  useApproveDocumentAccessRequestMutation,
  useCancelDocumentAccessRequestMutation,
  useCreateDirectGrantMutation,
  useDocumentAccessInboxQuery,
  useManageableDocumentsQuery,
  useMyDocumentAccessRequestsQuery,
  useRejectDocumentAccessRequestMutation,
  useRevokeDocumentGrantMutation,
  useTransferDocumentOwnershipMutation,
  useUpdateDocumentVisibilityMutation,
} from '@/features/access';
import { useAccessStore } from '@/stores';
import { useAuthStore } from '@/stores/auth.store';
import { ServiceOrganizationSelect } from '@ssoo/web-auth';
import { DMS_ACCESS_REQUEST_FOCUS_EVENT } from '@/lib/notification-events';
import { NativeSelect, Textarea } from '@ssoo/web-ui';

type RequestStatus = DmsDocumentAccessRequestSummary['status'];
const ACCESS_ROLE_OPTIONS: Array<{ value: DmsDocumentAccessRequestRole; label: string }> = [
  { value: 'read', label: '읽기' },
  { value: 'write', label: '쓰기' },
];

interface RequestActionDraft {
  responseMessage: string;
  grantExpiresAt: string;
}

const STATUS_META: Record<RequestStatus, {
  label: string;
  className: string;
}> = {
  pending: {
    label: '대기 중',
    className: 'ssoo-tone-warning-surface',
  },
  approved: {
    label: '승인됨',
    className: 'ssoo-tone-success-surface',
  },
  rejected: {
    label: '거절됨',
    className: 'ssoo-tone-danger-surface',
  },
  expired: {
    label: '만료됨',
    className: 'border-ssoo-content-border ssoo-settings-subtle-surface ssoo-text-primary-70',
  },
  cancelled: {
    label: '취소됨',
    className: 'ssoo-tone-warning-surface',
  },
  revoked: {
    label: '회수됨',
    className: 'ssoo-tone-warning-surface',
  },
};

function formatDateTime(value?: string) {
  if (!value) return '-';

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return parsed.toLocaleString('ko-KR', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatAccessRole(role: DmsDocumentAccessRequestRole) {
  return role === 'write' ? '쓰기' : '읽기';
}

function SummaryCard({
  title,
  value,
  icon,
}: {
  title: string;
  value: string | number;
  icon: ReactNode;
}) {
  return (
    <article className="min-w-0 rounded-lg border border-ssoo-content-border bg-card px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 break-words">
          <p className="break-keep text-badge text-ssoo-primary/70">{title}</p>
          <p className="mt-1 text-title-card text-ssoo-primary">{value}</p>
        </div>
        <div className="shrink-0 rounded-full border border-ssoo-content-border bg-ssoo-content-bg p-1 text-ssoo-primary">
          {icon}
        </div>
      </div>
    </article>
  );
}

function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <Badge variant="outline" className={cn('rounded-full px-2 py-0.5', STATUS_META[status].className)}>
      {STATUS_META[status].label}
    </Badge>
  );
}

function formatVisibilityScope(scope: DmsManagedDocumentSummary['visibilityScope']) {
  switch (scope) {
    case 'public':
      return '공개';
    case 'organization':
      return '조직 공개';
    case 'self':
      return '소유자 전용';
    default:
      return '레거시';
  }
}

function formatSyncStatus(scope: DmsManagedDocumentSummary['syncStatusCode']) {
  return scope === 'repair_needed' ? '메타 보정 필요' : '정상 동기화';
}

function formatGrantRole(role: string) {
  switch (role) {
    case 'read': return '읽기';
    case 'write': return '쓰기';
    case 'manage': return '관리';
    default: return role;
  }
}

function formatGrantPrincipal(grant: DocumentPermissionGrant) {
  const name = grant.principalDisplayName?.trim();
  const loginId = grant.principalLoginId?.trim();
  if (name && loginId && name !== loginId) return `${name} (${loginId})`;
  if (name || loginId) return name || loginId || '';
  const kind = { user: '사용자', organization: '조직', team: '팀', group: '그룹' }[grant.principalType];
  return `${kind} ${grant.principalId}`;
}

function formatGrantPeriod(grant: DocumentPermissionGrant) {
  if (!grant.expiresAt) return '무기한';
  return new Date(grant.expiresAt).getTime() <= Date.now() ? '만료' : '기간 내';
}

function formatGrantSource(source?: string) {
  switch (source) {
    case 'request': return '요청 승인';
    case 'direct': return '직접 부여';
    case 'share': return '공유';
    case 'migration': return '마이그레이션';
    case 'owner-default': return '소유자 기본';
    default: return '-';
  }
}

function GrantAction({
  grant,
  documentId,
  isOwnerGrant,
  onRevoke,
  isRevoking,
}: {
  grant: DocumentPermissionGrant;
  documentId: string;
  isOwnerGrant: boolean;
  onRevoke: (documentId: string, grantId: string) => void;
  isRevoking: boolean;
}) {
  return <>
        {grant.grantId && !isOwnerGrant ? (
          <Button
            variant="dangerGhost"
            size="gridAction"
            disabled={isRevoking}
            onClick={() => onRevoke(documentId, grant.grantId!)}
          >
            {isRevoking
              ? <Loader2 className="h-3 w-3 animate-spin" />
              : <Trash2 className="h-3 w-3" />
            }
            취소
          </Button>
        ) : isOwnerGrant ? (
          <span className="text-badge text-ssoo-primary/40">소유자</span>
        ) : null}
       </>;
}

function ManagedDocumentCard({
  document,
  onToggleVisibility,
  isTogglingVisibility,
  onTransferOwnership,
  isTransferring,
  onRevokeGrant,
  isRevoking,
  revokingGrantId,
}: {
  document: DmsManagedDocumentSummary;
  onToggleVisibility: (documentId: string, newScope: DocumentVisibilityScope, targetOrgId?: string) => void;
  isTogglingVisibility: boolean;
  onTransferOwnership: (documentId: string, newOwnerLoginId: string) => void;
  isTransferring: boolean;
  onRevokeGrant: (documentId: string, grantId: string) => void;
  isRevoking: boolean;
  revokingGrantId: string | null;
}) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const canToggle = document.visibilityScope !== 'legacy';
  const nextScope = document.visibilityScope === 'self' ? 'organization' : 'self';
  const accessToken = useAuthStore(state => state.accessToken);
  const [selectingOrganization, setSelectingOrganization] = useState(false);
  const [organizationId, setOrganizationId] = useState(document.targetOrgId ?? '');
  const [showTransferForm, setShowTransferForm] = useState(false);
  const [transferLoginId, setTransferLoginId] = useState('');
  const [showGrants, setShowGrants] = useState(false);

  return (
    <article className="rounded-lg border border-ssoo-content-border bg-card px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-label-strong text-ssoo-primary">{document.documentTitle}</h3>
            <Badge variant="outline" className="rounded-full border-ssoo-content-border bg-ssoo-content-bg px-2 py-0.5 text-ssoo-primary/70">
              {formatVisibilityScope(document.visibilityScope)}
            </Badge>
            {canToggle && (
              <Button
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-2 text-badge"
                disabled={isTogglingVisibility}
                onClick={() => nextScope === 'organization' ? setSelectingOrganization(true) : onToggleVisibility(document.documentId, nextScope)}
              >
                {isTogglingVisibility
                  ? <Loader2 className="h-3 w-3 animate-spin" />
                  : nextScope === 'organization'
                    ? <Eye className="h-3 w-3" />
                    : <EyeOff className="h-3 w-3" />
                }
                {nextScope === 'organization' ? '조직 공개로 변경' : '비공개로 변경'}
              </Button>
            )}
            {canToggle && document.visibilityScope !== 'public' ? <Button variant="ghost" size="sm" disabled={isTogglingVisibility} onClick={() => onToggleVisibility(document.documentId, 'public')}>전체 공개로 변경</Button> : null}
            {canToggle && document.visibilityScope === 'organization' ? <Button variant="ghost" size="sm" disabled={isTogglingVisibility} onClick={() => setSelectingOrganization(true)}>대상 조직 변경</Button> : null}
            {selectingOrganization ? <div className="space-y-2">
              <ServiceOrganizationSelect service="dms" scopeKey={`dms:document:${document.documentId}:visibility`} accessToken={accessToken} value={organizationId} onChange={setOrganizationId} disabled={isTogglingVisibility} />
              <Button type="button" size="sm" disabled={!organizationId || isTogglingVisibility} onClick={() => { onToggleVisibility(document.documentId, 'organization', organizationId); setSelectingOrganization(false); }}>조직 공개 적용</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setSelectingOrganization(false)}>취소</Button>
            </div> : null}
            <Badge
              variant="outline"
              className={cn(
                'rounded-full px-2 py-0.5',
                document.syncStatusCode === 'repair_needed'
                  ? 'ssoo-tone-warning-surface'
                  : 'ssoo-tone-success-surface',
              )}
            >
              {formatSyncStatus(document.syncStatusCode)}
            </Badge>
          </div>
          <p className="mt-1 break-all text-caption text-ssoo-primary/70">{document.path}</p>
          <p className="mt-2 text-body-sm text-ssoo-primary/80">
            작성자: {document.owner.displayName ?? document.owner.loginId}
          </p>
          <p className="mt-1 text-caption text-ssoo-primary/70">
            업데이트: {formatDateTime(document.updatedAt)}
          </p>
        </div>
        <div className="grid min-w-[180px] gap-2 text-right text-caption text-ssoo-primary/70 sm:grid-cols-2 sm:text-left">
          <div className="rounded-md border border-ssoo-content-border bg-ssoo-content-bg/30 px-3 py-2">
            <p className="text-badge text-ssoo-primary/60">대기 요청</p>
            <p className="mt-1 text-label-strong text-ssoo-primary">{document.requestSummary.pending}</p>
          </div>
          <div className="rounded-md border border-ssoo-content-border bg-ssoo-content-bg/30 px-3 py-2">
            <p className="text-badge text-ssoo-primary/60">유효 권한</p>
            <p className="mt-1 text-label-strong text-ssoo-primary">{document.grantSummary.total - document.grantSummary.expired}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        <div className="rounded-lg border border-ssoo-content-border bg-ssoo-content-bg/20 px-4 py-3">
          <div className="flex items-center gap-2 text-caption text-ssoo-primary/70">
            <Users className="h-4 w-4" />
            권한 요약
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center text-body-sm text-ssoo-primary/80">
            <div>
              <p className="text-badge text-ssoo-primary/60">읽기</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.grantSummary.read}</p>
            </div>
            <div>
              <p className="text-badge text-ssoo-primary/60">쓰기</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.grantSummary.write}</p>
            </div>
            <div>
              <p className="text-badge text-ssoo-primary/60">관리</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.grantSummary.manage}</p>
            </div>
            <div>
              <p className="text-badge text-ssoo-primary/60">만료</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.grantSummary.expired}</p>
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-ssoo-content-border bg-ssoo-content-bg/20 px-4 py-3">
          <div className="flex items-center gap-2 text-caption text-ssoo-primary/70">
            <Inbox className="h-4 w-4" />
            요청 요약
          </div>
          <div className="mt-2 grid grid-cols-4 gap-2 text-center text-body-sm text-ssoo-primary/80">
            <div>
              <p className="text-badge text-ssoo-primary/60">전체</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.requestSummary.total}</p>
            </div>
            <div>
              <p className="text-badge text-ssoo-primary/60">대기</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.requestSummary.pending}</p>
            </div>
            <div>
              <p className="text-badge text-ssoo-primary/60">승인</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.requestSummary.approved}</p>
            </div>
            <div>
              <p className="text-badge text-ssoo-primary/60">거절</p>
              <p className="mt-1 text-label-strong text-ssoo-primary">{document.requestSummary.rejected}</p>
            </div>
          </div>
        </div>
      </div>

      {document.syncStatusCode === 'repair_needed' && document.repairReason && (
        <div className="mt-3 rounded-lg border px-4 py-3 text-body-sm ssoo-tone-warning-surface">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">이 문서는 문서 목록 연동 정보 보정이 필요합니다.</p>
              <p className="mt-1 break-all text-caption ssoo-tone-warning">사유: {document.repairReason}</p>
            </div>
          </div>
        </div>
      )}

      {/* Ownership Transfer + Grant Revoke Actions */}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          className="gap-1 text-badge"
          onClick={() => { setShowTransferForm(!showTransferForm); setShowGrants(false); }}
        >
          <UserCheck className="h-3.5 w-3.5" />
          소유권 이전
        </Button>

      </div>

      {showTransferForm && (
        <div className="mt-3 rounded-lg border border-ssoo-content-border bg-ssoo-content-bg/30 px-4 py-3 [container-type:inline-size]">
          <p className="text-caption text-ssoo-primary/70">
            새 소유자의 로그인 아이디를 입력하세요. 현재 소유자의 기존 권한은 유지됩니다.
          </p>
          <div className="mt-2">
            <SsooField label="새 소유자 로그인 아이디" actions={<>
            <Button
              size="sm"
              disabled={!transferLoginId.trim() || isTransferring}
              onClick={() => {
                onTransferOwnership(document.documentId, transferLoginId.trim());
                setTransferLoginId('');
                setShowTransferForm(false);
              }}
            >
              {isTransferring
                ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> 이전 중...</>
                : <><UserCheck className="h-3.5 w-3.5" /> 이전</>
              }
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => { setShowTransferForm(false); setTransferLoginId(''); }}
            >
              취소
            </Button>
            </>}>
            <Input
              type="text"
              value={transferLoginId}
              onChange={(event) => setTransferLoginId(event.target.value)}
              placeholder="새 소유자 로그인 아이디"
              />
            </SsooField>
          </div>
        </div>
      )}

      {document.grants.length > 0 && (
        <SsooWorkspaceDisclosure layout="inline" summary={`권한 상세 (${document.grants.length})`} open={showGrants} onToggle={event => { const nextOpen = event.currentTarget.open; setShowGrants(nextOpen); if (nextOpen) setShowTransferForm(false); }}>
          {showGrants && <div className="mt-2 overflow-x-auto">
            <SsooDataGrid fitViewport heightMode="content" density="compact" gridId="dms.document.grants" preferenceScope={gridUserId} selectionScopeKey={document.documentId}
              getRowId={(grant) => grant.grantId ?? `${document.documentId}:${grant.principalType}:${grant.principalId}:${grant.role}:${grant.source}`}
              data={document.grants} mobileSummaryColumns={['principal', 'role', 'period', 'source', 'actions']} enableColumnFilters={true}
              columns={[
                { id: 'principal', header: '사용자/대상', accessorFn: formatGrantPrincipal, size: 170, minSize: 150, flex: 1, dataType: 'text' },
                { id: 'role', header: '역할', accessorFn: (grant) => formatGrantRole(grant.role), size: 90, dataType: 'text', filterValues: ['읽기', '쓰기', '관리'].map(value => ({ label: value, value })) },
                { id: 'period', header: '유효기간', accessorFn: formatGrantPeriod, size: 140, dataType: 'text', filterValues: ['무기한', '기간 내', '만료'].map(value => ({ label: value, value })), cell: ({ row: { original: grant } }) => <SsooGridText primary={formatGrantPeriod(grant)} secondary={grant.expiresAt ? `${formatDateTime(grant.expiresAt)}까지` : undefined} /> },
                { id: 'source', header: '출처', accessorFn: (grant) => formatGrantSource(grant.source), size: 130, dataType: 'text', filterValues: ['요청 승인', '직접 부여', '공유', '마이그레이션', '소유자 기본', '-'].map(value => ({ label: value, value })) },
                { id: 'grantedAt', header: '부여일', accessorFn: (grant) => grant.grantedAt ?? '', size: 170, dataType: 'dateString', cell: ({row:{original:grant}}) => grant.grantedAt ? formatDateTime(grant.grantedAt) : '-' },
                { id: 'actions', header: '작업', size: 110, minSize: 100, enableSorting: false, enableColumnFilter: false, enableHiding: false, cell: ({row:{original:grant}}) => <GrantAction grant={grant} documentId={document.documentId}
                  isOwnerGrant={grant.principalType === 'user' && grant.principalId === document.owner.userId && grant.role === 'manage'}
                  onRevoke={onRevokeGrant} isRevoking={isRevoking && revokingGrantId === grant.grantId} /> },
              ]} />
          </div>}
        </SsooWorkspaceDisclosure>
      )}
    </article>
  );
}

function RequestCard({
  request,
  actionDraft,
  onActionDraftChange,
  onApprove,
  onReject,
  onCancel,
  isApproving,
  isRejecting,
  isCancelling,
  isHighlighted,
  canCancel,
}: {
  request: DmsDocumentAccessRequestSummary;
  actionDraft?: RequestActionDraft;
  onActionDraftChange: (requestId: string, patch: Partial<RequestActionDraft>) => void;
  onApprove: (request: DmsDocumentAccessRequestSummary) => void;
  onReject: (request: DmsDocumentAccessRequestSummary) => void;
  onCancel?: (request: DmsDocumentAccessRequestSummary) => void;
  isApproving: boolean;
  isRejecting: boolean;
  isCancelling?: boolean;
  isHighlighted?: boolean;
  canCancel?: boolean;
}) {
  return (
    <article
      id={`dms-access-request-${request.requestId}`}
      className={cn(
        'rounded-lg border bg-card px-4 py-3 transition-shadow',
        isHighlighted
          ? 'border-ssoo-primary shadow-[0_0_0_3px_rgba(30,64,175,0.16)]'
          : 'border-ssoo-content-border',
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-label-strong text-ssoo-primary">{request.documentTitle}</h3>
            <StatusBadge status={request.status} />
          </div>
          <p className="mt-1 break-all text-caption text-ssoo-primary/70">{request.path}</p>
          <p className="mt-2 text-body-sm text-ssoo-primary/80">
            요청자: {request.requester.displayName ?? request.requester.loginId}
          </p>
          <p className="mt-1 text-caption text-ssoo-primary/70">
            요청 권한: {formatAccessRole(request.requestedRole)}
          </p>
          <p className="mt-1 text-caption text-ssoo-primary/70">
            요청 시각: {formatDateTime(request.requestedAt)}
          </p>
          {request.requestMessage && (
            <p className="mt-2 rounded-md border border-ssoo-content-border bg-ssoo-content-bg/40 px-3 py-2 text-body-sm text-ssoo-primary/80">
              요청 메모: {request.requestMessage}
            </p>
          )}
          {request.responseMessage && (
            <p className="mt-2 rounded-md border border-ssoo-content-border bg-ssoo-content-bg/40 px-3 py-2 text-body-sm text-ssoo-primary/80">
              응답 메모: {request.responseMessage}
            </p>
          )}
        </div>
        <div className="text-right text-caption text-ssoo-primary/70">
          <p>응답 시각</p>
          <p className="mt-1">{formatDateTime(request.respondedAt)}</p>
        </div>
      </div>

      {request.canRespond && request.status === 'pending' && (
        <div className="mt-4 space-y-3 rounded-lg border border-ssoo-content-border bg-ssoo-content-bg/30 px-4 py-3">
          <SsooFormGrid>
            <SsooField label="응답 메모">
              <Textarea
                value={actionDraft?.responseMessage ?? ''}
                onChange={(event) => onActionDraftChange(request.requestId, { responseMessage: event.target.value })}
                rows={3}
                maxLength={500}
                className="w-full rounded-md border border-ssoo-content-border bg-card px-3 py-2 text-body-sm text-ssoo-primary outline-none transition focus:border-ssoo-primary/40 focus:ring-2 focus:ring-ssoo-primary/10"
                placeholder="승인/거절 사유를 남겨 주세요."
              />
            </SsooField>
            <SsooField label="권한 만료일 (선택)">
              <Input
                type="date"
                value={actionDraft?.grantExpiresAt ?? ''}
                onChange={(event) => onActionDraftChange(request.requestId, { grantExpiresAt: event.target.value })}
                className="border-ssoo-content-border bg-card text-ssoo-primary focus:border-ssoo-primary/40 focus-visible:ring-ssoo-primary/10"
              />
            </SsooField>
          </SsooFormGrid>

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onReject(request)}
              disabled={isApproving || isRejecting}
            >
              {isRejecting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  거절 중...
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" />
                  거절
                </>
              )}
            </Button>
            <Button
              type="button"
              onClick={() => onApprove(request)}
              disabled={isApproving || isRejecting}
            >
              {isApproving ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  승인 중...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  승인
                </>
              )}
            </Button>
          </div>
        </div>
      )}

      {canCancel && onCancel ? (
        <div className="mt-3 flex justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={() => onCancel(request)}
            disabled={isCancelling}
          >
            {isCancelling ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <XCircle className="h-4 w-4" />
            )}
            요청 취소
          </Button>
        </div>
      ) : null}
    </article>
  );
}

interface DirectGrantDraft {
  documentId: string;
  principalUserId: string;
  role: DmsDocumentAccessRequestRole;
  grantExpiresAt: string;
  memo: string;
}

const EMPTY_DIRECT_GRANT_DRAFT: DirectGrantDraft = {
  documentId: '',
  principalUserId: '',
  role: 'read',
  grantExpiresAt: '',
  memo: '',
};

function DirectGrantSection({
  documents,
  scopeKey,
  loading,
  error,
  onRetry,
  draft,
  onDraftChange,
  onSubmit,
  isSubmitting,
  anchorId,
}: {
  documents: DmsManagedDocumentSummary[];
  scopeKey: string;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  draft: DirectGrantDraft;
  onDraftChange: (patch: Partial<DirectGrantDraft>) => void;
  onSubmit: () => void;
  isSubmitting: boolean;
  anchorId?: string;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [page, setPage] = useState(1);
  const current = useRef({ scopeKey, documents, loading, error, isSubmitting });
  current.current = { scopeKey, documents, loading, error, isSubmitting };
  const selected = documents.find(document => document.documentId === draft.documentId);
  const filtered = useMemo(() => {
    const search = appliedQuery.trim().toLocaleLowerCase();
    return search ? documents.filter(document => `${document.documentTitle} ${document.path}`.toLocaleLowerCase().includes(search)) : documents;
  }, [documents, appliedQuery]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filtered.length / 20)));
  const canSubmit = !!selected && !!draft.principalUserId && !isSubmitting && !loading && !error;
  const selectedName = selected?.documentTitle || selected?.path || '현재 문서 확인 필요';
  const selectionTitle = loading ? `${selectedName} · 확인 중` : error ? `${selectedName} · 확인 실패` : selectedName;

  return (
    <section id={anchorId} className="scroll-mt-4 space-y-3 rounded-lg border border-ssoo-content-border bg-card px-4 py-3">
      <header>
        <h3 className="text-label-strong text-ssoo-primary">권한 직접 부여</h3>
        <p className="text-caption text-ssoo-primary/70">
          별도 요청 없이 특정 사용자에게 문서 읽기 또는 쓰기 권한을 즉시 부여합니다. 사용자 식별자는 관리자 화면 등에서 확인하세요.
        </p>
      </header>

      <SsooFormGrid>
        <SsooEntityPickerField<DmsManagedDocumentSummary>
          label="대상 문서" scopeKey={scopeKey} open={pickerOpen} disabled={isSubmitting}
          onOpenChange={open => { setPickerOpen(open); if (open) { setQuery(''); setAppliedQuery(''); setPage(1); } }}
          query={query} onQueryChange={setQuery} onSearch={value => { setAppliedQuery(value); setPage(1); }}
          placeholder="문서명 또는 경로 검색"
          selection={draft.documentId ? { key: draft.documentId, title: selectionTitle, detail: selected?.path ?? `문서 ID ${draft.documentId} · 현재 목록에서 확인되지 않음` } : null}
          hint={error ? <SsooErrorNotice error={error} actions={[{ label: '문서 다시 조회', onClick: onRetry }]} />
            : draft.documentId && !selected && !loading ? '이전에 선택한 문서를 현재 관리 목록에서 확인할 수 없습니다. 다른 문서를 선택하거나 선택을 해제하세요.' : undefined}
          onSelect={document => {
            const latest = current.current;
            if (latest.scopeKey !== scopeKey || latest.loading || latest.error || latest.isSubmitting
              || !latest.documents.some(candidate => candidate.documentId === document.documentId)) return false;
            onDraftChange({ documentId: document.documentId });
          }}
          onClear={() => { if (current.current.scopeKey !== scopeKey || current.current.isSubmitting) return false; onDraftChange({ documentId: '' }); }}
          picker={{
            columnLabels: { title: '문서명', detail: '문서 경로' },
            items: filtered.slice((currentPage - 1) * 20, currentPage * 20), itemKey: document => document.documentId,
            describe: document => ({ title: document.documentTitle || document.path, detail: document.path, selectLabel: `${document.documentTitle || document.path} 선택` }),
            loading, loadingMessage: '관리 가능한 문서를 확인하고 있습니다.', error,
            errorActions: [{ label: '문서 다시 조회', onClick: onRetry }],
            empty: { message: documents.length === 0 ? '관리 가능한 문서가 없습니다.' : '검색 결과가 없습니다.' },
            pagination: { page: currentPage, pageSize: 20, total: filtered.length, onPageChange: setPage },
            footer: '현재 조회된 관리 가능 문서 안에서 검색합니다.',
          }}
        />

        <SsooField label="대상 사용자 식별자">
          <Input
            type="text"
            value={draft.principalUserId}
            onChange={(event) => onDraftChange({ principalUserId: event.target.value.trim() })}
            placeholder="예: 12345"
            inputMode="numeric"

          />
        </SsooField>

        <SsooField label="부여 권한">
          <NativeSelect
            value={draft.role}
            onChange={(event) => onDraftChange({ role: event.target.value as DmsDocumentAccessRequestRole })}

          >
            {ACCESS_ROLE_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </NativeSelect>
        </SsooField>

        <SsooField label="만료일 (선택)">
          <Input
            type="date"
            value={draft.grantExpiresAt}
            onChange={(event) => onDraftChange({ grantExpiresAt: event.target.value })}

          />
        </SsooField>

        <SsooField label="메모 (선택, 최대 500자)" span="full">
          <Textarea
            value={draft.memo}
            onChange={(event) => onDraftChange({ memo: event.target.value })}
            rows={2}
            maxLength={500}
            placeholder="부여 사유를 남겨두면 향후 감사에 도움이 됩니다."

          />
        </SsooField>
      </SsooFormGrid>

      <div className="flex justify-end">
        <Button type="button" onClick={onSubmit} disabled={!canSubmit}>
          {isSubmitting ? (
            <Loader2 className="mr-1 h-4 w-4 animate-spin" />
          ) : (
            <UserCheck className="mr-1 h-4 w-4" />
          )}
          권한 부여
        </Button>
      </div>
    </section>
  );
}

export function DocumentAccessSurface({ anchorIds = {} }: { anchorIds?: Record<string, string> }) {
  const actorId = useAuthStore(state => state.user?.userId);
  const accessFeatures = useAccessStore((state) => state.snapshot?.features);
  const canManageDocumentAccess = accessFeatures?.canReadDocuments ?? false;
  const canViewMyRequests = accessFeatures?.canUseSearch ?? false;
  const manageableDocumentsQuery = useManageableDocumentsQuery({ enabled: canManageDocumentAccess });
  const myRequestsQuery = useMyDocumentAccessRequestsQuery('all', { enabled: canViewMyRequests });
  const inboxQuery = useDocumentAccessInboxQuery({ status: 'pending' }, { enabled: canManageDocumentAccess });
  const approveMutation = useApproveDocumentAccessRequestMutation();
  const rejectMutation = useRejectDocumentAccessRequestMutation();
  const cancelMutation = useCancelDocumentAccessRequestMutation();
  const visibilityMutation = useUpdateDocumentVisibilityMutation();
  const transferMutation = useTransferDocumentOwnershipMutation();
  const revokeMutation = useRevokeDocumentGrantMutation();
  const directGrantMutation = useCreateDirectGrantMutation();
  const [actionDrafts, setActionDrafts] = useState<Record<string, RequestActionDraft>>({});
  const [directGrantDraft, setDirectGrantDraft] = useState<DirectGrantDraft>(EMPTY_DIRECT_GRANT_DRAFT);
  const [highlightedRequestId, setHighlightedRequestId] = useState<string | null>(null);

  const manageableDocuments = useMemo(
    () => manageableDocumentsQuery.data ?? [],
    [manageableDocumentsQuery.data],
  );
  const myRequests = useMemo(
    () => myRequestsQuery.data ?? [],
    [myRequestsQuery.data],
  );
  const inboxRequests = useMemo(
    () => inboxQuery.data ?? [],
    [inboxQuery.data],
  );

  const counts = useMemo(() => ({
    manageableDocuments: manageableDocuments.length,
    pendingOwnedRequests: manageableDocuments.reduce((sum, document) => sum + document.requestSummary.pending, 0),
    myPending: myRequests.filter((request) => request.status === 'pending').length,
    myApproved: myRequests.filter((request) => request.status === 'approved').length,
    inbox: inboxRequests.length,
  }), [inboxRequests.length, manageableDocuments, myRequests]);

  useEffect(() => {
    const handleFocusRequest = (event: Event) => {
      const requestId = (event as CustomEvent<{ requestId?: string }>).detail?.requestId;
      if (!requestId) {
        return;
      }

      setHighlightedRequestId(requestId);
      window.requestAnimationFrame(() => {
        document
          .getElementById(`dms-access-request-${requestId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
      window.setTimeout(() => {
        setHighlightedRequestId((current) => (current === requestId ? null : current));
      }, 3000);
    };

    window.addEventListener(DMS_ACCESS_REQUEST_FOCUS_EVENT, handleFocusRequest);
    return () => window.removeEventListener(DMS_ACCESS_REQUEST_FOCUS_EVENT, handleFocusRequest);
  }, []);

  useEffect(() => {
    if (!highlightedRequestId) {
      return;
    }

    window.requestAnimationFrame(() => {
      document
        .getElementById(`dms-access-request-${highlightedRequestId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
  }, [highlightedRequestId, inboxRequests, myRequests]);

  const handleActionDraftChange = (
    requestId: string,
    patch: Partial<RequestActionDraft>,
  ) => {
    setActionDrafts((current) => ({
      ...current,
      [requestId]: {
        responseMessage: current[requestId]?.responseMessage ?? '',
        grantExpiresAt: current[requestId]?.grantExpiresAt ?? '',
        ...patch,
      },
    }));
  };

  const handleToggleVisibility = async (documentId: string, newScope: DocumentVisibilityScope, targetOrgId?: string) => {
    try {
      await visibilityMutation.mutateAsync({
        documentId,
        payload: { visibilityScope: newScope, targetOrgId },
      });
      toast.success(newScope === 'organization' ? '문서를 조직 내 공개로 변경했습니다.' : newScope === 'public' ? '문서를 플랫폼 전체 공개로 변경했습니다.' : '문서를 비공개로 변경했습니다.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '공개범위 변경에 실패했습니다.');
    }
  };

  const handleTransferOwnership = async (documentId: string, newOwnerLoginId: string) => {
    try {
      const result = await transferMutation.mutateAsync({
        documentId,
        payload: { newOwnerLoginId },
      });
      toast.success(`문서 소유권이 ${result.newOwnerLoginId}에게 이전되었습니다.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '소유권 이전에 실패했습니다.');
    }
  };

  const handleRevokeGrant = async (documentId: string, grantId: string) => {
    try {
      await revokeMutation.mutateAsync({ documentId, grantId });
      toast.success('권한을 회수했습니다.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '권한 회수에 실패했습니다.');
    }
  };

  const handleDirectGrantDraftChange = (patch: Partial<DirectGrantDraft>) => {
    setDirectGrantDraft((current) => ({ ...current, ...patch }));
  };

  const handleDirectGrantSubmit = async () => {
    if (!directGrantDraft.documentId || !directGrantDraft.principalUserId) {
      return;
    }

    const payload: CreateDmsDocumentDirectGrantPayload = {
      documentId: directGrantDraft.documentId,
      principalUserId: directGrantDraft.principalUserId,
      role: directGrantDraft.role,
      grantExpiresAt: directGrantDraft.grantExpiresAt
        ? new Date(`${directGrantDraft.grantExpiresAt}T23:59:59.999Z`).toISOString()
        : undefined,
      memo: directGrantDraft.memo.trim() || undefined,
    };

    try {
      await directGrantMutation.mutateAsync(payload);
      toast.success('권한을 부여했습니다.');
      setDirectGrantDraft(EMPTY_DIRECT_GRANT_DRAFT);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '권한 부여에 실패했습니다.');
    }
  };

  const handleApprove = async (request: DmsDocumentAccessRequestSummary) => {
    const draft = actionDrafts[request.requestId];
    try {
      await approveMutation.mutateAsync({
        accessRequestId: request.requestId,
        payload: {
          responseMessage: draft?.responseMessage.trim() || undefined,
          grantExpiresAt: draft?.grantExpiresAt
            ? new Date(`${draft.grantExpiresAt}T23:59:59.999Z`).toISOString()
            : undefined,
        },
      });
      toast.success(`${formatAccessRole(request.requestedRole)} 권한 요청을 승인했습니다.`);
      setActionDrafts((current) => {
        const next = { ...current };
        delete next[request.requestId];
        return next;
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '승인 처리에 실패했습니다.');
    }
  };

  const handleReject = async (request: DmsDocumentAccessRequestSummary) => {
    const draft = actionDrafts[request.requestId];
    try {
      await rejectMutation.mutateAsync({
        accessRequestId: request.requestId,
        payload: {
          responseMessage: draft?.responseMessage.trim() || undefined,
        },
      });
      toast.success(`${formatAccessRole(request.requestedRole)} 권한 요청을 거절했습니다.`);
      setActionDrafts((current) => {
        const next = { ...current };
        delete next[request.requestId];
        return next;
      });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '거절 처리에 실패했습니다.');
    }
  };

  const handleCancel = async (request: DmsDocumentAccessRequestSummary) => {
    try {
      await cancelMutation.mutateAsync({ accessRequestId: request.requestId });
      toast.success('권한 요청을 취소했습니다.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '권한 요청 취소에 실패했습니다.');
    }
  };

  if (!canManageDocumentAccess && !canViewMyRequests) {
    return <ErrorState kind="forbidden" error="권한 요청/승인 화면을 사용할 권한이 없습니다." />;
  }

  const isInitialLoading = [
    canManageDocumentAccess ? manageableDocumentsQuery.isLoading : false,
    canManageDocumentAccess ? inboxQuery.isLoading : false,
    canViewMyRequests ? myRequestsQuery.isLoading : false,
  ].some(Boolean);
  const hasQueryError = [
    canManageDocumentAccess ? manageableDocumentsQuery.isError : false,
    canManageDocumentAccess ? inboxQuery.isError : false,
    canViewMyRequests ? myRequestsQuery.isError : false,
  ].some(Boolean);

  if (isInitialLoading) {
    return <LoadingState message="문서 권한 관리 현황을 불러오는 중입니다." className="py-16" />;
  }

  if (hasQueryError) {
    return (
      <ErrorState
        error={manageableDocumentsQuery.error?.message || myRequestsQuery.error?.message || inboxQuery.error?.message || '문서 권한 관리 현황을 불러오지 못했습니다.'}
        onRetry={() => {
          if (canManageDocumentAccess) {
            void manageableDocumentsQuery.refetch();
            void inboxQuery.refetch();
          }
          if (canViewMyRequests) {
            void myRequestsQuery.refetch();
          }
        }}
      />
    );
  }

  return (
    <div className="space-y-4 pb-20">
      <article id={anchorIds.status} className="scroll-mt-4 rounded-lg border border-ssoo-content-border bg-card px-4 py-3">
        <p className="text-badge text-ssoo-primary/70">현재 운영 중</p>
        <h3 className="mt-1 text-label-strong text-ssoo-primary">권한 요청/승인</h3>
        <p className="mt-2 text-body-sm text-ssoo-primary/80">
          내가 보낸 요청 상태와 내가 처리할 승인 요청을 한 화면에서 확인합니다.
        </p>
      </article>

      <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2">
        {canManageDocumentAccess ? (
          <>
            <SummaryCard title="관리 가능 문서" value={counts.manageableDocuments} icon={<FileText className="h-5 w-5" />} />
            <SummaryCard title="내 문서 대기 요청" value={counts.pendingOwnedRequests} icon={<Users className="h-5 w-5" />} />
            <SummaryCard title="승인 요청함" value={counts.inbox} icon={<Inbox className="h-5 w-5" />} />
          </>
        ) : null}
        {canViewMyRequests ? (
          <>
            <SummaryCard title="내 대기 요청" value={counts.myPending} icon={<Clock3 className="h-5 w-5" />} />
            <SummaryCard title="내 승인 완료" value={counts.myApproved} icon={<CheckCircle2 className="h-5 w-5" />} />
          </>
        ) : null}
      </div>

      {canManageDocumentAccess ? (
        <>
          <section id={anchorIds['manageable-documents']} className="scroll-mt-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-label-strong text-ssoo-primary">내가 관리 가능한 문서</h3>
                <p className="text-caption text-ssoo-primary/70">
                  소유자 또는 관리 권한 기준으로 내가 권한을 운영할 수 있는 문서 목록입니다.
                </p>
              </div>
              {manageableDocumentsQuery.isFetching && <Loader2 className="h-4 w-4 animate-spin text-ssoo-primary/60" />}
            </div>

            {manageableDocuments.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-10 w-10 text-ssoo-primary/40" />}
                title="관리 가능한 문서가 없습니다"
                description="현재 계정이 owner 또는 manage 권한으로 운영 중인 문서가 아직 없습니다."
                className="rounded-lg border border-dashed border-ssoo-content-border bg-ssoo-content-bg/20"
              />
            ) : (
              <div className="space-y-3">
                {manageableDocuments.map((document) => (
                  <ManagedDocumentCard
                    key={document.documentId}
                    document={document}
                    onToggleVisibility={handleToggleVisibility}
                    isTogglingVisibility={visibilityMutation.isPending}
                    onTransferOwnership={handleTransferOwnership}
                    isTransferring={transferMutation.isPending}
                    onRevokeGrant={handleRevokeGrant}
                    isRevoking={revokeMutation.isPending}
                    revokingGrantId={revokeMutation.variables?.grantId ?? null}
                  />
                ))}
              </div>
            )}
          </section>

          <DirectGrantSection
            key={actorId ?? 'anonymous'}
            scopeKey={`dms:${actorId ?? 'anonymous'}:direct-grant-document`}
            documents={manageableDocuments}
            loading={manageableDocumentsQuery.isFetching}
            error={manageableDocumentsQuery.error}
            onRetry={() => { void manageableDocumentsQuery.refetch(); }}
            draft={directGrantDraft}
            onDraftChange={handleDirectGrantDraftChange}
            onSubmit={() => void handleDirectGrantSubmit()}
            isSubmitting={directGrantMutation.isPending}
            anchorId={anchorIds['direct-grants']}
          />

          <section id={anchorIds['approval-inbox']} className="scroll-mt-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-label-strong text-ssoo-primary">승인 대기함</h3>
                <p className="text-caption text-ssoo-primary/70">
                  내가 관리 가능한 문서에 들어온 승인 대기 요청만 표시합니다.
                </p>
              </div>
              {inboxQuery.isFetching && <Loader2 className="h-4 w-4 animate-spin text-ssoo-primary/60" />}
            </div>

            {inboxRequests.length === 0 ? (
              <EmptyState
                icon={<ShieldCheck className="h-10 w-10 text-ssoo-primary/40" />}
                title="처리할 요청이 없습니다"
                description="현재 승인 또는 거절이 필요한 읽기 권한 요청이 없습니다."
                className="rounded-lg border border-dashed border-ssoo-content-border bg-ssoo-content-bg/20"
              />
            ) : (
              <div className="space-y-3">
                {inboxRequests.map((request) => (
                  <RequestCard
                    key={`inbox-${request.requestId}`}
                    request={request}
                    actionDraft={actionDrafts[request.requestId]}
                    onActionDraftChange={handleActionDraftChange}
                    onApprove={handleApprove}
                    onReject={handleReject}
                    onCancel={handleCancel}
                    isApproving={approveMutation.isPending && approveMutation.variables?.accessRequestId === request.requestId}
                    isRejecting={rejectMutation.isPending && rejectMutation.variables?.accessRequestId === request.requestId}
                    isCancelling={false}
                    isHighlighted={highlightedRequestId === request.requestId}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      ) : null}

      {canViewMyRequests ? (
        <section id={anchorIds['my-requests']} className="scroll-mt-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-label-strong text-ssoo-primary">내 요청 내역</h3>
              <p className="text-caption text-ssoo-primary/70">
                discovery surface 에서 보낸 읽기 권한 요청의 최신 상태입니다.
              </p>
            </div>
            {myRequestsQuery.isFetching && <Loader2 className="h-4 w-4 animate-spin text-ssoo-primary/60" />}
          </div>

          {myRequests.length === 0 ? (
            <EmptyState
              icon={<Inbox className="h-10 w-10 text-ssoo-primary/40" />}
              title="보낸 요청이 없습니다"
              description="검색 결과에서 unreadable 문서를 찾으면 읽기 권한 요청을 보낼 수 있습니다."
              className="rounded-lg border border-dashed border-ssoo-content-border bg-ssoo-content-bg/20"
            />
          ) : (
            <div className="space-y-3">
              {myRequests.map((request) => (
                <RequestCard
                  key={`my-${request.requestId}`}
                  request={request}
                  actionDraft={actionDrafts[request.requestId]}
                  onActionDraftChange={handleActionDraftChange}
                  onApprove={handleApprove}
                  onReject={handleReject}
                  onCancel={handleCancel}
                  isApproving={false}
                  isRejecting={false}
                  isCancelling={cancelMutation.isPending && cancelMutation.variables?.accessRequestId === request.requestId}
                  isHighlighted={highlightedRequestId === request.requestId}
                  canCancel={request.status === 'pending'}
                />
              ))}
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
