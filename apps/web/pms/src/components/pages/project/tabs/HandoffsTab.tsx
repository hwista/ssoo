'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { projectHandoffKeys } from '@/hooks/queries/useProjects';
import {
  SsooFormGrid, SsooFormRegion, SsooField, useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { SsooWorkspaceSection } from '@ssoo/web-shell';
import { resolveCommonSearchResultHref } from '@ssoo/web-auth';
import { useBusinessOrganizations } from '@/hooks/queries/useBusinessOrganizations';

import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { ProjectRecordEditDialog } from '../RecordEditDialog';
import { WorkRecordPages, useWorkRecordPage } from '../WorkRecordPages';
import { useConfirmStore } from '@/stores/confirm.store';
import { useAuthStore } from '@/stores/auth.store';

import { SsooErrorNotice, SsooWorkspacePicker, SsooWorkspaceFilters, SsooWorkspaceFilterField, useSsooMobileViewport } from '@ssoo/web-shell';
import { useEffect, useMemo, useState, useRef } from 'react';
import { ArrowRight, Check, CircleAlert, Eye, Handshake, Plus, RefreshCcw, Search, X } from 'lucide-react';
import {
  useCreateProjectHandoff,
  useApplyBmsContractHandoffSnapshot,
  useProjectAccess,
  useProjectContracts,
  useProjectHandoffs,
  useProjectMembers,
  useUpdateProjectHandoff,
} from '@/hooks/queries/useProjects';
import {
  useBmsContractHandoffCandidates,
  useBmsContractPmsHandoffPreview,
} from '@/hooks/queries/useBmsHandoff';
import { useCodesByGroup } from '@/hooks/queries/useCodes';
import { Button } from '@/components/ui/button';
import { SsooSearchInput } from '@ssoo/web-shell';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type {
  Project,
  ProjectContract,
  ProjectHandoff,
  ProjectHandoffTypeCode,
  ProjectPhase,
} from '@/lib/api/endpoints/projects';
import type { BmsContractPmsHandoffCandidate } from '@/lib/api/endpoints/bmsHandoff';
import type { CodeItem } from '@/lib/api/endpoints/codes';
import { formatPmsAmount, formatPmsCount, formatPmsDate, formatPmsDateTime } from '@/lib/pms-format';

const NONE_VALUE = '__none__';
const PROJECT_MEMBER_ROLE_GROUP = 'PROJECT_MEMBER_ROLE';

const PHASE_OPTIONS: { value: ProjectPhase; label: string }[] = [
  { value: 'request', label: '요청' },
  { value: 'proposal', label: '제안' },
  { value: 'contract', label: '계약' },
  { value: 'execution', label: '수행' },
  { value: 'operation', label: '운영' },
  { value: 'closed', label: '종료' },
];

const HANDOFF_TYPE_OPTIONS: { value: ProjectHandoffTypeCode; label: string }[] = [
  { value: 'phase_transition', label: '단계 전환' },
  { value: 'reassignment', label: '담당 변경' },
  { value: 'escalation', label: '상위 이관' },
  { value: 'closure', label: '종료 인계' },
];

const STATUS_META: Record<ProjectHandoff['handoffStatusCode'], { label: string; className: string }> = {
  pending: { label: '대기', className: 'bg-ssoo-warning-bg text-ssoo-warning border-ssoo-warning-border' },
  accepted: { label: '수락', className: 'bg-ssoo-success-bg text-ssoo-success border-ssoo-success-border' },
  rejected: { label: '반려', className: 'bg-ssoo-danger-bg text-ssoo-danger border-ssoo-danger-border' },
  cancelled: { label: '취소', className: 'bg-muted text-muted-foreground border-border' },
};

const CONTRACT_STATUS_LABELS: Record<string, string> = {
  draft: '초안',
  negotiating: '협의',
  signed: '체결',
  in_progress: '진행',
  completed: '완료',
  terminated: '종료',
};

const BMS_CONTRACT_STATUS_LABELS: Record<string, string> = {
  review: '검토',
  active: '진행',
  completed: '완료',
  terminated: '종료',
};

const BMS_HANDOFF_STATUS_LABELS: Record<string, string> = {
  planned: '계획',
  'not-implemented': '인계 미구성',
};

interface HandoffFormState {
  toPhaseCode: ProjectPhase;
  handoffTypeCode: ProjectHandoffTypeCode;
  toUserId: string;
  assignedRoleCode: string;
  conditionNote: string;
  memo: string;
}

interface HandoffMemberOption {
  value: string;
  displayName: string;
  label: string;
  roleCodes: string[];
}

interface ApplySnapshotMessage {
  kind: 'success' | 'error';
  message: string;
}

const createInitialForm = (): HandoffFormState => ({
  toPhaseCode: 'execution',
  handoffTypeCode: 'phase_transition',
  toUserId: NONE_VALUE,
  assignedRoleCode: '',
  conditionNote: '',
  memo: '',
});

function formatPercent(value?: number | null) {
  if (value === undefined || value === null || !Number.isFinite(value)) return '-';
  return `${value.toFixed(1)}%`;
}

function optionLabel<T extends string>(options: { value: T; label: string }[], value?: T | null) {
  return options.find((option) => option.value === value)?.label ?? value ?? '-';
}

function formatKnownUserLabel(memberOptions: HandoffMemberOption[], userId?: string | null) {
  if (!userId) return '-';
  return memberOptions.find((member) => member.value === String(userId))?.displayName ?? '프로젝트 멤버 외 사용자';
}

function pickPrimaryContract(contracts: ProjectContract[]) {
  return contracts.find((contract) => contract.isPrimary) ?? contracts[0] ?? null;
}

function ContractSnapshot({ contracts }: { contracts: ProjectContract[] }) {
  const primaryContract = pickPrimaryContract(contracts);
  const payments = primaryContract?.payments ?? [];
  const totalScheduledAmount = payments.reduce((sum, payment) => {
    const amount = Number(payment.amount ?? 0);
    return Number.isFinite(amount) ? sum + amount : sum;
  }, 0);

  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">계약 스냅샷</h3>
          <p className="text-xs text-muted-foreground">BMS 정본에서 넘어온 실행 참고값이며 PMS에서는 편집하지 않습니다.</p>
        </div>
        <span className="rounded-full border bg-muted px-2 py-1 text-xs text-muted-foreground">
          읽기 전용
        </span>
      </div>

      {!primaryContract ? (
        <div className="rounded-lg border border-dashed bg-muted px-3 py-6 text-center text-sm text-muted-foreground">
          연결된 계약 스냅샷이 없습니다.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 text-sm md:grid-cols-4">
          <div>
            <p className="mb-1 text-xs text-muted-foreground">계약명</p>
            <p className="font-medium text-foreground">{primaryContract.title}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">상태</p>
            <p>{CONTRACT_STATUS_LABELS[primaryContract.contractStatusCode] ?? primaryContract.contractStatusCode}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">계약일</p>
            <p>{formatPmsDate(primaryContract.contractDate)}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">계약금액</p>
            <p>{formatPmsAmount(primaryContract.totalAmount, primaryContract.currencyCode)}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">청구유형</p>
            <p>{primaryContract.billingTypeCode || '-'}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">납품방식</p>
            <p>{primaryContract.deliveryMethodCode || '-'}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">대금 일정</p>
            <p>{formatPmsCount(payments.length)}</p>
          </div>
          <div>
            <p className="mb-1 text-xs text-muted-foreground">대금 합계</p>
            <p>{payments.length ? formatPmsAmount(totalScheduledAmount, primaryContract.currencyCode) : '-'}</p>
          </div>
        </div>
      )}
    </section>
  );
}

function CandidateStatusBadge({ candidate }: { candidate: BmsContractPmsHandoffCandidate }) {
  const isReady = candidate.readiness === 'ready';

  return (
    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
      isReady
        ? 'border-ssoo-success-border bg-ssoo-success-bg text-ssoo-success'
        : 'border-ssoo-warning-border bg-ssoo-warning-bg text-ssoo-warning'
    }`}>
      {isReady ? '준비 완료' : '대기'}
    </span>
  );
}

function BmsHandoffCandidatePanel({
  projectId,
  project,
  canEditProject,
}: {
  projectId: number;
  project?: Project | null;
  canEditProject: boolean;
}) {
  const suggestedSearch = project?.customerName || project?.projectName || '';
  const bmsOrganizations = useBusinessOrganizations('bms');
  const canReadBms = Boolean(!bmsOrganizations.isError && bmsOrganizations.data?.success && bmsOrganizations.data.data?.length);
  const [searchText, setSearchText] = useState(suggestedSearch);
  const [appliedSearch, setAppliedSearch] = useState(suggestedSearch);
  const [readinessFilter, setReadinessFilter] = useState<'all' | 'ready'>('all');
  const [selectedContractId, setSelectedContractId] = useState<string | undefined>();
  const mobile = useSsooMobileViewport();
  const previewRef = useRef<HTMLDivElement>(null);
  const requestedPreviewFocus = useRef<string | undefined>(undefined);
  const [applyMessage, setApplyMessage] = useState<ApplySnapshotMessage | null>(null);
  const applyBmsSnapshot = useApplyBmsContractHandoffSnapshot();
  useSsooUnsavedChanges(false, applyBmsSnapshot.isPending);

  useEffect(() => {
    setSearchText(suggestedSearch);
    setAppliedSearch(suggestedSearch);
    setSelectedContractId(undefined);
  }, [suggestedSearch]);

  const candidateFilters = useMemo(
    () => ({
      search: appliedSearch.trim() || undefined,
      status: 'all' as const,
      readyOnly: readinessFilter === 'ready',
    }),
    [appliedSearch, readinessFilter],
  );

  const {
    data: candidatesResponse,
    isLoading: isLoadingCandidates,
    error: candidatesError,
    refetch: refetchCandidates,
  } = useBmsContractHandoffCandidates(candidateFilters, canReadBms);

  const candidates = useMemo(
    () => candidatesResponse?.success ? candidatesResponse.data ?? [] : [],
    [candidatesResponse],
  );
  const responseError = candidatesResponse && !candidatesResponse.success
    ? candidatesResponse.message || 'BMS 계약 후보를 불러오지 못했습니다.'
    : null;

  useEffect(() => {
    if (candidates.length === 0) {
      setSelectedContractId(undefined);
      return;
    }

    if (selectedContractId && !candidates.some((candidate) => candidate.contractId === selectedContractId)) {
      setSelectedContractId(undefined);
    }
  }, [candidates, selectedContractId]);

  const {
    data: previewResponse,
    isLoading: isLoadingPreview,
    error: previewError,
    refetch: refetchPreview,
    isFetching: isFetchingPreview,
  } = useBmsContractPmsHandoffPreview(canReadBms ? selectedContractId : undefined);

  const selectedCandidate = candidates.find((candidate) => candidate.contractId === selectedContractId) ?? null;
  const preview = previewResponse?.success ? previewResponse.data : null;
  const previewResponseError = previewResponse && !previewResponse.success
    ? previewResponse.message || 'BMS 계약 preview를 불러오지 못했습니다.'
    : null;

  useEffect(() => {
    if (!mobile || !preview || requestedPreviewFocus.current !== preview.contractId) return;
    requestedPreviewFocus.current = undefined;
    previewRef.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    previewRef.current?.focus({ preventScroll: true });
  }, [mobile, preview]);

  const handleApplySearch = () => {
    setAppliedSearch(searchText.trim());
    setSelectedContractId(undefined);
    setApplyMessage(null);
  };

  const handleApplySnapshot = async () => {
    if (!preview) {
      return;
    }

    setApplyMessage(null);
    try {
      const response = await applyBmsSnapshot.mutateAsync({
        projectId,
        data: { preview },
      });

      if (!response.success) {
        setApplyMessage({
          kind: 'error',
          message: response.message || 'BMS 계약 인계 스냅샷을 반영하지 못했습니다.',
        });
        return;
      }

      setApplyMessage({
        kind: 'success',
        message: `${response.data?.bmsContractCode ?? preview.contractCode} 계약 스냅샷을 PMS 프로젝트에 반영했습니다.`,
      });
    } catch (error) {
      setApplyMessage({
        kind: 'error',
        message: error instanceof Error ? error.message : 'BMS 계약 인계 스냅샷을 반영하지 못했습니다.',
      });
    }
  };

  const canApplySnapshot = Boolean(
    canEditProject
    && selectedCandidate
    && !candidatesError && !responseError && !previewError && !previewResponseError && !isFetchingPreview
    && preview
    && preview.readiness === 'ready'
    && preview.blockedReasons.length === 0,
  );

  if (!canReadBms) return <section className="space-y-3 rounded-lg border bg-card p-4">
    <h3 className="text-sm font-semibold">BMS 계약 인계 후보</h3>
    {bmsOrganizations.isError ? <SsooErrorNotice error={bmsOrganizations.error} /> : <p className="text-sm text-muted-foreground">{bmsOrganizations.isLoading ? 'BMS 이용 권한을 확인하고 있습니다.' : 'BMS 계약 후보를 조회하려면 BMS 이용 권한이 필요합니다. 현재 프로젝트의 계약 스냅샷은 아래에서 확인할 수 있습니다.'}</p>}
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" disabled={bmsOrganizations.isFetching} onClick={() => bmsOrganizations.refetch()}>이용 권한 다시 확인</Button>
      <Button asChild variant="outline" size="sm"><a target="_blank" rel="noopener noreferrer" href={resolveCommonSearchResultHref({ sourceApp: 'admin', target: { sourceApp: 'admin', path: '/my-services' } }) ?? undefined}>BMS 이용 권한 확인 (새 창)</a></Button>
    </div>
  </section>;

  return (
    <section className="rounded-lg border bg-card p-4">
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Eye className="h-4 w-4" />
            BMS 계약 인계 후보
          </h3>
          <p className="text-xs text-muted-foreground">계약을 선택해 인계 조건을 확인하고 준비된 스냅샷을 프로젝트에 반영합니다.</p>
        </div>
        <span className="w-fit rounded-full border bg-muted px-2 py-1 text-xs text-muted-foreground">
          명시 반영
        </span>
      </div>

      <SsooWorkspaceFilters label="BMS 계약 후보 검색" actions={<Button variant="outline" onClick={handleApplySearch}><Search className="h-4 w-4" />조회</Button>}>
        <SsooWorkspaceFilterField label="계약 검색" size="wide" htmlFor="pms-bms-contract-handoff-lookup-input">
        <SsooSearchInput
          id="pms-bms-contract-handoff-lookup-input"
          name="pms-bms-contract-handoff-lookup-query"
          ariaLabel="BMS 계약 인계 대상 검색"
          intent="entity-lookup"
          value={searchText}
          placeholder="고객사, 계약명, 계약번호"
          onChange={(event) => setSearchText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              handleApplySearch();
            }
          }}
        />
        </SsooWorkspaceFilterField>
        <SsooWorkspaceFilterField label="인계 준비 상태">
        <Select
          value={readinessFilter}
          onValueChange={(value: 'all' | 'ready') => {
            setReadinessFilter(value);
            setSelectedContractId(undefined);
          }}
        >
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">전체 후보</SelectItem>
            <SelectItem value="ready">준비 완료</SelectItem>
          </SelectContent>
        </Select>
        </SsooWorkspaceFilterField>
      </SsooWorkspaceFilters>

      {responseError || candidatesError ? (
        <SsooErrorNotice className="mt-3 gap-3 px-3 py-2">
          <span>{responseError || candidatesError?.message || 'BMS 계약 후보를 불러오지 못했습니다.'}</span>
          <Button variant="outline" size="sm" onClick={() => void refetchCandidates()}>
            다시 시도
          </Button>
        </SsooErrorNotice>
      ) : null}

      <div className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,420px)]">
        <SsooWorkspacePicker
          label="BMS 계약 인계 후보 목록"
          columns={[
            { id: 'contract-name', header: '계약명', accessorFn: candidate => candidate.contractName, minSize: 180, flex: 1, enableHiding: false },
            { id: 'contract-code', header: '계약 코드', accessorFn: candidate => candidate.contractCode, minSize: 140 },
            { id: 'customer', header: '고객', accessorFn: candidate => candidate.customerName, minSize: 150 },
            { id: 'contract-state', header: '계약 상태', accessorFn: candidate => BMS_CONTRACT_STATUS_LABELS[candidate.status] ?? candidate.status, minSize: 120 },
            { id: 'wbs', header: 'WBS', accessorFn: candidate => candidate.wbsCode || 'WBS 미지정', minSize: 140 },
            { id: 'revenue', header: '계약 금액', accessorFn: candidate => formatPmsAmount(candidate.revenueTotal, 'KRW'), minSize: 150 },
            { id: 'readiness', header: '인계 준비', minSize: 220, wrapText: true, meta: { mobileSpan: 'full' }, cell: ({ row: { original: candidate } }) => <><CandidateStatusBadge candidate={candidate} /> {candidate.blockedReasons.join(' · ')}</> },
          ]}
          items={candidates}
          itemKey={(candidate) => candidate.contractId}
          selectedKey={selectedContractId}
          onSelect={(candidate) => { requestedPreviewFocus.current = candidate.contractId; setSelectedContractId(candidate.contractId); setApplyMessage(null); }}
          loading={isLoadingCandidates}
          empty={{ message: '조회된 BMS 계약 후보가 없습니다.' }}
          error={responseError || candidatesError}
          describe={(candidate) => ({
            title: candidate.contractName,
            detail: `${candidate.contractCode} · ${candidate.customerName} · ${BMS_CONTRACT_STATUS_LABELS[candidate.status] ?? candidate.status} · ${candidate.wbsCode || 'WBS 미지정'} · ${formatPmsAmount(candidate.revenueTotal, 'KRW')}`,
            status: <><CandidateStatusBadge candidate={candidate} /> {candidate.blockedReasons.join(' · ')}</>,
            selectLabel: `${candidate.contractName} 인계 내용 확인`,
          })}
        />

        <div ref={previewRef} tabIndex={-1} role="region" aria-label="선택 계약 인계 내용" className="rounded-lg border bg-muted p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-muted-foreground">선택 계약 인계 내용</p>
              <p className="text-xs text-muted-foreground">
                {selectedCandidate?.contractCode ?? '계약 미선택'}
              </p>
            </div>
            {selectedContractId && <Button variant="outline" size="sm" disabled={isFetchingPreview || applyBmsSnapshot.isPending}
              onClick={async () => { setApplyMessage(null); await Promise.all([refetchPreview(), refetchCandidates()]); }}>
              <RefreshCcw className="h-3.5 w-3.5" />인계 내용 새로 조회
            </Button>}
            {preview && (
              <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${
                preview.readiness === 'ready'
                  ? 'border-ssoo-success-border bg-ssoo-success-bg text-ssoo-success'
                  : 'border-ssoo-warning-border bg-ssoo-warning-bg text-ssoo-warning'
              }`}>
                {preview.readiness === 'ready' ? '준비 완료' : '대기'}
              </span>
            )}
          </div>

          {!selectedContractId ? (
            <div className="rounded-lg border border-dashed bg-card px-3 py-6 text-center text-sm text-muted-foreground">
              BMS 계약 후보를 선택하세요.
            </div>
          ) : isLoadingPreview ? (
            <div className="rounded-lg border border-dashed bg-card px-3 py-6 text-center text-sm text-muted-foreground">
              계약 인계 내용을 불러오는 중...
            </div>
          ) : previewResponseError || previewError ? (
            <SsooErrorNotice className="px-3 py-3" error={previewResponseError || previewError?.message || '계약 인계 내용을 불러오지 못했습니다.'} actions={[{ label: '인계 내용 다시 확인', intent: 'retry', onClick: () => refetchPreview() }]} />
          ) : preview ? (
            <div className="space-y-3 text-sm">
              <Button asChild variant="outline" size="sm"><a target="_blank" rel="noopener noreferrer" href={resolveCommonSearchResultHref({ sourceApp: 'bms', target: { sourceApp: 'bms', path: `/contracts?selected=${encodeURIComponent(preview.contractId)}&search=${encodeURIComponent(preview.contractName)}` } }) ?? undefined}>BMS 계약 원본 열기 (새 창)</a></Button>
              <div>
                <p className="text-xs text-muted-foreground">계약명</p>
                <p className="font-medium text-foreground">{preview.contractName}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted-foreground">고객사</p>
                  <p>{preview.customerName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">담당자</p>
                  <p>{preview.ownerName}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">계약기간</p>
                  <p>{formatPmsDate(preview.contractStartDate)} - {formatPmsDate(preview.contractEndDate)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">WBS</p>
                  <p>{preview.wbsCode || '-'}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">매출</p>
                  <p>{formatPmsAmount(preview.financials.revenueTotal, 'KRW')}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">외부원가</p>
                  <p>{formatPmsAmount(preview.financials.externalCostTotal, 'KRW')}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">마진율</p>
                  <p>{formatPercent(preview.financials.marginRate)}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">청구계획</p>
                  <p>{formatPmsCount(preview.financials.billingPlanCount)}</p>
                </div>
              </div>
              {preview.blockedReasons.length > 0 ? (
                <div className="rounded-lg border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2">
                  <div className="mb-1 flex items-center gap-2 text-ssoo-warning">
                    <CircleAlert className="h-4 w-4" />
                    <p className="text-xs font-medium">인계 대기 사유</p>
                  </div>
                  <ul className="space-y-1 text-xs text-ssoo-warning">
                    {preview.blockedReasons.map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              ) : (
                <div className="rounded-lg border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-xs text-ssoo-success">
                  {preview.nextAction}
                </div>
              )}
              <div className="rounded-lg border bg-card px-3 py-2 text-xs text-muted-foreground">
                {preview.boundaryNotice} PMS 상태: {BMS_HANDOFF_STATUS_LABELS[preview.handoffStatus] ?? preview.handoffStatus}
              </div>
              {applyMessage && (
                <div className={`rounded-lg border px-3 py-2 text-xs ${
                  applyMessage.kind === 'success'
                    ? 'border-ssoo-success-border bg-ssoo-success-bg text-ssoo-success'
                    : 'border-ssoo-danger-border bg-ssoo-danger-bg text-ssoo-danger'
                }`}>
                  {applyMessage.message}
                </div>
              )}
              {canEditProject && (
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    disabled={!canApplySnapshot || applyBmsSnapshot.isPending}
                    onClick={handleApplySnapshot}
                  >
                    <Check className="h-4 w-4" />
                    {applyBmsSnapshot.isPending ? '반영 중...' : '스냅샷 반영'}
                  </Button>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function HandoffsTab({ projectId, project }: { projectId: number; project?: Project | null }) {
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectHandoffsQuery = useProjectHandoffs(projectId);
  const { data: handoffsResponse, isLoading: isLoadingHandoffs } = projectHandoffsQuery;
  const projectContractsQuery = useProjectContracts(projectId);
  const { data: contractsResponse } = projectContractsQuery;
  const projectMembersQuery = useProjectMembers(projectId);
  const { data: membersResponse } = projectMembersQuery;
  const {
    data: roleCodesResponse,
    isLoading: isLoadingRoleCodes,
    isError: isRoleCodesError,
    error: roleCodesError,
    refetch: refetchRoleCodes,
  } = useCodesByGroup(PROJECT_MEMBER_ROLE_GROUP);
  const createHandoff = useCreateProjectHandoff();
  const updateHandoff = useUpdateProjectHandoff();
  const confirm = useConfirmStore(state => state.confirm);
  const [statusMessage, setStatusMessage] = useState('');

  const canEditProject = !projectAccessQuery.isError && (accessResponse?.data?.features.canEditProject ?? false);
  const currentUserId = useAuthStore(state => state.user?.userId ?? null);
  // 받는 사람이 지정된 인계는 그 사람만 수락·반려한다(서버와 같은 기준). 받는 사람이 없으면 편집 권한자가 처리한다.
  const canRespondTo = (handoff: ProjectHandoff) => !handoff.toUserId || (currentUserId !== null && String(handoff.toUserId) === String(currentUserId));
  const handoffs = handoffsResponse?.data ?? [];
  const records = useWorkRecordPage('handoffs', handoffs,
    item => item.handoffStatusCode === 'pending',
    (a, b) => b.requestedAt.localeCompare(a.requestedAt) || Number(b.handoffId) - Number(a.handoffId),
    item => [item.handoffId]);
  const contracts = contractsResponse?.data ?? [];
  const membersData = membersResponse?.data;
  const [isCreating, setIsCreating] = useState(false);
  const [formData, setFormData] = useState<HandoffFormState>(createInitialForm);
  const creating = useRef(false);
  const createDirty = isCreating && JSON.stringify(formData) !== JSON.stringify(createInitialForm());
  useSsooUnsavedChanges(createDirty, createHandoff.isPending || updateHandoff.isPending);
  const createExit = useSsooEditorExit({ scopeKey: isCreating ? `handoff-create:${projectId}` : null, dirty: createDirty, busy: createHandoff.isPending });

  const roleOptions = useMemo(
    () =>
      (roleCodesResponse?.success ? roleCodesResponse.data ?? [] : [])
        .filter((code: CodeItem) => code.isActive)
        .map((code: CodeItem) => ({
          code: code.codeValue,
          label: code.displayNameKo,
        })),
    [roleCodesResponse],
  );

  const roleLabels = useMemo(
    () =>
      roleOptions.reduce<Record<string, string>>((acc, option) => {
        acc[option.code] = option.label;
        return acc;
      }, {}),
    [roleOptions],
  );

  const memberOptions = useMemo(() => {
    const optionsByUser = new Map<string, HandoffMemberOption>();

    for (const member of membersData ?? []) {
      const value = String(member.userId);
      const label = member.user?.displayName || member.user?.userName || '프로젝트 멤버';
      const existing = optionsByUser.get(value);

      if (existing) {
        if (!existing.roleCodes.includes(member.roleCode)) {
          existing.roleCodes.push(member.roleCode);
        }
        continue;
      }

      optionsByUser.set(value, {
        value,
        label,
        displayName: label,
        roleCodes: [member.roleCode],
      });
    }

    return [...optionsByUser.values()].map((member) => ({
      ...member,
      label: member.roleCodes.length > 0
        ? `${member.label} · 현재 역할 ${member.roleCodes.map((roleCode) => roleLabels[roleCode] ?? '이름 확인 필요').join(', ')}`
        : member.label,
    }));
  }, [membersData, roleLabels]);

  const roleCodeStatusMessage = isRoleCodesError
    ? `역할 코드를 불러오지 못했습니다: ${roleCodesError?.message ?? '알 수 없는 오류'}`
    : !isLoadingRoleCodes && roleOptions.length === 0
      ? '프로젝트 멤버 역할 코드가 없습니다. 코드 관리에서 PROJECT_MEMBER_ROLE 그룹을 먼저 활성화하세요.'
      : null;

  const formatRoleLabel = (roleCode?: string | null) =>
    roleCode ? roleLabels[roleCode] ?? '역할 이름 확인 필요' : '미지정';

  const handleTargetUserChange = (value: string) => {
    const targetMember = memberOptions.find((member) => member.value === value);
    const firstRoleCode = targetMember?.roleCodes.find((roleCode) => roleLabels[roleCode]);

    setFormData((prev) => ({
      ...prev,
      toUserId: value,
      assignedRoleCode: firstRoleCode ?? prev.assignedRoleCode,
    }));
  };

  const handleRoleCodeChange = (value: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedRoleCode: value === NONE_VALUE ? '' : value,
    }));
  };

  const resetCreateForm = () => {
    setFormData(createInitialForm());
    setIsCreating(false);
  };

  const roleSelectValue = formData.assignedRoleCode || NONE_VALUE;

  const canSelectRole = !isLoadingRoleCodes && roleOptions.length > 0;

  const hasSelectedKnownRole = formData.assignedRoleCode && roleLabels[formData.assignedRoleCode];

  const roleSelectDisabled = isLoadingRoleCodes || (!canSelectRole && !hasSelectedKnownRole);

  const selectedRoleDescription = formData.assignedRoleCode
    ? formatRoleLabel(formData.assignedRoleCode)
    : '역할 배정 없이 인계합니다.';

  const selectedTargetDescription = formData.toUserId !== NONE_VALUE
    ? formatKnownUserLabel(memberOptions, formData.toUserId)
    : '담당자를 지정하지 않고 역할 중심으로 인계합니다.';

  const existingSelectedRoleItem = formData.assignedRoleCode && !roleLabels[formData.assignedRoleCode]
    ? formData.assignedRoleCode
    : null;

  const existingSelectedTargetItem =
    formData.toUserId !== NONE_VALUE
    && !memberOptions.some((member) => member.value === formData.toUserId)
      ? formData.toUserId
      : null;

  const resolvedMemberOptions = useMemo(
    () =>
      memberOptions.map((member) => ({
        ...member,
        label: member.label,
      })),
    [memberOptions],
  );

  const handleCreate = async () => {
    if (creating.current || !canEditProject || createHandoff.isPending) return;
    creating.current = true;
    setStatusMessage('');
    try {
    const response = await createHandoff.mutateAsync({
      projectId,
      data: {
        toPhaseCode: formData.toPhaseCode,
        handoffTypeCode: formData.handoffTypeCode,
        ...(formData.toUserId !== NONE_VALUE && { toUserId: formData.toUserId }),
        ...(formData.assignedRoleCode && { assignedRoleCode: formData.assignedRoleCode }),
        ...(formData.conditionNote.trim() && { conditionNote: formData.conditionNote.trim() }),
        ...(formData.memo.trim() && { memo: formData.memo.trim() }),
      },
    });
    resetCreateForm();
    if (response.data) records.reveal(response.data.handoffId);
    setStatusMessage('인계 요청을 등록했습니다.');
    } catch { /* Mutation error remains next to the retained form. */ } finally { creating.current = false; }
  };

  const handleStatus = async (
    handoff: ProjectHandoff,
    handoffStatusCode: ProjectHandoff['handoffStatusCode'],
  ) => {
    if (!canEditProject || updateHandoff.isPending) return;
    if (!await confirm({
      title: `인계 ${STATUS_META[handoffStatusCode].label}`,
      description: handoffStatusCode === 'accepted'
        ? `${formatKnownUserLabel(memberOptions, handoff.toUserId)} · ${formatRoleLabel(handoff.assignedRoleCode)}. 수락하면 지정된 담당자와 역할 배정을 반영합니다.`
        : `이 요청을 ${STATUS_META[handoffStatusCode].label} 처리하고 전체 기록에 보관할까요?`,
      confirmText: STATUS_META[handoffStatusCode].label, cancelText: '돌아가기',
    })) return;
    setStatusMessage('');
    try {
    await updateHandoff.mutateAsync({
      projectId,
      handoffId: handoff.handoffId,
      data: { handoffStatusCode },
    });
    setStatusMessage(`인계를 ${STATUS_META[handoffStatusCode].label} 처리했습니다. 전체·완료 기록에서 결과를 확인할 수 있습니다.`);
    } catch { /* Keep the request and its actions available for retry. */ }
  };

  return (
    <><QueryReadState layout="workspace" queries={[projectAccessQuery, projectHandoffsQuery, projectContractsQuery, projectMembersQuery]}>
    <>
      <SsooWorkspaceSection layout="workspace">
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Handshake className="h-4 w-4" />
              인수인계
            </h3>
            <p className="text-xs text-muted-foreground">실행 담당 변경, 운영 전환, 종료 인계를 추적합니다.</p>
          </div>
          {canEditProject && (
            <Button size="sm" disabled={createHandoff.isPending} onClick={() => { if (isCreating) void createExit.requestExit(resetCreateForm); else { createHandoff.reset(); setIsCreating(true); } }}>
              {isCreating ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
              {isCreating ? '닫기' : '인계 등록'}
            </Button>
          )}
        </div>

        {canEditProject && roleCodeStatusMessage && (
          <div className="mb-3 flex items-center justify-between gap-3 rounded-lg border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-sm text-ssoo-warning">
            <span>{roleCodeStatusMessage}</span>
            {isRoleCodesError && (
              <Button variant="outline" size="sm" onClick={() => void refetchRoleCodes()}>
                다시 시도
              </Button>
            )}
          </div>
        )}

        {isCreating && (
          <fieldset disabled={createHandoff.isPending} className="mb-4 rounded-lg border bg-muted p-3">
              <SsooFormGrid>
                <SsooField label="인계 유형">{controlProps => (<Select
                  value={formData.handoffTypeCode}
                  onValueChange={(value: ProjectHandoffTypeCode) =>
                    setFormData((prev) => ({ ...prev, handoffTypeCode: value }))
                  }
                >
                  <SelectTrigger {...controlProps} aria-label="인계 유형">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {HANDOFF_TYPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
                <SsooField label="목표 단계">{controlProps => (<Select
                  value={formData.toPhaseCode}
                  onValueChange={(value: ProjectPhase) =>
                    setFormData((prev) => ({ ...prev, toPhaseCode: value }))
                  }
                >
                  <SelectTrigger {...controlProps} aria-label="목표 단계">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PHASE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
                <PmsEntityPicker changeOnly label="대상 담당자" scopeKey={`project:${projectId}:handoff-target`}
                  value={formData.toUserId} clearValue={NONE_VALUE}
                  selectedLabel={existingSelectedTargetItem ? '프로젝트 멤버 외 사용자' : undefined}
                  options={resolvedMemberOptions}
                  disabled={createHandoff.isPending || !canEditProject} loading={projectMembersQuery.isFetching}
                  error={projectMembersQuery.isError ? projectMembersQuery.error : undefined}
                  onRetry={() => { void projectMembersQuery.refetch(); }}
                  onChange={handleTargetUserChange} />
                <SsooField label="배정 역할" hint={<p className="text-xs text-muted-foreground">
                  {selectedRoleDescription}
                </p>}>{controlProps => (<Select
                  value={roleSelectValue}
                  onValueChange={handleRoleCodeChange}
                  disabled={roleSelectDisabled}
                >
                  <SelectTrigger {...controlProps} aria-label="배정 역할">
                    <SelectValue placeholder={isLoadingRoleCodes ? '역할 조회 중...' : '역할 선택'} />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE_VALUE}>미지정</SelectItem>
                    {existingSelectedRoleItem && (
                      <SelectItem value={existingSelectedRoleItem}>등록된 역할</SelectItem>
                    )}
                    {roleOptions.map((option) => (
                      <SelectItem key={option.code} value={option.code}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
                <SsooFormRegion>
                  <p className="text-xs text-muted-foreground">
                    {selectedTargetDescription}
                  </p>
                </SsooFormRegion>
                <SsooField label="인계 조건" span="full"><Textarea
                  aria-label="인계 조건"
                  rows={2}
                  value={formData.conditionNote}
                  onChange={(event) =>
                    setFormData((prev) => ({ ...prev, conditionNote: event.target.value }))
                  }
                /></SsooField>
                <SsooField label="메모" span="full"><Textarea
                  aria-label="인계 메모"
                  rows={2}
                  value={formData.memo}
                  onChange={(event) => setFormData((prev) => ({ ...prev, memo: event.target.value }))}
                /></SsooField>
              </SsooFormGrid>
            {createHandoff.isError && <SsooErrorNotice error={createHandoff.error} />}
            <div className="mt-3 flex justify-end">
              <Button
                size="sm"
                disabled={!canEditProject || createHandoff.isPending}
                onClick={handleCreate}
              >
                <Plus className="h-4 w-4" />
                등록
              </Button>
            </div>
          </fieldset>
        )}

        <WorkRecordPages label="인계" state={records} />
        {statusMessage && <p role="status" className="my-2 text-sm">{statusMessage}</p>}
        {updateHandoff.isError && <SsooErrorNotice error={updateHandoff.error} />}

        <SsooWorkspaceSection layout="scroll">{isLoadingHandoffs ? (
          <div className="py-6 text-center text-sm text-muted-foreground">인수인계 정보를 불러오는 중...</div>
        ) : handoffs.length === 0 ? (
          <div className="rounded-lg border border-dashed bg-muted px-3 py-6 text-center text-sm text-muted-foreground">
            아직 등록된 인수인계가 없습니다.
          </div>
        ) : (
          <div className="space-y-3">
            {records.items.map((handoff) => {
              const status = STATUS_META[handoff.handoffStatusCode];
              return (
                <div key={handoff.handoffId} className="rounded-lg border p-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${status.className}`}>
                          {status.label}
                        </span>
                        <span className="text-sm font-semibold text-foreground">
                          {optionLabel(HANDOFF_TYPE_OPTIONS, handoff.handoffTypeCode)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                          {optionLabel(PHASE_OPTIONS, handoff.fromPhaseCode ?? undefined)}
                          <ArrowRight className="h-3 w-3" />
                          {optionLabel(PHASE_OPTIONS, handoff.toPhaseCode)}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        요청 {formatPmsDateTime(handoff.requestedAt)}
                        {handoff.respondedAt ? ` · 응답 ${formatPmsDateTime(handoff.respondedAt)}` : ''}
                      </p>
                    </div>

                    {canEditProject && handoff.handoffStatusCode === 'pending' && (
                      <div className="flex flex-wrap gap-1">
                        <ProjectRecordEditDialog projectId={projectId} recordKey={`handoff:${handoff.handoffId}`} resource={projectRecordResource(projectHandoffKeys.all(projectId), (row: ProjectHandoff) => String(row.handoffId) === String(handoff.handoffId) && row.handoffStatusCode === 'pending')} capability="canEditProject" title="인계 편집"
                          target={`${optionLabel(HANDOFF_TYPE_OPTIONS, handoff.handoffTypeCode)} · ${formatKnownUserLabel(memberOptions, handoff.toUserId)}`}
                          disabled={!canEditProject || updateHandoff.isPending}
                          fields={[
                            { key: 'type', label: '인계 유형', value: handoff.handoffTypeCode, options: Object.fromEntries(HANDOFF_TYPE_OPTIONS.map(item => [item.value, item.label])) },
                            { key: 'phase', label: '목표 단계', value: handoff.toPhaseCode, options: Object.fromEntries(PHASE_OPTIONS.map(item => [item.value, item.label])) },
                            { key: 'user', label: '대상 담당자', value: handoff.toUserId, type: 'member' },
                            { key: 'role', label: '배정 역할', value: handoff.assignedRoleCode, options: { '': '미지정', ...roleLabels } },
                            { key: 'condition', label: '인계 조건', value: handoff.conditionNote, type: 'textarea' },
                            { key: 'memo', label: '인계 메모', value: handoff.memo, type: 'textarea' },
                          ]}
                          onSave={values => updateHandoff.mutateAsync({ projectId, handoffId: handoff.handoffId, data: {
                            handoffTypeCode: values.type as ProjectHandoffTypeCode, toPhaseCode: values.phase as ProjectPhase,
                            toUserId: values.user || null, assignedRoleCode: values.role || null,
                            conditionNote: values.condition.trim() || null, memo: values.memo.trim() || null,
                          } })} />
                        {canRespondTo(handoff) && <Button
                          variant="outline"
                          size="sm"
                          disabled={updateHandoff.isPending}
                          onClick={() => handleStatus(handoff, 'accepted')}
                        >
                          <Check className="h-3.5 w-3.5" />
                          수락
                        </Button>}
                        {canRespondTo(handoff) && <Button
                          variant="outline"
                          size="sm"
                          disabled={updateHandoff.isPending}
                          onClick={() => handleStatus(handoff, 'rejected')}
                        >
                          <X className="h-3.5 w-3.5" />
                          반려
                        </Button>}
                        {!canRespondTo(handoff) && <span className="self-center text-xs text-muted-foreground">수락·반려는 받는 사람만 할 수 있습니다.</span>}
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={updateHandoff.isPending}
                          onClick={() => handleStatus(handoff, 'cancelled')}
                        >
                          <RefreshCcw className="h-3.5 w-3.5" />
                          취소
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-3 text-sm md:grid-cols-3">
                    <div>
                      <p className="mb-1 text-xs text-muted-foreground">대상 담당자</p>
                      <p>{formatKnownUserLabel(memberOptions, handoff.toUserId)}</p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs text-muted-foreground">배정 역할</p>
                      <p>{formatRoleLabel(handoff.assignedRoleCode)}</p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs text-muted-foreground">요청자</p>
                      <p>{formatKnownUserLabel(memberOptions, handoff.requestedByUserId)}</p>
                    </div>
                    {handoff.conditionNote && (
                      <div className="md:col-span-3">
                        <p className="mb-1 text-xs text-muted-foreground">인계 조건</p>
                        <p className="whitespace-pre-wrap">{handoff.conditionNote}</p>
                      </div>
                    )}
                    {handoff.memo && (
                      <div className="md:col-span-3">
                        <p className="mb-1 text-xs text-muted-foreground">메모</p>
                        <p className="whitespace-pre-wrap">{handoff.memo}</p>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}</SsooWorkspaceSection>
      </SsooWorkspaceSection>
      <BmsHandoffCandidatePanel projectId={projectId} project={project} canEditProject={canEditProject} />
      <ContractSnapshot contracts={contracts} />


    </>
    </QueryReadState>{createExit.dialog}</>
  );
}
