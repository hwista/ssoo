'use client';
import { Dialog, DialogTrigger, DialogTitle } from '@ssoo/web-ui';
import { SsooField, SsooWorkspacePicker, SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter } from '@ssoo/web-shell';

import { useSsooEditorDraft, useSsooEditorExit, useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooWorkspaceDisclosure, useSsooMobileViewport, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePage, SsooWorkspaceResults, SsooWorkspaceSection, SsooWorkspaceSummary, SsooGridActions, SsooGridLink, SsooDataGrid, SsooErrorNotice, SsooSearchInput } from '@ssoo/web-shell';

import { createSharedHttpError } from '@ssoo/web-auth';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileText,
  LockKeyhole,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  UnlockKeyhole,
} from 'lucide-react';
import type {
  BmsContract,
  BmsContractBillingActualResponse,
  BmsContractBillingPlanLine,
  BmsContractDmsDocumentDraft,
  BmsContractDmsDocumentLifecycleExecutionResult,
  BmsContractDmsDocumentPreview,
  BmsContractLine,
  BmsContractListResponse,
  BmsContractPmsHandoffPreview,
  BmsContractSort,
  BmsContractStatus,
  BmsOpportunityLineCategory,
  BmsOpportunityServiceType,
} from '@ssoo/types/bms';
import { Badge, Button, Input, NativeSelect, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

import { useAuthStore } from '@/stores/auth.store';
import { useBmsDomainAccess } from '@/lib/useBmsDomainAccess';
import { useBmsCodeLabel } from '@/lib/bmsCommonCodeOptions';
import { ContractApprovalInbox, ContractApprovalPanel } from './ContractApprovalPanel';
import { RecordAccessPanel } from '@/components/common/RecordAccessPanel';
import { ContractUpsertPanel, type ContractEditorState } from './ContractUpsertPanel';

export interface ContractWorkspaceQuery {
  search: string;
  status: BmsContractStatus | 'all';
  sort: BmsContractSort;
  selected: string;
  sourceSurface: 'list' | 'form' | 'billing-actual' | '';
  billingView: 'list' | 'detail';
  create: boolean;
}

interface BackendSuccessResponse<T> {
  success: true;
  data: T;
}

interface BackendErrorResponse {
  success?: false;
  error?: {
    message?: string;
  };
  message?: string;
}

interface BillingActualDraftLine {
  id: string;
  billingYm: string;
  revenueAmount: string;
  externalCostAmount: string;
}

type ContractBillingOwner = { scope: { key: string }; targetId: string | undefined };
type ContractDmsOwner = ContractBillingOwner;
type ContractDmsOperation = { owner: ContractDmsOwner; action: 'draft' | 'execute' };
type ContractBillingFeedback = { owner: ContractBillingOwner; error: string | null; success: string | null };
type ContractBillingFeedbackListener = (editor: object, feedback: ContractBillingFeedback | null) => void;

type DmsLifecycleExecutionGovernance = BmsContractDmsDocumentLifecycleExecutionResult['dmsExecution']['governance'];

const statusLabels: Record<BmsContractStatus, string> = {
  review: '검토',
  active: '계약중',
  completed: '계약완료',
  terminated: '해지',
};

const statusBadgeVariant = { review: 'warning', active: 'success', completed: 'info', terminated: 'danger' } as const;

const statusTone: Record<BmsContractStatus, string> = {
  review: 'bg-ssoo-warning-bg text-ssoo-warning',
  active: 'bg-ssoo-success-bg text-ssoo-success',
  completed: 'bg-ssoo-info-bg text-ssoo-info',
  terminated: 'bg-ssoo-danger-bg text-ssoo-danger',
};

const sortLabels: Record<BmsContractSort, string> = {
  'created-desc': '최근 등록순',
  'customer-asc': '고객사순',
  'updated-desc': '최근 수정순',
  'revenue-desc': '매출 높은순',
  'margin-desc': '손익률 높은순',
  'start-asc': '계약 시작일순',
};

const regionLabels: Record<BmsContract['region'], string> = {
  domestic: '국내',
  overseas: '해외',
  unspecified: '미선택',
};

const lineCategoryLabels: Record<BmsOpportunityLineCategory, string> = {
  product: '상품',
  service: '용역',
  'internal-cost': '내부원가',
  'external-cost': '외부원가',
};

const serviceTypeLabels: Record<BmsOpportunityServiceType, string> = {
  internal: '내부',
  external: '외부',
};

function formatCurrency(value: number) {
  return `${Math.round(value / 100000000).toLocaleString('ko-KR')}억`;
}

function formatWon(value: number) {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

function getSourceContractRevenue(item: BmsContract) {
  return item.revenueLines.reduce((sum, line) => sum + line.amount, 0);
}

function getSourceContractCost(item: BmsContract) {
  return item.costLines.reduce((sum, line) => sum + line.amount, 0);
}

function formatSignedWon(value: number) {
  const normalized = Math.round(value);
  if (normalized === 0) {
    return '0원';
  }
  return `${normalized > 0 ? '+' : '-'}${Math.abs(normalized).toLocaleString('ko-KR')}원`;
}

function formatPercent(value: number) {
  return `${Math.round(value * 100) / 100}%`;
}

function formatDate(value: string) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('ko-KR');
}

function formatDateTime(value: string) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ko-KR');
}

function createBillingActualDraftLine(): BillingActualDraftLine {
  return {
    id: `billing-actual-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    billingYm: '',
    revenueAmount: '',
    externalCostAmount: '',
  };
}

function toBillingActualDraftLines(data: BmsContractBillingActualResponse | null): BillingActualDraftLine[] {
  if (!data || data.actualLines.length === 0) {
    return [{ id: 'billing-actual-empty', billingYm: '', revenueAmount: '', externalCostAmount: '' }];
  }

  return data.actualLines.map((line) => ({
    id: line.id,
    billingYm: line.billingYm,
    revenueAmount: line.revenueAmount.toLocaleString('ko-KR'),
    externalCostAmount: line.externalCostAmount.toLocaleString('ko-KR'),
  }));
}

function parseMoneyInput(value: string): number | null {
  const normalized = value.replace(/,/g, '').trim();
  if (!normalized) {
    return 0;
  }
  const parsed = Number(normalized);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return null;
  }
  return Math.round(parsed);
}

function getBillingAchievementRate(actual: number, plan: number) {
  if (plan <= 0) {
    return 0;
  }
  return Math.round((actual / plan) * 10000) / 100;
}

function buildHref(query: ContractWorkspaceQuery, patch: Partial<ContractWorkspaceQuery>) {
  const params = new URLSearchParams();
  const next = { ...query, ...patch };
  if (next.sourceSurface) params.set('sourceSurface', next.sourceSurface);
  if (next.sourceSurface === 'billing-actual' && next.billingView === 'list') params.set('view', 'list');
  if (next.create) params.set('create', 'contract');
  if (next.search) params.set('search', next.search);
  if (next.status && next.status !== 'all') params.set('status', next.status);
  if (next.sort && (next.sourceSurface === 'list' || next.sort !== 'updated-desc')) params.set('sort', next.sort);
  if (next.selected) params.set('selected', next.selected);
  const suffix = params.toString();
  return suffix ? `/contracts?${suffix}` : '/contracts';
}

function buildApiHref(query: ContractWorkspaceQuery) {
  const params = new URLSearchParams();
  if (query.sourceSurface === 'list' || query.sourceSurface === 'billing-actual') params.set('view', 'source-list');
  if (query.search) params.set('search', query.search);
  if (query.status && query.status !== 'all') params.set('status', query.status);
  if (query.sort && (query.sourceSurface === 'list' || query.sort !== 'updated-desc')) params.set('sort', query.sort);
  const suffix = params.toString();
  return suffix ? `/api/bms/contracts?${suffix}` : '/api/bms/contracts';
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return 'BMS 계약 처리 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || 'BMS 계약 처리 중 오류가 발생했습니다.';
}

async function fetchContractDetail(target: string, accessToken: string, signal?: AbortSignal): Promise<BmsContract> {
  const response = await fetch(`/api/bms/contracts/${encodeURIComponent(target)}`, {
    cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` }, signal,
  });
  const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContract> | BackendErrorResponse | null;
  if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload,
    response.status === 403 || response.status === 404 ? '선택한 계약을 찾을 수 없거나 조회 권한이 없습니다.' : getBackendErrorMessage(payload));
  if (payload.data.id !== target && payload.data.code !== target) throw new Error('요청한 계약과 조회 결과가 일치하지 않습니다. 다시 조회해 주세요.');
  return payload.data;
}

export function ContractWorkspaceClient({
  data,
  query,
  active = true,
  onBackgroundSaved,
  onBackgroundDeleted,
}: {
  data: BmsContractListResponse;
  query: ContractWorkspaceQuery;
  active?: boolean;
  onBackgroundSaved?: (id: string) => void;
  onBackgroundDeleted?: () => void;
}) {
  const isMobileViewport = useSsooMobileViewport();
  const accessToken = useAuthStore((state) => state.accessToken);
  const userId = useAuthStore((state) => state.user?.userId);
  const saveScopeKey = JSON.stringify([userId, Boolean(accessToken), query]);
  const saveScope = useMemo(() => ({ key: saveScopeKey }), [saveScopeKey]);
  const saveContext = useRef({ scope: saveScope, accessToken, active, query, onBackgroundSaved, onBackgroundDeleted });
  saveContext.current = { scope: saveScope, accessToken, active, query, onBackgroundSaved, onBackgroundDeleted };
  const saveMounted = useRef(false);
  useEffect(() => {
    saveMounted.current = true;
    return () => { saveMounted.current = false; };
  }, []);
  const { access: domainAccess, error: domainAccessError, retry: retryDomainAccess, isLoading: isDomainAccessLoading } = useBmsDomainAccess(accessToken, undefined, active);
  const canWriteContract = active && domainAccess?.features.canWriteContract === true;
  const canConfirmContract = active && domainAccess?.features.canConfirmContract === true;
  const router = useRouter();
  const [currentData, setCurrentData] = useState(data);
  const [listSnapshot, setListSnapshot] = useState<{ apiHref: string; accessToken: string } | null>(null);
  const [isReloading, setIsReloading] = useState(data.items.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deletedSelection, setDeletedSelection] = useState<{ id: string; selection: string } | null>(null);
  const [deleteReceiptState, setDeleteReceipt] = useState<{ scope: typeof saveScope; id: string; name: string } | null>(null);
  const deleteReceipt = accessToken && deleteReceiptState?.scope === saveScope ? deleteReceiptState : null;
  const currentSelection = useRef(query.selected);
  currentSelection.current = query.selected;
  const [billingActual, setBillingActual] = useState<BmsContractBillingActualResponse | null>(null);
  const [isBillingActualLoading, setIsBillingActualLoading] = useState(false);
  const [billingActualError, setBillingActualError] = useState<string | null>(null);
  const [pmsHandoffPreview, setPmsHandoffPreview] = useState<BmsContractPmsHandoffPreview | null>(null);
  const [isPmsHandoffPreviewLoading, setIsPmsHandoffPreviewLoading] = useState(false);
  const [pmsHandoffPreviewError, setPmsHandoffPreviewError] = useState<string | null>(null);
  const [dmsPreviewState, setDmsPreviewState] = useState<{ owner: ContractDmsOwner; source: 'get' | 'mutation'; data: BmsContractDmsDocumentPreview } | null>(null);
  const [isDmsDocumentPreviewLoading, setIsDmsDocumentPreviewLoading] = useState(false);
  const [dmsReadError, setDmsReadError] = useState<{ owner: object; message: string } | null>(null);
  const [dmsReadAccepted, setDmsReadAccepted] = useState<{ owner: object; sequence: number } | null>(null);
  const [dmsDraftState, setDmsDraftState] = useState<{ owner: ContractDmsOwner; data: BmsContractDmsDocumentDraft } | null>(null);
  const [dmsExecutionState, setDmsExecutionState] = useState<{ owner: ContractDmsOwner; data: BmsContractDmsDocumentLifecycleExecutionResult } | null>(null);
  const [dmsDraftErrorState, setDmsDraftErrorState] = useState<{ owner: ContractDmsOwner; message: string } | null>(null);
  const [dmsExecutionErrorState, setDmsExecutionErrorState] = useState<{ owner: ContractDmsOwner; message: string } | null>(null);
  const dmsOperation = useRef<ContractDmsOperation | null>(null);
  const [dmsPending, setDmsPending] = useState<ContractDmsOperation | null>(null);
  const [dmsFollowup, setDmsFollowup] = useState<ContractDmsOwner | null>(null);
  const apiHref = useMemo(() => buildApiHref(query), [query]);
  const listRequest = useRef(0);
  const listContext = useRef({ apiHref, accessToken, active });
  listContext.current = { apiHref, accessToken, active };
  const reloadContracts = useRef<() => Promise<BmsContractListResponse | null>>(async () => null);
  const sourceContracts = useMemo(() => currentData.items.filter(item => item.id !== deletedSelection?.id), [currentData.items, deletedSelection?.id]);
  const [requestedContract, setRequestedContract] = useState<{ target: string; item: BmsContract | null; error: string | null; pending: boolean }>({ target: '', item: null, error: null, pending: false });
  const listedContract = useMemo(() => sourceContracts.find(item => item.id === query.selected || item.code === query.selected), [sourceContracts, query.selected]);
  const resolvedContract = listedContract ?? (requestedContract.target === query.selected ? requestedContract.item : null);
  const rememberedContract = useRef<{ target: string; item: BmsContract } | null>(null);
  if (query.selected && !query.create && resolvedContract) rememberedContract.current = { target: query.selected, item: resolvedContract };
  const deletedTargetSelected = Boolean(deletedSelection?.selection && query.selected === deletedSelection.selection);
  const selected = deletedTargetSelected || (!query.selected && deletedSelection) ? null : query.sourceSurface === 'form' && (query.create || !query.selected) ? null
    : query.selected ? resolvedContract ?? (rememberedContract.current?.target === query.selected ? rememberedContract.current.item : null)
      : sourceContracts[0] ?? null;
  const targetError = !listedContract && requestedContract.target === query.selected ? requestedContract.error : null;
  const targetPending = Boolean(query.selected && !query.create && !listedContract && (requestedContract.target !== query.selected || requestedContract.pending || (!selected && !targetError)));
  const dmsOwner = useMemo(() => ({ scope: saveScope, targetId: selected?.id }), [saveScope, selected?.id]);
  const currentDmsOwner = useRef(dmsOwner);
  currentDmsOwner.current = dmsOwner;
  const dmsDocumentDraft = accessToken && dmsDraftState?.owner === dmsOwner ? dmsDraftState.data : null;
  const dmsDocumentLifecycleExecution = accessToken && dmsExecutionState?.owner === dmsOwner ? dmsExecutionState.data : null;
  const dmsDocumentPreview = accessToken && dmsPreviewState?.owner === dmsOwner ? dmsPreviewState.data
    : dmsDocumentLifecycleExecution?.preview ?? dmsDocumentDraft?.preview ?? null;
  const dmsDocumentPreviewSource = accessToken && dmsPreviewState?.owner === dmsOwner ? dmsPreviewState.source
    : dmsDocumentPreview ? 'mutation' : null;
  const dmsDocumentDraftError = accessToken && dmsDraftErrorState?.owner === dmsOwner ? dmsDraftErrorState.message : null;
  const dmsDocumentLifecycleExecutionError = accessToken && dmsExecutionErrorState?.owner === dmsOwner ? dmsExecutionErrorState.message : null;
  const isDmsDocumentDraftSaving = Boolean(accessToken && dmsPending?.owner === dmsOwner && dmsPending.action === 'draft');
  const isDmsDocumentLifecycleExecuting = Boolean(accessToken && dmsPending?.owner === dmsOwner && dmsPending.action === 'execute');
  useEffect(() => {
    if (dmsOperation.current?.owner !== dmsOwner) dmsOperation.current = null;
    setDmsPending(previous => previous?.owner === dmsOwner ? previous : null);
    setDmsDraftState(previous => previous?.owner === dmsOwner ? previous : null);
    setDmsExecutionState(previous => previous?.owner === dmsOwner ? previous : null);
    setDmsDraftErrorState(previous => previous?.owner === dmsOwner ? previous : null);
    setDmsExecutionErrorState(previous => previous?.owner === dmsOwner ? previous : null);
    return () => { if (dmsOperation.current?.owner === dmsOwner) dmsOperation.current = null; };
  }, [dmsOwner]);
  const billingOwner = useMemo(() => ({ scope: saveScope, targetId: selected?.id }), [saveScope, selected?.id]);
  const currentBillingOwner = useRef(billingOwner);
  currentBillingOwner.current = billingOwner;
  const workflowOwner = useMemo(() => ({ scope: saveScope, targetId: selected?.id }), [saveScope, selected?.id]);
  type WorkflowOperation = { owner: typeof workflowOwner };
  const workflowOperation = useRef<WorkflowOperation | null>(null);
  const [workflowErrorState, setWorkflowErrorState] = useState<{ owner: typeof workflowOwner; message: string } | null>(null);
  const [pendingWorkflowState, setPendingWorkflowState] = useState<{ operation: WorkflowOperation; action: 'confirm' | 'reopen' } | null>(null);
  const workflowError = accessToken && workflowErrorState?.owner === workflowOwner ? workflowErrorState.message : null;
  const pendingWorkflow = accessToken && pendingWorkflowState?.operation.owner === workflowOwner ? pendingWorkflowState.action : null;
  useEffect(() => {
    if (workflowOperation.current?.owner !== workflowOwner) workflowOperation.current = null;
    setWorkflowErrorState(previous => previous?.owner === workflowOwner ? previous : null);
    setPendingWorkflowState(previous => previous?.operation.owner === workflowOwner ? previous : null);
    return () => {
      if (workflowOperation.current?.owner === workflowOwner) workflowOperation.current = null;
    };
  }, [workflowOwner]);
  const contractReadBlocked = !active || isDomainAccessLoading || Boolean(domainAccessError) || isReloading || Boolean(loadError || targetError) || targetPending;
  const [contractEditor, setContractEditor] = useState<ContractEditorState>({ dirty: false, busy: false });
  const [billingEditor, setBillingEditor] = useState({ dirty: false, busy: false });
  const [editorGeneration, setEditorGeneration] = useState(0);
  const [billingFeedbackState, setBillingFeedbackState] = useState<(ContractBillingFeedback & { editor: object; generation: number }) | null>(null);
  const handleBillingFeedback = useCallback<ContractBillingFeedbackListener>((editor, feedback) => {
    setBillingFeedbackState(previous => feedback
      ? { ...feedback, editor, generation: editorGeneration }
      : previous?.editor === editor ? null : previous);
  }, [editorGeneration]);
  const billingFeedback = accessToken && billingFeedbackState?.owner === billingOwner
    && billingFeedbackState.generation === editorGeneration ? billingFeedbackState : null;
  const editorBusy = contractEditor.busy || billingEditor.busy || Boolean(pendingWorkflow) || isDmsDocumentDraftSaving || isDmsDocumentLifecycleExecuting;
  const editorDirty = contractEditor.dirty || billingEditor.dirty;
  const workspaceId = useId();
  const [workspaceLocation, setWorkspaceLocation] = useState('list');
  const moveToWorkspaceLocation = (id: string) => {
    const target = document.getElementById(`${workspaceId}-${id}`);
    if (!target) return;
    setWorkspaceLocation(id);
    target.focus({ preventScroll: true });
    const lane = target.closest<HTMLElement>('[data-ssoo-workspace-content-lane]');
    if (!lane) return;
    if (id === 'list') lane.closest<HTMLElement>('[data-ssoo-page-frame]')?.scrollTo({ top: 0 });
    lane.scrollTo({ top: lane.scrollTop + target.getBoundingClientRect().top - lane.getBoundingClientRect().top });
    if (id === 'list') return;
    // A short last section can remain below the viewport when the shared recipe
    // preserves its minimum body height. Reveal only that clipped destination.
    const anchor = target.offsetHeight <= lane.clientHeight ? target : target.querySelector<HTMLElement>('h1,h2,h3') ?? target;
    const bounds = anchor.getBoundingClientRect();
    const laneBounds = lane.getBoundingClientRect();
    const visibleTop = Math.max(0, laneBounds.top, lane.closest('main')?.getBoundingClientRect().top ?? 0);
    const visibleBottom = Math.min(window.innerHeight, laneBounds.bottom);
    if (bounds.top < visibleTop || Math.min(bounds.bottom, bounds.top + lane.clientHeight) > visibleBottom) {
      anchor.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };
  const currentListVerified = Boolean(listSnapshot && listSnapshot.apiHref === apiHref && listSnapshot.accessToken === accessToken
    && !isReloading && !loadError && !deletedSelection);
  const listReadStatus = currentListVerified ? '현재 조건 조회 완료'
    : isReloading ? (listSnapshot ? '목록 조회 중 · 이전 결과' : '목록 조회 중')
      : listSnapshot ? '현재 목록 미확인 · 이전 결과' : '목록 조회 미확인';
  const listEmptyState = currentListVerified ? '조회된 계약이 없습니다.'
    : listSnapshot ? '이전에 조회한 결과에서 표시할 계약이 없습니다. 현재 조건의 결과는 재조회 후 확인할 수 있습니다.'
      : '계약 목록을 아직 확인하지 못했습니다. 조회가 완료되면 결과를 표시합니다.';
  const showWorkspaceEditor = Boolean(listSnapshot || selected || contractEditor.target || billingEditor.dirty);
  const workflowScopeKey = JSON.stringify([selected?.id, selected?.updatedAt, editorDirty]);
  const currentWorkflowScope = useRef({ owner: workflowOwner, key: workflowScopeKey, accessToken, active, allowed: false });
  currentWorkflowScope.current = { owner: workflowOwner, key: workflowScopeKey, accessToken, active, allowed: canConfirmContract && !contractReadBlocked && !editorBusy };
  const { confirm: confirmWorkflow, dialog: workflowConfirmation } = useSsooWorkspaceConfirm();
  const { requestExit: requestWorkspaceExit, dialog: workspaceExitDialog } = useSsooEditorExit({
    scopeKey: `contract-workspace:${selected?.id ?? 'new'}:${editorGeneration}`,
    dirty: editorDirty, busy: editorBusy,
    confirmation: { title: '계약 입력을 끝내고 이동할까요?', description: '저장하지 않은 계약 및 청구실적 입력이 사라집니다.', confirmLabel: '입력 폐기 후 이동', cancelLabel: '계속 입력', destructive: true },
  });
  const navigateWorkspace = (href: string) => {
    void requestWorkspaceExit(() => {
      setContractEditor({ dirty: false, busy: false });
      setBillingEditor({ dirty: false, busy: false });
      setEditorGeneration(value => value + 1);
      router.push(href);
    });
  };
  const handleContractLink = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (new URL(event.currentTarget.href).searchParams.get('selected') === selected?.id) return;
    navigateWorkspace(event.currentTarget.getAttribute('href')!);
  };


  useEffect(() => {
    if (!query.selected || query.create || listedContract || !accessToken || isReloading || deletedTargetSelected) return;
    const target = query.selected;
    const controller = new AbortController();
    setRequestedContract(previous => ({ target, item: previous.target === target ? previous.item : rememberedContract.current?.target === target ? rememberedContract.current.item : null, error: null, pending: true }));
    void (async () => {
      try {
        const item = await fetchContractDetail(target, accessToken, controller.signal);
        if (!controller.signal.aborted) setRequestedContract({ target, item, error: null, pending: false });
      } catch (error) {
        if (!controller.signal.aborted) setRequestedContract(previous => ({ target, item: previous.target === target ? previous.item : null, error: error instanceof Error ? error.message : '선택한 계약을 조회하지 못했습니다.', pending: false }));
      }
    })();
    return () => controller.abort();
  }, [accessToken, currentData, deletedTargetSelected, isReloading, listedContract, query.create, query.selected]);

  useEffect(() => {
    setCurrentData(data);
    if (data.items.length > 0) {
      setIsReloading(false);
    }
  }, [data]);

  const loadContracts = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken || signal?.aborted || !listContext.current.active
      || listContext.current.accessToken !== accessToken || listContext.current.apiHref !== apiHref) {
      return null;
    }

    const requestId = ++listRequest.current;
    const isCurrent = () => requestId === listRequest.current
      && listContext.current.apiHref === apiHref
      && listContext.current.accessToken === accessToken
      && listContext.current.active
      && !signal?.aborted;
    setIsReloading(true);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContractListResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      setCurrentData(payload.data);
      setListSnapshot({ apiHref, accessToken });
      setDeletedSelection(previous => previous && (!previous.selection || currentSelection.current !== previous.selection)
        && !payload.data.items.some(item => item.id === previous.id) ? null : previous);
      return payload.data;
    } catch (error) {
      if (!isCurrent()) {
        return null;
      }
      setLoadError(error instanceof Error ? error.message : 'BMS 계약 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) {
        setIsReloading(false);
      }
    }
  }, [accessToken, apiHref]);
  reloadContracts.current = loadContracts;

  useEffect(() => {
    // Wait for the destination selection to commit. An immediate reload from the
    // delete callback would still let the old explicit target trigger its detail read.
    if (!active || !deletedSelection || (deletedSelection.selection && query.selected === deletedSelection.selection)) return;
    const controller = new AbortController();
    void loadContracts(controller.signal);
    return () => controller.abort();
  }, [active, deletedSelection, loadContracts, query.selected]);

  const billingRequestSequence = useRef(0);
  const selectedContractId = useRef(selected?.id);
  selectedContractId.current = selected?.id;

  const loadBillingActual = useCallback(async (contractId: string, signal?: AbortSignal) => {
    if (!accessToken || !contractId) {
      setBillingActual(null);
      setBillingActualError(null);
      return null;
    }

    const requestSequence = ++billingRequestSequence.current;
    setIsBillingActualLoading(true);
    setBillingActualError(null);
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(contractId)}/billing-actual`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContractBillingActualResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (signal?.aborted || requestSequence !== billingRequestSequence.current || selectedContractId.current !== contractId) return null;
      setBillingActual(payload.data);
      return payload.data;
    } catch (error) {
      if (signal?.aborted || requestSequence !== billingRequestSequence.current || selectedContractId.current !== contractId) {
        return null;
      }
      setBillingActual(null);
      setBillingActualError(error instanceof Error ? error.message : '청구실적 조회에 실패했습니다.');
      return null;
    } finally {
      if (!signal?.aborted && requestSequence === billingRequestSequence.current && selectedContractId.current === contractId) {
        setIsBillingActualLoading(false);
      }
    }
  }, [accessToken]);

  const linkedReadOwner = useMemo(() => ({
    scope: saveScope, accessToken, active, targetId: selected?.id, updatedAt: selected?.updatedAt,
  }), [saveScope, accessToken, active, selected?.id, selected?.updatedAt]);
  const currentLinkedReadOwner = useRef(linkedReadOwner);
  currentLinkedReadOwner.current = linkedReadOwner;
  const pmsReadSequence = useRef(0);
  const dmsReadSequence = useRef(0);
  const dmsReadAttempt = useRef<{ owner: object; sequence: number } | null>(null);
  const dmsDocumentPreviewError = dmsReadError?.owner === linkedReadOwner ? dmsReadError.message : null;
  const dmsReadVerified = Boolean(active && accessToken && dmsReadAccepted?.owner === linkedReadOwner
    && dmsReadAccepted.sequence === dmsReadSequence.current && !isDmsDocumentPreviewLoading && !dmsDocumentPreviewError);
  const dmsAdmission = useRef({ owner: dmsOwner, accessToken, active, updatedAt: selected?.updatedAt,
    allowed: false, preview: dmsDocumentPreview });
  dmsAdmission.current = { owner: dmsOwner, accessToken, active, updatedAt: selected?.updatedAt,
    allowed: canWriteContract && !contractReadBlocked && !editorBusy && dmsReadVerified, preview: dmsDocumentPreview };


  const loadPmsHandoffPreview = useCallback(async (contractId: string, signal?: AbortSignal) => {
    if (!accessToken || !contractId || signal?.aborted || !saveMounted.current
      || !linkedReadOwner.active || linkedReadOwner.targetId !== contractId
      || currentLinkedReadOwner.current !== linkedReadOwner) return null;
    const requestSequence = ++pmsReadSequence.current;
    const isCurrent = () => saveMounted.current && !signal?.aborted
      && currentLinkedReadOwner.current === linkedReadOwner
      && requestSequence === pmsReadSequence.current;

    setIsPmsHandoffPreviewLoading(true);
    setPmsHandoffPreviewError(null);
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(contractId)}/pms-handoff-preview`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContractPmsHandoffPreview> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      setPmsHandoffPreview(payload.data);
      return payload.data;
    } catch (error) {
      if (!isCurrent()) {
        return null;
      }
      setPmsHandoffPreview(null);
      setPmsHandoffPreviewError(error instanceof Error ? error.message : 'PMS 인계 후보 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) {
        setIsPmsHandoffPreviewLoading(false);
      }
    }
  }, [accessToken, linkedReadOwner]);

  const loadDmsDocumentPreview = useCallback(async (contractId: string, signal?: AbortSignal) => {
    if (!accessToken || !contractId || signal?.aborted || !saveMounted.current
      || !linkedReadOwner.active || linkedReadOwner.targetId !== contractId
      || currentLinkedReadOwner.current !== linkedReadOwner) return null;
    const requestSequence = ++dmsReadSequence.current;
    const isCurrent = () => saveMounted.current && !signal?.aborted
      && currentLinkedReadOwner.current === linkedReadOwner
      && requestSequence === dmsReadSequence.current;

    dmsReadAttempt.current = { owner: linkedReadOwner, sequence: requestSequence };
    setIsDmsDocumentPreviewLoading(true);
    setDmsReadError(null);
    setDmsDraftErrorState(null);
    setDmsExecutionErrorState(null);
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(contractId)}/dms-document-preview`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContractDmsDocumentPreview> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      if (payload.data?.contractId !== contractId) throw new Error('조회 응답의 계약을 확인할 수 없습니다. 현재 계약을 다시 조회해 주세요.');
      setDmsPreviewState({ owner: dmsOwner, source: 'get', data: payload.data });
      setDmsReadAccepted({ owner: linkedReadOwner, sequence: requestSequence });
      return payload.data;
    } catch (error) {
      if (!isCurrent()) {
        return null;
      }
      setDmsPreviewState(null);
      setDmsReadError({ owner: linkedReadOwner, message: error instanceof Error ? error.message : 'DMS 문서 패킷 조회에 실패했습니다.' });
      return null;
    } finally {
      if (isCurrent()) {
        setIsDmsDocumentPreviewLoading(false);
      }
    }
  }, [accessToken, dmsOwner, linkedReadOwner]);

  const reloadDmsPreview = useRef(loadDmsDocumentPreview);
  reloadDmsPreview.current = loadDmsDocumentPreview;
  const finishDmsFollowup = useCallback((owner: ContractDmsOwner) => {
    if (!saveMounted.current || !saveContext.current.accessToken || currentDmsOwner.current !== owner
      || !saveContext.current.active) return;
    // Read errors retain their own surfaces after the accepted business response.
    void reloadContracts.current().then(() => {
      if (saveMounted.current && saveContext.current.accessToken && saveContext.current.active
        && currentDmsOwner.current === owner) setDmsFollowup(owner);
    });
  }, []);

  const createDmsDocumentDraft = useCallback(async (templateKey: string) => {
    const before = dmsAdmission.current;
    const eligible = (context: typeof before) => context.allowed && context.preview?.contractId === context.owner.targetId
      && context.preview?.readiness === 'ready'
      && context.preview.templateOptions.some(option => option.templateKey === templateKey && option.selectable);
    if (!saveMounted.current || before.owner !== dmsOwner || !before.accessToken || !before.owner.targetId
      || dmsOperation.current || !eligible(before)) return;
    if (!await confirmWorkflow({ title: 'DMS 초안을 저장할까요?', description: 'DMS markdown 초안을 저장하시겠습니까? 템플릿 검토와 Word/PDF 산출은 DMS에서 이어서 처리합니다.', confirmLabel: 'DMS 초안 저장' })) return;
    const context = dmsAdmission.current;
    if (!saveMounted.current || context.owner !== before.owner || context.updatedAt !== before.updatedAt
      || !context.accessToken || dmsOperation.current || !eligible(context)) return;
    const operation: ContractDmsOperation = { owner: context.owner, action: 'draft' };
    const targetId = before.owner.targetId;
    const requestToken = context.accessToken;
    dmsOperation.current = operation;
    setDmsPending(operation);
    setDmsDraftErrorState(null);
    const ownsCompletion = () => saveMounted.current && Boolean(saveContext.current.accessToken)
      && currentDmsOwner.current === operation.owner && dmsOperation.current === operation;
    let accepted = false;
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(targetId)}/dms-document-draft`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${requestToken}` },
        body: JSON.stringify({ templateKey, memo: 'BMS 계약 원장에서 생성한 DMS markdown 초안' }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContractDmsDocumentDraft> | BackendErrorResponse | null;
      if (!ownsCompletion()) return;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      if (payload.data?.contractId !== targetId || payload.data.preview?.contractId !== targetId
        || payload.data.handoff?.contractId !== targetId) throw new Error('초안 저장 응답의 계약을 확인할 수 없습니다. 현재 계약을 다시 조회해 주세요.');
      dmsReadSequence.current += 1;
      dmsReadAttempt.current = null;
      setDmsReadAccepted(null);
      setDmsDraftState({ owner: operation.owner, data: payload.data });
      setDmsExecutionState(null);
      setDmsPreviewState({ owner: operation.owner, source: 'mutation', data: payload.data.preview });
      setIsDmsDocumentPreviewLoading(false);
      accepted = true;
    } catch (error) {
      if (ownsCompletion()) setDmsDraftErrorState({ owner: operation.owner,
        message: error instanceof Error ? error.message : 'DMS markdown 초안 저장에 실패했습니다.' });
    } finally {
      if (ownsCompletion()) {
        dmsOperation.current = null;
        setDmsPending(previous => previous === operation ? null : previous);
      }
    }
    if (accepted) finishDmsFollowup(operation.owner);
  }, [confirmWorkflow, dmsOwner, finishDmsFollowup]);

  const executeDmsDocumentLifecycle = useCallback(async () => {
    const before = dmsAdmission.current;
    const eligible = (context: typeof before) => context.allowed && context.preview?.contractId === context.owner.targetId
      && Boolean(context.preview?.latestHandoff && (context.preview.savedDraftPath ?? context.preview.latestHandoff.draftPath))
      && context.preview?.lifecycle.some(step => step.owner === 'dms' && step.status !== 'completed' && step.status !== 'blocked');
    if (!saveMounted.current || before.owner !== dmsOwner || !before.accessToken || !before.owner.targetId
      || dmsOperation.current || !eligible(before)) return;
    const handoffId = before.preview?.latestHandoff?.id;
    if (!await confirmWorkflow({ title: 'DMS 문서를 산출할까요?', description: 'DMS가 템플릿 검토 기록, 첨부 확인/확정 원장, Word/PDF artifact, 역할별 생성 기록과 결재선 원장을 생성하고 BMS handoff에 evidence를 반영합니다. 담당자별 검토·승인 결과가 아닙니다. 계속하시겠습니까?', confirmLabel: '문서 산출 실행' })) return;
    const context = dmsAdmission.current;
    if (!saveMounted.current || context.owner !== before.owner || context.updatedAt !== before.updatedAt
      || !context.accessToken || context.preview?.latestHandoff?.id !== handoffId
      || dmsOperation.current || !eligible(context)) return;
    const operation: ContractDmsOperation = { owner: context.owner, action: 'execute' };
    const targetId = before.owner.targetId;
    const requestToken = context.accessToken;
    dmsOperation.current = operation;
    setDmsPending(operation);
    setDmsExecutionErrorState(null);
    const ownsCompletion = () => saveMounted.current && Boolean(saveContext.current.accessToken)
      && currentDmsOwner.current === operation.owner && dmsOperation.current === operation;
    let accepted = false;
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(targetId)}/dms-document-lifecycle-execution`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${requestToken}` },
        body: JSON.stringify({ memo: 'BMS 계약 handoff 기반 DMS lifecycle artifact 실행' }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContractDmsDocumentLifecycleExecutionResult> | BackendErrorResponse | null;
      if (!ownsCompletion()) return;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      if (payload.data?.contractId !== targetId || payload.data.preview?.contractId !== targetId
        || payload.data.handoff?.contractId !== targetId) throw new Error('산출 실행 응답의 계약을 확인할 수 없습니다. 현재 계약을 다시 조회해 주세요.');
      dmsReadSequence.current += 1;
      dmsReadAttempt.current = null;
      setDmsReadAccepted(null);
      setDmsExecutionState({ owner: operation.owner, data: payload.data });
      setDmsPreviewState({ owner: operation.owner, source: 'mutation', data: payload.data.preview });
      setIsDmsDocumentPreviewLoading(false);
      accepted = true;
    } catch (error) {
      if (ownsCompletion()) setDmsExecutionErrorState({ owner: operation.owner,
        message: error instanceof Error ? error.message : 'DMS lifecycle 산출 실행에 실패했습니다.' });
    } finally {
      if (ownsCompletion()) {
        dmsOperation.current = null;
        setDmsPending(previous => previous === operation ? null : previous);
      }
    }
    if (accepted) finishDmsFollowup(operation.owner);
  }, [confirmWorkflow, dmsOwner, finishDmsFollowup]);

  useEffect(() => {
    if (!active) {
      return undefined;
    }
    const abortController = new AbortController();
    void loadContracts(abortController.signal);
    return () => { abortController.abort(); listRequest.current += 1; };
  }, [active, loadContracts]);

  useEffect(() => {
    if (!active || !selected?.id || !accessToken) {
      setBillingActual(null);
      setBillingActualError(null);
      setIsBillingActualLoading(false);
      return undefined;
    }

    const abortController = new AbortController();
    void loadBillingActual(selected.id, abortController.signal);
    return () => abortController.abort();
  }, [accessToken, active, loadBillingActual, selected?.id]);

  useEffect(() => {
    if (!active || !selected?.id || !accessToken) {
      setPmsHandoffPreview(null);
      setPmsHandoffPreviewError(null);
      setIsPmsHandoffPreviewLoading(false);
      return undefined;
    }

    const abortController = new AbortController();
    void loadPmsHandoffPreview(selected.id, abortController.signal);
    return () => { abortController.abort(); pmsReadSequence.current += 1; };
  }, [accessToken, active, loadPmsHandoffPreview, selected?.id, selected?.updatedAt]);

  useEffect(() => {
    if (!active || !selected?.id || !accessToken) {
      setDmsPreviewState(null);
      setDmsReadError(null);
      setIsDmsDocumentPreviewLoading(false);
      return undefined;
    }
    const abortController = new AbortController();
    void loadDmsDocumentPreview(selected.id, abortController.signal);
    return () => { abortController.abort(); dmsReadSequence.current += 1; };
  }, [accessToken, active, loadDmsDocumentPreview, selected?.id, selected?.updatedAt]);

  useEffect(() => {
    if (!dmsFollowup) return;
    setDmsFollowup(null);
    if (!active || !accessToken || dmsFollowup !== dmsOwner || !selected?.id) return;
    // A new selected.updatedAt may already have started the current effect's GET.
    if (dmsReadAttempt.current?.owner !== linkedReadOwner
      || dmsReadAttempt.current.sequence !== dmsReadSequence.current) void reloadDmsPreview.current(selected.id);
  }, [accessToken, active, dmsFollowup, dmsOwner, linkedReadOwner, selected?.id]);

  const refreshWorkspace = useCallback(async () => {
    retryDomainAccess();
    const context = listContext.current;
    const target = currentSelection.current;
    const pending = reloadContracts.current();
    const requestId = listRequest.current;
    const isCurrent = () => requestId === listRequest.current && listContext.current.active
      && listContext.current.accessToken === context.accessToken
      && listContext.current.apiHref === context.apiHref && currentSelection.current === target;
    const refreshed = await pending;
    if (!refreshed || !context.accessToken || !isCurrent()) return;
    let refreshedSelected = target
      ? refreshed.items.find(item => item.id === target || item.code === target)
      : refreshed.items[0];
    if (target && !refreshedSelected) {
      try {
        refreshedSelected = await fetchContractDetail(target, context.accessToken);
      } catch (error) {
        if (isCurrent()) setRequestedContract(previous => ({
          target, item: previous.target === target ? previous.item : rememberedContract.current?.target === target ? rememberedContract.current.item : null,
          error: error instanceof Error ? error.message : '선택한 계약을 조회하지 못했습니다.', pending: false,
        }));
        return;
      }
    }
    if (!isCurrent() || !refreshedSelected?.id || selectedContractId.current !== refreshedSelected.id) return;
    await Promise.all([
      loadBillingActual(refreshedSelected.id),
      loadPmsHandoffPreview(refreshedSelected.id),
      loadDmsDocumentPreview(refreshedSelected.id),
    ]);
  }, [loadBillingActual, loadDmsDocumentPreview, loadPmsHandoffPreview, retryDomainAccess]);

  const acceptContractResult = useCallback((contract: BmsContract, target = query.selected || contract.id) => {
    setCurrentData(previous => ({ ...previous, items: previous.items.map(item => item.id === contract.id ? contract : item) }));
    setRequestedContract({ target, item: contract, error: null, pending: false });
  }, [query.selected]);

  const runWorkflow = useCallback(async (action: 'confirm' | 'reopen') => {
    if (!saveMounted.current || currentWorkflowScope.current.owner !== workflowOwner
      || contractReadBlocked || pendingWorkflow || workflowOperation.current) return;
    if (!selected || !accessToken) {
      setWorkflowErrorState({ owner: workflowOwner, message: '로그인 세션을 확인해 주세요.' });
      return;
    }
    if (!canConfirmContract) {
      setWorkflowErrorState({ owner: workflowOwner, message: 'BMS 계약을 확정하거나 확정 해제할 권한이 없습니다.' });
      return;
    }
    if (action === 'confirm' && editorDirty) {
      setWorkflowErrorState({ owner: workflowOwner, message: '변경한 계약과 청구실적을 먼저 저장한 후 확정해 주세요.' });
      return;
    }

    const message = action === 'confirm'
      ? '이 계약을 확정하시겠습니까? 확정 후에는 수정할 수 없습니다.'
      : '계약 확정을 해제하시겠습니까?';
    if (!await confirmWorkflow({ title: action === 'confirm' ? '계약을 확정할까요?' : '계약 확정을 해제할까요?', description: `${selected.contractName} — ${message}`, confirmLabel: action === 'confirm' ? '계약 확정' : '확정 해제' })) {
      return;
    }
    const context = currentWorkflowScope.current;
    if (!saveMounted.current || context.owner !== workflowOwner || context.key !== workflowScopeKey
      || !context.accessToken || !context.allowed || workflowOperation.current) return;
    const operation: WorkflowOperation = { owner: workflowOwner };
    workflowOperation.current = operation;
    const requestToken = context.accessToken;
    const ownsCompletion = () => saveMounted.current && Boolean(currentWorkflowScope.current.accessToken)
      && currentWorkflowScope.current.owner === operation.owner && workflowOperation.current === operation;
    setPendingWorkflowState({ operation, action });
    setWorkflowErrorState(null);
    let accepted = false;
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(selected.id)}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${requestToken}` },
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContract> | BackendErrorResponse | null;
      if (!ownsCompletion()) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (payload.data?.id !== selected.id) {
        throw new Error('상태 처리 응답의 계약을 확인할 수 없습니다. 현재 계약을 다시 조회해 주세요.');
      }
      acceptContractResult(payload.data, selected.id);
      accepted = true;
    } catch (error) {
      if (ownsCompletion()) setWorkflowErrorState({
        owner: operation.owner,
        message: error instanceof Error ? error.message : '계약 상태 처리에 실패했습니다.',
      });
    } finally {
      if (ownsCompletion()) {
        workflowOperation.current = null;
        setPendingWorkflowState(previous => previous?.operation === operation ? null : previous);
      }
    }
    // The accepted mutation is complete; any follow-up failure belongs to the read surface.
    const current = currentWorkflowScope.current;
    if (accepted && saveMounted.current && current.accessToken && current.owner === operation.owner && current.active) {
      void reloadContracts.current();
    }
  }, [acceptContractResult, accessToken, canConfirmContract, confirmWorkflow, contractReadBlocked, editorDirty, pendingWorkflow, selected, workflowOwner, workflowScopeKey]);

  const handleContractSaved = useCallback((contract: BmsContract) => {
    const current = saveContext.current;
    if (!saveMounted.current || !current.accessToken || current.scope !== saveScope) return;
    acceptContractResult(contract, contract.id);
    rememberedContract.current = { target: contract.id, item: contract };
    if (!current.active) {
      current.onBackgroundSaved?.(contract.id);
      return;
    }
    if (current.query.selected === contract.id && !current.query.create) {
      void reloadContracts.current();
    } else {
      // The committed destination owns its reload; do not query the old selection.
      router.replace(buildHref(current.query, { selected: contract.id, create: false }));
    }
  }, [acceptContractResult, router, saveScope]);

  const handleContractDeleted = useCallback((deletedId: string, deletedName: string) => {
    const current = saveContext.current;
    if (!saveMounted.current || !current.accessToken || current.scope !== saveScope) return;
    listRequest.current += 1;
    setIsReloading(false);
    if (rememberedContract.current?.item.id === deletedId) rememberedContract.current = null;
    setRequestedContract(previous => previous.item?.id === deletedId
      ? { target: '', item: null, error: null, pending: false } : previous);
    setDeletedSelection({ id: deletedId, selection: current.query.selected });
    if (current.query.sourceSurface === 'form') {
      setDeleteReceipt({ scope: saveScope, id: deletedId, name: deletedName });
      if (current.active) router.replace(buildHref(current.query, { selected: '', sourceSurface: 'list', create: false }));
      return;
    }
    if (current.active) router.replace(buildHref(current.query, { selected: '', create: false }));
    else current.onBackgroundDeleted?.();
  }, [router, saveScope]);

  const handleBillingActualSaved = useCallback((next: BmsContractBillingActualResponse) => {
    const current = saveContext.current;
    if (!saveMounted.current || !current.accessToken || current.scope !== billingOwner.scope
      || currentBillingOwner.current !== billingOwner || billingOwner.targetId !== next.contractId
      || selectedContractId.current !== next.contractId) return;
    billingRequestSequence.current += 1;
    setBillingActual(next);
    setBillingActualError(null);
    setIsBillingActualLoading(false);
    if (current.active) void reloadContracts.current();
  }, [billingOwner]);

  const accessNotice = domainAccessError ? (
    <SsooErrorNotice error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess, disabled: editorBusy }]} />
  ) : isDomainAccessLoading ? (
    <p role="status">계약 작업 권한을 확인하고 있습니다. 입력은 보존됩니다.</p>
  ) : domainAccess && !canWriteContract ? (
    <SsooErrorNotice error="계약 등록·수정 권한이 없습니다. 입력은 보존되어 있으며 권한을 다시 확인할 수 있습니다."
      actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess, disabled: editorBusy }]} />
  ) : null;

  if (query.sourceSurface === 'list') {
    return (
      <SourceContractListSurface
        data={currentData}
        query={query}
        selectedId={selected?.id ?? ''}
        isLoading={isReloading}
        loadError={loadError}
        onRetry={() => void loadContracts()}
        canCreate={canWriteContract}
        accessNotice={accessNotice}
      />
    );
  }

  if (query.sourceSurface === 'form') {
    const notices = <>
      {workflowConfirmation}
      {loadError ? <SsooErrorNotice error={loadError} actions={[{ label: '계약 다시 조회', onClick: () => void loadContracts() }]} /> : null}
      {!loadError && selected && targetError ? <SsooErrorNotice error={targetError} actions={[{ label: '계약 다시 조회', onClick: () => void loadContracts() }]} /> : null}
      {workflowError ? <SsooErrorNotice error={workflowError} /> : null}
      {accessNotice}
    </>;
    if (deleteReceipt) {
      return <SsooWorkspacePage compact title="계약 조회" status={<span>{deleteReceipt.name} · 삭제 완료</span>}
        contentDataAttributes={{ 'data-source-surface': 'contract-form' }}>
        <SsooWorkspaceSection layout="scroll" aria-label="계약 삭제 결과">
          <p role="status">{deleteReceipt.name} 계약을 삭제했습니다.</p>
          {notices}
          <Link className="text-sm underline" href={buildHref(query, { selected: '', sourceSurface: 'list', create: false })}>계약현황으로 돌아가기</Link>
          {canWriteContract && <Button asChild variant="outline"><Link href={buildHref(query, { selected: '', sourceSurface: 'form', create: true })}>새 계약 등록</Link></Button>}
        </SsooWorkspaceSection>
      </SsooWorkspacePage>;
    }
    if (selected || query.create) {
      return <ContractUpsertPanel
        key={query.create ? 'create' : selected?.id ?? 'empty'}
        selected={selected}
        accessToken={accessToken}
        canWrite={canWriteContract}
        readBlocked={contractReadBlocked}
        notices={notices}
        onEditorStateChange={setContractEditor}
        onSaved={handleContractSaved}
        saveScope={saveScope}
        onDeleted={handleContractDeleted}
        variant="source"
        canConfirm={canConfirmContract}
        onWorkflow={runWorkflow}
        workflowPending={pendingWorkflow !== null}
        backHref={buildHref(query, { sourceSurface: 'list', create: false })}
        onCancel={() => router.push(buildHref(query, { sourceSurface: 'list', create: false }))}
      />;
    }
    return (
      <SsooWorkspacePage compact title="계약 조회" contentDataAttributes={{ 'data-source-surface': 'contract-form' }}>
        <SsooWorkspaceSection layout="scroll" aria-label="계약 선택">
          {notices}
          {!loadError && (targetError ? <SsooErrorNotice error={targetError} actions={[{ label: '계약 다시 조회', onClick: () => void loadContracts() }]} /> : <p>{isReloading || targetPending ? '계약을 불러오는 중입니다.' : query.selected ? '선택한 계약을 찾을 수 없습니다.' : '조회할 계약을 선택해 주세요.'}</p>)}
          <Link className="text-sm underline" href={buildHref(query, { sourceSurface: 'list', create: false })}>계약현황에서 선택</Link>
          {canWriteContract && <Button asChild variant="outline"><Link href={buildHref(query, { sourceSurface: 'form', create: true })}>새 계약 등록</Link></Button>}
        </SsooWorkspaceSection>
      </SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'billing-actual') {
    if (query.billingView === 'list') {
      return (
        <SourceBillingActualListSurface
          items={sourceContracts}
          query={query}
          isLoading={isReloading}
          loadError={loadError}
          onRetry={() => void loadContracts()}
        />
      );
    }
    return (
      <SourceBillingActualSurface
        owner={billingOwner}
        key={selected?.id ?? 'empty'}
        query={query}
        onRetry={() => void (loadError || targetError || !selected ? loadContracts() : loadBillingActual(selected.id))}
        item={selected}
        data={billingActual}
        isLoading={isBillingActualLoading || isReloading || targetPending}
        error={loadError ?? targetError ?? billingActualError}
        accessToken={accessToken}
        canWrite={canWriteContract}
        accessNotice={accessNotice}
        onSaved={handleBillingActualSaved}
      />
    );
  }

  return (
    <SsooWorkspacePage compact scrollBody title="계약 원장"
      description={currentData.summary.boundaryNotice}
      status={<div className="min-w-0 max-w-full space-y-1 [overflow-wrap:anywhere]">
        <p>조회 대상 · {selected ? `${selected.contractName} · ${selected.customerName}` : query.selected ? '명시한 계약 확인 중' : '선택한 계약 없음'}</p>
        {selected ? <p>{statusLabels[selected.status]} · {selected.confirmed ? '확정' : '미확정'} · 매출 {formatWon(selected.revenueTotal)} · 손익률 {selected.marginRate}%</p> : null}
        <p>{listReadStatus}{targetPending ? ' · 계약 상세 확인 중' : ''}</p>
        {selected && targetError ? <SsooErrorNotice error={targetError} actions={[{ label: '계약 다시 조회', onClick: () => void loadContracts(), disabled: editorBusy || isReloading }]} /> : null}
        {contractEditor.target && (contractEditor.target.mode === 'edit' || contractEditor.dirty) ? <p>
          입력 대상 · {contractEditor.target.mode === 'create' ? '새 계약 · ' : ''}{contractEditor.target.name || '계약명 미입력'} · {contractEditor.dirty ? '미저장' : '저장된 내용'}{contractEditor.busy ? ' · 처리 중' : ''}
        </p> : null}
        {billingEditor.dirty ? <p>청구실적 · {selected?.contractName} · 미저장</p> : null}
      </div>}
      headerSlot={<>
        {loadError ? <SsooErrorNotice error={loadError} actions={[{ label: '계약 다시 조회', onClick: () => void loadContracts(), disabled: editorBusy || isReloading }]} /> : null}
        {selected && (billingActualError || billingFeedback?.error || billingFeedback?.success) ? <>
          <p className="text-sm [overflow-wrap:anywhere]">청구실적 · {selected.contractName}</p>
          {billingActualError ? <SsooErrorNotice error={billingActualError} actions={[{ label: '청구실적 다시 조회', onClick: () => void loadBillingActual(selected.id), disabled: isBillingActualLoading }]} /> : null}
          {billingFeedback?.error ? <SsooErrorNotice error={billingFeedback.error} /> : null}
          {billingFeedback?.success ? <p role="status" className="text-sm text-ssoo-success">{billingFeedback.success}</p> : null}
        </> : null}
      </>}
      index={{ ariaLabel: '계약 원장 본문 이동', activeItemId: workspaceLocation,
        items: [
          { id: 'list', label: '계약 목록' },
          { id: 'detail', label: '계약 상세', disabled: !selected },
          { id: 'input', label: '계약 입력', disabled: !showWorkspaceEditor || Boolean(query.selected && !selected) },
          { id: 'billing', label: '청구실적', disabled: !selected },
          { id: 'documents', label: '계약 문서·승인', disabled: !selected },
          { id: 'inbox', label: '내 승인 대기' },
        ], onItemSelect: item => moveToWorkspaceLocation(item.id),
      }}
      headerActions={{
      viewerRightSlot: <>
        {selected ? <Button variant={selected.confirmed ? 'outline' : 'default'} size="pageAction" type="button"
          onClick={() => void runWorkflow(selected.confirmed ? 'reopen' : 'confirm')}
          disabled={!canConfirmContract || contractReadBlocked || editorBusy}
          title={!canConfirmContract ? '계약 확정·해제 권한이 없습니다.' : undefined}>
          {pendingWorkflow ? '처리 중' : selected.confirmed ? '확정 해제' : '계약 확정'}
        </Button> : null}
        <Button variant="outline" size="pageAction" type="button" onClick={() => void refreshWorkspace()} disabled={isReloading || editorBusy}>
            <RefreshCw className="mr-2 h-4 w-4" />
            새로고침
      </Button></>
    }}>
      {accessNotice}
      {workflowError ? <SsooErrorNotice error={workflowError} /> : null}
      <SsooWorkspaceSection surface="panel" >
        <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([query.search || '전체 계약', query.status === 'all' ? '전체 상태' : statusLabels[query.status], sortLabels[query.sort]].join(' · '))}>
          <form action="/contracts" onSubmit={event => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const search = String(values.get('search') ?? '');
            const status = String(values.get('status') ?? 'all') as ContractWorkspaceQuery['status'];
            const sort = String(values.get('sort') ?? 'updated-desc') as ContractWorkspaceQuery['sort'];
            if (search === query.search && status === query.status && sort === query.sort) { if (!editorBusy) void refreshWorkspace(); return; }
            navigateWorkspace(buildHref(query, { search, status, sort, selected: '' }));
          }}><SsooWorkspaceFilters>
            <SsooWorkspaceFilterField label="검색" size="wide"><SsooSearchInput id="bms-contract-search-input" name="search" ariaLabel="계약 검색" intent="data-filter" defaultValue={query.search} placeholder="고객사, 계약명, 담당자, WBS" /></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="상태"><NativeSelect name="status" defaultValue={query.status} >
                <option value="all">전체</option>
                {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="정렬"><NativeSelect name="sort" defaultValue={query.sort} >
                {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              조회
            </Button>
          </SsooWorkspaceFilters></form>
        </SsooWorkspaceDisclosure>

          {listSnapshot && listSnapshot.apiHref !== apiHref ? <p role="status">이전 결과 조건 · {currentData.summary.activeFilters.search || '전체 계약'} · {currentData.summary.activeFilters.status === 'all' ? '전체 상태' : statusLabels[currentData.summary.activeFilters.status]}</p> : null}
          <div id={`${workspaceId}-list`} tabIndex={-1} aria-label="계약 목록 본문" className="overflow-auto">
            {!currentListVerified && sourceContracts.length === 0 ? <p role="status">{listEmptyState}</p> :
              <ContractTable onNavigate={handleContractLink} items={sourceContracts} query={query} selectedId={selected?.id ?? ''} isLoading={isReloading} emptyState={listEmptyState} />}
          </div>
      </SsooWorkspaceSection>
      {listSnapshot && !currentListVerified ? <p role="status">{deletedSelection ? '이전 조회 집계 · 삭제 수락 전 · 현재 목록 미확인' : '이전 조회 집계 · 현재 목록 미확인'}</p> : null}
      {listSnapshot ? <SsooWorkspaceSummary label={currentListVerified ? '업무 요약' : '이전 조회 집계'} items={[
        { id: 'metric-1', label: "조회 계약", value: `${currentData.summary.filteredCount}건`, description: `전체 ${currentData.summary.totalCount}건` },
        { id: 'metric-2', label: "검토", value: `${currentData.summary.reviewCount}건`, description: "확정 전" },
        { id: 'metric-3', label: "계약중", value: `${currentData.summary.activeCount}건`, description: "확정 원장" },
        { id: 'metric-4', label: "최종 매출", value: formatCurrency(currentData.summary.totalRevenue), description: formatWon(currentData.summary.totalRevenue) },
        { id: 'metric-5', label: "손익률", value: `${currentData.summary.grossMarginRate}%`, description: `손익 ${formatCurrency(currentData.summary.totalMargin)}` }
      ]} /> : null}

        {query.selected && !selected ? <SsooWorkspaceSection title="선택한 계약">
          {targetError ? <SsooErrorNotice error={targetError} actions={[{ label: '계약 다시 조회', onClick: () => void loadContracts() }]} /> : <p role="status">선택한 계약을 확인하고 있습니다.</p>}
          <Button asChild variant="outline"><Link href={buildHref(query, { selected: '' })}>계약 목록으로 돌아가기</Link></Button>
        </SsooWorkspaceSection> : showWorkspaceEditor ? <>
        <section id={`${workspaceId}-detail`} tabIndex={-1} aria-label="계약 상세 본문" className="mt-4 grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
          <ContractDetail item={selected} />
          <div className="min-w-0 space-y-4">
            <BillingPlanPanel item={selected} />
            <PmsHandoffPreviewPanel
              item={selected}
              preview={pmsHandoffPreview}
              isLoading={isPmsHandoffPreviewLoading}
              error={pmsHandoffPreviewError}
            />
            <DmsDocumentPreviewPanel
              owner={dmsOwner}
              active={active}
              accessToken={accessToken}
              sectionId={`${workspaceId}-documents`}
              item={selected}
              preview={dmsDocumentPreview}
              previewSource={dmsDocumentPreviewSource}
              isLoading={isDmsDocumentPreviewLoading}
              error={dmsDocumentPreviewError}
              draft={dmsDocumentDraft}
              isDraftSaving={isDmsDocumentDraftSaving}
              draftError={dmsDocumentDraftError}
              lifecycleExecution={dmsDocumentLifecycleExecution}
              isLifecycleExecuting={isDmsDocumentLifecycleExecuting}
              lifecycleExecutionError={dmsDocumentLifecycleExecutionError}
              canWrite={canWriteContract}
              readVerified={dmsReadVerified}
              mutationBlocked={editorBusy || contractReadBlocked}
              onCreateDraft={createDmsDocumentDraft}
              onExecuteLifecycle={executeDmsDocumentLifecycle}
            />
            {selected && <ContractApprovalPanel key={selected.id} contractCode={selected.id} revision={JSON.stringify([selected.updatedAt, dmsDocumentDraft, dmsDocumentLifecycleExecution])} />}
            {selected && <RecordAccessPanel key={`access:${selected.id}`} targetType="contract" targetKey={selected.id} />}
            <BillingActualPanel
              owner={billingOwner}
              sectionId={`${workspaceId}-billing`}
              workflowPending={pendingWorkflow !== null}
              key={`${selected?.id ?? 'empty'}:${editorGeneration}`}
              onEditorStateChange={setBillingEditor}
              onFeedbackChange={handleBillingFeedback}
              onRetry={() => void (selected && loadBillingActual(selected.id))}
              item={selected}
              data={billingActual}
              isLoading={isBillingActualLoading}
              error={billingActualError}
              accessToken={accessToken}
              canWrite={canWriteContract}
              onSaved={handleBillingActualSaved}
            />
          </div>
        </section>

        <div id={`${workspaceId}-input`} tabIndex={-1} aria-label="계약 입력 본문" className="mt-4">
          <ContractUpsertPanel
            key={editorGeneration}
            workflowPending={pendingWorkflow !== null}
            onEditorStateChange={setContractEditor}
            selected={selected}
            accessToken={accessToken}
            canWrite={canWriteContract}
            readBlocked={contractReadBlocked}
            onSaved={handleContractSaved}
            saveScope={saveScope}
            onDeleted={handleContractDeleted}
          />
        </div>
        </> : null}
        <ContractApprovalInbox sectionId={`${workspaceId}-inbox`} />
        {workspaceExitDialog}
        {workflowConfirmation}
    </SsooWorkspacePage>
  );
}

function formatSourceAmount(value: number) {
  const rounded = Math.round(value);
  if (Math.abs(rounded) >= 100000000) {
    return `${(rounded / 100000000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`;
  }
  if (Math.abs(rounded) >= 10000) {
    return `${Math.round(rounded / 10000).toLocaleString('ko-KR')}만`;
  }
  return rounded.toLocaleString('ko-KR');
}

function formatSourceDate(value: string) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const year = String(date.getFullYear()).slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

function SourceContractListFilters({ query }: { query: ContractWorkspaceQuery }) {
  const isMobileViewport = useSsooMobileViewport();
  const router = useRouter();
  const [searchValue, setSearchValue] = useState(query.search);
  const submittedSearch = useRef<string | null>(null);
  useEffect(() => {
    if (submittedSearch.current !== null && query.search !== submittedSearch.current) return;
    submittedSearch.current = null;
    setSearchValue(query.search);
  }, [query.search]);
  useEffect(() => {
    const restore = () => {
      submittedSearch.current = null;
      setSearchValue(new URL(window.location.href).searchParams.get('search') ?? '');
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  const update = (patch: Partial<ContractWorkspaceQuery>) => {
    router.replace(buildHref({ ...query, search: searchValue }, { ...patch, selected: '', create: false }), { scroll: false });
  };
  return (
    <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([query.search || '전체 계약', query.status === 'all' ? '전체 상태' : statusLabels[query.status], sortLabels[query.sort]].join(' · '))}>
      <form action="/contracts" onSubmit={(event) => { event.preventDefault(); update({}); }}><SsooWorkspaceFilters>
      <Input type="hidden" name="sourceSurface" value="list" />
        <SsooWorkspaceFilterField label="계약 검색" size="wide"><SsooSearchInput id="ct-list-search" name="search" ariaLabel="계약 검색" intent="data-filter" value={searchValue}
          placeholder="고객사, 계약명, 담당자 검색"
          onChange={(event) => { const value = event.currentTarget.value; submittedSearch.current = value; setSearchValue(value); update({ search: value }); }} /></SsooWorkspaceFilterField>
        <SsooWorkspaceFilterField label="계약 상태"><NativeSelect id="ct-list-status" name="status" aria-label="계약 상태" value={query.status} onChange={(event) => update({ status: event.currentTarget.value as ContractWorkspaceQuery['status'] })}>
        <option value="all">전체 상태</option>
        {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{value === 'review' ? '검토중' : label}</option>)}
        </NativeSelect></SsooWorkspaceFilterField>
        <SsooWorkspaceFilterField label="계약 정렬"><NativeSelect id="ct-list-sort" name="sort" aria-label="계약 정렬" value={query.sort} onChange={(event) => update({ sort: event.currentTarget.value as BmsContractSort })}>
        {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{value === 'margin-desc' ? '이익 높은순' : label}</option>)}
        </NativeSelect></SsooWorkspaceFilterField>
      <Button type="submit" className="hidden">조회</Button>
      </SsooWorkspaceFilters></form>
    </SsooWorkspaceDisclosure>
  );
}

function SourceContractListSurface({
  data,
  query,
  selectedId,
  isLoading,
  loadError,
  onRetry,
  canCreate,
  accessNotice,
}: {
  data: BmsContractListResponse;
  query: ContractWorkspaceQuery;
  selectedId: string;
  isLoading: boolean;
  loadError: string | null;
  onRetry: () => void;
  canCreate: boolean;
  accessNotice: ReactNode;
}) {
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);

  const router = useRouter();
  const sourceItems = data.items;
  const revenue = (item: BmsContract) => item.revenueLines.reduce((sum, line) => sum + (line.quantity ?? 0) * (line.unitPrice ?? 0), 0);
  const cost = (item: BmsContract) => item.costLines.reduce((sum, line) => sum + (line.quantity ?? 0) * (line.unitPrice ?? 0), 0);
  const amount = (value: number) => Math.abs(value) >= 100000000 ? `${(value / 100000000).toFixed(1)}억` : `${(value / 10000).toLocaleString('ko-KR')}만`;
  const label = (status: BmsContractStatus) => status === 'review' ? '검토중' : statusLabels[status];
  const totalRevenue = sourceItems.reduce((sum, item) => sum + revenue(item), 0);
  const totalCost = sourceItems.reduce((sum, item) => sum + cost(item), 0);
  const totalMargin = totalRevenue - totalCost;
  const averageMarginRate = totalRevenue > 0 ? Math.round(totalMargin / totalRevenue * 100) : 0;

  return (
    <SsooWorkspacePage compact scrollBody title="계약현황" contentDataAttributes={{ "data-source-surface": "contract-list" }} headerActions={{
      viewerRightSlot: <><Button asChild={canCreate} size="sm" disabled={!canCreate}>
            {canCreate ? <Link href={buildHref(query, { sourceSurface: 'form', create: true })}>+ 계약등록</Link> : <span>+ 계약등록</span>}
      </Button></>
    }}>
      {accessNotice}
      <ContractApprovalInbox />

      <SourceContractListFilters query={query} />
      {loadError ? (
          <SsooErrorNotice className="mt-4 gap-2 px-4 py-3">
            <AlertCircle className="h-4 w-4" />
            {loadError}
            <Button type="button" variant="outline" disabled={isLoading} onClick={onRetry}>다시 조회</Button>
          </SsooErrorNotice>
        ) : null}
      <SsooWorkspaceResults>
        <SsooDataGrid<BmsContract, unknown> fitViewport heightMode="fill" density="compact" gridId="bms-contracts-source" preferenceScope={gridPreferenceScope} getRowId={(item) => item.id} selectionScopeKey={JSON.stringify(query)} data={sourceItems} columns={[
        { id: 'customerName', dataType: 'text', header: "고객사", size: 180, minSize: 180, flex: 1, accessorFn: (item) => item.customerName, cell: ({ row: { original: item } }) => (<div className="font-medium text-foreground">{item.customerName}</div>) },
        { id: 'contractName', dataType: 'text', header: "계약명", size: 220, minSize: 220, flex: 2, accessorFn: (item) => item.contractName, cell: ({ row: { original: item } }) => (<div className="text-foreground">{item.contractName}</div>) },
        { id: 'status', dataType: 'text', filterValues: Object.entries(statusLabels).map(([status, value]) => ({ label: status === 'review' ? '검토중' : value, value: status === 'review' ? '검토중' : value })), header: "상태", size: 120, minSize: 110, accessorFn: (item) => label(item.status), cell: ({ row: { original: item } }) => (<div><Badge variant={statusBadgeVariant[item.status]}>{label(item.status)}</Badge></div>) },
        { id: 'ownerName', dataType: 'text', header: "담당자", size: 150, accessorFn: (item) => item.ownerName, cell: ({ row: { original: item } }) => { const ownerInitial = item.ownerName.trim().slice(0, 2); return (<div className="text-muted-foreground"><span className="mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ssoo-success-bg text-xs text-ssoo-success">{ownerInitial}</span>{item.ownerName}</div>); } },
        { id: 'revenue', dataType: 'number', align: 'right', header: "매출액", size: 140, accessorFn: (item) => revenue(item), cell: ({ row: { original: item } }) => { const revenueTotal = revenue(item); return (<div className="font-medium">{amount(revenueTotal)}</div>); } },
        { id: 'cost', dataType: 'number', align: 'right', header: "원가", size: 140, accessorFn: (item) => cost(item), cell: ({ row: { original: item } }) => { const costTotal = cost(item); return (<div>{amount(costTotal)}</div>); } },
        { id: 'margin', dataType: 'number', align: 'right', header: "이익", size: 140, accessorFn: (item) => revenue(item) - cost(item), cell: ({ row: { original: item } }) => { const revenueTotal = revenue(item); const costTotal = cost(item); const marginTotal = revenueTotal - costTotal; return (<div className={`${marginTotal < 0 ? 'text-ssoo-danger' : 'text-ssoo-info'}`}>{amount(marginTotal)}</div>); } },
        { id: 'marginRate', dataType: 'number', align: 'right', header: "이익률", size: 140, accessorFn: (item) => revenue(item) > 0 ? (revenue(item) - cost(item)) / revenue(item) * 100 : 0, cell: ({ row: { original: item } }) => { const revenueTotal = revenue(item); const costTotal = cost(item); const marginTotal = revenueTotal - costTotal; const marginRate = revenueTotal > 0 ? Math.round(marginTotal / revenueTotal * 100) : 0; return (<div className={`${marginTotal < 0 ? 'text-ssoo-danger' : 'text-ssoo-info'}`}>{marginRate}%</div>); } },
        { id: 'period', dataType: 'dateString', header: "계약기간", size: 220, accessorFn: (item) => item.contractStartDate, cell: ({ row: { original: item } }) => (<div className="text-muted-foreground">{formatSourceDate(item.contractStartDate)}~{formatSourceDate(item.contractEndDate)}</div>) },
        { id: 'actions', align: 'left', header: "작업", size: 120, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => (<SsooGridActions>
                      <SsooGridLink asChild><Link href={buildHref(query, { sourceSurface: 'form', selected: item.id, create: false })} className="text-muted-foreground hover:text-foreground">
                        상세 보기
                      </Link></SsooGridLink>
                    </SsooGridActions>) }
    ]} loading={isLoading} enableColumnFilters={true} mobileSummaryColumns={["customerName", "contractName", "status", "revenue", "actions"]} mobileRowAction={false} selectedRowId={selectedId} onRowClick={(item) => router.push(buildHref(query, { sourceSurface: 'form', selected: item.id, create: false }))} emptyState="조회된 계약이 없습니다."/>
      </SsooWorkspaceResults>
      <SsooWorkspaceSummary label="현황 요약" items={[{ id: 'summary-1', label: "전체 건수", value: `${sourceItems.length}건`, description: "조회 기준" },
      { id: 'summary-2', label: "매출액", value: `${(totalRevenue / 100000000).toFixed(1)}억`, description: `${totalRevenue.toLocaleString('ko-KR')}원` },
      { id: 'summary-3', label: "이익", value: <span className={'text-ssoo-info'}>{`${(totalMargin / 100000000).toFixed(1)}억`}</span>, description: `${totalMargin.toLocaleString('ko-KR')}원` },
      { id: 'summary-4', label: "평균 이익률", value: `${averageMarginRate}%`, description: "조회 기준" }]} />

    </SsooWorkspacePage>
  );
}

function SourceBillingActualSurface({
  owner,
  item,
  data,
  isLoading,
  error,
  accessToken,
  canWrite,
  onSaved,
  query,
  onRetry,
  accessNotice,
}: {
  query: ContractWorkspaceQuery;
  onRetry: () => void;
  accessNotice: ReactNode;
  owner: ContractBillingOwner;
  item: BmsContract | null;
  data: BmsContractBillingActualResponse | null;
  isLoading: boolean;
  error: string | null;
  accessToken: string | null;
  canWrite: boolean;
  onSaved: (data: BmsContractBillingActualResponse) => void;
}) {
  const codeLabel = useBmsCodeLabel(['biz_type']);
  const [feedbackState, setFeedbackState] = useState<(ContractBillingFeedback & { editor: object }) | null>(null);
  const handleFeedback = useCallback<ContractBillingFeedbackListener>((editor, feedback) => {
    setFeedbackState(previous => feedback ? { ...feedback, editor } : previous?.editor === editor ? null : previous);
  }, []);
  const feedback = accessToken && feedbackState?.owner === owner ? feedbackState : null;
  return (
    <SsooWorkspacePage compact title="계약청구실적 입력" contentDataAttributes={{ "data-source-surface": "billing-actual" }}
      headerSlot={<>
        {item && (error || feedback?.error || feedback?.success) ? <p className="text-sm [overflow-wrap:anywhere]">청구실적 · {item.contractName}</p> : null}
        {error ? <SsooErrorNotice error={error} actions={[{ label: item ? '청구실적 다시 조회' : '계약 다시 조회', onClick: onRetry, disabled: item ? isLoading : false }]} /> : null}
        {feedback?.error ? <SsooErrorNotice error={feedback.error} /> : null}
        {feedback?.success ? <p role="status" className="text-sm text-ssoo-success">{feedback.success}</p> : null}
      </>}>
      <SsooWorkspaceSection layout="scroll" aria-label="업무 입력 본문">
        {accessNotice}
        {!item ? <Link className="text-sm text-muted-foreground hover:text-foreground" href={buildHref(query, { billingView: 'list', selected: '' })}>
          ← 계약청구실적 목록으로 돌아가기
        </Link> : null}

        {item ? (
          <p className="mt-1 text-sm text-muted-foreground">[{item.customerName}] {item.contractName} · 사업구분: {codeLabel('biz_type', item.businessType)} · 담당: {item.ownerName} · WBS: {item.wbsCode ?? '-'} · {formatSourceDate(item.contractStartDate)}~{formatSourceDate(item.contractEndDate)}</p>
        ) : null}
        <div className="mt-6">
          {!item ? (error ? null : <p>{isLoading ? '계약을 불러오는 중입니다.' : '선택한 계약을 찾을 수 없습니다.'}</p>) : <BillingActualPanel
            owner={owner}
            onFeedbackChange={handleFeedback}
            onRetry={onRetry}
            item={item}
            data={data}
            isLoading={isLoading}
            error={error}
            accessToken={accessToken}
            canWrite={canWrite}
            onSaved={onSaved}
            variant="source"
            backHref={buildHref(query, { billingView: 'list', selected: '' })}
          />}
        </div>
      </SsooWorkspaceSection>
    </SsooWorkspacePage>
  );
}

function SourceBillingActualListFilters({ query }: { query: ContractWorkspaceQuery }) {
  const router = useRouter();
  const [searchValue, setSearchValue] = useState(query.search);
  const submittedSearch = useRef<string | null>(null);
  useEffect(() => {
    if (submittedSearch.current !== null && query.search !== submittedSearch.current) return;
    submittedSearch.current = null;
    setSearchValue(query.search);
  }, [query.search]);
  useEffect(() => {
    const restore = () => {
      submittedSearch.current = null;
      setSearchValue(new URL(window.location.href).searchParams.get('search') ?? '');
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  const update = (patch: Partial<ContractWorkspaceQuery>) => {
    router.replace(buildHref({ ...query, search: searchValue }, { ...patch, selected: '', create: false }), { scroll: false });
  };
  return (
    <form action="/contracts" onSubmit={(event) => { event.preventDefault(); update({}); }}><SsooWorkspaceFilters>
          <Input type="hidden" name="sourceSurface" value="billing-actual" />
          <Input type="hidden" name="view" value="list" />
      <SsooWorkspaceFilterField label="계약청구실적 계약 검색" size="wide"><SsooSearchInput
            id="ba-list-search"
            name="search"
            ariaLabel="계약청구실적 계약 검색"
            intent="data-filter"
            value={searchValue}
            onChange={(event) => { const value = event.currentTarget.value; submittedSearch.current = value; setSearchValue(value); update({ search: value }); }}
            placeholder="고객사, 계약명, 담당자 검색"

      /></SsooWorkspaceFilterField>
      <SsooWorkspaceFilterField label="청구실적 계약 정렬"><NativeSelect id="ba-list-sort" name="sort" aria-label="청구실적 계약 정렬" value={query.sort} onChange={(event) => update({ sort: event.currentTarget.value as BmsContractSort })}>
            <option value="created-desc">최근 등록순</option>
            <option value="customer-asc">고객사순</option>
            <option value="updated-desc">최근 수정순</option>
            <option value="revenue-desc">매출 높은순</option>
            <option value="start-asc">계약 시작일순</option>
      </NativeSelect></SsooWorkspaceFilterField>
          <Button type="submit" className="hidden">조회</Button>
    </SsooWorkspaceFilters></form>
  );
}

function SourceBillingActualListSurface({
  items,
  query,
  isLoading,
  loadError,
  onRetry,
}: {
  onRetry: () => void;
  items: BmsContract[];
  query: ContractWorkspaceQuery;
  isLoading: boolean;
  loadError: string | null;
}) {
  const codeLabel = useBmsCodeLabel(['biz_type']);
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);

  const router = useRouter();
  const confirmedItems = items.filter((item) => item.confirmed);

  return (
    <SsooWorkspacePage compact scrollBody title="계약청구실적" contentDataAttributes={{ "data-source-surface": "billing-actual-list" }}>
      <div>

          <p className="mt-1 text-sm text-muted-foreground">확정된 계약을 선택하세요.</p>
        </div>
      <SourceBillingActualListFilters query={query} />
      {loadError ? (
          <SsooErrorNotice className="mt-4 gap-2 px-4 py-3">
            <AlertCircle className="h-4 w-4" />
            {loadError}
            <Button type="button" variant="outline" disabled={isLoading} onClick={onRetry}>다시 조회</Button>
          </SsooErrorNotice>
        ) : null}
      <SsooWorkspaceResults>
        <SsooDataGrid<BmsContract, unknown> fitViewport heightMode="fill" density="compact" gridId="bms-billing-contracts" dataScopeLabel={`확정 계약 ${confirmedItems.length}건`} preferenceScope={gridPreferenceScope} getRowId={(item) => item.id} selectionScopeKey={JSON.stringify(query)} data={confirmedItems} columns={[
        { id: 'customerName', dataType: 'text', header: "고객사", size: 180, minSize: 180, flex: 1, accessorFn: (item) => item.customerName, cell: ({ row: { original: item } }) => (<div className="font-medium text-foreground">{item.customerName}</div>) },
        { id: 'contractName', dataType: 'text', header: "계약명", size: 220, minSize: 220, flex: 2, accessorFn: (item) => item.contractName, cell: ({ row: { original: item } }) => (<div className="text-foreground">{item.contractName}</div>) },
        { id: 'businessType', dataType: 'text', header: "사업구분", size: 120, minSize: 110, accessorFn: (item) => codeLabel('biz_type', item.businessType), cell: ({ row: { original: item } }) => (<div className="text-muted-foreground">{codeLabel('biz_type', item.businessType)}</div>) },
        { id: 'ownerName', dataType: 'text', header: "담당자", size: 150, accessorFn: (item) => item.ownerName, cell: ({ row: { original: item } }) => { const ownerInitial = item.ownerName.trim().slice(0, 2); return (<div className="text-muted-foreground"><span className="mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full bg-ssoo-success-bg text-xs text-ssoo-success">{ownerInitial}</span>{item.ownerName}</div>); } },
        { id: 'revenue', dataType: 'number', align: 'right', header: "매출액", size: 140, accessorFn: (item) => item.revenueLines.reduce((sum, line) => sum + (line.quantity ?? 0) * (line.unitPrice ?? 0), 0), cell: ({ row: { original: item } }) => { const revenueTotal = item.revenueLines.reduce((sum, line) => sum + (line.quantity ?? 0) * (line.unitPrice ?? 0), 0); const amount = (value: number) => Math.abs(value) >= 100000000 ? `${(value / 100000000).toFixed(1)}억` : `${(value / 10000).toLocaleString('ko-KR')}만`; return (<div className="font-medium">{amount(revenueTotal)}</div>); } },
        { id: 'period', dataType: 'dateString', header: "계약기간", size: 220, accessorFn: (item) => item.contractStartDate, cell: ({ row: { original: item } }) => (<div className="text-muted-foreground">{formatSourceDate(item.contractStartDate)}~{formatSourceDate(item.contractEndDate)}</div>) },
        { id: 'wbsCode', dataType: 'text', header: "WBS 코드", size: 140, accessorFn: (item) => item.wbsCode, cell: ({ row: { original: item } }) => (<div className="text-muted-foreground">{item.wbsCode ?? '-'}</div>) },
        { id: 'billingPlan', dataType: 'number', align: 'right', header: "청구계획", size: 140, accessorFn: (item) => item.billingPlan.length, cell: ({ row: { original: item } }) => (<div><Badge variant="info">{item.billingPlan.length}건</Badge></div>) },
        { id: 'actions', align: 'left', header: "작업", size: 120, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => {
                const detailHref = buildHref(query, { billingView: 'detail', selected: item.id });
                return (<SsooGridActions>
                      <SsooGridLink asChild><Link href={detailHref} className="text-muted-foreground hover:text-foreground">
                        상세 보기
                      </Link></SsooGridLink>
                    </SsooGridActions>);
            } }
    ]} loading={isLoading} enableColumnFilters={true} mobileSummaryColumns={["customerName", "contractName", "billingPlan", "actions"]} mobileRowAction={false} onRowClick={(item) => router.push(buildHref(query, { billingView: 'detail', selected: item.id }))} emptyState="조회된 확정 계약이 없습니다."/>
      </SsooWorkspaceResults>
    </SsooWorkspacePage>
  );
}

function ContractTable({
  items,
  query,
  selectedId,
  isLoading,
  onNavigate,
  emptyState,
}: {
  items: BmsContract[];
  query: ContractWorkspaceQuery;
  selectedId: string;
  isLoading: boolean;
  onNavigate: (event: MouseEvent<HTMLAnchorElement>) => void;
  emptyState: string;
}) {
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);

  return (
    <SsooDataGrid<BmsContract, unknown> fitViewport heightMode="bounded" density="compact" gridId="bms-contracts-workspace" preferenceScope={gridPreferenceScope} getRowId={(item) => item.id} selectionScopeKey={JSON.stringify(query)} data={items} columns={[
        { id: 'code', dataType: 'text', header: "계약번호", size: 140, accessorFn: (item) => item.code, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="font-medium text-foreground"><SsooGridLink asChild><Link className={linkClass} onClick={onNavigate} href={href}>{item.code}</Link></SsooGridLink></div>); } },
        { id: 'contractName', dataType: 'text', header: "계약명", size: 220, minSize: 220, flex: 2, accessorFn: (item) => item.contractName, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="text-foreground"><SsooGridLink asChild><Link className={linkClass} onClick={onNavigate} href={href}>{item.contractName}</Link></SsooGridLink></div>); } },
        { id: 'customerName', dataType: 'text', header: "고객사", size: 180, minSize: 180, flex: 1, accessorFn: (item) => item.customerName, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild><Link className={linkClass} onClick={onNavigate} href={href}>{item.customerName}</Link></SsooGridLink></div>); } },
        { id: 'status', dataType: 'text', filterValues: Object.values(statusLabels).map(value => ({ label: value, value })), header: "상태", size: 120, minSize: 110, accessorFn: (item) => statusLabels[item.status], cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div><SsooGridLink asChild><Link className={linkClass} onClick={onNavigate} href={href}><Badge variant={statusBadgeVariant[item.status]}>{statusLabels[item.status]}</Badge></Link></SsooGridLink></div>); } },
        { id: 'ownerName', dataType: 'text', header: "담당자", size: 150, accessorFn: (item) => item.ownerName, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild><Link className={linkClass} onClick={onNavigate} href={href}>{item.ownerName}</Link></SsooGridLink></div>); } },
        { id: 'revenueTotal', dataType: 'number', align: 'right', header: "최종 매출", size: 140, accessorFn: (item) => item.revenueTotal, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="font-medium text-foreground"><SsooGridLink asChild align="right"><Link className={linkClass} onClick={onNavigate} href={href}>{formatCurrency(item.revenueTotal)}</Link></SsooGridLink></div>); } },
        { id: 'costTotal', dataType: 'number', align: 'right', header: "원가", size: 140, accessorFn: (item) => item.costTotal, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild align="right"><Link className={linkClass} onClick={onNavigate} href={href}>{formatCurrency(item.costTotal)}</Link></SsooGridLink></div>); } },
        { id: 'marginRate', dataType: 'number', align: 'right', header: "손익률", size: 140, accessorFn: (item) => item.marginRate, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="font-medium text-ssoo-secondary"><SsooGridLink asChild align="right"><Link className={linkClass} onClick={onNavigate} href={href}>{item.marginRate}%</Link></SsooGridLink></div>); } },
        { id: 'period', dataType: 'dateString', header: "계약기간", size: 220, accessorFn: (item) => item.contractStartDate, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild><Link className={linkClass} onClick={onNavigate} href={href}>{formatDate(item.contractStartDate)} - {formatDate(item.contractEndDate)}</Link></SsooGridLink></div>); } },
        { id: 'actions', align: 'left', header: "작업", size: 120, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => {
                const href = buildHref(query, { selected: item.id });
                const linkClass = 'w-full';
                return (<SsooGridActions>
        <SsooGridLink asChild><Link className={`${linkClass} text-ssoo-info`} onClick={onNavigate} href={href}>
          상세 보기
        </Link></SsooGridLink>
      </SsooGridActions>);
            } }
    ]} loading={isLoading} enableColumnFilters={true} mobileSummaryColumns={["contractName", "customerName", "status", "actions"]} selectedRowId={selectedId} emptyState={emptyState}/>
  );
}

function ContractDetail({
  item,
}: {
  item: BmsContract | null;
}) {
  const codeLabel = useBmsCodeLabel(['biz_type', 'group_type', 'payment_term']);
  if (!item) {
    return <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">선택된 계약이 없습니다.</div>;
  }

  return (
    <div className="rounded-md border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <div className="flex items-center gap-2">
            <span className={`rounded px-2 py-1 text-xs font-medium ${statusTone[item.status]}`}>{statusLabels[item.status]}</span>
            {item.confirmed ? (
              <span className="inline-flex items-center gap-1 rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
                <LockKeyhole className="h-3 w-3" />
                확정
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-ssoo-warning-bg px-2 py-1 text-xs font-medium text-ssoo-warning">
                <UnlockKeyhole className="h-3 w-3" />
                검토
              </span>
            )}
          </div>
          <h2 className="mt-2 text-lg font-semibold text-foreground">{item.contractName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{item.customerName} · {item.ownerName} · {regionLabels[item.region]}</p>
        </div>
      </div>

      <div className="grid gap-4 p-4 lg:grid-cols-2">
        <InfoList
          items={[
            ['계약번호', item.code],
            ['원천 영업기회', item.sourceOpportunityCode ?? '-'],
            ['고객사 담당자', item.clientContactName ?? '-'],
            ['담당 사용자 ID', item.ownerUserId ?? '-'],
            ['사업구분', codeLabel('biz_type', item.businessType)],
            ['계열/산업', codeLabel('group_type', item.industryLine)],
            ['WBS', item.wbsCode ?? '-'],
            ['수금조건', item.paymentTermCode ? codeLabel('payment_term', item.paymentTermCode) : '-'],
          ]}
        />
        <InfoList
          items={[
            ['계약기간', `${formatDate(item.contractStartDate)} - ${formatDate(item.contractEndDate)}`],
            ['매출 subtotal', formatWon(item.revenueSubtotal)],
            ['Special DC', item.specialDiscountAmount > 0 ? `-${formatWon(item.specialDiscountAmount)}` : '0원'],
            ['최종 매출', formatWon(item.revenueTotal)],
            ['원가', formatWon(item.costTotal)],
            ['외부원가', formatWon(item.externalCostTotal)],
          ]}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 border-t p-4 xl:grid-cols-2">
        <LineTable title="매출 라인" lines={item.revenueLines} />
        <LineTable title="원가 라인" lines={item.costLines} />
      </div>
    </div>
  );
}

function InfoList({ items }: { items: Array<[string, string]> }) {
  return (
    <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-y-2 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 truncate font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function LineTable({ title, lines }: { title: string; lines: BmsContractLine[] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-foreground">{title}</h3>
      <div className="overflow-auto rounded-md border">
        <Table density="compact" className="w-full min-w-[560px]">
          <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
            <TableRow>
              <TableHead className="min-w-[200px]">구분/항목</TableHead>
              <TableHead align="right" className="w-[74px] min-w-[74px]">수량</TableHead>
              <TableHead align="right" className="w-[128px] min-w-[128px]">단가</TableHead>
              <TableHead align="right" className="w-[128px] min-w-[128px]">금액</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {lines.map((line) => (
              <TableRow key={line.id}>
                <TableCell className="text-muted-foreground">
                  <div className="font-medium text-foreground">{line.label}</div>
                  <div>{lineCategoryLabels[line.category]}{line.serviceType ? ` · ${serviceTypeLabels[line.serviceType]}` : ''}</div>
                </TableCell>
                <TableCell className="text-right text-muted-foreground whitespace-nowrap">{line.quantity ?? '-'}</TableCell>
                <TableCell className="text-right text-muted-foreground whitespace-nowrap">{line.unitPrice ? formatWon(line.unitPrice) : '-'}</TableCell>
                <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(line.amount)}</TableCell>
              </TableRow>
            ))}
            {lines.length === 0 ? (
              <TableRow>
                <TableCell layout="empty" className="text-center text-muted-foreground" colSpan={4}>내역 없음</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function BillingPlanPanel({ item }: { item: BmsContract | null }) {
  if (!item) {
    return <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">청구계획을 표시할 계약을 선택하세요.</div>;
  }

  const revenueTotal = item.billingPlan.reduce((sum, line) => sum + line.revenueAmount, 0);
  const externalCostTotal = item.billingPlan.reduce((sum, line) => sum + line.externalCostAmount, 0);
  return (
    <div className="rounded-md border bg-card">
      <div className="border-b px-4 py-3">
        <h2 className="text-base font-semibold text-foreground">청구계획</h2>
        <p className="mt-1 text-sm text-muted-foreground">매출 {formatWon(revenueTotal)} · 외부원가 {formatWon(externalCostTotal)}</p>
      </div>
      <BillingPlanTable lines={item.billingPlan} />
      <div className="border-t px-4 py-3 text-xs text-muted-foreground">
        계약 매출 차이 {formatWon(Math.abs(item.revenueTotal - revenueTotal))} · 외부원가 차이 {formatWon(Math.abs(item.externalCostTotal - externalCostTotal))}
      </div>
    </div>
  );
}

function PmsHandoffPreviewPanel({
  item,
  preview,
  isLoading,
  error,
}: {
  item: BmsContract | null;
  preview: BmsContractPmsHandoffPreview | null;
  isLoading: boolean;
  error: string | null;
}) {
  if (!item) {
    return <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">PMS 인계 후보를 표시할 계약을 선택하세요.</div>;
  }

  const activePreview = preview?.contractId === item.id ? preview : null;
  const readinessLabel = activePreview?.readiness === 'ready' ? '준비 완료' : '대기';
  const readinessClass = activePreview?.readiness === 'ready'
    ? 'bg-ssoo-success-bg text-ssoo-success'
    : 'bg-ssoo-warning-bg text-ssoo-warning';

  return (
    <div className="rounded-md border bg-card">
      <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">PMS 인계 후보</h2>
          <p className="mt-1 text-sm text-muted-foreground">{activePreview?.boundaryNotice ?? 'BMS 계약 원장 기준 읽기용 실행 스냅샷'}</p>
        </div>
        <span className={`rounded px-2 py-1 text-xs font-medium ${readinessClass}`}>{isLoading ? '조회 중' : readinessLabel}</span>
      </div>

      {error ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {error}
        </SsooErrorNotice>
      ) : null}

      {!activePreview && isLoading ? (
        <div className="px-4 py-5 text-sm text-muted-foreground">PMS 인계 후보를 조회하는 중입니다.</div>
      ) : null}

      {activePreview ? (
        <div className="space-y-3 p-4">
          <InfoList
            items={[
              ['계약번호', activePreview.contractCode],
              ['원천 영업기회', activePreview.sourceOpportunityCode ?? '-'],
              ['WBS', activePreview.wbsCode ?? '-'],
              ['계약기간', `${formatDate(activePreview.contractStartDate)} - ${formatDate(activePreview.contractEndDate)}`],
              ['매출', formatWon(activePreview.financials.revenueTotal)],
              ['외부원가', formatWon(activePreview.financials.externalCostTotal)],
              ['청구계획', `${activePreview.financials.billingPlanCount}건`],
              ['PMS 상태', activePreview.handoffStatus],
            ]}
          />
          {activePreview.blockedReasons.length > 0 ? (
            <div className="space-y-1 rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-xs text-ssoo-warning">
              {activePreview.blockedReasons.map((reason) => (
                <div key={reason}>{reason}</div>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-xs text-ssoo-success">
              {activePreview.nextAction}
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}

type ContractDownloadKind = 'word-export' | 'pdf-export';
type ContractDownloadSite = 'lifecycle' | 'execution';
type ContractDownloadLifetime = { owner: ContractDmsOwner; active: boolean; accessToken: string | null };
type ContractDownloadOperation = { lifetime: ContractDownloadLifetime; controller: AbortController };
type ContractDownloadFeedback = {
  owner: ContractDmsOwner;
  lifetime: ContractDownloadLifetime;
  kind: ContractDownloadKind;
  site: ContractDownloadSite;
  contractName: string;
  status: 'pending' | 'error' | 'started';
  message: string;
};

function contractDownloadFilename(disposition: string | null, kind: ContractDownloadKind): string {
  const fallback = kind === 'word-export' ? 'contract.docx' : 'contract.pdf';
  const encoded = disposition?.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  let name = disposition?.match(/filename="([^"]+)"/i)?.[1] ?? fallback;
  if (encoded) {
    try { name = decodeURIComponent(encoded); } catch { name = fallback; }
  }
  const safeName = name.split(/[\\/]/).pop()?.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return safeName && safeName !== '.' && safeName !== '..' ? safeName : fallback;
}

function DmsDocumentPreviewPanel({
  owner,
  active,
  accessToken,
  sectionId,
  item,
  canWrite,
  readVerified,
  mutationBlocked,
  preview,
  previewSource,
  isLoading,
  error,
  draft,
  isDraftSaving,
  draftError,
  lifecycleExecution,
  isLifecycleExecuting,
  lifecycleExecutionError,
  onCreateDraft,
  onExecuteLifecycle,
}: {
  owner: ContractDmsOwner;
  active: boolean;
  accessToken: string | null;
  sectionId: string;
  item: BmsContract | null;
  canWrite: boolean;
  readVerified: boolean;
  mutationBlocked: boolean;
  preview: BmsContractDmsDocumentPreview | null;
  previewSource: 'get' | 'mutation' | null;
  isLoading: boolean;
  error: string | null;
  draft: BmsContractDmsDocumentDraft | null;
  isDraftSaving: boolean;
  draftError: string | null;
  lifecycleExecution: BmsContractDmsDocumentLifecycleExecutionResult | null;
  isLifecycleExecuting: boolean;
  lifecycleExecutionError: string | null;
  onCreateDraft: (templateKey: string) => void;
  onExecuteLifecycle: () => void;
}) {
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('');
  const templatePickerBlocked = !canWrite || !readVerified || mutationBlocked || !preview?.templateOptions.length;
  const templatePickerScope = useMemo(() => ({ owner, active, accessToken, preview, templatePickerBlocked }), [owner, active, accessToken, preview, templatePickerBlocked]);
  const [templateChoice, setTemplateChoice] = useState<{ scope: typeof templatePickerScope; key: string } | null>(null);
  const downloadLifetime = useMemo(() => ({ owner, active, accessToken }), [owner, active, accessToken]);
  const downloadContext = useRef({ lifetime: downloadLifetime, item, preview, lifecycleExecution });
  downloadContext.current = { lifetime: downloadLifetime, item, preview, lifecycleExecution };
  const downloadMounted = useRef(false);
  const downloadOperation = useRef<ContractDownloadOperation | null>(null);
  const [downloadFeedback, setDownloadFeedback] = useState<ContractDownloadFeedback | null>(null);
  const downloadUrls = useRef(new Map<string, ReturnType<typeof setTimeout>>());

  useEffect(() => {
    downloadMounted.current = true;
    const urls = downloadUrls.current;
    return () => {
      downloadMounted.current = false;
      downloadOperation.current?.controller.abort();
      downloadOperation.current = null;
      for (const [url, timer] of urls) { clearTimeout(timer); URL.revokeObjectURL(url); }
      urls.clear();
    };
  }, []);

  useEffect(() => () => {
    const operation = downloadOperation.current;
    if (operation?.lifetime === downloadLifetime) {
      operation.controller.abort();
      downloadOperation.current = null;
    }
  }, [downloadLifetime]);

  const startDownload = async (kind: ContractDownloadKind, site: ContractDownloadSite) => {
    const context = downloadContext.current;
    const { lifetime, item: target } = context;
    if (!downloadMounted.current || !lifetime.active || !lifetime.accessToken || !target || lifetime.owner.targetId !== target.id) return;
    const linkPresent = site === 'lifecycle'
      ? context.preview?.contractId === target.id && context.preview.lifecycle.some(step => step.key === kind && step.status === 'completed')
      : context.lifecycleExecution?.contractId === target.id && context.lifecycleExecution.dmsExecution.artifacts.some(artifact => artifact.kind === kind);
    if (!linkPresent) return;
    const previous = downloadOperation.current;
    if (previous?.lifetime === lifetime) return;
    previous?.controller.abort();
    const operation = { lifetime, controller: new AbortController() };
    downloadOperation.current = operation;
    const feedback = { owner: lifetime.owner, lifetime, kind, site, contractName: target.contractName };
    const isCurrent = () => downloadMounted.current && downloadOperation.current === operation
      && downloadContext.current.lifetime === lifetime && !operation.controller.signal.aborted;
    setDownloadFeedback({ ...feedback, status: 'pending', message: '다운로드 파일을 요청하고 있습니다.' });
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(target.id)}/dms-document-artifacts/${kind}`, {
        cache: 'no-store', credentials: 'same-origin', signal: operation.controller.signal,
        headers: { Authorization: `Bearer ${lifetime.accessToken}` },
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as BackendErrorResponse | null;
        throw new Error(getBackendErrorMessage(payload));
      }
      const expectedType = kind === 'word-export' ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : 'application/pdf';
      if (response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== expectedType) {
        throw new Error('요청한 형식의 계약 파일을 받지 못했습니다. 다시 다운로드해 주세요.');
      }
      const blob = await response.blob();
      if (!blob.size) throw new Error('계약 파일이 비어 있습니다. 다시 다운로드해 주세요.');
      if (!isCurrent()) return;
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = contractDownloadFilename(response.headers.get('content-disposition'), kind);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      const timer = setTimeout(() => { URL.revokeObjectURL(url); downloadUrls.current.delete(url); }, 1000);
      downloadUrls.current.set(url, timer);
      setDownloadFeedback({ ...feedback, status: 'started', message: '파일 저장을 시작했습니다. 저장 결과는 브라우저에서 확인해 주세요.' });
    } catch (downloadError) {
      if (!isCurrent() || (downloadError instanceof Error && downloadError.name === 'AbortError')) return;
      setDownloadFeedback({ ...feedback, status: 'error', message: downloadError instanceof Error ? downloadError.message : '계약 파일을 다운로드하지 못했습니다.' });
    } finally {
      if (downloadOperation.current === operation) downloadOperation.current = null;
    }
  };

  const renderDownloadLink = (kind: ContractDownloadKind, site: ContractDownloadSite) => {
    if (!item) return null;
    const format = kind === 'word-export' ? 'DOCX' : 'PDF';
    const pending = downloadFeedback?.status === 'pending' && downloadFeedback.lifetime === downloadLifetime;
    return <a
        href={`/api/bms/contracts/${encodeURIComponent(item.id)}/dms-document-artifacts/${kind}`}
        download
        aria-busy={pending || undefined}
        onClick={event => {
          if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          void startDownload(kind, site);
        }}
        className="mt-1 inline-flex items-center gap-1 font-medium text-ssoo-accent hover:underline"
      >
        <Download className="h-3 w-3" /> 현재 계약 {format} 다운로드
      </a>;
  };

  const renderDownloadFeedback = (kind: ContractDownloadKind, site: ContractDownloadSite) => {
    const feedback = downloadFeedback?.owner === owner && downloadFeedback.kind === kind && downloadFeedback.site === site
      && (downloadFeedback.status !== 'pending' || downloadFeedback.lifetime === downloadLifetime) ? downloadFeedback : null;
    if (!feedback) return null;
    const format = kind === 'word-export' ? 'DOCX' : 'PDF';
    const pending = downloadFeedback?.status === 'pending' && downloadFeedback.lifetime === downloadLifetime;
    return <div className="col-span-full min-w-0">
      {feedback.status === 'error' ? <SsooErrorNotice
        message={`${feedback.contractName} · ${format} 다운로드 실패: ${feedback.message}`}
        actions={[{ label: `${format} 다시 다운로드`, onClick: () => void startDownload(kind, site), disabled: !active || pending }]}
      /> : <p role="status" className="mt-1 break-words">{feedback.contractName} · {format}: {feedback.message}</p>}
    </div>;
  };

  useEffect(() => {
    if (!item || preview?.contractId !== item.id) {
      setSelectedTemplateKey('');
      return;
    }
    setSelectedTemplateKey(preview.templateKey);
  }, [item, preview]);

  if (!item) {
    return <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">DMS 문서 패킷을 표시할 계약을 선택하세요.</div>;
  }

  const activePreview = preview?.contractId === item.id ? preview : null;
  const activeDraft = draft?.contractId === item.id ? draft : null;
  const activeLifecycleExecution = lifecycleExecution?.contractId === item.id ? lifecycleExecution : null;
  const latestHandoff = activePreview?.latestHandoff;
  const savedDraftPath = activePreview?.savedDraftPath ?? latestHandoff?.draftPath;
  const previewSourceLabel = previewSource === 'mutation' ? '작업 응답 자료 · 현재 조회 미확인'
    : readVerified ? '현재 조회 자료' : '이전 조회 자료 · 현재 조회 미확인';
  const readinessLabel = activePreview?.readiness === 'ready' ? '패킷 준비' : '보완 필요';
  const readinessClass = activePreview?.readiness === 'ready'
    ? 'bg-ssoo-success-bg text-ssoo-success'
    : 'bg-ssoo-warning-bg text-ssoo-warning';
  const canCreateDraft = activePreview?.readiness === 'ready';
  const selectedTemplate = activePreview?.templateOptions.find((option) => option.templateKey === selectedTemplateKey);
  const requiredVariables = activePreview?.variables.filter((variable) => variable.required).slice(0, 8) ?? [];
  const lifecycleSteps = activePreview?.lifecycle ?? [];
  const canExecuteLifecycle = Boolean(
    activePreview
    && activePreview.latestHandoff
    && (activePreview.savedDraftPath ?? activePreview.latestHandoff.draftPath)
    && lifecycleSteps.some((step) => step.owner === 'dms' && step.status !== 'completed' && step.status !== 'blocked'),
  );
  const additionalVariableCount = activePreview
    ? Math.max(activePreview.variables.length - requiredVariables.length, 0)
    : 0;

  return (
    <div id={sectionId} tabIndex={-1} aria-label="계약 문서·승인 본문" className="rounded-md border bg-card">
      <div className="flex items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
            <FileText className="h-4 w-4 text-muted-foreground" />
            DMS 문서 패킷
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{activePreview?.boundaryNotice ?? 'BMS 계약 원장 기준 읽기용 계약서 입력 패킷'}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <span className={`rounded px-2 py-1 text-xs font-medium ${readinessClass}`}>{isLoading ? '조회 중' : !readVerified ? '현재 조회 미확인' : readinessLabel}</span>
          {activePreview?.readOnly ? <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">읽기 전용</span> : null}
          <Button
            variant="outline"
            size="sm"
            type="button"
            onClick={() => onCreateDraft(selectedTemplateKey)}
            disabled={!canWrite || !readVerified || mutationBlocked || !canCreateDraft || isDraftSaving || !selectedTemplate?.selectable}
            className="mt-1"
          >
            <Save className="mr-2 h-4 w-4" />
            {isDraftSaving ? '저장 중' : savedDraftPath ? 'DMS 초안 갱신' : 'DMS 초안 저장'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            type="button"
            onClick={onExecuteLifecycle}
            disabled={!canWrite || !readVerified || mutationBlocked || !canExecuteLifecycle || isLifecycleExecuting}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {isLifecycleExecuting ? '실행 중' : 'DMS 산출 실행'}
          </Button>
        </div>
      </div>

      {error ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {error}
        </SsooErrorNotice>
      ) : null}

      {draftError ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {draftError}
        </SsooErrorNotice>
      ) : null}

      {lifecycleExecutionError ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {lifecycleExecutionError}
        </SsooErrorNotice>
      ) : null}

      {!activePreview && isLoading ? (
        <div className="px-4 py-5 text-sm text-muted-foreground">DMS 문서 패킷을 조회하는 중입니다.</div>
      ) : null}

      {activePreview ? (
        <div className="space-y-4 p-4">
          {activeDraft ? (
            <div className="flex items-start gap-2 rounded-md border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-xs text-ssoo-success">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0">
                <div className="font-medium">DMS markdown 초안 저장됨</div>
                <p className="mt-1">이번 초안 저장의 완료 응답</p>
                <div className="mt-1 break-all">{activeDraft.savedPath}</div>
                <div className="mt-1">저장 상태: {activeDraft.dmsLinkStatus}</div>
                <SsooWorkspaceDisclosure summary="이번 초안 저장 완료 상세">
                  <InfoList items={[
                    ['저장 인계 ID', activeDraft.handoff.id],
                    ['저장 시각', formatDateTime(activeDraft.savedAt)],
                  ]} />
                </SsooWorkspaceDisclosure>
                <p className="mt-1 break-words">{activeDraft.boundaryNotice}</p>
                <p className="mt-1 break-words">{activeDraft.nextAction}</p>
              </div>
            </div>
          ) : savedDraftPath ? (
            <div className="rounded-md border px-3 py-2 text-xs text-muted-foreground">
              <div className="font-medium">조회 자료의 DMS markdown 초안</div>
              <div className="mt-1 break-all">{savedDraftPath}</div>
            </div>
          ) : null}

          <div className="space-y-1 text-xs text-muted-foreground">
            <Dialog open={templateChoice?.scope === templatePickerScope && !templatePickerBlocked} onOpenChange={open => {
              if (!open) setTemplateChoice(null);
              else if (!templatePickerBlocked) setTemplateChoice({ scope: templatePickerScope, key: selectedTemplateKey });
            }}>
              <SsooField label="DOCX 템플릿 선택" group actions={<DialogTrigger asChild><Button type="button" variant="outline" disabled={templatePickerBlocked}>템플릿 선택</Button></DialogTrigger>}>
                {control => <Input {...control} readOnly value={activePreview.templateOptions.find(option => option.templateKey === selectedTemplateKey)?.templateName ?? (selectedTemplateKey ? '현재 템플릿 · 후보 확인 필요' : '선택 안 함')} />}
              </SsooField>
              <SsooWorkspaceDialogContent size="workspace">
                <SsooWorkspaceDialogHeader><DialogTitle>DOCX 템플릿 선택</DialogTitle></SsooWorkspaceDialogHeader>
                <SsooWorkspaceDialogBody layout="picker">
                  <SsooWorkspacePicker label="DOCX 템플릿 후보" items={activePreview.templateOptions} itemKey={option => option.templateKey}
                    selectedKey={templateChoice?.scope === templatePickerScope ? templateChoice.key : selectedTemplateKey}
                    disabled={templatePickerBlocked}
                    onSelect={option => { if (!templatePickerBlocked && option.selectable && templateChoice?.scope === templatePickerScope) setTemplateChoice({ scope: templatePickerScope, key: option.templateKey }); }}
                    describe={option => ({ title: option.templateName, detail: option.docxFileName ?? 'DOCX binary 없음', status: option.selectable ? '선택 가능' : option.unavailableReason ?? '사용 불가', disabled: !option.selectable, selectLabel: `${option.templateName} 선택` })}
                    empty={{ message: '선택할 템플릿이 없습니다.' }} />
                </SsooWorkspaceDialogBody>
                <SsooWorkspaceDialogFooter>
                  <Button type="button" variant="outline" onClick={() => setTemplateChoice(null)}>취소</Button>
                  <Button type="button" disabled={templatePickerBlocked || templateChoice?.scope !== templatePickerScope || !activePreview.templateOptions.some(option => option.templateKey === templateChoice.key && option.selectable)}
                    onClick={() => {
                      if (templatePickerBlocked || templateChoice?.scope !== templatePickerScope || !activePreview.templateOptions.some(option => option.templateKey === templateChoice.key && option.selectable)) return;
                      setSelectedTemplateKey(templateChoice.key);
                      setTemplateChoice(null);
                    }}>선택 적용</Button>
                </SsooWorkspaceDialogFooter>
              </SsooWorkspaceDialogContent>
            </Dialog>
            {selectedTemplate ? (
              <span className="block text-caption-2xs">
                {selectedTemplate.docxFileName ?? 'DOCX binary 없음'} · {selectedTemplate.docxOrigin === 'uploaded' ? '업로드 템플릿' : '자동 생성 템플릿'} · {selectedTemplate.reviewStatus === 'confirmed' ? '검토 확정' : '검토 대기'}
              </span>
            ) : null}
          </div>

          <div>
            <h3 className="mb-2 text-sm font-semibold text-foreground">{previewSourceLabel}</h3>
            <InfoList
              items={[
                ['문서명', activePreview.documentTitle],
                ['템플릿', activePreview.templateKey],
                ['파일명 hint', activePreview.fileNameHint],
                ['폴더 hint', activePreview.folderHint],
                ['저장된 초안 경로', savedDraftPath ?? '-'],
                ['초안 예정 경로', activePreview.draftPathHint],
                ['Handoff', latestHandoff ? `${latestHandoff.status} · ${formatDateTime(latestHandoff.savedAt)}` : '-'],
                ['Handoff ID', latestHandoff?.id ?? '-'],
                ['DMS 상태', activePreview.dmsLinkStatus],
                ['고객사 담당자', activePreview.clientContactName ?? '-'],
                ['담당 사용자 ID', activePreview.ownerUserId ?? '-'],
                ['공급자', `${activePreview.sellerName} · ${activePreview.sellerInfoStatus}`],
              ]}
            />
          </div>

          {lifecycleSteps.length > 0 ? (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">DMS Lifecycle</h3>
                <span className="text-xs text-muted-foreground">전체 {lifecycleSteps.length}단계</span>
              </div>
              <div className="divide-y rounded-md border text-xs">
                {lifecycleSteps.map((step) => (
                  <div key={step.key} className="grid gap-2 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="font-medium text-foreground">{step.key === 'approval' ? '역할별 생성 기록' : step.label}</div>
                      <div className="text-muted-foreground">{getLifecycleOwnerLabel(step.owner)}</div>
                      <span className={`rounded px-2 py-0.5 font-medium ${getLifecycleStatusClass(step.status)}`}>
                        {step.key === 'approval' && step.status === 'completed' ? '기록 완료' : getLifecycleStatusLabel(step.status)}
                      </span>
                    </div>
                    <div className="min-w-0 text-muted-foreground">
                      {step.evidencePath == null ? <div className="break-words">{step.evidenceLabel}</div> : null}
                      <div className="break-words">
                        {step.key === 'approval' ? '문서 생성 시 자동으로 남기는 역할별 기록입니다. 담당자별 검토·승인 결과가 아닙니다.' : step.note}
                      </div>
                    </div>
                    {step.evidencePath != null ? (
                      <SsooWorkspaceDisclosure summary={`${step.label} 경로 상세`}>
                        <div className="break-all text-muted-foreground">{step.evidencePath}</div>
                      </SsooWorkspaceDisclosure>
                    ) : null}
                    {(step.key === 'word-export' || step.key === 'pdf-export') && step.status === 'completed' ? (
                      <div className="min-w-0">{renderDownloadLink(step.key, 'lifecycle')}</div>
                    ) : null}
                    {(step.key === 'word-export' || step.key === 'pdf-export') && step.status === 'completed'
                      ? renderDownloadFeedback(step.key, 'lifecycle') : null}
                  </div>
                ))}
              </div>
            </div>
          ) : null}

          {activeLifecycleExecution ? (
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">DMS 산출물</h3>
                <span className="text-xs text-muted-foreground">{formatDateTime(activeLifecycleExecution.dmsExecution.executedAt)}</span>
              </div>
              <p className="mb-2 text-xs text-muted-foreground">이번 산출 실행의 완료 응답 · 산출물 {activeLifecycleExecution.dmsExecution.artifacts.length}개</p>
              <p className="mb-2 text-xs text-muted-foreground">실행 인계 상태: {activeLifecycleExecution.handoff.status}</p>
              <SsooWorkspaceDisclosure summary="이번 산출 실행 완료 상세">
                <InfoList items={[
                  ['실행 인계 ID', activeLifecycleExecution.handoff.id],
                  ['실행 기록 시각', formatDateTime(activeLifecycleExecution.recordedAt)],
                ]} />
              </SsooWorkspaceDisclosure>
              <p className="my-2 text-xs text-muted-foreground">다운로드는 현재 계약의 최신 인계 자료를 조회합니다. 아래 완료 응답의 과거 파일을 지정하지 않습니다.</p>
              <div className="divide-y rounded-md border text-xs">
                {activeLifecycleExecution.dmsExecution.artifacts.map((artifact) => (
                  <div key={`${artifact.kind}-${artifact.path}`} className="grid gap-2 px-3 py-2">
                    <div className="font-medium text-foreground">{artifact.label}</div>
                    <SsooWorkspaceDisclosure summary={`${artifact.label} 경로 상세`}>
                      <div className="break-all text-muted-foreground">{artifact.storageUri ?? artifact.path}</div>
                    </SsooWorkspaceDisclosure>
                    {(artifact.kind === 'word-export' || artifact.kind === 'pdf-export') ? (
                      <div className="min-w-0">{renderDownloadLink(artifact.kind, 'execution')}</div>
                    ) : null}
                    {(artifact.kind === 'word-export' || artifact.kind === 'pdf-export')
                      ? renderDownloadFeedback(artifact.kind, 'execution') : null}
                  </div>
                ))}
              </div>
              <p className="mt-2 break-words text-xs text-muted-foreground">{activeLifecycleExecution.boundaryNotice}</p>
              <p className="mt-1 break-words text-xs text-muted-foreground">{activeLifecycleExecution.nextAction}</p>
            </div>
          ) : null}

          {activeLifecycleExecution ? (
            <DmsGovernanceEvidencePanel governance={activeLifecycleExecution.dmsExecution.governance} />
          ) : null}

          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">필수 변수</h3>
              <span className="text-xs text-muted-foreground">전체 {activePreview.variables.length}개</span>
            </div>
            <div className="divide-y rounded-md border text-xs">
              {requiredVariables.map((variable) => (
                <div key={variable.key} className="grid grid-cols-[112px_minmax(0,1fr)] gap-2 px-3 py-2">
                  <div className="text-muted-foreground">{variable.label}</div>
                  <div className="min-w-0 break-words font-medium text-foreground">{variable.value}</div>
                </div>
              ))}
            </div>
            {additionalVariableCount > 0 ? (
              <div className="mt-2 text-xs text-muted-foreground">추가 변수 {additionalVariableCount}개는 DMS 템플릿 매핑 후보로만 전달됩니다.</div>
            ) : null}
          </div>

          <div className="space-y-2">
            {activePreview.attachments.map((attachment) => (
              <div key={attachment.key} className="rounded-md border px-3 py-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-foreground">{attachment.label}</span>
                  <span className={`rounded px-2 py-0.5 font-medium ${getAttachmentStatusClass(attachment.status)}`}>
                    {getAttachmentStatusLabel(attachment.status)}
                  </span>
                </div>
                <p className="mt-1 text-muted-foreground">{attachment.note}</p>
                {attachment.referenceStatus ? (
                  <div className="mt-1">
                    <span className={`rounded px-2 py-0.5 font-medium ${getAttachmentReferenceStatusClass(attachment.referenceStatus)}`}>
                      CI 참조 {getAttachmentReferenceStatusLabel(attachment.referenceStatus)}
                    </span>
                    {attachment.referenceReason ? (
                      <span className="ml-2 break-words text-muted-foreground">{attachment.referenceReason}</span>
                    ) : null}
                  </div>
                ) : null}
                {attachment.evidencePath ? (
                  <div className="mt-1 break-all text-muted-foreground">
                    {attachment.evidenceLabel ? `${attachment.evidenceLabel}: ` : ''}
                    {attachment.evidencePath}
                  </div>
                ) : null}
              </div>
            ))}
          </div>

          {activePreview.blockedReasons.length > 0 ? (
            <div className="space-y-1 rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-xs text-ssoo-warning">
              {activePreview.blockedReasons.map((reason) => (
                <div key={reason}>{reason}</div>
              ))}
            </div>
          ) : (
            <div className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-xs text-ssoo-success">
              {activePreview.nextAction}
            </div>
          )}

          <div className="flex flex-wrap gap-2 border-t pt-3">
            {activePreview.unavailableActions.map((action) => (
              <span key={action} className="rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">{action}</span>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function DmsGovernanceEvidencePanel({ governance }: { governance: DmsLifecycleExecutionGovernance }) {
  const templateVersion = governance.templateVersion;
  const exportPolicy = governance.exportPolicy;
  const templateChangeRequestLedger = governance.templateChangeRequestLedger;
  const attachmentFinalizationLedger = governance.attachmentFinalizationLedger;
  const approvalRoute = governance.approvalRoute;
  const approvalRouteLedger = governance.approvalRouteLedger;
  const approvalActors = governance.approvalActors;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-foreground">DMS Governance Evidence</h3>
        <span className="text-xs text-muted-foreground">{approvalRouteLedger.syncStatus}</span>
      </div>
      <div className="divide-y rounded-md border text-xs">
        <div className="grid gap-2 px-3 py-2 sm:grid-cols-[148px_minmax(0,1fr)]">
          <div className="font-medium text-foreground">템플릿 버전</div>
          <div className="min-w-0 text-muted-foreground">
            <div className="break-all">{templateVersion.versionId}</div>
            <div className="mt-1 break-all">{templateVersion.sourcePath ?? templateVersion.templateName}</div>
          </div>
        </div>
        <div className="grid gap-2 px-3 py-2 sm:grid-cols-[148px_minmax(0,1fr)]">
          <div className="font-medium text-foreground">산출 정책</div>
          <div className="min-w-0 text-muted-foreground">
            <div>{exportPolicy.policyKey} · {exportPolicy.policyVersion}</div>
            <div className="mt-1 break-words">scope: {exportPolicy.organizationScope} · {formatDateTime(exportPolicy.resolvedAt)}</div>
            <div className="mt-1 break-all">{exportPolicy.resolvedRecordPath}</div>
            <div className="mt-1 break-all">{exportPolicy.resolvedArtifactPath}</div>
          </div>
        </div>
        <div className="grid gap-2 px-3 py-2 sm:grid-cols-[148px_minmax(0,1fr)]">
          <div className="font-medium text-foreground">템플릿 변경 원장</div>
          <div className="min-w-0 text-muted-foreground">
            <div>{templateChangeRequestLedger.status} · {templateChangeRequestLedger.evidenceLabel}</div>
            <div className="mt-1 break-words">{templateChangeRequestLedger.reason}</div>
          </div>
        </div>
        <div className="grid gap-2 px-3 py-2 sm:grid-cols-[148px_minmax(0,1fr)]">
          <div className="font-medium text-foreground">첨부 확정 원장</div>
          <div className="min-w-0 text-muted-foreground">
            <div>
              {attachmentFinalizationLedger.status}
              {' · '}
              {attachmentFinalizationLedger.finalizedAttachmentCount}/{attachmentFinalizationLedger.attachmentCount}건 확정
              {attachmentFinalizationLedger.deferredAttachmentCount > 0 ? ` · ${attachmentFinalizationLedger.deferredAttachmentCount}건 보류` : ''}
            </div>
            <div className="mt-1 break-all">{attachmentFinalizationLedger.ledgerId}</div>
            <div className="mt-1 break-all">{attachmentFinalizationLedger.attachmentRecordPath}</div>
          </div>
        </div>
        <div className="grid gap-2 px-3 py-2 sm:grid-cols-[148px_minmax(0,1fr)]">
          <div className="font-medium text-foreground">결재선 원장</div>
          <div className="min-w-0 text-muted-foreground">
            <div>{approvalRoute.routeName} · 역할별 기록 {approvalRouteLedger.syncedActorCount}건 동기화</div>
            <div className="mt-1 break-all">{approvalRouteLedger.routeRecordPath}</div>
            <div className="mt-1 break-all">{approvalRouteLedger.workflowRecordPath}</div>
            <div className="mt-1 break-words">{approvalRouteLedger.directorySyncStatus} · {approvalRouteLedger.directorySource}</div>
          </div>
        </div>
      </div>

      {approvalActors.length > 0 ? (
        <div className="mt-2 divide-y rounded-md border text-xs">
          <p className="px-3 py-2 text-muted-foreground">역할별 생성 기록입니다. 같은 실행자가 여러 역할에 기록될 수 있으며, 담당자별 검토·승인 결과가 아닙니다.</p>
          {approvalActors.map((actor) => (
            <div key={`${actor.sequence}-${actor.role}-${actor.loginId}`} className="grid gap-2 px-3 py-2 sm:grid-cols-[148px_minmax(0,1fr)]">
              <div className="font-medium text-foreground">{actor.role}</div>
              <div className="min-w-0 text-muted-foreground">
                <div>{actor.displayName} · {actor.status === 'approved' ? '자동 생성 기록' : actor.status} · 생성 시각 {formatDateTime(actor.approvedAt)}</div>
                <div className="mt-1 break-words">{actor.note}</div>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-2 break-words text-xs text-muted-foreground">{governance.boundaryNotice}</div>
    </div>
  );
}

function getAttachmentStatusLabel(status: BmsContractDmsDocumentPreview['attachments'][number]['status']) {
  if (status === 'ready') {
    return '준비';
  }
  if (status === 'planned') {
    return 'DMS 예정';
  }
  return '차단';
}

function getAttachmentStatusClass(status: BmsContractDmsDocumentPreview['attachments'][number]['status']) {
  if (status === 'ready') {
    return 'bg-ssoo-success-bg text-ssoo-success';
  }
  if (status === 'planned') {
    return 'bg-ssoo-info-bg text-ssoo-info';
  }
  return 'bg-ssoo-warning-bg text-ssoo-warning';
}

function getAttachmentReferenceStatusLabel(status: NonNullable<BmsContractDmsDocumentPreview['attachments'][number]['referenceStatus']>) {
  if (status === 'verified') {
    return '확인됨';
  }
  if (status === 'missing') {
    return '누락';
  }
  if (status === 'invalid') {
    return '형식 오류';
  }
  if (status === 'unverified') {
    return '미검증';
  }
  if (status === 'planned') {
    return '예정';
  }
  return '미설정';
}

function getAttachmentReferenceStatusClass(status: NonNullable<BmsContractDmsDocumentPreview['attachments'][number]['referenceStatus']>) {
  if (status === 'verified') {
    return 'bg-ssoo-success-bg text-ssoo-success';
  }
  if (status === 'missing' || status === 'invalid') {
    return 'bg-ssoo-warning-bg text-ssoo-warning';
  }
  return 'bg-ssoo-info-bg text-ssoo-info';
}

function getLifecycleOwnerLabel(owner: BmsContractDmsDocumentPreview['lifecycle'][number]['owner']) {
  return owner === 'bms' ? 'BMS' : 'DMS';
}

function getLifecycleStatusLabel(status: BmsContractDmsDocumentPreview['lifecycle'][number]['status']) {
  if (status === 'completed') {
    return '완료';
  }
  if (status === 'ready') {
    return '준비';
  }
  if (status === 'pending') {
    return 'DMS 대기';
  }
  return '차단';
}

function getLifecycleStatusClass(status: BmsContractDmsDocumentPreview['lifecycle'][number]['status']) {
  if (status === 'completed') {
    return 'bg-ssoo-success-bg text-ssoo-success';
  }
  if (status === 'ready') {
    return 'bg-ssoo-info-bg text-ssoo-info';
  }
  if (status === 'pending') {
    return 'bg-muted text-muted-foreground';
  }
  return 'bg-ssoo-warning-bg text-ssoo-warning';
}

function formatBillingMonthInput(value: string) {
  const digits = value.replace(/[^0-9]/g, '').slice(0, 6);
  return digits.length > 4 ? `${digits.slice(0, 4)}/${digits.slice(4)}` : digits;
}

function formatBillingMoneyInput(value: string) {
  const digits = value.replace(/,/g, '');
  return /^\d+$/.test(digits) && Number.isSafeInteger(Number(digits)) ? Number(digits).toLocaleString('ko-KR') : value;
}

function formatBillingMetricAmount(value: number) {
  return value >= 100000000 ? `${(value / 100000000).toFixed(1)}억` : value >= 10000 ? `${(value / 10000).toLocaleString('ko-KR')}만` : value.toLocaleString('ko-KR');
}

function billingAchievementTone(actual: number, plan: number) {
  const rate = plan > 0 ? Math.round(actual / plan * 100) : 0;
  return rate >= 100 ? 'text-ssoo-info' : rate >= 50 ? 'text-ssoo-warning' : 'text-ssoo-danger';
}

function BillingActualPanel({
  owner,
  item,
  canWrite,
  data,
  isLoading,
  error,
  accessToken,
  onSaved,
  onRetry,
  variant = 'workspace',
  backHref,
  onEditorStateChange,
  onFeedbackChange,
  sectionId,
  workflowPending = false,
}: {
  sectionId?: string;
  owner: ContractBillingOwner;
  workflowPending?: boolean;
  onRetry: () => void;
  item: BmsContract | null;
  canWrite: boolean;
  data: BmsContractBillingActualResponse | null;
  isLoading: boolean;
  error: string | null;
  accessToken: string | null;
  onSaved: (data: BmsContractBillingActualResponse) => void;
  variant?: 'workspace' | 'source';
  backHref?: string;
  onEditorStateChange?: (state: { dirty: boolean; busy: boolean }) => void;
  onFeedbackChange?: ContractBillingFeedbackListener;
}) {
  const router = useRouter();
  type BillingOperation = { owner: ContractBillingOwner };
  const pendingRef = useRef<BillingOperation | null>(null);
  const billingMounted = useRef(false);
  const currentSave = useRef({ owner, accessToken, canSave: false, onSaved });
  const [pendingState, setPendingState] = useState<BillingOperation | null>(null);
  const [saveErrorState, setSaveErrorState] = useState<{ owner: ContractBillingOwner; message: string | null } | null>(null);
  const [saveSuccessState, setSaveSuccessState] = useState<{ owner: ContractBillingOwner; message: string | null } | null>(null);
  const saveError = accessToken && saveErrorState?.owner === owner ? saveErrorState.message : null;
  const saveSuccess = accessToken && saveSuccessState?.owner === owner ? saveSuccessState.message : null;
  const isSaving = Boolean(accessToken && pendingState?.owner === owner);
  const feedbackEditor = useRef({}).current;
  useEffect(() => {
    onFeedbackChange?.(feedbackEditor, { owner, error: saveError, success: saveSuccess });
  }, [onFeedbackChange, feedbackEditor, owner, saveError, saveSuccess]);
  useEffect(() => () => { onFeedbackChange?.(feedbackEditor, null); }, [onFeedbackChange, feedbackEditor]);
  const setSaveError = useCallback((message: string | null) => setSaveErrorState({ owner, message }), [owner]);
  const setSaveSuccess = useCallback((message: string | null) => setSaveSuccessState({ owner, message }), [owner]);
  useEffect(() => {
    billingMounted.current = true;
    return () => { billingMounted.current = false; };
  }, []);
  useEffect(() => {
    if (pendingRef.current?.owner !== owner) pendingRef.current = null;
    setPendingState(previous => previous?.owner === owner ? previous : null);
    return () => {
      if (pendingRef.current?.owner === owner) pendingRef.current = null;
    };
  }, [owner]);
  const activeData = data?.contractId === item?.id ? data : null;

  const serverDraft = useMemo(() => ({
    target: item?.id ?? '',
    lines: variant === 'source' && activeData && activeData.actualLines.length === 0 ? [] : toBillingActualDraftLines(activeData),
  }), [activeData, item?.id, variant]);
  const draft = useSsooEditorDraft(serverDraft);
  const lines = draft.value.lines;
  const setLines = (value: BillingActualDraftLine[] | ((current: BillingActualDraftLine[]) => BillingActualDraftLine[])) => draft.setField('lines', value);
  const scopeMatches = draft.value.target === (item?.id ?? '');
  useSsooUnsavedChanges(draft.dirty, isSaving);
  useEffect(() => { onEditorStateChange?.({ dirty: draft.dirty, busy: isSaving }); }, [draft.dirty, isSaving, onEditorStateChange]);
  useEffect(() => () => { onEditorStateChange?.({ dirty: false, busy: false }); }, [onEditorStateChange]);
  const { requestExit, dialog: exitDialog } = useSsooEditorExit({
    scopeKey: `billing:${draft.value.target}`, dirty: draft.dirty, busy: isSaving,
    confirmation: { title: '청구실적 입력을 끝낼까요?', description: '저장하지 않은 청구실적 입력이 사라집니다.', confirmLabel: '입력 폐기 후 이동', cancelLabel: '계속 입력', destructive: true },
  });
  const backLink = backHref ? <Link className="text-sm text-muted-foreground hover:text-foreground" href={backHref} onClick={event => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    void requestExit(() => { draft.reset(); router.push(backHref); });
  }}>← 계약청구실적 목록으로 돌아가기</Link> : null;
  useEffect(() => { setSaveError(null); setSaveSuccess(null); }, [item?.id, variant, setSaveError, setSaveSuccess]);

  const planLines = [...(activeData?.planLines ?? item?.billingPlan ?? [])].sort((a, b) => a.billingYm.localeCompare(b.billingYm));
  const planRevenueTotal = planLines.reduce((sum, line) => sum + line.revenueAmount, 0);
  const planExternalCostTotal = planLines.reduce((sum, line) => sum + line.externalCostAmount, 0);
  const actualSummary = useMemo(() => {
    return lines.reduce((summary, line) => {
      const revenueAmount = parseMoneyInput(line.revenueAmount);
      const externalCostAmount = parseMoneyInput(line.externalCostAmount);
      return {
        revenueTotal: summary.revenueTotal + (revenueAmount ?? 0),
        externalCostTotal: summary.externalCostTotal + (externalCostAmount ?? 0),
        hasInvalidAmount: summary.hasInvalidAmount || revenueAmount === null || externalCostAmount === null,
      };
    }, { revenueTotal: 0, externalCostTotal: 0, hasInvalidAmount: false });
  }, [lines]);
  const revenueDelta = actualSummary.revenueTotal - planRevenueTotal;
  const externalCostDelta = actualSummary.externalCostTotal - planExternalCostTotal;
  const isReadOnly = workflowPending || !scopeMatches || !canWrite || !item?.confirmed || isSaving || isLoading || !activeData || Boolean(error);
  const canSave = Boolean(!isReadOnly && accessToken);
  currentSave.current = { owner, accessToken, canSave, onSaved };

  const updateLine = (id: string, patch: Partial<Omit<BillingActualDraftLine, 'id'>>) => {
    if (isReadOnly) return;
    setSaveSuccess(null);
    setLines((current) => current.map((line) => (line.id === id ? { ...line, ...patch } : line)));
  };

  const addLine = () => {
    if (isReadOnly) return;
    setSaveSuccess(null);
    setLines((current) => [...current, createBillingActualDraftLine()]);
  };

  const removeLine = (id: string) => {
    if (isReadOnly) return;
    setSaveSuccess(null);
    setLines((current) => {
      const next = current.filter((line) => line.id !== id);
      return next.length > 0 || variant === 'source' ? next : [createBillingActualDraftLine()];
    });
  };

  const saveActual = async () => {
    const context = currentSave.current;
    if (!billingMounted.current || context.owner !== owner || !context.canSave || pendingRef.current) return;
    const token = context.accessToken;
    if (!item || !token) {
      setSaveError('로그인 세션을 확인해 주세요.');
      return;
    }
    if (!item.confirmed) {
      setSaveError('확정된 계약에서만 청구실적을 저장할 수 있습니다.');
      return;
    }

    const nextLines: Array<{ billingYm: string; revenueAmount: number; externalCostAmount: number }> = [];
    const seen = new Set<string>();
    for (const line of lines) {
      const billingYm = line.billingYm.trim();
      const revenueAmount = parseMoneyInput(line.revenueAmount);
      const externalCostAmount = parseMoneyInput(line.externalCostAmount);
      if (revenueAmount === null || externalCostAmount === null) {
        setSaveError('금액은 0 이상의 숫자로 입력해 주세요.');
        return;
      }
      if (!billingYm && revenueAmount === 0 && externalCostAmount === 0) {
        continue;
      }
      if (!/^\d{4}\/(0[1-9]|1[0-2])$/.test(billingYm)) {
        setSaveError('청구 실적월은 YYYY/MM 형식으로 입력해 주세요.');
        return;
      }
      if (seen.has(billingYm)) {
        setSaveError(`청구 실적월이 중복되었습니다: ${billingYm}`);
        return;
      }
      seen.add(billingYm);
      nextLines.push({ billingYm, revenueAmount, externalCostAmount });
    }

    const operation: BillingOperation = { owner };
    pendingRef.current = operation;
    setPendingState(operation);
    const ownsCompletion = () => billingMounted.current && Boolean(currentSave.current.accessToken)
      && currentSave.current.owner === owner && pendingRef.current === operation;
    setSaveError(null);
    setSaveSuccess(null);
    let accepted: BmsContractBillingActualResponse | null = null;
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(item.id)}/billing-actual`, {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ lines: nextLines }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsContractBillingActualResponse> | BackendErrorResponse | null;
      if (!ownsCompletion()) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (payload.data.contractId !== item.id) {
        throw new Error('저장 응답의 청구 대상 계약을 확인할 수 없습니다. 현재 계약을 다시 조회해 주세요.');
      }
      draft.accept({ target: item.id, lines: variant === 'source' && payload.data.actualLines.length === 0 ? [] : toBillingActualDraftLines(payload.data) });
      setSaveSuccess('청구실적이 저장되었습니다.');
      accepted = payload.data;
    } catch (saveActualError) {
      if (ownsCompletion()) setSaveError(saveActualError instanceof Error ? saveActualError.message : '청구실적 저장에 실패했습니다.');
    } finally {
      if (ownsCompletion()) {
        pendingRef.current = null;
        setPendingState(previous => previous === operation ? null : previous);
      }
    }
    if (accepted && billingMounted.current && currentSave.current.accessToken && currentSave.current.owner === owner) {
      currentSave.current.onSaved(accepted);
    }
  };

  if (!item) {
    return <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">청구실적을 입력할 계약을 선택하세요.</div>;
  }

  if (variant === 'source') {
    return (
      <div data-source-billing-actual-ready={!isLoading && activeData ? 'true' : 'false'}>
        {backLink}
        {exitDialog}
        {!onFeedbackChange && error ? (
          <SsooErrorNotice className="mb-4" error={error} actions={[{ label: '청구실적 다시 조회', onClick: onRetry, disabled: isLoading }]} />
        ) : null}
        {!onFeedbackChange && saveError ? (
          <SsooErrorNotice className="mb-4 gap-2 px-4 py-3"><AlertCircle className="h-4 w-4" />{saveError}</SsooErrorNotice>
        ) : null}
        <SsooWorkspaceSummary label="현황 요약" items={[{ id: 'summary-1', label: "계획 매출액", value: formatBillingMetricAmount(planRevenueTotal), description: formatWon(planRevenueTotal) },
        { id: 'summary-2', label: "실적 매출액", value: <span className={billingAchievementTone(actualSummary.revenueTotal, planRevenueTotal)}>{formatBillingMetricAmount(actualSummary.revenueTotal)}</span>, description: `달성률 ${planRevenueTotal > 0 ? Math.round(actualSummary.revenueTotal / planRevenueTotal * 100) : 0}%` },
        { id: 'summary-3', label: "계획 외부원가", value: formatBillingMetricAmount(planExternalCostTotal), description: formatWon(planExternalCostTotal) },
        { id: 'summary-4', label: "실적 외부원가", value: <span className={billingAchievementTone(actualSummary.externalCostTotal, planExternalCostTotal)}>{formatBillingMetricAmount(actualSummary.externalCostTotal)}</span>, description: `달성률 ${planExternalCostTotal > 0 ? Math.round(actualSummary.externalCostTotal / planExternalCostTotal * 100) : 0}%` }]} />

        <section className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="rounded-xl border bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground"><label>청구계획</label></h2>
            <div className="mt-3 overflow-x-auto rounded-md border"><BillingPlanTable lines={planLines} /></div>
            <div className="mt-2 bg-muted/50 px-3 py-2 text-right text-sm text-muted-foreground">계획 합계&nbsp;&nbsp; {formatWon(planRevenueTotal)} &nbsp;/&nbsp; {formatWon(planExternalCostTotal)}</div>
          </div>
          <div className="rounded-xl border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground"><label>청구실적 + 행 추가</label></h2>
              <Button size="sm" type="button" onClick={addLine} disabled={isReadOnly}>+ 행 추가</Button>
            </div>
            {!item.confirmed ? <p className="mt-3 rounded-md bg-ssoo-warning-bg px-3 py-2 text-sm text-ssoo-warning">확정 계약에서만 청구실적을 저장할 수 있습니다.</p> : null}
            <div className="mt-3 overflow-x-auto rounded-md border">
              <Table density="compact" className="w-full min-w-[420px]">
                <TableHeader className="bg-muted/50 text-muted-foreground">
                  <TableRow><TableHead>청구월</TableHead><TableHead align="right" className="min-w-[128px]">매출액 (원)</TableHead><TableHead align="right" className="min-w-[128px]">외부원가 (원)</TableHead><TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? <TableRow><TableCell layout="empty" colSpan={4} className="text-center text-ssoo-info">청구실적을 불러오는 중입니다.</TableCell></TableRow> : null}
                  {!isLoading ? lines.map((line, index) => (
                    <TableRow key={line.id}>
                      <TableCell layout="control"><Input variant="gridCell" aria-label={`${index + 1}행 실적월 YYYY/MM`} value={line.billingYm} placeholder="YYYY/MM" disabled={isReadOnly} onChange={(event) => updateLine(line.id, { billingYm: formatBillingMonthInput(event.target.value) })} /></TableCell>
                      <TableCell layout="control"><Input variant="gridCell" aria-label={`${index + 1}행 매출 실적 원`} value={line.revenueAmount} placeholder="0" inputMode="numeric" className=" text-right" disabled={isReadOnly} onChange={(event) => updateLine(line.id, { revenueAmount: formatBillingMoneyInput(event.target.value) })} /></TableCell>
                      <TableCell layout="control"><Input variant="gridCell" aria-label={`${index + 1}행 외부원가 실적 원`} value={line.externalCostAmount} placeholder="0" inputMode="numeric" className=" text-right" disabled={isReadOnly} onChange={(event) => updateLine(line.id, { externalCostAmount: formatBillingMoneyInput(event.target.value) })} /></TableCell>
                      <TableCell layout="control"><Button variant="ghost" size="gridIcon" type="button" title="실적 행 삭제" disabled={isReadOnly} onClick={() => removeLine(line.id)}><Trash2 className="h-4 w-4" /></Button></TableCell>
                    </TableRow>
                  )) : null}
                  {!isLoading && lines.length === 0 ? (
                    <TableRow><TableCell layout="empty" colSpan={4} className="text-center text-muted-foreground">행 추가를 눌러 실적을 입력하세요.</TableCell></TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </div>
            <div className="mt-2 bg-muted/50 px-3 py-2 text-right text-sm text-muted-foreground">실적 합계&nbsp;&nbsp; {formatWon(actualSummary.revenueTotal)} &nbsp;/&nbsp; {formatWon(actualSummary.externalCostTotal)}</div>
          </div>
        </section>
        <div className="mt-4 flex justify-end">
          <Button type="button" onClick={() => void saveActual()} disabled={!canSave || actualSummary.hasInvalidAmount}>
            <Save className="mr-2 h-4 w-4" />{isSaving ? '저장 중' : '실적 저장'}
          </Button>
        </div>
        {!onFeedbackChange && saveSuccess ? (
          <div className="fixed bottom-6 right-6 z-50 rounded-lg bg-foreground px-4 py-3 text-sm text-background shadow-lg" role="status">{saveSuccess}</div>
        ) : null}
      </div>
    );
  }

  return (
    <div id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '청구실적 입력 본문' : undefined} className="rounded-md border bg-card">
      {exitDialog}
      <div className="border-b px-4 py-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-foreground">청구실적</h2>
            <p className="mt-1 text-sm text-muted-foreground">계획 대비 매출/외부원가 실적</p>
          </div>
          {item.confirmed ? (
            <span className="rounded bg-ssoo-success-bg px-2 py-1 text-xs font-medium text-ssoo-success">저장 가능</span>
          ) : (
            <span className="rounded bg-ssoo-warning-bg px-2 py-1 text-xs font-medium text-ssoo-warning">확정 전</span>
          )}
        </div>
      </div>

      {!onFeedbackChange && error ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {error}
          <Button type="button" variant="outline" disabled={isLoading} onClick={onRetry}>청구실적 다시 조회</Button>
        </SsooErrorNotice>
      ) : null}
      {!onFeedbackChange && saveError ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {saveError}
        </SsooErrorNotice>
      ) : null}
      {!onFeedbackChange && saveSuccess ? <p role="status" className="px-4 py-3 text-sm text-ssoo-success">{saveSuccess}</p> : null}
      {!item.confirmed ? (
        <div className="flex items-center gap-2 border-b bg-ssoo-warning-bg px-4 py-3 text-sm text-ssoo-warning">
          <LockKeyhole className="h-4 w-4" />
          확정 계약에서만 청구실적을 저장할 수 있습니다.
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-2 border-b p-3">
        <BillingActualMetric
          label="매출 실적"
          value={formatWon(actualSummary.revenueTotal)}
          sub={`${formatPercent(getBillingAchievementRate(actualSummary.revenueTotal, planRevenueTotal))} · ${formatSignedWon(revenueDelta)}`}
        />
        <BillingActualMetric
          label="외부원가 실적"
          value={formatWon(actualSummary.externalCostTotal)}
          sub={`${formatPercent(getBillingAchievementRate(actualSummary.externalCostTotal, planExternalCostTotal))} · ${formatSignedWon(externalCostDelta)}`}
        />
      </div>

      <div className="overflow-auto">
        <Table density="compact" className="w-full min-w-[420px]">
          <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
            <TableRow>
              <TableHead className="w-[92px] min-w-[92px]">실적월</TableHead>
              <TableHead align="right" className="min-w-[128px]">매출</TableHead>
              <TableHead align="right" className="min-w-[128px]">외부원가</TableHead>
              <TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {isLoading ? (
              <TableRow>
                <TableCell layout="empty" className="text-center text-ssoo-info" colSpan={4}>청구실적을 불러오는 중입니다.</TableCell>
              </TableRow>
            ) : null}
            {!isLoading ? lines.map((line, index) => (
              <TableRow key={line.id}>
                <TableCell layout="control">
                  <Input variant="gridCell"
                    aria-label={`${index + 1}행 실적월 YYYY/MM`} value={line.billingYm}
                    placeholder="2026/07"
                    disabled={isReadOnly}
                    onChange={(event) => updateLine(line.id, { billingYm: event.target.value })}
                  />
                </TableCell>
                <TableCell layout="control">
                  <Input variant="gridCell"
                    aria-label={`${index + 1}행 매출 실적 원`} value={line.revenueAmount}
                    inputMode="numeric"
                    className=" text-right"
                    disabled={isReadOnly}
                    onChange={(event) => updateLine(line.id, { revenueAmount: event.target.value })}
                  />
                </TableCell>
                <TableCell layout="control">
                  <Input variant="gridCell"
                    aria-label={`${index + 1}행 외부원가 실적 원`} value={line.externalCostAmount}
                    inputMode="numeric"
                    className=" text-right"
                    disabled={isReadOnly}
                    onChange={(event) => updateLine(line.id, { externalCostAmount: event.target.value })}
                  />
                </TableCell>
                <TableCell layout="control" className="text-right whitespace-nowrap">
                  <Button
                    variant="ghost"
                    size="gridIcon"
                    type="button"
                    title="실적 행 삭제"
                    disabled={isReadOnly}
                    onClick={() => removeLine(line.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            )) : null}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3">
        <div className="text-xs text-muted-foreground">
          계획 매출 {formatWon(planRevenueTotal)} · 계획 외부원가 {formatWon(planExternalCostTotal)}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" type="button" onClick={addLine} disabled={isReadOnly}>
            <Plus className="mr-2 h-4 w-4" />
            행 추가
          </Button>
          <Button size="sm" type="button" onClick={() => void saveActual()} disabled={!canSave || actualSummary.hasInvalidAmount}>
            <Save className="mr-2 h-4 w-4" />
            {isSaving ? '저장 중' : '실적 저장'}
          </Button>
        </div>
      </div>
    </div>
  );
}

function BillingActualMetric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md border bg-ssoo-content-bg px-3 py-2">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 truncate text-sm font-semibold text-foreground">{value}</div>
      <div className="mt-1 truncate text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

function BillingPlanTable({ lines }: { lines: BmsContractBillingPlanLine[] }) {
  return (
    <div className="overflow-auto">
      <Table density="compact" className="w-full">
        <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
          <TableRow>
            <TableHead>예정월</TableHead>
            <TableHead align="right" className="min-w-[128px]">매출</TableHead>
            <TableHead align="right" className="min-w-[128px]">외부원가</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell className="font-medium text-foreground">{line.billingYm}</TableCell>
              <TableCell className="text-right text-muted-foreground whitespace-nowrap">{formatWon(line.revenueAmount)}</TableCell>
              <TableCell className="text-right text-muted-foreground whitespace-nowrap">{formatWon(line.externalCostAmount)}</TableCell>
            </TableRow>
          ))}
          {lines.length === 0 ? (
            <TableRow>
              <TableCell layout="empty" className="text-center text-muted-foreground" colSpan={3}>청구계획 없음</TableCell>
            </TableRow>
          ) : null}
        </TableBody>
      </Table>
    </div>
  );
}
