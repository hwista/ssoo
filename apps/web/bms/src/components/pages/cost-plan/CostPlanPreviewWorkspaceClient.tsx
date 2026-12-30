'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooField } from '@ssoo/web-shell';

import { useSsooWorkspaceConfirm, useSsooEditorExit, useSsooEditorDraft, useSsooUnsavedChanges, SsooWorkspaceDisclosure, useSsooMobileViewport, SsooWorkspaceSection, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePage, SsooWorkspaceSummary, SsooGridText, SsooDataGrid, SsooErrorNotice, SsooSearchInput } from '@ssoo/web-shell';

import { useRouter } from 'next/navigation';

import { createSharedHttpError } from '@ssoo/web-auth';

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode, type SetStateAction } from 'react';
import { AlertCircle, CheckCircle2, FileCheck2, Plus, RefreshCw, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import type {
  BmsCostPlanAccountingPaymentExecutionResult,
  BmsCostPlanAccountingPaymentHandoffResult,
  BmsCostPlanAccountingPaymentPreview,
  BmsCostPlanAmsExternalMonthlyInputResult,
  BmsCostPlanAmsExternalMonthlyWorkflowResult,
  BmsCostPlanAmsReadiness,
  BmsCostPlanAmsSourceWorkspaceResult,
  BmsCostPlanAmsSourceWorkspace,
  BmsCostPlanAmsVendorWbsMappingResult,
  BmsCostPlanInternalMonthlyInputResult,
  BmsCostPlanInternalMonthlyWorkflowResult,
  BmsCostPlanInternalSourceGridResult,
  BmsCostPlanPreviewMonth,
  BmsCostPlanPreviewRegion,
  BmsCostPlanPreviewResponse,
  BmsCostPlanPreviewRow,
} from '@ssoo/types/bms';
import { Badge, Button, Checkbox, Input, NativeSelect, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

import { BusinessOrganizationFilter, BusinessOrganizationField, isBmsDivisionFormReady, useBmsDivisionQueryDefault, type BmsBusinessOrganizationOptionsSnapshot } from '@/components/common/BusinessOrganizationField';
import { useAuthStore } from '@/stores/auth.store';
import { useBmsCodeLabel } from '@/hooks/queries/useCommonCodes';
import { useBmsBusinessYearOptions } from '@/hooks/queries/useBusinessYears';
import { useBmsDomainAccess } from '@/hooks/queries/useDomainAccess';
import {
  applyInternalCostSourceGridPaste,
  sanitizeInternalCostSourceInput,
  sumInternalCostSourceValues,
  toInternalCostSourceGridDraft,
  toInternalCostSourceGridRequest,
  type InternalCostSourceGridDraftItem,
} from './internalCostSourceGrid';
import {
  applyAmsSourceGridPaste,
  sanitizeAmsSourceInput,
  reconcileAmsSourceDrafts,
  sumAmsSourceValues,
  toAmsSourceExternalCostRequest,
  toAmsSourceGridDrafts,
  type AmsSourceGridDraftRow,
} from './amsSourceGrid';
import type { CostPlanPreviewWorkspaceQuery } from './costPlanPreviewQuery';

const AMS_SOURCE_VENDORS_CHANGED = 'bms:ams-source-vendors-changed';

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

const regionLabels: Record<BmsCostPlanPreviewRegion, string> = {
  all: '전체',
  domestic: '국내',
  overseas: '해외',
  unspecified: '미선택',
};

const amsReadinessLabels: Record<BmsCostPlanAmsReadiness, string> = {
  ready: 'AMS 준비',
  blocked: 'AMS 차단',
  planned: '후속',
};

const amsMappingLabels: Record<BmsCostPlanPreviewRow['amsMappingStatus'], string> = {
  mapped: '매핑 완료',
  unmapped: '매핑 필요',
  'not-required': '대상 아님',
};

const internalInputStatusLabels: Record<BmsCostPlanPreviewRow['internalCostInputStatus'], string> = {
  candidate: '후보',
  draft: 'draft',
  confirmed: '확정',
};

const amsExternalInputStatusLabels: Record<BmsCostPlanPreviewRow['amsExternalCostInputStatus'], string> = {
  candidate: '후보',
  draft: 'draft',
  confirmed: '정산 확정',
};

const accountingPaymentSourceLabels: Record<BmsCostPlanAccountingPaymentPreview['lines'][number]['source'], string> = {
  'internal-cost': '내부원가',
  'ams-external-cost': 'AMS 외부원가',
};

function formatWon(value: number) {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

function formatEok(value: number) {
  return `${(Math.round(value / 1000000) / 100).toLocaleString('ko-KR')}억`;
}

function formatTableAmount(value: number) {
  if (Math.round(value) === 0) {
    return '-';
  }
  return (value / 100000000).toLocaleString('ko-KR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function buildApiHref(query: CostPlanPreviewWorkspaceQuery) {
  const params = new URLSearchParams();
  if (query.ownerOrganizationId) params.set('ownerOrganizationId', query.ownerOrganizationId);
  params.set('year', String(query.year));
  if (query.businessType) params.set('businessType', query.businessType);
  if (query.industryLine) params.set('industryLine', query.industryLine);
  if (query.region !== 'all') params.set('region', query.region);
  if (query.search) params.set('search', query.search);
  return `/api/bms/cost-plan/preview?${params.toString()}`;
}

/** Same route shape the filter submit produces, for binding the default division into an unscoped query. */
function buildWorkspaceHref(query: CostPlanPreviewWorkspaceQuery, ownerOrganizationId: string) {
  const params = new URLSearchParams(buildApiHref({ ...query, ownerOrganizationId }).split('?')[1]);
  if (query.sourceSurface) params.set('sourceSurface', query.sourceSurface);
  return `/cost-plan?${params.toString()}`;
}

function buildAccountingPaymentApiHref(query: CostPlanPreviewWorkspaceQuery) {
  const params = new URLSearchParams();
  if (query.ownerOrganizationId) params.set('ownerOrganizationId', query.ownerOrganizationId);
  params.set('year', String(query.year));
  if (query.businessType) params.set('businessType', query.businessType);
  if (query.industryLine) params.set('industryLine', query.industryLine);
  if (query.region !== 'all') params.set('region', query.region);
  if (query.search) params.set('search', query.search);
  return `/api/bms/cost-plan/accounting-payment-preview?${params.toString()}`;
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return '원가/AMS preview 조회 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || '원가/AMS preview 조회 중 오류가 발생했습니다.';
}

function getYearOptions(year: number) {
  const currentYear = new Date().getFullYear();
  return [...new Set([year, currentYear - 1, currentYear, currentYear + 1, currentYear + 2])]
    .sort((left, right) => left - right);
}

function emptyMonthlyAmounts() {
  return Array.from({ length: 12 }, () => 0);
}

function getRowPlanDefaults(row: BmsCostPlanPreviewRow | undefined) {
  if (!row) {
    return emptyMonthlyAmounts();
  }
  return row.months.map((month) => (
    row.internalCostInputMode === 'manual'
      ? month.internalCostPlanInputAmount
      : month.pipelineInternalCostAmount + month.contractInternalCostAmount
  ));
}

function getRowActualDefaults(row: BmsCostPlanPreviewRow | undefined) {
  if (!row) {
    return emptyMonthlyAmounts();
  }
  return row.months.map((month) => month.internalCostActualInputAmount);
}

function getAmsMappingRows(rows: BmsCostPlanPreviewRow[]) {
  return rows.filter((row) => (
    Boolean(row.wbsCode)
    && (
      row.amsMappingStatus !== 'not-required'
      || row.externalCostPlanCandidateAmount > 0
      || row.contractExternalActualAmount > 0
    )
  ));
}

function getAmsExternalInputRows(rows: BmsCostPlanPreviewRow[]) {
  return rows.filter((row) => Boolean(row.wbsCode && row.amsVendorName));
}

function getAmsExternalPlanDefaults(row: BmsCostPlanPreviewRow | undefined) {
  if (!row) {
    return emptyMonthlyAmounts();
  }
  return row.months.map((month) => (
    row.amsExternalCostInputMode === 'manual'
      ? month.amsExternalCostPlanInputAmount
      : month.externalCostPlanCandidateAmount
  ));
}

function getAmsExternalActualDefaults(row: BmsCostPlanPreviewRow | undefined) {
  if (!row) {
    return emptyMonthlyAmounts();
  }
  return row.months.map((month) => (
    row.amsExternalCostInputMode === 'manual'
      ? month.amsExternalCostActualInputAmount
      : month.contractExternalActualAmount
  ));
}

function sumAmounts(values: number[]) {
  return values.reduce((sum, value) => sum + (Number.isFinite(value) ? value : 0), 0);
}

export function CostPlanPreviewWorkspaceClient({
  data,
  query,
  active = true,
}: {
  data: BmsCostPlanPreviewResponse;
  query: CostPlanPreviewWorkspaceQuery;
  active?: boolean;
}) {
  const isMobileViewport = useSsooMobileViewport();
  const router = useRouter();
  const codeLabel = useBmsCodeLabel();
  const accessToken = useAuthStore((state) => state.accessToken);
  const userId = useAuthStore((state) => state.user?.userId);
  const holdUnscopedLoad = useBmsDivisionQueryDefault({
    active, ownerOrganizationId: query.ownerOrganizationId,
    bind: (divisionId) => router.replace(buildWorkspaceHref(query, divisionId), { scroll: false }),
  });
  const { access: domainAccess, error: domainAccessError, retry: retryDomainAccess, isLoading: domainAccessLoading } = useBmsDomainAccess(accessToken, query.ownerOrganizationId, active);
  const canWriteCostPlan = domainAccess?.features.canWriteCostPlan === true;
  const canConfirmCostPlan = domainAccess?.features.canConfirmCostPlan === true;
  const latestFeatureAccess = useRef({ accessToken, canWriteCostPlan, canConfirmCostPlan });
  latestFeatureAccess.current = { accessToken, canWriteCostPlan, canConfirmCostPlan };
  const [currentData, setCurrentData] = useState(data);
  const [sourceOrganizationOptions, setSourceOrganizationOptions] = useState<BmsBusinessOrganizationOptionsSnapshot | null>(null);
  const workspaceId = useId();
  const [workspaceLocation, setWorkspaceLocation] = useState('overview');
  const moveToWorkspaceLocation = (id: string) => {
    const target = document.getElementById(`${workspaceId}-${id}`);
    if (!target) return;
    const lane = target.closest<HTMLElement>('[data-ssoo-workspace-content-lane]');
    if (!lane) return;
    setWorkspaceLocation(id);
    target.focus({ preventScroll: true });
    if (id === 'overview') {
      lane.closest<HTMLElement>('[data-ssoo-page-frame]')?.scrollTo({ top: 0 });
      lane.scrollTo({ top: 0 });
      return;
    }
    lane.scrollTo({ top: lane.scrollTop + target.getBoundingClientRect().top - lane.getBoundingClientRect().top });
    const laneBounds = lane.getBoundingClientRect();
    const visibleTop = Math.max(0, laneBounds.top, lane.closest('main')?.getBoundingClientRect().top ?? 0);
    const visibleBottom = Math.min(window.innerHeight, laneBounds.bottom);
    const actionGroup = target.querySelector<HTMLElement>('[data-bms-cost-index-actions]');
    const availableHeight = Math.min(lane.clientHeight, window.innerHeight - Math.max(0, lane.closest('main')?.getBoundingClientRect().top ?? 0));
    const anchor = actionGroup && actionGroup.offsetHeight <= availableHeight
      ? actionGroup
      : target.offsetHeight <= lane.clientHeight ? target : target.querySelector<HTMLElement>('h2') ?? target;
    const bounds = anchor.getBoundingClientRect();
    if (bounds.top < visibleTop || Math.min(bounds.bottom, bounds.top + lane.clientHeight) > visibleBottom) {
      anchor.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  };

  const [filters, setFilters] = useState(query);
  const [isReloading, setIsReloading] = useState(data.rows.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadedPreviewHref, setLoadedPreviewHref] = useState<string | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<{
    authorizationKey: string;
    href: string;
    filters: BmsCostPlanPreviewResponse['summary']['activeFilters'];
  } | null>(null);
  const visiblePreviewSnapshot = accessToken && previewSnapshot?.authorizationKey === accessToken
    && previewSnapshot.filters === currentData.summary.activeFilters ? previewSnapshot : null;
  const [selectedInternalRowKey, setSelectedInternalRowKey] = useState(data.rows[0]?.key ?? '');
  const [rawIsSavingInternalCost, setIsSavingInternalCost] = useState(false);
  const [rawIsSavingInternalWorkflow, setIsSavingInternalWorkflow] = useState(false);
  const [rawSaveNotice, setSaveNotice] = useState<string | null>(null);
  const [rawSaveError, setSaveError] = useState<string | null>(null);
  const internalSourceEditor = useSsooEditorDraft({
    year: currentData.summary.year,
    organizationId: currentData.summary.activeFilters.ownerOrganizationId ?? '',
    rows: toInternalCostSourceGridDraft(currentData.internalCostSourceGrid),
  });
  const internalSourceDrafts = internalSourceEditor.value.rows;
  const setInternalSourceField = internalSourceEditor.setField;
  const setInternalSourceDrafts = useCallback((next: SetStateAction<InternalCostSourceGridDraftItem[]>) => setInternalSourceField('rows', next), [setInternalSourceField]);
  const [rawIsSavingInternalSource, setIsSavingInternalSource] = useState(false);
  const [rawInternalSourceNotice, setInternalSourceNotice] = useState<string | null>(null);
  const [rawInternalSourceError, setInternalSourceError] = useState<string | null>(null);
  const [selectedAmsRowKey, setSelectedAmsRowKey] = useState(() => getAmsMappingRows(data.rows)[0]?.key ?? '');
  const [rawIsSavingAmsMapping, setIsSavingAmsMapping] = useState(false);
  const [rawAmsSaveNotice, setAmsSaveNotice] = useState<string | null>(null);
  const [rawAmsSaveError, setAmsSaveError] = useState<string | null>(null);
  const amsSourceEditor = useSsooEditorDraft({
    year: currentData.summary.year,
    organizationId: currentData.summary.activeFilters.ownerOrganizationId ?? '',
    rows: toAmsSourceGridDrafts(currentData.amsSourceWorkspace),
  });
  const amsVendorEditor = useSsooEditorDraft({
    year: currentData.summary.year,
    organizationId: currentData.summary.activeFilters.ownerOrganizationId ?? '',
    name: '',
  });
  const amsSourceDrafts = amsSourceEditor.value.rows;
  const amsSourceVendorName = amsVendorEditor.value.name;
  const amsSourceOrphanRows = amsSourceDrafts.filter(draft => !currentData.amsSourceWorkspace.externalCostRows.some(row => row.vendorId === draft.vendorId && row.wbsCode === draft.wbsCode));
  const latestAmsOrphans = useRef(amsSourceOrphanRows);
  latestAmsOrphans.current = amsSourceOrphanRows;
  const setAmsSourceField = amsSourceEditor.setField;
  const setAmsVendorField = amsVendorEditor.setField;
  const setAmsSourceDrafts = useCallback((next: SetStateAction<AmsSourceGridDraftRow[]>) => setAmsSourceField('rows', next), [setAmsSourceField]);
  const setAmsSourceVendorName = useCallback((name: string) => setAmsVendorField('name', name), [setAmsVendorField]);
  const [rawIsSavingAmsSource, setIsSavingAmsSource] = useState(false);
  const [rawAmsSourceNotice, setAmsSourceNotice] = useState<string | null>(null);
  const [rawAmsSourceError, setAmsSourceError] = useState<string | null>(null);
  const [selectedAmsExternalRowKey, setSelectedAmsExternalRowKey] = useState(() => getAmsExternalInputRows(data.rows)[0]?.key ?? '');
  const [rawIsSavingAmsExternalCost, setIsSavingAmsExternalCost] = useState(false);
  const [rawIsSavingAmsExternalWorkflow, setIsSavingAmsExternalWorkflow] = useState(false);
  const [rawAmsExternalSaveNotice, setAmsExternalSaveNotice] = useState<string | null>(null);
  const [rawAmsExternalSaveError, setAmsExternalSaveError] = useState<string | null>(null);
  const [accountingPaymentPreview, setAccountingPaymentPreview] = useState<BmsCostPlanAccountingPaymentPreview | null>(null);
  const [isLoadingAccountingPayment, setIsLoadingAccountingPayment] = useState(data.rows.length === 0);
  const [isSavingAccountingPayment, setIsSavingAccountingPayment] = useState(false);
  const [isRecordingAccountingPaymentEvidence, setIsRecordingAccountingPaymentEvidence] = useState(false);
  const [accountingPaymentSnapshot, setAccountingPaymentSnapshot] = useState<{
    kind: 'get' | 'mutation';
    userId: typeof userId;
    authorizationKey: string;
    href: string;
    query: CostPlanPreviewWorkspaceQuery;
    preview: BmsCostPlanAccountingPaymentPreview;
  } | null>(null);
  const [accountingPaymentNotice, setAccountingPaymentNotice] = useState<ReactNode>(null);
  const [accountingMutationError, setAccountingMutationError] = useState<string | null>(null);
  const [accountingPaymentError, setAccountingPaymentError] = useState<string | null>(null);
  const amsMappingRows = useMemo(() => getAmsMappingRows(currentData.rows), [currentData.rows]);
  const amsExternalRows = useMemo(() => getAmsExternalInputRows(currentData.rows), [currentData.rows]);
  const selectedInternalRow = useMemo(
    () => currentData.rows.find((row) => row.key === selectedInternalRowKey) ?? currentData.rows[0],
    [currentData.rows, selectedInternalRowKey],
  );
  const selectedAmsRow = useMemo(
    () => amsMappingRows.find((row) => row.key === selectedAmsRowKey) ?? amsMappingRows[0],
    [amsMappingRows, selectedAmsRowKey],
  );
  const selectedAmsExternalRow = useMemo(
    () => amsExternalRows.find((row) => row.key === selectedAmsExternalRowKey) ?? amsExternalRows[0],
    [amsExternalRows, selectedAmsExternalRowKey],
  );
  const detailScope = (key: string | undefined) => JSON.stringify([currentData.summary.activeFilters.ownerOrganizationId ?? '', currentData.summary.year, key ?? '']);
  const internalDetailEditor = useSsooEditorDraft({
    scope: detailScope(selectedInternalRow?.key),
    plan: getRowPlanDefaults(selectedInternalRow), actual: getRowActualDefaults(selectedInternalRow),
  });
  const amsMappingEditor = useSsooEditorDraft({
    scope: detailScope(selectedAmsRow?.key),
    vendorName: selectedAmsRow?.amsVendorName ?? '', contractNo: selectedAmsRow?.amsVendorContractNo ?? '',
  });
  const amsDetailEditor = useSsooEditorDraft({
    scope: detailScope(selectedAmsExternalRow?.key),
    plan: getAmsExternalPlanDefaults(selectedAmsExternalRow), actual: getAmsExternalActualDefaults(selectedAmsExternalRow),
  });
  const internalDetailMatches = internalDetailEditor.value.scope === detailScope(selectedInternalRow?.key);
  const amsMappingMatches = amsMappingEditor.value.scope === detailScope(selectedAmsRow?.key);
  const amsDetailMatches = amsDetailEditor.value.scope === detailScope(selectedAmsExternalRow?.key);
  const monthlyPlanAmounts = internalDetailEditor.value.plan;
  const monthlyActualAmounts = internalDetailEditor.value.actual;
  const setInternalDetailField = internalDetailEditor.setField;
  const setMonthlyPlanAmounts = useCallback((next: SetStateAction<number[]>) => setInternalDetailField('plan', next), [setInternalDetailField]);
  const setMonthlyActualAmounts = useCallback((next: SetStateAction<number[]>) => setInternalDetailField('actual', next), [setInternalDetailField]);
  const amsVendorName = amsMappingEditor.value.vendorName;
  const amsVendorContractNo = amsMappingEditor.value.contractNo;
  const setAmsVendorName = (name: string) => amsMappingEditor.setField('vendorName', name);
  const setAmsVendorContractNo = (value: string) => amsMappingEditor.setField('contractNo', value);
  const amsExternalMonthlyPlanAmounts = amsDetailEditor.value.plan;
  const amsExternalMonthlyActualAmounts = amsDetailEditor.value.actual;
  const setAmsDetailField = amsDetailEditor.setField;
  const setAmsExternalMonthlyPlanAmounts = useCallback((next: SetStateAction<number[]>) => setAmsDetailField('plan', next), [setAmsDetailField]);
  const setAmsExternalMonthlyActualAmounts = useCallback((next: SetStateAction<number[]>) => setAmsDetailField('actual', next), [setAmsDetailField]);
  const detailPending = useRef(false);
  const apiHref = useMemo(() => buildApiHref(query), [query]);
  const previewRequestId = useRef(0);
  const previewOwner = useMemo(() => ({ userId, apiHref }), [userId, apiHref]);
  const previewMounted = useRef(false);
  const latestPreviewQuery = useRef({ accessToken, apiHref, active, owner: previewOwner });
  latestPreviewQuery.current = { accessToken, apiHref, active, owner: previewOwner };
  useEffect(() => {
    previewMounted.current = true;
    return () => { previewMounted.current = false; };
  }, []);
  // One cost operation owns accepted values, feedback and pending state in this pane.
  // A normal token refresh or inactive pane keeps that owner; a user/query change does not.
  const costOperation = useRef(0);
  const hasCostAuthentication = Boolean(accessToken);
  const costOwner = useMemo(() => ({ previewOwner, authenticated: hasCostAuthentication }), [previewOwner, hasCostAuthentication]);
  const latestCostOwner = useRef(costOwner);
  latestCostOwner.current = costOwner;
  const costFeedbackOwner = useRef(costOwner);
  const currentCostFeedback = costFeedbackOwner.current === costOwner && hasCostAuthentication;
  const isSavingInternalCost = currentCostFeedback ? rawIsSavingInternalCost : false;
  const isSavingInternalWorkflow = currentCostFeedback ? rawIsSavingInternalWorkflow : false;
  const isSavingInternalSource = currentCostFeedback ? rawIsSavingInternalSource : false;
  const isSavingAmsMapping = currentCostFeedback ? rawIsSavingAmsMapping : false;
  const isSavingAmsSource = currentCostFeedback ? rawIsSavingAmsSource : false;
  const isSavingAmsExternalCost = currentCostFeedback ? rawIsSavingAmsExternalCost : false;
  const isSavingAmsExternalWorkflow = currentCostFeedback ? rawIsSavingAmsExternalWorkflow : false;
  const saveNotice = currentCostFeedback ? rawSaveNotice : null;
  const saveError = currentCostFeedback ? rawSaveError : null;
  const internalSourceNotice = currentCostFeedback ? rawInternalSourceNotice : null;
  const internalSourceError = currentCostFeedback ? rawInternalSourceError : null;
  const amsSaveNotice = currentCostFeedback ? rawAmsSaveNotice : null;
  const amsSaveError = currentCostFeedback ? rawAmsSaveError : null;
  const amsSourceNotice = currentCostFeedback ? rawAmsSourceNotice : null;
  const amsSourceError = currentCostFeedback ? rawAmsSourceError : null;
  const amsExternalSaveNotice = currentCostFeedback ? rawAmsExternalSaveNotice : null;
  const amsExternalSaveError = currentCostFeedback ? rawAmsExternalSaveError : null;
  useEffect(() => {
    costOperation.current += 1;
    detailPending.current = false;
    costFeedbackOwner.current = costOwner;
    setIsSavingInternalCost(false);
    setIsSavingInternalWorkflow(false);
    setIsSavingInternalSource(false);
    setIsSavingAmsMapping(false);
    setIsSavingAmsSource(false);
    setIsSavingAmsExternalCost(false);
    setIsSavingAmsExternalWorkflow(false);
    setSaveNotice(null);
    setSaveError(null);
    setInternalSourceNotice(null);
    setInternalSourceError(null);
    setAmsSaveNotice(null);
    setAmsSaveError(null);
    setAmsSourceNotice(null);
    setAmsSourceError(null);
    setAmsExternalSaveNotice(null);
    setAmsExternalSaveError(null);
  }, [costOwner]);
  const workspaceReady = !domainAccessError && !isReloading && !loadError && loadedPreviewHref === apiHref;
  const canEditSourceWorkspace = canWriteCostPlan && workspaceReady;
  const internalSourceScopeMatches = internalSourceEditor.value.year === currentData.summary.year
    && internalSourceEditor.value.organizationId === (currentData.summary.activeFilters.ownerOrganizationId ?? '');
  const mutationBusy = isSavingInternalSource || isSavingInternalCost || isSavingInternalWorkflow
    || isSavingAmsMapping || isSavingAmsSource || isSavingAmsExternalCost || isSavingAmsExternalWorkflow
    || isSavingAccountingPayment || isRecordingAccountingPaymentEvidence;
  const amsSourceScopeMatches = amsSourceEditor.value.year === currentData.summary.year
    && amsSourceEditor.value.organizationId === (currentData.summary.activeFilters.ownerOrganizationId ?? '');
  const amsVendorScopeMatches = amsVendorEditor.value.year === currentData.summary.year
    && amsVendorEditor.value.organizationId === (currentData.summary.activeFilters.ownerOrganizationId ?? '');
  const sourceDirty = internalSourceEditor.dirty || amsSourceEditor.dirty || amsVendorEditor.dirty
    || internalDetailEditor.dirty || amsMappingEditor.dirty || amsDetailEditor.dirty;
  useSsooUnsavedChanges(sourceDirty, mutationBusy);
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: `cost:${query.ownerOrganizationId ?? ''}:${query.year}:${query.sourceSurface}`,
    dirty: sourceDirty, busy: mutationBusy,
    confirmation: { title: '원가 입력을 취소할까요?', description: '조회 범위를 바꾸면 저장하지 않은 원가 입력이 사라집니다.', confirmLabel: '입력 폐기 후 조회', cancelLabel: '계속 입력', destructive: true },
  });
  const internalDetailExit = useSsooEditorExit({ scopeKey: internalDetailEditor.value.scope, dirty: internalDetailEditor.dirty, busy: mutationBusy,
    confirmation: { title: '내부원가 입력 대상을 바꿀까요?', description: '저장하지 않은 이 대상의 월별 입력이 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true } });
  const amsMappingExit = useSsooEditorExit({ scopeKey: amsMappingEditor.value.scope, dirty: amsMappingEditor.dirty, busy: mutationBusy,
    confirmation: { title: '업체 연결 대상을 바꿀까요?', description: '저장하지 않은 이 대상의 업체 입력이 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true } });
  const amsDetailExit = useSsooEditorExit({ scopeKey: amsDetailEditor.value.scope, dirty: amsDetailEditor.dirty, busy: mutationBusy,
    confirmation: { title: 'AMS 원가 입력 대상을 바꿀까요?', description: '저장하지 않은 이 대상의 월별 입력이 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true } });
  const accountingPaymentApiHref = useMemo(() => buildAccountingPaymentApiHref(query), [query]);
  const accountingRequestId = useRef(0);
  const latestAccountingQuery = useRef({ accessToken, apiHref: accountingPaymentApiHref, active, query, userId });
  latestAccountingQuery.current = { accessToken, apiHref: accountingPaymentApiHref, active, query, userId };
  const accountingOperation = useRef(0);
  const accountingPending = useRef(false);
  const accountingFeedbackOwner = useRef(previewOwner);
  useEffect(() => {
    accountingOperation.current += 1;
    accountingPending.current = false;
    accountingFeedbackOwner.current = previewOwner;
    setIsSavingAccountingPayment(false);
    setIsRecordingAccountingPaymentEvidence(false);
    setAccountingPaymentNotice(null);
    setAccountingMutationError(null);
  }, [previewOwner]);
  const visibleAccountingPreview = accessToken && userId && accountingPaymentSnapshot?.userId === userId
    && accountingPaymentSnapshot.preview === accountingPaymentPreview ? accountingPaymentPreview : null;
  const accountingReadVerified = Boolean(visibleAccountingPreview && accountingPaymentSnapshot?.kind === 'get' && !isLoadingAccountingPayment && !accountingPaymentError
    && accountingPaymentSnapshot?.authorizationKey === accessToken && accountingPaymentSnapshot.href === accountingPaymentApiHref);
  const accountingMainVerified = Boolean(!isReloading && !loadError && loadedPreviewHref === apiHref && visiblePreviewSnapshot?.href === apiHref);
  const accountingAdmission = {
    canRecord: Boolean(active && accessToken && userId && accountingMainVerified && accountingReadVerified
      && !domainAccessLoading && canConfirmCostPlan && !mutationBusy && visibleAccountingPreview?.readiness === 'ready'),
    canExecute: Boolean(active && accessToken && userId && accountingMainVerified && accountingReadVerified
      && !domainAccessLoading && canConfirmCostPlan && !mutationBusy && visibleAccountingPreview?.latestHandoff),
    handoffId: visibleAccountingPreview?.latestHandoff?.id,
    owner: previewOwner,
  };
  const latestAccountingAdmission = useRef(accountingAdmission);
  latestAccountingAdmission.current = accountingAdmission;
  const businessYears = useBmsBusinessYearOptions(query.year, getYearOptions(query.year));
  const yearOptions = businessYears.years;
  const businessTypeOptions = [...new Set([...currentData.summary.businessTypeOptions, filters.businessType].filter(Boolean))];
  const industryLineOptions = [...new Set([...currentData.summary.industryLineOptions, filters.industryLine].filter(Boolean))];

  useEffect(() => {
    setFilters({
      ownerOrganizationId: query.ownerOrganizationId,
      year: query.year,
      businessType: query.businessType,
      industryLine: query.industryLine,
      region: query.region,
      search: query.search,
      sourceSurface: query.sourceSurface,
    });
  }, [query.ownerOrganizationId, query.year, query.businessType, query.industryLine, query.region, query.search, query.sourceSurface]);
  const planInputTotal = useMemo(() => sumAmounts(monthlyPlanAmounts), [monthlyPlanAmounts]);
  const actualInputTotal = useMemo(() => sumAmounts(monthlyActualAmounts), [monthlyActualAmounts]);
  const amsExternalPlanInputTotal = useMemo(() => sumAmounts(amsExternalMonthlyPlanAmounts), [amsExternalMonthlyPlanAmounts]);
  const amsExternalActualInputTotal = useMemo(() => sumAmounts(amsExternalMonthlyActualAmounts), [amsExternalMonthlyActualAmounts]);

  useEffect(() => {
    setCurrentData(data);
    setPreviewSnapshot(null);
    if (data.rows.length > 0) {
      setIsReloading(false);
    }
  }, [data]);

  useEffect(() => {
    if (currentData.rows.length === 0) {
      setSelectedInternalRowKey('');
      return;
    }
    if (!currentData.rows.some((row) => row.key === selectedInternalRowKey)) {
      setSelectedInternalRowKey(currentData.rows[0].key);
    }
  }, [currentData.rows, selectedInternalRowKey]);

  useEffect(() => {
    if (amsMappingRows.length === 0) {
      setSelectedAmsRowKey('');
      return;
    }
    if (!amsMappingRows.some((row) => row.key === selectedAmsRowKey)) {
      setSelectedAmsRowKey(amsMappingRows[0].key);
    }
  }, [amsMappingRows, selectedAmsRowKey]);

  useEffect(() => {
    if (amsExternalRows.length === 0) {
      setSelectedAmsExternalRowKey('');
      return;
    }
    if (!amsExternalRows.some((row) => row.key === selectedAmsExternalRowKey)) {
      setSelectedAmsExternalRowKey(amsExternalRows[0].key);
    }
  }, [amsExternalRows, selectedAmsExternalRowKey]);

  const loadPreview = useCallback(async (signal?: AbortSignal) => {
    const context = latestPreviewQuery.current;
    if (!previewMounted.current || !accessToken || !active || signal?.aborted || !context.active
      || context.accessToken !== accessToken || context.apiHref !== apiHref) {
      return null;
    }
    const requestId = ++previewRequestId.current;
    const ownsResponse = () => previewMounted.current && !signal?.aborted && previewRequestId.current === requestId
      && latestPreviewQuery.current.active
      && latestPreviewQuery.current.accessToken === accessToken
      && latestPreviewQuery.current.apiHref === apiHref;

    setIsReloading(true);
    setLoadedPreviewHref(null);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanPreviewResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!ownsResponse()) return null;
      setCurrentData(payload.data);
      setLoadedPreviewHref(apiHref);
      if (latestFeatureAccess.current.accessToken === accessToken) {
        setPreviewSnapshot({ authorizationKey: accessToken, href: apiHref, filters: payload.data.summary.activeFilters });
      }
      return payload.data;
    } catch (error) {
      if (!ownsResponse()) {
        return null;
      }
      setLoadError(error instanceof Error ? error.message : '원가/AMS preview 조회에 실패했습니다.');
      return null;
    } finally {
      if (ownsResponse()) {
        setIsReloading(false);
      }
    }
  }, [accessToken, active, apiHref]);

  const reloadPreview = useRef(loadPreview);
  reloadPreview.current = loadPreview;
  const reloadOwnedPreview = useCallback(async () => {
    if (!previewMounted.current || !latestPreviewQuery.current.accessToken
      || !previewOwner.userId || latestPreviewQuery.current.owner !== previewOwner) return null;
    return reloadPreview.current();
  }, [previewOwner]);

  const loadAccountingPaymentPreview = useCallback(async (signal?: AbortSignal) => {
    const context = latestAccountingQuery.current;
    if (!previewMounted.current || !accessToken || !active || signal?.aborted || !context.active
      || context.accessToken !== accessToken || context.apiHref !== accountingPaymentApiHref) return null;
    const requestId = ++accountingRequestId.current;
    const ownsResponse = () => previewMounted.current && !signal?.aborted && accountingRequestId.current === requestId
      && latestAccountingQuery.current.active
      && latestAccountingQuery.current.accessToken === accessToken
      && latestAccountingQuery.current.apiHref === accountingPaymentApiHref;

    setIsLoadingAccountingPayment(true);
    setAccountingPaymentError(null);
    try {
      const response = await fetch(accountingPaymentApiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanAccountingPaymentPreview> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!ownsResponse()) return null;
      setAccountingPaymentPreview(payload.data);
      setAccountingPaymentSnapshot({ kind: 'get', userId: context.userId, authorizationKey: accessToken, href: accountingPaymentApiHref, query: context.query, preview: payload.data });
      return payload.data;
    } catch (error) {
      if (!ownsResponse()) {
        return null;
      }
      setAccountingPaymentError(error instanceof Error ? error.message : '회계·지급 handoff preview 조회에 실패했습니다.');
      return null;
    } finally {
      if (ownsResponse()) {
        setIsLoadingAccountingPayment(false);
      }
    }
  }, [accessToken, accountingPaymentApiHref, active]);

  const reloadAccountingPaymentPreview = useRef(loadAccountingPaymentPreview);
  reloadAccountingPaymentPreview.current = loadAccountingPaymentPreview;
  const reloadOwnedAccountingPreview = useCallback(async () => {
    if (!previewMounted.current || !latestPreviewQuery.current.accessToken
      || !previewOwner.userId || latestPreviewQuery.current.owner !== previewOwner) return null;
    return reloadAccountingPaymentPreview.current();
  }, [previewOwner]);

  const latestCostBusy = useRef(mutationBusy);
  latestCostBusy.current = mutationBusy;
  const beginCostOperation = useCallback(() => {
    const context = latestPreviewQuery.current;
    if (!previewMounted.current || !context.accessToken || !context.active || !previewOwner.userId
      || context.owner !== previewOwner || latestCostOwner.current !== costOwner || costFeedbackOwner.current !== costOwner
      || latestCostBusy.current || detailPending.current || accountingPending.current) return null;
    const operation = ++costOperation.current;
    detailPending.current = true;
    const ownsCompletion = () => previewMounted.current && Boolean(latestPreviewQuery.current.accessToken)
      && latestPreviewQuery.current.owner === previewOwner && latestCostOwner.current === costOwner && costOperation.current === operation;
    return { ownsCompletion, finish: () => { if (ownsCompletion()) detailPending.current = false; } };
  }, [previewOwner, costOwner]);

  const updateMonthlyPlanAmount = useCallback((index: number, value: string) => {
    const amount = Math.max(0, Math.round(Number(value) || 0));
    setMonthlyPlanAmounts((current) => current.map((item, itemIndex) => itemIndex === index ? amount : item));
  }, [setMonthlyPlanAmounts]);

  const updateMonthlyActualAmount = useCallback((index: number, value: string) => {
    const amount = Math.max(0, Math.round(Number(value) || 0));
    setMonthlyActualAmounts((current) => current.map((item, itemIndex) => itemIndex === index ? amount : item));
  }, [setMonthlyActualAmounts]);

  const updateAmsExternalMonthlyPlanAmount = useCallback((index: number, value: string) => {
    const amount = Math.max(0, Math.round(Number(value) || 0));
    setAmsExternalMonthlyPlanAmounts((current) => current.map((item, itemIndex) => itemIndex === index ? amount : item));
  }, [setAmsExternalMonthlyPlanAmounts]);

  const updateAmsExternalMonthlyActualAmount = useCallback((index: number, value: string) => {
    const amount = Math.max(0, Math.round(Number(value) || 0));
    setAmsExternalMonthlyActualAmounts((current) => current.map((item, itemIndex) => itemIndex === index ? amount : item));
  }, [setAmsExternalMonthlyActualAmounts]);

  const updateInternalSourceAmount = useCallback((itemIndex: number, type: 'plan' | 'actual', monthIndex: number, value: string) => {
    const normalized = sanitizeInternalCostSourceInput(value);
    setInternalSourceDrafts((current) => current.map((item, index) => {
      if (index !== itemIndex) return item;
      const key = type === 'plan' ? 'planValues' : 'actualValues';
      return { ...item, [key]: item[key].map((amount, amountIndex) => amountIndex === monthIndex ? normalized : amount) };
    }));
  }, [setInternalSourceDrafts]);

  const pasteInternalSourceAmounts = useCallback((itemIndex: number, type: 'plan' | 'actual', monthIndex: number, clipboardText: string) => {
    setInternalSourceDrafts((current) => {
      const applied = applyInternalCostSourceGridPaste(current, itemIndex, type, monthIndex, clipboardText);
      if (applied.invalidCellCount > 0) {
        setInternalSourceNotice(null);
        setInternalSourceError('붙여넣을 수 없는 값입니다.');
        return current;
      }
      setInternalSourceNotice(`${applied.pastedCellCount}개 셀이 붙여넣기 되었습니다.`);
      setInternalSourceError(null);
      return applied.drafts;
    });
  }, [setInternalSourceDrafts]);

  const saveInternalSourceGrid = useCallback(async () => {
    if (!accessToken || !canEditSourceWorkspace || !internalSourceScopeMatches || isSavingInternalSource) return;
    const operation = beginCostOperation();
    if (!operation) return;
    setIsSavingInternalSource(true);
    setInternalSourceNotice(null);
    setInternalSourceError(null);
    try {
      const response = await fetch('/api/bms/cost-plan/internal-cost/source-grid', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ ...toInternalCostSourceGridRequest(currentData.summary.year, internalSourceDrafts), ownerOrganizationId: currentData.summary.activeFilters.ownerOrganizationId || undefined }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanInternalSourceGridResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      setCurrentData((current) => ({ ...current, internalCostSourceGrid: payload.data.grid }));
      internalSourceEditor.accept({ ...internalSourceEditor.value, rows: toInternalCostSourceGridDraft(payload.data.grid) });
      setInternalSourceNotice(`${payload.data.grid.targetYear}년 내부원가가 저장되었습니다.`);
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setInternalSourceError(error instanceof Error ? error.message : '원본 호환 내부원가 저장에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        setIsSavingInternalSource(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, currentData.summary.activeFilters.ownerOrganizationId, accessToken, canEditSourceWorkspace, internalSourceScopeMatches, internalSourceEditor, isSavingInternalSource, currentData.summary.year, internalSourceDrafts]);

  const applyAmsSourceWorkspaceResult = useCallback((result: BmsCostPlanAmsSourceWorkspaceResult, preserveDrafts = false) => {
    setCurrentData((current) => ({ ...current, amsSourceWorkspace: result.workspace }));
    const serverRows = toAmsSourceGridDrafts(result.workspace);
    const preserved = preserveDrafts ? reconcileAmsSourceDrafts(amsSourceDrafts, currentData.amsSourceWorkspace, result.workspace) : serverRows;
    amsSourceEditor.accept({ ...amsSourceEditor.value, rows: serverRows });
    if (preserveDrafts) setAmsSourceDrafts(preserved);
  }, [amsSourceDrafts, amsSourceEditor, currentData.amsSourceWorkspace, setAmsSourceDrafts]);

  useEffect(() => {
    const receive = (event: Event) => {
      const { organizationId, result } = (event as CustomEvent<{
        organizationId: string; result: BmsCostPlanAmsSourceWorkspaceResult;
      }>).detail;
      if (loadedPreviewHref !== apiHref || result.workspace.targetYear !== currentData.summary.year
        || organizationId !== currentData.summary.activeFilters.ownerOrganizationId) return;
      applyAmsSourceWorkspaceResult(result, true);
    };
    window.addEventListener(AMS_SOURCE_VENDORS_CHANGED, receive);
    return () => window.removeEventListener(AMS_SOURCE_VENDORS_CHANGED, receive);
  }, [apiHref, loadedPreviewHref, currentData.summary.year, currentData.summary.activeFilters.ownerOrganizationId, applyAmsSourceWorkspaceResult]);

  const runAmsSourceRequest = useCallback(async (href: string, init: RequestInit, ownsCompletion: () => boolean, vendorChange = false) => {
    if (!accessToken) throw new Error('로그인이 필요합니다.');
    const response = await fetch(href, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...init.headers,
      },
    });
    const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanAmsSourceWorkspaceResult> | BackendErrorResponse | null;
    if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
    if (!ownsCompletion()) return null;
    applyAmsSourceWorkspaceResult(payload.data, vendorChange);
    if (vendorChange) window.dispatchEvent(new CustomEvent(AMS_SOURCE_VENDORS_CHANGED, {
      detail: { organizationId: currentData.summary.activeFilters.ownerOrganizationId, result: payload.data },
    }));
    return payload.data;
  }, [accessToken, applyAmsSourceWorkspaceResult, currentData.summary.activeFilters.ownerOrganizationId]);

  const createAmsSourceVendor = useCallback(async () => {
    if (!accessToken || !canEditSourceWorkspace || !amsSourceScopeMatches || !amsVendorScopeMatches || isSavingAmsSource) return;
    setAmsSourceNotice(null);
    const vendorName = amsSourceVendorName.trim();
    if (!vendorName) {
      setAmsSourceError('공급업체명을 입력해 주세요.');
      return;
    }
    const operation = beginCostOperation();
    if (!operation) return;
    setIsSavingAmsSource(true);
    setAmsSourceNotice(null);
    setAmsSourceError(null);
    try {
      await runAmsSourceRequest('/api/bms/cost-plan/ams/source/vendors', {
        method: 'POST',
        body: JSON.stringify({ ownerOrganizationId: currentData.summary.activeFilters.ownerOrganizationId || undefined, targetYear: currentData.summary.year, vendorName }),
      }, operation.ownsCompletion, true);
      if (!operation.ownsCompletion()) return;
      amsVendorEditor.accept({ ...amsVendorEditor.value, name: '' });
      setAmsSourceNotice('공급업체가 추가되었습니다.');
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setAmsSourceError(error instanceof Error ? error.message : '공급업체 추가에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        setIsSavingAmsSource(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, accessToken, canEditSourceWorkspace, amsSourceScopeMatches, amsVendorScopeMatches, amsVendorEditor, isSavingAmsSource, currentData.summary.activeFilters.ownerOrganizationId, amsSourceVendorName, currentData.summary.year, runAmsSourceRequest]);

  const { confirm: confirmAmsVendorDelete, dialog: amsVendorDeleteConfirmation } = useSsooWorkspaceConfirm();
  const amsDeleteOwner = useMemo(() => ({ costOwner, active }), [costOwner, active]);
  const amsDeleteAdmission = useRef({ owner: amsDeleteOwner, allowed: false, year: currentData.summary.year, vendors: currentData.amsSourceWorkspace.vendors, request: runAmsSourceRequest });
  amsDeleteAdmission.current = { owner: amsDeleteOwner, allowed: Boolean(accessToken && canEditSourceWorkspace && amsSourceScopeMatches && amsVendorScopeMatches && !mutationBusy),
    year: currentData.summary.year, vendors: currentData.amsSourceWorkspace.vendors, request: runAmsSourceRequest };
  const deleteAmsSourceVendor = useCallback(async (vendorId: string, vendorName: string) => {
    const before = amsDeleteAdmission.current;
    const target = before.vendors.find(vendor => vendor.id === vendorId);
    if (!previewMounted.current || before.owner.costOwner !== costOwner || !before.owner.active || !before.allowed
      || !target || target.vendorName !== vendorName) return;
    if (!await confirmAmsVendorDelete({ title: '공급업체를 삭제할까요?', description: `"${vendorName}"을 삭제하시겠습니까?\n연관된 외부원가도 모두 삭제됩니다.`, confirmLabel: '공급업체 삭제', destructive: true })) return;
    const current = amsDeleteAdmission.current;
    const currentTarget = current.vendors.find(vendor => vendor.id === vendorId);
    if (!previewMounted.current || current.owner !== before.owner || !current.owner.active || !current.allowed
      || current.year !== before.year || !currentTarget || currentTarget.updatedAt !== target.updatedAt || currentTarget.vendorName !== target.vendorName) return;
    const operation = beginCostOperation();
    if (!operation) return;
    setIsSavingAmsSource(true);
    setAmsSourceNotice(null);
    setAmsSourceError(null);
    try {
      await current.request(`/api/bms/cost-plan/ams/source/vendors/${encodeURIComponent(vendorId)}?year=${current.year}`, { method: 'DELETE' }, operation.ownsCompletion, true);
      if (!operation.ownsCompletion()) return;
      setAmsSourceNotice('삭제되었습니다.');
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setAmsSourceError(error instanceof Error ? error.message : '공급업체 삭제에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        setIsSavingAmsSource(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, confirmAmsVendorDelete, costOwner]);

  const toggleAmsSourceVendorWbs = useCallback(async (vendorId: string, wbsCode: string, checked: boolean) => {
    if (!accessToken || !canEditSourceWorkspace || !amsSourceScopeMatches || !amsVendorScopeMatches || isSavingAmsSource) return;
    const vendor = currentData.amsSourceWorkspace.vendors.find((item) => item.id === vendorId);
    if (!vendor) return;
    const currentCodes = vendor.wbs.map((item) => item.wbsCode);
    const wbsCodes = checked ? [...new Set([...currentCodes, wbsCode])] : currentCodes.filter((code) => code !== wbsCode);
    const operation = beginCostOperation();
    if (!operation) return;
    setIsSavingAmsSource(true);
    setAmsSourceNotice(null);
    setAmsSourceError(null);
    try {
      await runAmsSourceRequest(`/api/bms/cost-plan/ams/source/vendors/${encodeURIComponent(vendorId)}/wbs`, {
        method: 'PUT',
        body: JSON.stringify({ ownerOrganizationId: currentData.summary.activeFilters.ownerOrganizationId || undefined, targetYear: currentData.summary.year, wbsCodes }),
      }, operation.ownsCompletion, true);
      if (!operation.ownsCompletion()) return;
      setAmsSourceNotice('WBS 매핑이 저장되었습니다.');
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setAmsSourceError(error instanceof Error ? error.message : 'WBS 매핑 저장에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        setIsSavingAmsSource(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, accessToken, canEditSourceWorkspace, amsSourceScopeMatches, amsVendorScopeMatches, isSavingAmsSource, currentData.summary.activeFilters.ownerOrganizationId, currentData.amsSourceWorkspace.vendors, currentData.summary.year, runAmsSourceRequest]);

  const updateAmsSourceAmount = useCallback((rowIndex: number, type: 'plan' | 'actual', monthIndex: number, value: string) => {
    const normalized = sanitizeAmsSourceInput(value);
    setAmsSourceDrafts((current) => current.map((row, index) => {
      if (index !== rowIndex) return row;
      const key = type === 'plan' ? 'planValues' : 'actualValues';
      return { ...row, [key]: row[key].map((amount, amountIndex) => amountIndex === monthIndex ? normalized : amount) };
    }));
  }, [setAmsSourceDrafts]);

  const pasteAmsSourceAmounts = useCallback((rowIndex: number, type: 'plan' | 'actual', monthIndex: number, text: string) => {
    setAmsSourceDrafts((current) => {
      const applied = applyAmsSourceGridPaste(current, rowIndex, type, monthIndex, text);
      if (applied.invalidCellCount > 0) {
        setAmsSourceNotice(null);
        setAmsSourceError('붙여넣을 수 없는 값입니다.');
        return current;
      }
      setAmsSourceNotice(`${applied.pastedCellCount}개 셀 붙여넣기 완료`);
      setAmsSourceError(null);
      return applied.drafts;
    });
  }, [setAmsSourceDrafts]);

  const saveAmsSourceExternalCost = useCallback(async () => {
    if (!accessToken || !canEditSourceWorkspace || !amsSourceScopeMatches || isSavingAmsSource || amsSourceDrafts.length === 0) return;
    if (amsSourceOrphanRows.length > 0) { setAmsSourceError('연결이 해제되거나 삭제된 업체·WBS의 입력을 보존하고 있습니다. 연결을 복구하거나 해당 입력을 폐기한 뒤 저장해 주세요.'); return; }
    const operation = beginCostOperation();
    if (!operation) return;
    setIsSavingAmsSource(true);
    setAmsSourceNotice(null);
    setAmsSourceError(null);
    try {
      await runAmsSourceRequest('/api/bms/cost-plan/ams/source/external-cost', {
        method: 'POST',
        body: JSON.stringify({ ...toAmsSourceExternalCostRequest(currentData.summary.year, amsSourceDrafts), ownerOrganizationId: currentData.summary.activeFilters.ownerOrganizationId || undefined }),
      }, operation.ownsCompletion);
      if (!operation.ownsCompletion()) return;
      setAmsSourceNotice(`${currentData.summary.year}년 외부원가가 저장되었습니다.`);
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setAmsSourceError(error instanceof Error ? error.message : 'AMS 연간 외부원가 저장에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        setIsSavingAmsSource(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, amsSourceOrphanRows.length, accessToken, canEditSourceWorkspace, amsSourceScopeMatches, isSavingAmsSource, currentData.summary.activeFilters.ownerOrganizationId, amsSourceDrafts, currentData.summary.year, runAmsSourceRequest]);

  const saveInternalMonthlyInput = useCallback(async () => {
    if (!canEditSourceWorkspace || !internalDetailMatches || mutationBusy || detailPending.current) return;
    if (!accessToken || !selectedInternalRow) {
      return;
    }
    if (selectedInternalRow.internalCostInputStatus === 'confirmed') {
      setSaveError('확정된 내부원가 월별 입력은 확정 해제 후 수정할 수 있습니다.');
      setSaveNotice(null);
      return;
    }

    const operation = beginCostOperation();
    if (!operation) return;
    detailPending.current = true;
    setIsSavingInternalCost(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      const response = await fetch('/api/bms/cost-plan/internal-cost/monthly', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ownerOrganizationId: currentData.summary.activeFilters.ownerOrganizationId || undefined,
          targetYear: currentData.summary.year,
          businessType: selectedInternalRow.businessType,
          industryLine: selectedInternalRow.industryLine,
          ownerName: selectedInternalRow.ownerName,
          region: selectedInternalRow.region,
          wbsCode: selectedInternalRow.wbsCode,
          monthlyPlanAmounts,
          monthlyActualAmounts,
          memo: 'BMS cost-plan internal monthly input',
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanInternalMonthlyInputResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      internalDetailEditor.accept({ ...internalDetailEditor.value, plan: payload.data.input.monthlyPlanAmounts, actual: payload.data.input.monthlyActualAmounts });
      setSaveNotice('내부원가 월별 입력이 저장되었습니다.');
      await Promise.all([reloadOwnedPreview(), reloadOwnedAccountingPreview()]);
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setSaveError(error instanceof Error ? error.message : '내부원가 월별 입력 저장에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        detailPending.current = false;
        setIsSavingInternalCost(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, canEditSourceWorkspace, mutationBusy, internalDetailEditor, internalDetailMatches, currentData.summary.activeFilters.ownerOrganizationId, accessToken, currentData.summary.year, reloadOwnedAccountingPreview, reloadOwnedPreview, monthlyActualAmounts, monthlyPlanAmounts, selectedInternalRow]);

  const runInternalCostWorkflow = useCallback(async (action: 'confirm' | 'reopen') => {
    if (!latestFeatureAccess.current.canConfirmCostPlan || latestFeatureAccess.current.accessToken !== accessToken || !workspaceReady || !internalDetailMatches || mutationBusy || internalDetailEditor.dirty) return;
    if (!accessToken || !selectedInternalRow?.internalCostInputId) {
      return;
    }

    const operation = beginCostOperation();
    if (!operation) return;
    setIsSavingInternalWorkflow(true);
    setSaveError(null);
    setSaveNotice(null);
    try {
      const response = await fetch(`/api/bms/cost-plan/internal-cost/monthly/${encodeURIComponent(selectedInternalRow.internalCostInputId)}/${action}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanInternalMonthlyWorkflowResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      setSaveNotice(action === 'confirm' ? '내부원가 월별 입력이 확정되었습니다.' : '내부원가 월별 입력 확정이 해제되었습니다.');
      await Promise.all([reloadOwnedPreview(), reloadOwnedAccountingPreview()]);
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setSaveError(error instanceof Error ? error.message : '내부원가 월별 입력 workflow 처리에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        setIsSavingInternalWorkflow(false);
        operation.finish();
      }
    }
  }, [beginCostOperation,  workspaceReady, internalDetailMatches, mutationBusy, internalDetailEditor.dirty, accessToken, reloadOwnedAccountingPreview, reloadOwnedPreview, selectedInternalRow]);

  const saveAmsVendorMapping = useCallback(async () => {
    if (!canEditSourceWorkspace || !amsMappingMatches || mutationBusy || detailPending.current) return;
    if (!accessToken || !selectedAmsRow) {
      return;
    }
    const vendorName = amsVendorName.trim();
    if (!selectedAmsRow.wbsCode || !vendorName) {
      setAmsSaveError('WBS와 AMS 업체명이 필요합니다.');
      setAmsSaveNotice(null);
      return;
    }

    const operation = beginCostOperation();
    if (!operation) return;
    detailPending.current = true;
    setIsSavingAmsMapping(true);
    setAmsSaveError(null);
    setAmsSaveNotice(null);
    try {
      const response = await fetch('/api/bms/cost-plan/ams/vendor-wbs', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ownerOrganizationId: currentData.summary.activeFilters.ownerOrganizationId || undefined,
          targetYear: currentData.summary.year,
          businessType: selectedAmsRow.businessType,
          industryLine: selectedAmsRow.industryLine,
          ownerName: selectedAmsRow.ownerName,
          region: selectedAmsRow.region === 'all' ? 'domestic' : selectedAmsRow.region,
          wbsCode: selectedAmsRow.wbsCode,
          vendorName,
          vendorContractNo: amsVendorContractNo.trim() || undefined,
          memo: 'BMS cost-plan AMS vendor-WBS mapping',
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanAmsVendorWbsMappingResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      amsMappingEditor.accept({ ...amsMappingEditor.value, vendorName: payload.data.mapping.vendorName, contractNo: payload.data.mapping.vendorContractNo ?? '' });
      setAmsSaveNotice('AMS 업체-WBS 매핑이 저장되었습니다.');
      await Promise.all([reloadOwnedPreview(), reloadOwnedAccountingPreview()]);
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setAmsSaveError(error instanceof Error ? error.message : 'AMS 업체-WBS 매핑 저장에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        detailPending.current = false;
        setIsSavingAmsMapping(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, canEditSourceWorkspace, mutationBusy, amsMappingEditor, amsMappingMatches, currentData.summary.activeFilters.ownerOrganizationId, accessToken, amsVendorContractNo, amsVendorName, currentData.summary.year, reloadOwnedAccountingPreview, reloadOwnedPreview, selectedAmsRow]);

  const saveAmsExternalMonthlyInput = useCallback(async () => {
    if (!canEditSourceWorkspace || !amsDetailMatches || mutationBusy || detailPending.current) return;
    if (!accessToken || !selectedAmsExternalRow) {
      return;
    }
    if (!selectedAmsExternalRow.wbsCode || !selectedAmsExternalRow.amsVendorName) {
      setAmsExternalSaveError('WBS와 AMS 업체 매핑이 필요합니다.');
      setAmsExternalSaveNotice(null);
      return;
    }
    if (selectedAmsExternalRow.amsExternalCostInputStatus === 'confirmed') {
      setAmsExternalSaveError('정산 확정된 AMS 외부원가 월별 입력은 확정 해제 후 수정할 수 있습니다.');
      setAmsExternalSaveNotice(null);
      return;
    }

    const operation = beginCostOperation();
    if (!operation) return;
    detailPending.current = true;
    setIsSavingAmsExternalCost(true);
    setAmsExternalSaveError(null);
    setAmsExternalSaveNotice(null);
    try {
      const response = await fetch('/api/bms/cost-plan/ams/external-cost/monthly', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ownerOrganizationId: currentData.summary.activeFilters.ownerOrganizationId || undefined,
          targetYear: currentData.summary.year,
          businessType: selectedAmsExternalRow.businessType,
          industryLine: selectedAmsExternalRow.industryLine,
          ownerName: selectedAmsExternalRow.ownerName,
          region: selectedAmsExternalRow.region === 'all' ? 'domestic' : selectedAmsExternalRow.region,
          wbsCode: selectedAmsExternalRow.wbsCode,
          vendorName: selectedAmsExternalRow.amsVendorName,
          vendorContractNo: selectedAmsExternalRow.amsVendorContractNo,
          monthlyPlanAmounts: amsExternalMonthlyPlanAmounts,
          monthlyActualAmounts: amsExternalMonthlyActualAmounts,
          memo: 'BMS cost-plan AMS external monthly input',
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanAmsExternalMonthlyInputResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      amsDetailEditor.accept({ ...amsDetailEditor.value, plan: payload.data.input.monthlyPlanAmounts, actual: payload.data.input.monthlyActualAmounts });
      setAmsExternalSaveNotice('AMS 외부원가 월별 입력이 저장되었습니다.');
      await Promise.all([reloadOwnedPreview(), reloadOwnedAccountingPreview()]);
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setAmsExternalSaveError(error instanceof Error ? error.message : 'AMS 외부원가 월별 입력 저장에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        detailPending.current = false;
        setIsSavingAmsExternalCost(false);
        operation.finish();
      }
    }
  }, [beginCostOperation, canEditSourceWorkspace, mutationBusy, amsDetailEditor, amsDetailMatches, currentData.summary.activeFilters.ownerOrganizationId,
    accessToken,
    amsExternalMonthlyActualAmounts,
    amsExternalMonthlyPlanAmounts,
    currentData.summary.year,
    reloadOwnedAccountingPreview,
    reloadOwnedPreview,
    selectedAmsExternalRow,
  ]);

  const runAmsExternalWorkflow = useCallback(async (action: 'confirm' | 'reopen') => {
    if (!latestFeatureAccess.current.canConfirmCostPlan || latestFeatureAccess.current.accessToken !== accessToken || !workspaceReady || !amsDetailMatches || mutationBusy || amsDetailEditor.dirty) return;
    if (!accessToken || !selectedAmsExternalRow?.amsExternalCostInputId) {
      return;
    }

    const operation = beginCostOperation();
    if (!operation) return;
    setIsSavingAmsExternalWorkflow(true);
    setAmsExternalSaveError(null);
    setAmsExternalSaveNotice(null);
    try {
      const response = await fetch(
        `/api/bms/cost-plan/ams/external-cost/monthly/${encodeURIComponent(selectedAmsExternalRow.amsExternalCostInputId)}/${action}`,
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}` },
        },
      );
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanAmsExternalMonthlyWorkflowResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      setAmsExternalSaveNotice(action === 'confirm' ? 'AMS 외부원가 월별 입력이 정산 확정되었습니다.' : 'AMS 외부원가 월별 입력 정산 확정이 해제되었습니다.');
      await Promise.all([reloadOwnedPreview(), reloadOwnedAccountingPreview()]);
    } catch (error) {
      if (!operation.ownsCompletion()) return;
      setAmsExternalSaveError(error instanceof Error ? error.message : 'AMS 외부원가 정산 상태 변경에 실패했습니다.');
    } finally {
      if (operation.ownsCompletion()) {
        setIsSavingAmsExternalWorkflow(false);
        operation.finish();
      }
    }
  }, [beginCostOperation,  workspaceReady, amsDetailMatches, mutationBusy, amsDetailEditor.dirty, accessToken, reloadOwnedAccountingPreview, reloadOwnedPreview, selectedAmsExternalRow]);

  const createAccountingPaymentHandoff = useCallback(async () => {
    if (!accessToken || !latestAccountingAdmission.current.canRecord || accountingPending.current || detailPending.current
      || latestPreviewQuery.current.accessToken !== accessToken
      || latestAccountingAdmission.current.owner !== previewOwner) {
      return;
    }

    const operation = ++accountingOperation.current;
    accountingPending.current = true;
    accountingFeedbackOwner.current = previewOwner;
    const ownsCompletion = () => previewMounted.current && Boolean(latestPreviewQuery.current.accessToken)
      && latestPreviewQuery.current.owner === previewOwner && accountingOperation.current === operation;
    setIsSavingAccountingPayment(true);
    setAccountingMutationError(null);
    setAccountingPaymentNotice(null);
    try {
      const response = await fetch('/api/bms/cost-plan/accounting-payment-handoff', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ownerOrganizationId: query.ownerOrganizationId || undefined,
          year: query.year,
          businessType: query.businessType,
          industryLine: query.industryLine,
          region: query.region,
          search: query.search,
          memo: 'BMS cost-plan accounting/payment handoff snapshot',
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanAccountingPaymentHandoffResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!ownsCompletion()) return;
      accountingRequestId.current += 1;
      setAccountingPaymentPreview(payload.data.preview);
      // A mutation response is accepted for its owner, but does not verify a GET under a renewed token.
      setAccountingPaymentSnapshot({ kind: 'mutation', userId, authorizationKey: accessToken, href: accountingPaymentApiHref, query, preview: payload.data.preview });
      setAccountingPaymentNotice('회계·지급 인계 자료가 기록되었습니다.');
      await Promise.all([reloadOwnedPreview(), reloadOwnedAccountingPreview()]);
    } catch (error) {
      if (!ownsCompletion()) return;
      setAccountingMutationError(error instanceof Error ? error.message : '회계·지급 인계 자료 기록에 실패했습니다.');
    } finally {
      if (ownsCompletion()) {
        accountingPending.current = false;
        setIsSavingAccountingPayment(false);
      }
    }
  }, [accessToken, accountingPaymentApiHref, previewOwner, query, userId, reloadOwnedPreview, reloadOwnedAccountingPreview]);

  const executeAccountingPayment = useCallback(async () => {
    const handoff = accountingPaymentPreview?.latestHandoff;
    if (!accessToken || !handoff || handoff.id !== latestAccountingAdmission.current.handoffId
      || !latestAccountingAdmission.current.canExecute || accountingPending.current || detailPending.current
      || latestPreviewQuery.current.accessToken !== accessToken
      || latestAccountingAdmission.current.owner !== previewOwner) {
      return;
    }

    const operation = ++accountingOperation.current;
    accountingPending.current = true;
    accountingFeedbackOwner.current = previewOwner;
    const ownsCompletion = () => previewMounted.current && Boolean(latestPreviewQuery.current.accessToken)
      && latestPreviewQuery.current.owner === previewOwner && accountingOperation.current === operation;
    setIsRecordingAccountingPaymentEvidence(true);
    setAccountingMutationError(null);
    setAccountingPaymentNotice(null);
    try {
      const response = await fetch(`/api/bms/cost-plan/accounting-payment-handoffs/${encodeURIComponent(handoff.id)}/execute`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          memo: 'BMS cost-plan accounting/payment demo execution',
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCostPlanAccountingPaymentExecutionResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!ownsCompletion()) return;
      accountingRequestId.current += 1;
      setAccountingPaymentPreview(payload.data.preview);
      // A mutation response is accepted for its owner, but does not verify a GET under a renewed token.
      setAccountingPaymentSnapshot({ kind: 'mutation', userId, authorizationKey: accessToken, href: accountingPaymentApiHref, query, preview: payload.data.preview });
      setAccountingPaymentNotice(<><p>회계·지급 시험 실행 결과가 기록되었습니다.</p><SsooWorkspaceDisclosure summary="이번 시험 실행 상세"><p className="break-all">실행 참조: {payload.data.externalExecution.executionId}</p></SsooWorkspaceDisclosure></>);
      await Promise.all([reloadOwnedPreview(), reloadOwnedAccountingPreview()]);
    } catch (error) {
      if (!ownsCompletion()) return;
      setAccountingMutationError(error instanceof Error ? error.message : '회계·지급 시험 실행 결과 기록에 실패했습니다.');
    } finally {
      if (ownsCompletion()) {
        accountingPending.current = false;
        setIsRecordingAccountingPaymentEvidence(false);
      }
    }
  }, [accessToken, accountingPaymentPreview?.latestHandoff, accountingPaymentApiHref, previewOwner, query, userId, reloadOwnedPreview, reloadOwnedAccountingPreview]);

  useEffect(() => {
    if (holdUnscopedLoad) return;
    const abortController = new AbortController();
    void loadPreview(abortController.signal);
    return () => {
      abortController.abort();
      previewRequestId.current += 1;
    };
  }, [loadPreview, holdUnscopedLoad]);

  useEffect(() => {
    if (holdUnscopedLoad) return;
    const abortController = new AbortController();
    void loadAccountingPaymentPreview(abortController.signal);
    return () => {
      abortController.abort();
      accountingRequestId.current += 1;
    };
  }, [loadAccountingPaymentPreview, holdUnscopedLoad]);

  const submitSourceConditions = (form: HTMLFormElement) => {
    if (!isBmsDivisionFormReady(form)) return;
    const submittedDivision = new FormData(form).get('ownerOrganizationId');
    const params = new URLSearchParams();
    new FormData(form).forEach((value, key) => { if (typeof value === 'string') params.set(key, value); });
    for (const key of ['businessType', 'industryLine', 'region', 'search', 'sourceSurface'] as const) {
      if (!params.has(key) && query[key]) params.set(key, String(query[key]));
    }
    if (Number(params.get('year')) === query.year && (params.get('ownerOrganizationId') ?? '') === (query.ownerOrganizationId ?? '')
      && ['businessType', 'industryLine', 'region', 'search', 'sourceSurface'].every(key => (params.get(key) ?? '') === String(query[key as keyof CostPlanPreviewWorkspaceQuery] ?? ''))) {
      if (mutationBusy) void requestExit(() => undefined); else void loadPreview();
      return;
    }
    void requestExit(() => { if (!form.isConnected || !isBmsDivisionFormReady(form) || new FormData(form).get('ownerOrganizationId') !== submittedDivision) return; internalSourceEditor.reset(); amsSourceEditor.reset(); amsVendorEditor.reset(); internalDetailEditor.reset(); amsMappingEditor.reset(); amsDetailEditor.reset(); router.push(`/cost-plan?${params}`); });
  };
  const amsOrphanNotice = amsSourceOrphanRows.length > 0 ? <SsooErrorNotice error={`업체·WBS 연결이 없어진 ${amsSourceOrphanRows.length}개 행의 입력을 보존하고 있습니다. 공급업체 관리에서 연결을 복구한 뒤 다시 조회하거나 해당 입력만 폐기해 주세요.`} actions={[
    { label: '연결 다시 조회', onClick: () => void loadPreview(), disabled: mutationBusy },
    { label: '연결 없는 행 입력 폐기', onClick: () => void requestExit(() => {
      const keys = (rows: AmsSourceGridDraftRow[]) => rows.map(row => JSON.stringify([row.vendorId, row.wbsCode])).sort();
      const requestedKeys = keys(amsSourceOrphanRows);
      if (JSON.stringify(requestedKeys) !== JSON.stringify(keys(latestAmsOrphans.current))) return false;
      const removed = new Set(requestedKeys);
      setAmsSourceDrafts(rows => rows.filter(row => !removed.has(JSON.stringify([row.vendorId, row.wbsCode]))));
    }, { title: '연결 없는 행의 입력을 폐기할까요?', description: '업체·WBS 연결이 없어진 행의 미저장 입력만 지웁니다. 나머지 입력은 유지합니다.', confirmLabel: '해당 입력 폐기', cancelLabel: '계속 보관', destructive: true }), disabled: mutationBusy },
  ]} /> : null;
  const internalScopeNotice = !internalSourceScopeMatches ? <SsooErrorNotice error="조회 범위가 바뀌어 이전 범위의 원가 입력을 보존하고 있습니다." actions={[{
    label: '입력 중인 범위로 돌아가기', onClick: () => router.push(`/cost-plan?sourceSurface=internal-cost&year=${internalSourceEditor.value.year}&ownerOrganizationId=${encodeURIComponent(internalSourceEditor.value.organizationId)}`),
  }]} /> : null;

  const amsScopeNotice = !amsSourceScopeMatches || !amsVendorScopeMatches ? <SsooErrorNotice error="조회 범위가 바뀌어 이전 범위의 AMS 입력을 보존하고 있습니다." actions={[{
    label: '입력 중인 범위로 돌아가기', onClick: () => {
      const scope = amsVendorEditor.dirty ? amsVendorEditor.value : amsSourceEditor.value;
      router.push(`/cost-plan?sourceSurface=${amsVendorEditor.dirty ? 'ams-vendor' : 'ams-cost'}&year=${scope.year}&ownerOrganizationId=${encodeURIComponent(scope.organizationId)}`);
    },
  }]} /> : null;

  const sourceScopeLabel = (organizationId: string, year: number) => {
    const options = accessToken && sourceOrganizationOptions?.authorizationKey === accessToken ? sourceOrganizationOptions : null;
    const organization = !organizationId ? '조직 미지정'
      : options?.status === 'ready' ? options.items.find(item => item.id === organizationId)?.name ?? '조직 확인 불가'
      : options?.status === 'unavailable' ? '조직 확인 불가' : '조직 확인 중';
    return `${organization} · ${year}년`;
  };
  const previewScopeLabel = (scope: Omit<CostPlanPreviewWorkspaceQuery, 'sourceSurface'>) => [
    scope.ownerOrganizationId ? sourceScopeLabel(scope.ownerOrganizationId, scope.year) : `조회 가능한 전체 조직 · ${scope.year}년`,
    scope.businessType || '전체 사업', scope.industryLine || '전체 계열', regionLabels[scope.region],
    scope.search ? `검색: ${scope.search}` : '전체 검색 결과',
  ].join(' · ');
  const sourcePermissionFeedback = <>
    {loadError ? <SsooErrorNotice error={loadError} actions={[{ label: '다시 조회', onClick: () => void loadPreview() }]} /> : null}
    {domainAccessLoading ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p> : null}
    {domainAccessError ? <SsooErrorNotice error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
    {domainAccess && !canWriteCostPlan ? <SsooErrorNotice message="원가 입력·수정 권한이 없습니다." actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
    {internalScopeNotice}{amsScopeNotice}{amsOrphanNotice}
  </>;

  if (query.sourceSurface === 'internal-cost') {
    return (
      <SsooWorkspacePage compact scrollBody title="내부원가 등록" description="월별 내부원가의 계획과 실적을 입력합니다. 금액 단위는 원입니다."
        status={<div className="min-w-0 break-words [overflow-wrap:anywhere]">
          <p>입력 대상 · {sourceScopeLabel(internalSourceEditor.value.organizationId, internalSourceEditor.value.year)} · {isSavingInternalSource ? '저장 중' : internalSourceEditor.dirty ? '미저장 변경 있음' : '미저장 변경 없음'} </p>
          {internalSourceEditor.value.organizationId !== (query.ownerOrganizationId ?? '') || internalSourceEditor.value.year !== query.year ? <p>조회 조건 · {sourceScopeLabel(query.ownerOrganizationId ?? '', query.year)}</p> : null}
          {isReloading ? <p role="status">현재 조회를 확인하고 있습니다.</p> : loadError ? <p>현재 조회 확인 불가 · 기존 입력 유지</p> : null}
        </div>}
        headerActions={{ viewerRightSlot: <Button type="button" onClick={() => void saveInternalSourceGrid()} disabled={!canEditSourceWorkspace || !internalSourceScopeMatches || isSavingInternalSource || mutationBusy}>{isSavingInternalSource ? '저장 중' : '내부원가 저장'}</Button> }}
        headerSlot={<>
          {sourcePermissionFeedback}
          {internalSourceNotice ? <p role="status" className="text-sm text-ssoo-info">{internalSourceNotice}</p> : null}
          {internalSourceError ? <SsooErrorNotice error={internalSourceError} /> : null}
        </>}
        contentDataAttributes={{ "data-source-surface": "internal-cost" }}>

        <SourceCostYearForm onOptionsChange={setSourceOrganizationOptions} onSubmit={submitSourceConditions} ownerOrganizationId={query.ownerOrganizationId} id="ic-year" label="년도 *" year={query.year} yearOptions={yearOptions} sourceSurface="internal-cost" />
        <section className="mt-5 overflow-hidden rounded-xl border bg-card">
            <InternalCostSourceGridPanel
              canWrite={canEditSourceWorkspace && internalSourceScopeMatches && !mutationBusy}
              targetYear={internalSourceEditor.value.year}
              boundaryNotice={currentData.internalCostSourceGrid.boundaryNotice}
              drafts={internalSourceDrafts}
              isSaving={isSavingInternalSource}
              notice={null}
              error={null}
              onChange={updateInternalSourceAmount}
              onPaste={pasteInternalSourceAmounts}
              onSave={() => void saveInternalSourceGrid()}
              sourceCompatible
            />
          </section>
      {internalDetailExit.dialog}{amsMappingExit.dialog}{amsDetailExit.dialog}{exitConfirmation}{amsVendorDeleteConfirmation}</SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'ams-vendor') {
    return (
      <SsooWorkspacePage compact scrollBody title="공급업체 관리" contentDataAttributes={{ "data-source-surface": "ams-vendor" }}>

        <p className="mt-1 text-sm text-muted-foreground">사업년도별 AMS 공급업체와 WBS를 관리합니다.</p>
        <SourceCostYearForm onSubmit={submitSourceConditions} ownerOrganizationId={query.ownerOrganizationId} id="av-year" label="사업년도 *" year={query.year} yearOptions={yearOptions} sourceSurface="ams-vendor" />
        {isReloading ? <p className="mt-3 text-sm text-muted-foreground" role="status">AMS 공급업체를 불러오는 중입니다.</p> : null}
        {loadError ? <SsooErrorNotice className="mt-3" error={loadError} actions={[{ label: '다시 조회', onClick: () => void loadPreview() }]} /> : null}
        {domainAccessLoading ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p> : null}
        {domainAccessError ? <SsooErrorNotice className="mt-3" error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
        {domainAccess && !canWriteCostPlan ? <SsooErrorNotice message="원가 입력·수정 권한이 없습니다." actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
        <section className="mt-5 overflow-hidden rounded-xl border bg-card">
            <AmsSourceVendorPanel
              canWrite={canEditSourceWorkspace && amsSourceScopeMatches && amsVendorScopeMatches && !mutationBusy}
              workspace={currentData.amsSourceWorkspace}
              vendorName={amsSourceVendorName}
              isSaving={isSavingAmsSource}
              notice={amsSourceNotice}
              error={amsSourceError}
              onChangeVendorName={setAmsSourceVendorName}
              onCreate={() => void createAmsSourceVendor()}
              onDelete={(vendorId, vendorName) => void deleteAmsSourceVendor(vendorId, vendorName)}
              onToggleWbs={(vendorId, wbsCode, checked) => void toggleAmsSourceVendorWbs(vendorId, wbsCode, checked)}
              sourceCompatible
            />
          </section>
      {internalScopeNotice}{amsScopeNotice}{amsOrphanNotice}{internalDetailExit.dialog}{amsMappingExit.dialog}{amsDetailExit.dialog}{exitConfirmation}{amsVendorDeleteConfirmation}</SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'ams-cost') {
    return (
      <SsooWorkspacePage compact scrollBody title="연간 외부원가" description="공급업체·WBS별 월간 계획과 실적을 입력합니다. 금액 단위는 원입니다."
        status={<div className="min-w-0 break-words [overflow-wrap:anywhere]">
          <p>입력 대상 · {sourceScopeLabel(amsSourceEditor.value.organizationId, amsSourceEditor.value.year)} · {isSavingAmsSource ? '저장 중' : amsSourceEditor.dirty ? '미저장 변경 있음' : '미저장 변경 없음'} </p>
          {amsSourceEditor.value.organizationId !== (query.ownerOrganizationId ?? '') || amsSourceEditor.value.year !== query.year ? <p>조회 조건 · {sourceScopeLabel(query.ownerOrganizationId ?? '', query.year)}</p> : null}
          {isReloading ? <p role="status">현재 조회를 확인하고 있습니다.</p> : loadError ? <p>현재 조회 확인 불가 · 기존 입력 유지</p> : null}
        </div>}
        headerActions={{ viewerRightSlot: <Button type="button" onClick={() => void saveAmsSourceExternalCost()} disabled={!canEditSourceWorkspace || !amsSourceScopeMatches || isSavingAmsSource || mutationBusy || !amsVendorScopeMatches || amsSourceDrafts.length === 0}>{isSavingAmsSource ? '저장 중' : '외부원가 저장'}</Button> }}
        headerSlot={<>
          {sourcePermissionFeedback}
          {amsSourceNotice ? <p role="status" className="text-sm text-ssoo-info">{amsSourceNotice}</p> : null}
          {amsSourceError ? <SsooErrorNotice error={amsSourceError} /> : null}
        </>}
        contentDataAttributes={{ "data-source-surface": "ams-cost" }}>

        <SourceCostYearForm onOptionsChange={setSourceOrganizationOptions} onSubmit={submitSourceConditions} ownerOrganizationId={query.ownerOrganizationId} id="ac-year" label="사업년도 *" year={query.year} yearOptions={yearOptions} sourceSurface="ams-cost" />
        <section className="mt-5 overflow-hidden rounded-xl border bg-card">
            <AmsSourceExternalCostPanel
              canWrite={canEditSourceWorkspace && amsSourceScopeMatches && amsVendorScopeMatches && !mutationBusy}
              vendorCount={currentData.amsSourceWorkspace.vendors.length}
              targetYear={amsSourceEditor.value.year}
              drafts={amsSourceDrafts}
              isSaving={isSavingAmsSource}
              notice={null}
              error={null}
              onChange={updateAmsSourceAmount}
              onPaste={pasteAmsSourceAmounts}
              onSave={() => void saveAmsSourceExternalCost()}
              sourceCompatible
            />
          </section>
      {internalDetailExit.dialog}{amsMappingExit.dialog}{amsDetailExit.dialog}{exitConfirmation}{amsVendorDeleteConfirmation}</SsooWorkspacePage>
    );
  }

  return (
    <SsooWorkspacePage compact scrollBody title="원가·AMS" description={currentData.summary.boundaryNotice}
      status={<div className="min-w-0 break-words [overflow-wrap:anywhere]">
        <p>조회 조건 · {previewScopeLabel(query)}</p>
        {isReloading ? <p role="status">현재 조회를 확인하고 있습니다.</p> : loadError ? <p>{visiblePreviewSnapshot ? '현재 조회 확인 불가 · 이전 조회 결과 유지' : '현재 조회 확인 불가'}</p> : loadedPreviewHref !== apiHref ? <p>현재 조회 미확인</p> : null}
        {visiblePreviewSnapshot && (isReloading || Boolean(loadError) || visiblePreviewSnapshot.href !== apiHref) ? <p>이전 조회 결과 · {previewScopeLabel(visiblePreviewSnapshot.filters)}</p> : null}
      </div>}
      index={{ ariaLabel: '원가 업무 본문 이동', activeItemId: workspaceLocation, items: [
        { id: 'overview', label: '조회 요약' },
        { id: 'internal-source', label: '항목별 내부원가' },
        { id: 'internal-monthly', label: '내부원가 월별' },
        { id: 'vendors', label: '공급업체·WBS' },
        { id: 'ams-source', label: 'AMS 연간 외부원가' },
        { id: 'mapping', label: 'AMS 업체 매핑' },
        { id: 'ams-monthly', label: '외부원가 월별' },
        { id: 'accounting', label: '회계·지급 인계' },
      ], onItemSelect: item => moveToWorkspaceLocation(item.id) }}
      headerSlot={<>
        {loadError ? <SsooErrorNotice error={loadError} actions={[{ label: '다시 조회', onClick: () => void loadPreview() }]} /> : null}
        {domainAccess && !canWriteCostPlan ? <SsooErrorNotice message="원가·AMS 입력·수정 권한이 없습니다." actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
        {domainAccessLoading ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p> : null}
        {domainAccessError ? <SsooErrorNotice error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
        {internalScopeNotice}{amsScopeNotice}{amsOrphanNotice}
      </>}
      headerActions={{
      viewerRightSlot: <><Button variant="outline" size="sm" type="button" onClick={() => void loadPreview()} disabled={isReloading}>
            <RefreshCw className="mr-2 h-4 w-4" />
            새로고침
      </Button></>
    }}>
      {currentData.summary.unavailableActions.length > 0 ? <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>이 화면에서 처리하지 않는 업무</span>
          {currentData.summary.unavailableActions.map((action) => (
            <Badge key={action} variant="outline">{action}</Badge>
          ))}
        </div> : null}

      <SsooWorkspaceSection surface="panel" >
        <h2 id={`${workspaceId}-overview`} tabIndex={-1} className="text-sm font-semibold text-foreground">원가 조회 요약</h2>
        <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([`${query.year}년`, query.businessType || '전체 사업', query.industryLine || '전체 계열', query.search].filter(Boolean).join(' · '))}>
          <form action="/cost-plan" onSubmit={event => { event.preventDefault(); submitSourceConditions(event.currentTarget); }}><SsooWorkspaceFilters>
            <BusinessOrganizationField onOptionsChange={setSourceOrganizationOptions} name="ownerOrganizationId" purpose="filter" autoSelect={false} value={filters.ownerOrganizationId ?? ''} onChange={ownerOrganizationId => setFilters(current => ({ ...current, ownerOrganizationId }))} />
            <SsooWorkspaceFilterField label="사업년도"><NativeSelect name="year" value={String(filters.year)} onChange={(event) => setFilters((current) => ({ ...current, year: Number(event.target.value) }))} >
                {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="사업구분"><NativeSelect name="businessType" value={filters.businessType} onChange={(event) => setFilters((current) => ({ ...current, businessType: event.target.value }))} >
                <option value="">전체</option>
                {businessTypeOptions.map((option) => <option key={option} value={option}>{codeLabel('biz_type', option)}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="계열/산업"><NativeSelect name="industryLine" value={filters.industryLine} onChange={(event) => setFilters((current) => ({ ...current, industryLine: event.target.value }))} >
                <option value="">전체</option>
                {industryLineOptions.map((option) => <option key={option} value={option}>{codeLabel('group_type', option)}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="국내/해외"><NativeSelect name="region" value={filters.region} onChange={(event) => setFilters((current) => ({ ...current, region: event.target.value as BmsCostPlanPreviewRegion }))} >
                {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="검색" size="wide"><SsooSearchInput id="bms-cost-plan-search-input" name="search" ariaLabel="원가 계획 검색" intent="data-filter" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="고객, 건명, 담당자, WBS" /></SsooWorkspaceFilterField>
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              조회
            </Button>
          </SsooWorkspaceFilters></form>
        </SsooWorkspaceDisclosure>

          <div className="border-b px-4 py-2 text-xs text-muted-foreground">
            내부원가는 영업기회/계약 라인 후보와 월별 입력 원장, 외부원가는 확정 계약 청구계획/실적 read model 및 AMS 월별 입력 원장 기준
          </div>
        <SsooWorkspaceSummary label="외부원가 요약" items={[
          { id: 'metric-6', label: "외부원가 후보", value: formatEok(currentData.summary.externalCostPlanCandidateTotal), description: formatWon(currentData.summary.externalCostPlanCandidateTotal) },
          { id: 'metric-7', label: "외부원가 실적", value: formatEok(currentData.summary.contractExternalActualTotal), description: formatWon(currentData.summary.contractExternalActualTotal) },
          { id: 'metric-8', label: "외부원가 Gap", value: formatEok(currentData.summary.externalCostGapTotal), description: formatWon(currentData.summary.externalCostGapTotal) }
        ]} />
          <MonthlyCostSummary months={currentData.months} />
        <SsooWorkspaceSummary label="내부원가 요약" items={[
          { id: 'metric-1', label: "내부원가 후보", value: formatEok(currentData.summary.internalCostCandidateTotal), description: formatWon(currentData.summary.internalCostCandidateTotal) },
          { id: 'metric-2', label: "입력 계획", value: formatEok(currentData.summary.internalCostPlanInputTotal), description: `${formatWon(currentData.summary.internalCostPlanInputTotal)} · ${currentData.summary.internalCostInputRowCount}개 입력` },
          { id: 'metric-3', label: "입력 실적", value: formatEok(currentData.summary.internalCostActualInputTotal), description: formatWon(currentData.summary.internalCostActualInputTotal) },
          { id: 'metric-4', label: "내부 확정", value: `${currentData.summary.internalCostConfirmedRowCount}개`, description: `${currentData.summary.internalCostInputRowCount}개 입력 중 확정` },
          { id: 'metric-5', label: "내부 Gap", value: formatEok(currentData.summary.internalCostGapTotal), description: formatWon(currentData.summary.internalCostGapTotal) }
        ]} />
          <InternalCostSourceGridPanel
            sectionId={`${workspaceId}-internal-source`}
            canWrite={canEditSourceWorkspace && internalSourceScopeMatches && !mutationBusy}
            targetYear={internalSourceEditor.value.year}
            boundaryNotice={currentData.internalCostSourceGrid.boundaryNotice}
            drafts={internalSourceDrafts}
            isSaving={isSavingInternalSource}
            notice={internalSourceNotice}
            error={internalSourceError}
            onChange={updateInternalSourceAmount}
            onPaste={pasteInternalSourceAmounts}
            onSave={() => void saveInternalSourceGrid()}
          />
          <InternalMonthlyInputPanel
            contextNotice={<>
          {!internalDetailMatches ? <SsooErrorNotice error="입력 대상이 변경되어 이전 대상의 초안을 보존하고 있습니다." actions={[{ label: '이 입력 폐기 후 현재 대상 조회', onClick: () => void internalDetailExit.requestExit(() => internalDetailEditor.reset()) }]} /> : null}
          {internalDetailEditor.dirty ? <div className="flex flex-wrap items-center gap-2"><p role="status" className="text-sm text-muted-foreground">변경한 월별 입력을 저장한 뒤 확정 상태를 변경할 수 있습니다.</p><Button type="button" variant="outline" disabled={mutationBusy} onClick={() => void internalDetailExit.requestExit(() => internalDetailEditor.reset(), { title: '이 월별 입력을 취소할까요?', description: '저장하지 않은 이 대상의 입력만 지웁니다. 다른 입력은 유지합니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true })}>이 입력 취소</Button></div> : null}
            </>}
            sectionId={`${workspaceId}-internal-monthly`}
            year={currentData.summary.year}
            canWrite={canEditSourceWorkspace && internalDetailMatches && !mutationBusy}
            canConfirm={canConfirmCostPlan && workspaceReady && internalDetailMatches && !internalDetailEditor.dirty && !mutationBusy}
            rows={currentData.rows}
            selectedRow={internalDetailMatches ? selectedInternalRow : undefined}
            selectedRowKey={selectedInternalRowKey}
            monthlyPlanAmounts={monthlyPlanAmounts}
            monthlyActualAmounts={monthlyActualAmounts}
            planInputTotal={planInputTotal}
            actualInputTotal={actualInputTotal}
            isSaving={isSavingInternalCost}
            isWorkflowBusy={isSavingInternalWorkflow}
            notice={saveNotice}
            error={saveError}
            onSelectRow={key => { if (key !== selectedInternalRow?.key) void internalDetailExit.requestExit(() => { internalDetailEditor.reset(); setSelectedInternalRowKey(key); }); }}
            onChangePlan={updateMonthlyPlanAmount}
            onChangeActual={updateMonthlyActualAmount}
            onSave={() => void saveInternalMonthlyInput()}
            onConfirm={() => void runInternalCostWorkflow('confirm')}
            onReopen={() => void runInternalCostWorkflow('reopen')}
          />
        <SsooWorkspaceSummary label="AMS 요약" items={[
          { id: 'metric-9', label: "AMS 입력 계획", value: formatEok(currentData.summary.amsExternalCostPlanInputTotal), description: `${formatWon(currentData.summary.amsExternalCostPlanInputTotal)} · ${currentData.summary.amsExternalCostInputRowCount}개 입력` },
          { id: 'metric-10', label: "AMS 입력 실적", value: formatEok(currentData.summary.amsExternalCostActualInputTotal), description: formatWon(currentData.summary.amsExternalCostActualInputTotal) },
          { id: 'metric-11', label: "AMS 입력 Gap", value: formatEok(currentData.summary.amsExternalCostGapTotal), description: formatWon(currentData.summary.amsExternalCostGapTotal) },
          { id: 'metric-12', label: "AMS 정산 확정", value: `${currentData.summary.amsExternalCostConfirmedRowCount}개`, description: `${currentData.summary.amsExternalCostInputRowCount}개 입력 중 확정` },
          { id: 'metric-13', label: "AMS readiness", value: `${currentData.summary.amsReadyCount}/${currentData.summary.amsReadyCount + currentData.summary.amsBlockedCount}`, description: `매핑 ${currentData.summary.amsMappedCount}개 · 차단 ${currentData.summary.amsBlockedCount}건` }
        ]} />
          <AmsSourceVendorPanel
            sectionId={`${workspaceId}-vendors`}
            canWrite={canEditSourceWorkspace && amsSourceScopeMatches && amsVendorScopeMatches && !mutationBusy}
            workspace={currentData.amsSourceWorkspace}
            vendorName={amsSourceVendorName}
            isSaving={isSavingAmsSource}
            notice={amsSourceNotice}
            error={amsSourceError}
            onChangeVendorName={setAmsSourceVendorName}
            onCreate={() => void createAmsSourceVendor()}
            onDelete={(vendorId, vendorName) => void deleteAmsSourceVendor(vendorId, vendorName)}
            onToggleWbs={(vendorId, wbsCode, checked) => void toggleAmsSourceVendorWbs(vendorId, wbsCode, checked)}
          />
          <AmsSourceExternalCostPanel
            sectionId={`${workspaceId}-ams-source`}
            canWrite={canEditSourceWorkspace && amsSourceScopeMatches && amsVendorScopeMatches && !mutationBusy}
            vendorCount={currentData.amsSourceWorkspace.vendors.length}
            targetYear={currentData.summary.year}
            drafts={amsSourceDrafts}
            isSaving={isSavingAmsSource}
            notice={amsSourceNotice}
            error={amsSourceError}
            onChange={updateAmsSourceAmount}
            onPaste={pasteAmsSourceAmounts}
            onSave={() => void saveAmsSourceExternalCost()}
          />
          <AmsVendorMappingPanel
            contextNotice={<>
          {!amsMappingMatches ? <SsooErrorNotice error="입력 대상이 변경되어 이전 대상의 초안을 보존하고 있습니다." actions={[{ label: '이 입력 폐기 후 현재 대상 조회', onClick: () => void amsMappingExit.requestExit(() => amsMappingEditor.reset()) }]} /> : null}
            </>}
            sectionId={`${workspaceId}-mapping`}
            canWrite={canEditSourceWorkspace && amsMappingMatches && !mutationBusy}
            rows={amsMappingRows}
            selectedRow={amsMappingMatches ? selectedAmsRow : undefined}
            selectedRowKey={selectedAmsRowKey}
            vendorName={amsVendorName}
            vendorContractNo={amsVendorContractNo}
            isSaving={isSavingAmsMapping}
            notice={amsSaveNotice}
            error={amsSaveError}
            onSelectRow={key => { if (key !== selectedAmsRow?.key) void amsMappingExit.requestExit(() => { amsMappingEditor.reset(); setSelectedAmsRowKey(key); }); }}
            onChangeVendorName={setAmsVendorName}
            onChangeVendorContractNo={setAmsVendorContractNo}
            onSave={() => void saveAmsVendorMapping()}
          />
          <AmsExternalMonthlyInputPanel
            contextNotice={<>
          {!amsDetailMatches ? <SsooErrorNotice error="입력 대상이 변경되어 이전 대상의 초안을 보존하고 있습니다." actions={[{ label: '이 입력 폐기 후 현재 대상 조회', onClick: () => void amsDetailExit.requestExit(() => amsDetailEditor.reset()) }]} /> : null}
          {amsDetailEditor.dirty ? <div className="flex flex-wrap items-center gap-2"><p role="status" className="text-sm text-muted-foreground">변경한 월별 입력을 저장한 뒤 확정 상태를 변경할 수 있습니다.</p><Button type="button" variant="outline" disabled={mutationBusy} onClick={() => void amsDetailExit.requestExit(() => amsDetailEditor.reset(), { title: '이 월별 입력을 취소할까요?', description: '저장하지 않은 이 대상의 입력만 지웁니다. 다른 입력은 유지합니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true })}>이 입력 취소</Button></div> : null}
            </>}
            sectionId={`${workspaceId}-ams-monthly`}
            year={currentData.summary.year}
            canWrite={canEditSourceWorkspace && amsDetailMatches && !mutationBusy}
            canConfirm={canConfirmCostPlan && workspaceReady && amsDetailMatches && !amsDetailEditor.dirty && !mutationBusy}
            rows={amsExternalRows}
            selectedRow={amsDetailMatches ? selectedAmsExternalRow : undefined}
            selectedRowKey={selectedAmsExternalRowKey}
            monthlyPlanAmounts={amsExternalMonthlyPlanAmounts}
            monthlyActualAmounts={amsExternalMonthlyActualAmounts}
            planInputTotal={amsExternalPlanInputTotal}
            actualInputTotal={amsExternalActualInputTotal}
            isSaving={isSavingAmsExternalCost}
            isWorkflowBusy={isSavingAmsExternalWorkflow}
            notice={amsExternalSaveNotice}
            error={amsExternalSaveError}
            onSelectRow={key => { if (key !== selectedAmsExternalRow?.key) void amsDetailExit.requestExit(() => { amsDetailEditor.reset(); setSelectedAmsExternalRowKey(key); }); }}
            onChangePlan={updateAmsExternalMonthlyPlanAmount}
            onChangeActual={updateAmsExternalMonthlyActualAmount}
            onSave={() => void saveAmsExternalMonthlyInput()}
            onConfirm={() => void runAmsExternalWorkflow('confirm')}
            onReopen={() => void runAmsExternalWorkflow('reopen')}
          />
          <AccountingPaymentHandoffPanel
            sectionId={`${workspaceId}-accounting`}
            canRecord={accountingAdmission.canRecord}
            canExecute={accountingAdmission.canExecute}
            readVerified={accountingReadVerified}
            recovery={<>
              {!accountingMainVerified ? <SsooErrorNotice message={isReloading ? '원가 조회를 확인하고 있습니다. 완료 후 인계 작업을 진행할 수 있습니다.' : '원가 조회가 확인되지 않아 인계 작업을 할 수 없습니다.'} actions={[{ label: '원가 다시 조회', onClick: () => void reloadPreview.current(), disabled: mutationBusy || isReloading }]} /> : null}
              {!accountingReadVerified ? <SsooErrorNotice message={accountingPaymentError ?? (isLoadingAccountingPayment ? '현재 회계·지급 대상을 확인하고 있습니다.' : '현재 조건의 회계·지급 대상을 다시 확인해 주세요.')} actions={[{ label: '회계·지급 다시 조회', onClick: () => void reloadAccountingPaymentPreview.current(), disabled: mutationBusy || isLoadingAccountingPayment }]} /> : null}
              {domainAccessError || domainAccessLoading || !domainAccess ? <SsooErrorNotice message={domainAccessError ?? '회계·지급 작업 권한을 확인하고 있습니다.'} actions={[{ label: '권한 다시 조회', onClick: retryDomainAccess, disabled: mutationBusy || domainAccessLoading }]} /> : !canConfirmCostPlan ? <SsooErrorNotice message="원가 확정 및 회계·지급 작업 권한이 없습니다." actions={[{ label: '권한 다시 조회', onClick: retryDomainAccess, disabled: mutationBusy }]} /> : null}
              {visibleAccountingPreview && !accountingReadVerified && accountingPaymentSnapshot ? <p className="text-sm text-muted-foreground">{accountingPaymentSnapshot.kind === 'mutation' ? '작업 완료 결과 · 현재 조회 재확인 필요' : '이전 회계·지급 조회 결과'} · {previewScopeLabel(accountingPaymentSnapshot.query)}</p> : null}
            </>}
            preview={visibleAccountingPreview}
            isLoading={isLoadingAccountingPayment}
            isSaving={isSavingAccountingPayment}
            isRecordingEvidence={isRecordingAccountingPaymentEvidence}
            notice={accountingFeedbackOwner.current === previewOwner ? accountingPaymentNotice : null}
            error={accountingFeedbackOwner.current === previewOwner ? accountingMutationError : null}
            onSave={() => void createAccountingPaymentHandoff()}
            onExecute={() => void executeAccountingPayment()}
          />
          <CostPlanTable rows={currentData.rows} isLoading={isReloading} />
          <div className="border-t px-4 py-3 text-xs text-muted-foreground">
            {currentData.summary.rowCount}개 후보 · 내부원가 월별 입력 {currentData.summary.internalCostInputRowCount}개 · 내부원가 확정 {currentData.summary.internalCostConfirmedRowCount}개 · AMS 업체 매핑 {currentData.summary.amsMappedCount}개 · AMS 외부원가 입력 {currentData.summary.amsExternalCostInputRowCount}개 · AMS 정산 확정 {currentData.summary.amsExternalCostConfirmedRowCount}개
          </div>
      </SsooWorkspaceSection>

    {internalDetailExit.dialog}{amsMappingExit.dialog}{amsDetailExit.dialog}{exitConfirmation}{amsVendorDeleteConfirmation}</SsooWorkspacePage>
  );
}

function SourceCostYearForm({
  onSubmit,
  onOptionsChange,
  ownerOrganizationId,
  id,
  label,
  year,
  yearOptions,
  sourceSurface,
}: {
  onSubmit: (form: HTMLFormElement) => void;
  onOptionsChange?: (snapshot: BmsBusinessOrganizationOptionsSnapshot) => void;
  ownerOrganizationId?: string;
  id: string;
  label: string;
  year: number;
  yearOptions: number[];
  sourceSurface: 'internal-cost' | 'ams-vendor' | 'ams-cost';
}) {
  return (
    <form action="/cost-plan" onSubmit={event => { event.preventDefault(); onSubmit(event.currentTarget); }}><SsooWorkspaceFilters>
      <BusinessOrganizationFilter value={ownerOrganizationId} onOptionsChange={onOptionsChange} />
      <Input type="hidden" name="sourceSurface" value={sourceSurface} />
      <SsooWorkspaceFilterField label={label} htmlFor={id}>
        <NativeSelect id={id} name="year" defaultValue={String(year)}>{yearOptions.map((option) => <option key={option} value={option}>{option}년</option>)}</NativeSelect>
      </SsooWorkspaceFilterField>
      <Button type="submit" variant="outline">조회</Button>
    </SsooWorkspaceFilters></form>
  );
}

function InternalCostSourceGridPanel({
  sectionId,
  canWrite,
  targetYear,
  boundaryNotice,
  drafts,
  isSaving,
  notice,
  error,
  onChange,
  onPaste,
  onSave,
  sourceCompatible = false,
}: {
  sectionId?: string;
  canWrite: boolean;
  targetYear: number;
  boundaryNotice: string;
  drafts: InternalCostSourceGridDraftItem[];
  isSaving: boolean;
  notice: string | null;
  error: string | null;
  onChange: (itemIndex: number, type: 'plan' | 'actual', monthIndex: number, value: string) => void;
  onPaste: (itemIndex: number, type: 'plan' | 'actual', monthIndex: number, text: string) => void;
  onSave: () => void;
  sourceCompatible?: boolean;
}) {
  const monthlyPlanTotals = Array.from({ length: 12 }, (_, monthIndex) => (
    drafts.reduce((sum, item) => sum + sumInternalCostSourceValues([item.planValues[monthIndex] ?? '']), 0)
  ));
  const monthlyActualTotals = Array.from({ length: 12 }, (_, monthIndex) => (
    drafts.reduce((sum, item) => sum + sumInternalCostSourceValues([item.actualValues[monthIndex] ?? '']), 0)
  ));
  const planTotal = monthlyPlanTotals.reduce((sum, amount) => sum + amount, 0);
  const actualTotal = monthlyActualTotals.reduce((sum, amount) => sum + amount, 0);

  return (
    <div className="border-b p-4" data-testid="internal-cost-source-grid" id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '항목별 내부원가' : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{sourceCompatible ? '월별 내부원가 입력' : `${targetYear}년 내부원가 등록 · 원본 5개 항목`}</h2>
          {!sourceCompatible ? <p className="mt-1 text-xs text-muted-foreground">{boundaryNotice}</p> : null}
          <p className="mt-1 text-xs text-muted-foreground">엑셀의 탭/줄바꿈 셀을 선택한 월부터 붙여넣을 수 있습니다. 행 순서는 각 항목의 계획, 실적입니다.</p>
        </div>
        {!sourceCompatible ? (
        <Button type="button" onClick={onSave} disabled={!canWrite || isSaving}>
          <Save className="mr-2 h-4 w-4" />
          {isSaving ? '저장 중' : '원본 5개 항목 저장'}
        </Button>
        ) : null}
      </div>

      {notice ? <div className="mt-3 text-sm text-ssoo-info">{notice}</div> : null}
      {error ? (
        <SsooErrorNotice className="mt-3 gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </SsooErrorNotice>
      ) : null}

      <div className="mt-4 overflow-x-auto rounded-md border">
        <Table density="compact" className="w-[1860px] min-w-[1860px] table-fixed border-collapse">
          <colgroup><col style={{ width: 132 }} /><col style={{ width: 64 }} />{Array.from({ length: 13 }, (_, index) => <col key={index} style={{ width: 128 }} />)}</colgroup>
          <TableHeader className="bg-muted/60 text-muted-foreground">
            {sourceCompatible ? <TableRow><TableHead align="right" colSpan={15} className="border-b  font-normal">단위: 원</TableHead></TableRow> : null}
            <TableRow>
              <TableHead className="md:sticky md:left-0 z-20 w-[132px] border-b border-r bg-muted text-left">항목</TableHead>
              <TableHead className="md:sticky md:left-[132px] z-20 w-[64px] border-b border-r bg-muted text-left">구분</TableHead>
              {Array.from({ length: 12 }, (_, index) => <TableHead align="right" key={index} className="min-w-[128px] border-b border-r">{index + 1}월</TableHead>)}
              <TableHead align="right" className="min-w-[128px] border-b">합계</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {drafts.flatMap((item, itemIndex) => (['plan', 'actual'] as const).map((type) => {
              const values = type === 'plan' ? item.planValues : item.actualValues;
              const rowTotal = sumInternalCostSourceValues(values);
              return (
                <TableRow key={`${item.itemCode}-${type}`} className={type === 'actual' ? 'border-b bg-muted/20' : ''}>
                  {type === 'plan' ? (
                    <TableHead rowSpan={2} className="md:sticky md:left-0 z-10 border-r border-b bg-card text-left font-semibold text-foreground">{item.itemName}</TableHead>
                  ) : null}
                  <TableHead className="md:sticky md:left-[132px] z-10 border-r bg-card text-left font-medium text-muted-foreground">{type === 'plan' ? '계획' : '실적'}</TableHead>
                  {values.map((value, monthIndex) => (
                    <TableCell layout="control" key={monthIndex} className="border-r">
                      <Input variant="gridCell"
                        type="text"
                        inputMode="numeric"
                        aria-label={`${item.itemName} ${type === 'plan' ? '계획' : '실적'} ${monthIndex + 1}월`}
                        value={value}
                        placeholder="0"
                        disabled={!canWrite || isSaving}
                        className=" text-right tabular-nums"
                        onChange={(event) => onChange(itemIndex, type, monthIndex, event.target.value)}
                        onPaste={(event) => {
                          event.preventDefault();
                          onPaste(itemIndex, type, monthIndex, event.clipboardData.getData('text'));
                        }}
                      />
                    </TableCell>
                  ))}
                  <TableCell className="text-right font-semibold tabular-nums">{formatInternalSourceAmount(rowTotal)}</TableCell>
                </TableRow>
              );
            }))}
            <InternalCostSourceSummaryRow label="소계" typeLabel="계획" values={monthlyPlanTotals} total={planTotal} />
            <InternalCostSourceSummaryRow label="" typeLabel="실적" values={monthlyActualTotals} total={actualTotal} />
            <InternalCostSourceSummaryRow
              label="차이"
              typeLabel="계획-실적"
              values={monthlyPlanTotals.map((amount, index) => amount - monthlyActualTotals[index])}
              total={planTotal - actualTotal}
              difference
            />
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function InternalCostSourceSummaryRow({
  label,
  typeLabel,
  values,
  total,
  difference = false,
}: {
  label: string;
  typeLabel: string;
  values: number[];
  total: number;
  difference?: boolean;
}) {
  return (
    <TableRow className={difference ? 'border-t-2 bg-ssoo-info-bg font-semibold' : 'border-t bg-muted/40 font-semibold'}>
      <TableHead className={`md:sticky md:left-0 z-10 border-r text-left ${difference ? 'bg-ssoo-info-bg' : 'bg-muted'}`}>{label}</TableHead>
      <TableHead className={`md:sticky md:left-[132px] z-10 border-r text-left ${difference ? 'bg-ssoo-info-bg' : 'bg-muted'}`}>{typeLabel}</TableHead>
      {values.map((value, index) => (
        <TableCell key={index} className={`border-r text-right tabular-nums ${difference ? internalSourceDifferenceTone(value) :''}`}>{formatInternalSourceAmount(value)}</TableCell>
      ))}
      <TableCell className={`text-right tabular-nums ${difference ? internalSourceDifferenceTone(total) :''}`}>{formatInternalSourceAmount(total)}</TableCell>
    </TableRow>
  );
}

function formatInternalSourceAmount(value: number) {
  return value === 0 ? '-' : Math.round(value).toLocaleString('ko-KR');
}

function internalSourceDifferenceTone(value: number) {
  return value > 0 ? 'text-ssoo-info' : value < 0 ? 'text-ssoo-danger' : 'text-muted-foreground';
}

function MonthlyCostSummary({ months }: { months: BmsCostPlanPreviewMonth[] }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 border-b p-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
      {months.map((month) => (
        <div key={month.month} className="min-w-0 rounded-md border bg-ssoo-content-bg px-3 py-2">
          <div className="text-sm font-semibold text-foreground">{month.month}월</div>
          <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-1 break-words text-xs text-muted-foreground">
            <span>내부</span>
            <span className="text-right font-medium text-foreground">{formatWon(month.pipelineInternalCostAmount + month.contractInternalCostAmount)}</span>
            <span>입력계획</span>
            <span className="text-right font-medium text-foreground">{formatWon(month.internalCostPlanInputAmount)}</span>
            <span>입력실적</span>
            <span className="text-right font-medium text-foreground">{formatWon(month.internalCostActualInputAmount)}</span>
            <span>외부계획</span>
            <span className="text-right font-medium text-foreground">{formatWon(month.externalCostPlanCandidateAmount)}</span>
            <span>외부실적</span>
            <span className="text-right font-medium text-foreground">{formatWon(month.contractExternalActualAmount)}</span>
            <span>AMS입력</span>
            <span className="text-right font-medium text-foreground">{formatWon(month.amsExternalCostPlanInputAmount)}</span>
            <span>AMS실적</span>
            <span className="text-right font-medium text-foreground">{formatWon(month.amsExternalCostActualInputAmount)}</span>
            <span>Gap</span>
            <span className={`text-right font-medium ${month.externalCostGapAmount < 0 ? 'text-ssoo-danger' : 'text-ssoo-info'}`}>{formatWon(month.externalCostGapAmount)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function InternalMonthlyInputPanel({
  sectionId,
  contextNotice,
  year,
  canWrite,
  canConfirm,
  rows,
  selectedRow,
  selectedRowKey,
  monthlyPlanAmounts,
  monthlyActualAmounts,
  planInputTotal,
  actualInputTotal,
  isSaving,
  isWorkflowBusy,
  notice,
  error,
  onSelectRow,
  onChangePlan,
  onChangeActual,
  onSave,
  onConfirm,
  onReopen,
}: {
  sectionId?: string;
  contextNotice?: ReactNode;
  year: number;
  canWrite: boolean;
  canConfirm: boolean;
  rows: BmsCostPlanPreviewRow[];
  selectedRow: BmsCostPlanPreviewRow | undefined;
  selectedRowKey: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  planInputTotal: number;
  actualInputTotal: number;
  isSaving: boolean;
  isWorkflowBusy: boolean;
  notice: string | null;
  error: string | null;
  onSelectRow: (key: string) => void;
  onChangePlan: (index: number, value: string) => void;
  onChangeActual: (index: number, value: string) => void;
  onSave: () => void;
  onConfirm: () => void;
  onReopen: () => void;
}) {
  const gapTotal = actualInputTotal - planInputTotal;
  const isConfirmed = selectedRow?.internalCostInputStatus === 'confirmed';
  return (
    <div className="border-b p-4" id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '내부원가 월별' : undefined}>
      <h2 className="mb-3 text-sm font-semibold text-foreground">내부원가 월별</h2>
      {contextNotice}
      <SsooFormGrid columns={2}>
        <SsooField label="내부원가 입력 기준"><NativeSelect
            value={selectedRowKey}

            disabled={rows.length === 0 || isSaving}
            onChange={(event) => onSelectRow(event.target.value)}
          >
            {rows.length === 0 ? <option value="">입력 후보 없음</option> : null}
            {rows.map((row) => (
              <option key={row.key} value={row.key}>
                {[row.businessType, row.industryLine, row.ownerName, row.wbsCode ?? 'Pipeline'].join(' / ')}
              </option>
            ))}
          </NativeSelect>
        </SsooField>
        <SsooFormRegion><div className="grid w-full min-w-0 grid-cols-2 gap-2 text-xs text-muted-foreground xl:max-w-[420px] xl:grid-cols-4">
          <InputMetric label="계획" value={formatWon(planInputTotal)} />
          <InputMetric label="실적" value={formatWon(actualInputTotal)} />
          <InputMetric label="Gap" value={formatWon(gapTotal)} tone={gapTotal < 0 ? 'danger' : 'info'} />
          <InputMetric label="상태" value={selectedRow ? internalInputStatusLabels[selectedRow.internalCostInputStatus] : '-'} tone={isConfirmed ? 'info' : undefined} />
        </div></SsooFormRegion>
        <SsooFormRegion><Button type="button" onClick={onSave} disabled={!canWrite || !selectedRow || isConfirmed || isSaving || isWorkflowBusy}>
          <Save className="mr-2 h-4 w-4" />
          {isSaving ? '저장 중' : '내부원가 월별 저장'}
        </Button></SsooFormRegion>
        {selectedRow?.internalCostInputId ? (
          isConfirmed ? (
            <SsooFormRegion><Button variant="outline" type="button" onClick={onReopen} disabled={!canConfirm || isSaving || isWorkflowBusy}>
              <RotateCcw className="mr-2 h-4 w-4" />
              {isWorkflowBusy ? '처리 중' : '확정 해제'}
            </Button></SsooFormRegion>
          ) : (
            <SsooFormRegion><Button variant="outline" type="button" onClick={onConfirm} disabled={!canConfirm || isSaving || isWorkflowBusy}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              {isWorkflowBusy ? '처리 중' : '내부원가 확정'}
            </Button></SsooFormRegion>
          )
        ) : null}
      </SsooFormGrid>

      {notice ? <div className="mt-3 text-sm text-ssoo-info">{notice}</div> : null}
      {error ? (
        <SsooErrorNotice className="mt-3 gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </SsooErrorNotice>
      ) : null}

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-2 xl:grid-cols-2 2xl:grid-cols-3">
        {monthlyPlanAmounts.map((planAmount, index) => (
          <div key={index} className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] items-end gap-2">
            <div className="pb-2 text-sm font-semibold text-foreground">{index + 1}월</div>
            <SsooField label="계획 (원)"><Input
                aria-label={`내부원가 ${year}년 ${index + 1}월 계획 (원)`}
                type="number"
                min={0}
                value={planAmount}

                disabled={!canWrite || !selectedRow || isConfirmed || isSaving || isWorkflowBusy}
                onChange={(event) => onChangePlan(index, event.target.value)}
              />
            </SsooField>
            <SsooField label="실적 (원)"><Input
                aria-label={`내부원가 ${year}년 ${index + 1}월 실적 (원)`}
                type="number"
                min={0}
                value={monthlyActualAmounts[index] ?? 0}

                disabled={!canWrite || !selectedRow || isConfirmed || isSaving || isWorkflowBusy}
                onChange={(event) => onChangeActual(index, event.target.value)}
              />
            </SsooField>
          </div>
        ))}
      </div>
    </div>
  );
}

function AmsSourceVendorPanel({
  sectionId,
  canWrite,
  workspace,
  vendorName,
  isSaving,
  notice,
  error,
  onChangeVendorName,
  onCreate,
  onDelete,
  onToggleWbs,
  sourceCompatible = false,
}: {
  sectionId?: string;
  canWrite: boolean;
  workspace: BmsCostPlanAmsSourceWorkspace;
  vendorName: string;
  isSaving: boolean;
  notice: string | null;
  error: string | null;
  onChangeVendorName: (value: string) => void;
  onCreate: () => void;
  onDelete: (vendorId: string, vendorName: string) => void;
  onToggleWbs: (vendorId: string, wbsCode: string, checked: boolean) => void;
  sourceCompatible?: boolean;
}) {
  return (
    <div className="border-b p-4" data-testid="ams-source-vendor-panel" id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '공급업체·WBS' : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{sourceCompatible ? '공급업체 관리' : `${workspace.targetYear}년 AMS 공급업체 관리 · 원본 다중 WBS`}</h2>
          {!sourceCompatible ? <p className="mt-1 text-xs text-muted-foreground">{workspace.boundaryNotice}</p> : null}
        </div>
        <div className="flex w-full min-w-0 flex-wrap gap-2 sm:max-w-[420px]">
          <Input
            aria-label="AMS 공급업체명"
            className="min-w-0 flex-[1_1_180px]"
            value={vendorName}
            maxLength={200}
            placeholder="공급업체명"
            disabled={!canWrite || isSaving}
            onChange={(event) => onChangeVendorName(event.target.value)}
          />
          <Button type="button" onClick={onCreate} disabled={!canWrite || isSaving}>
            {!sourceCompatible ? <Plus className="mr-2 h-4 w-4" /> : null}{sourceCompatible ? '+ 업체 추가' : '업체 추가'}
          </Button>
        </div>
      </div>

      {notice ? <div className="mt-3 text-sm text-ssoo-info">{notice}</div> : null}
      {error ? <SsooErrorNotice className="mt-3 gap-2"><AlertCircle className="h-4 w-4" />{error}</SsooErrorNotice> : null}

      {workspace.vendors.length === 0 ? (
        <div data-bms-empty="ams-vendor" className="mt-4 rounded-md border bg-muted/20 px-4 py-5 text-sm text-muted-foreground">등록된 공급업체가 없습니다. &quot;+ 업체 추가&quot;로 추가하세요.</div>
      ) : (
        <div className="mt-4 grid gap-3 xl:grid-cols-2">
          {workspace.vendors.map((vendor) => {
            const selected = new Set(vendor.wbs.map((mapping) => mapping.wbsCode));
            const choices = [...workspace.eligibleWbs, ...vendor.wbs
              .filter((mapping) => !workspace.eligibleWbs.some((item) => item.wbsCode === mapping.wbsCode))
              .map((mapping) => ({ wbsCode: mapping.wbsCode, label: `${mapping.wbsCode} (현재 AMS 연결 대상 아님 · 해제 가능)` }))];
            return (
              <div key={vendor.id} className="min-w-0 rounded-md border p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="min-w-0 break-words font-semibold text-foreground">{vendor.vendorName}</span>
                  <Button variant="outline" size="sm" type="button" disabled={!canWrite || isSaving} onClick={() => onDelete(vendor.id, vendor.vendorName)}>
                    <Trash2 className="mr-2 h-4 w-4" />삭제
                  </Button>
                </div>
                <div className="mt-3 text-xs font-medium text-muted-foreground">WBS코드 선택 (AMS 확정 계약)</div>
                {choices.length === 0 ? (
                  <div className="mt-2 text-xs text-muted-foreground">확정된 AMS 계약의 WBS코드가 없습니다.</div>
                ) : (
                  <div className="mt-2 grid gap-2">
                    {choices.map((wbs) => (
                      <label key={wbs.wbsCode} className="flex cursor-pointer items-start gap-2 text-sm text-foreground">
                        <Checkbox
                          aria-label={`${vendor.vendorName} ${wbs.wbsCode} 매핑`}
                          checked={selected.has(wbs.wbsCode)}
                          disabled={!canWrite || isSaving}
                          onCheckedChange={(checked) => onToggleWbs(vendor.id, wbs.wbsCode, checked === true)}
                        />
                        <span className="min-w-0 break-words">{wbs.label}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AmsSourceExternalCostPanel({
  sectionId,
  canWrite,
  vendorCount,
  targetYear,
  drafts,
  isSaving,
  notice,
  error,
  onChange,
  onPaste,
  onSave,
  sourceCompatible = false,
}: {
  sectionId?: string;
  canWrite: boolean;
  vendorCount: number;
  targetYear: number;
  drafts: AmsSourceGridDraftRow[];
  isSaving: boolean;
  notice: string | null;
  error: string | null;
  onChange: (rowIndex: number, type: 'plan' | 'actual', monthIndex: number, value: string) => void;
  onPaste: (rowIndex: number, type: 'plan' | 'actual', monthIndex: number, text: string) => void;
  onSave: () => void;
  sourceCompatible?: boolean;
}) {
  const vendorRowCounts = new Map<string, number>();
  drafts.forEach((row) => vendorRowCounts.set(row.vendorId, (vendorRowCounts.get(row.vendorId) ?? 0) + 1));
  const firstVendorRows = new Set<string>();
  return (
    <div className="border-b p-4" data-testid="ams-source-external-grid" id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? 'AMS 연간 외부원가' : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{sourceCompatible ? '업체·WBS별 월별 입력' : `${targetYear}년 AMS 연간 외부원가 · 업체×WBS`}</h2>
          <p className="mt-1 text-xs text-muted-foreground">월별 계획·실적을 입력하면 차이(실적-계획)가 자동 계산됩니다. 붙여넣기는 선택한 계획/실적 유형을 유지해 다음 업체-WBS 행으로 이어집니다.</p>
        </div>
        {!sourceCompatible ? (
        <Button type="button" disabled={!canWrite || isSaving || drafts.length === 0} onClick={onSave}>
          <Save className="mr-2 h-4 w-4" />{isSaving ? '저장 중' : 'AMS 연간 외부원가 저장'}
        </Button>
        ) : null}
      </div>
      {notice ? <div className="mt-3 text-sm text-ssoo-info">{notice}</div> : null}
      {error ? <SsooErrorNotice className="mt-3 gap-2"><AlertCircle className="h-4 w-4" />{error}</SsooErrorNotice> : null}
      {drafts.length === 0 ? (
        <div data-bms-empty="ams-cost" className="mt-4 rounded-md border bg-muted/20 px-4 py-5 text-sm text-muted-foreground">공급업체 관리에서 먼저 업체와 WBS를 등록하세요.</div>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-md border">
          <Table density="compact" className="w-[5212px] min-w-[5212px] table-fixed border-collapse [&_td]:whitespace-nowrap">
            <colgroup>
              <col style={{ width: 120 }} />
              <col style={{ width: 100 }} />
              {Array.from({ length: 39 }, (_, index) => <col key={index} style={{ width: 128 }} />)}
            </colgroup>
            <TableHeader className="bg-muted/60 text-muted-foreground">
              <TableRow>
                <TableHead rowSpan={2} className="md:sticky md:left-0 z-30 min-w-[120px] border-b border-r bg-muted">공급업체</TableHead>
                <TableHead rowSpan={2} className="md:sticky md:left-[120px] z-30 min-w-[100px] border-b border-r-2 bg-muted">WBS코드</TableHead>
                {Array.from({ length: 12 }, (_, index) => <TableHead key={index} colSpan={3} className="min-w-[384px] border-b border-r">{index + 1}월</TableHead>)}
                <TableHead colSpan={3} className="min-w-[384px] border-b">합계</TableHead>
              </TableRow>
              <TableRow>
                {Array.from({ length: 13 }, (_, index) => (
                  <Fragment key={index}>
                    <TableHead align="right" className="min-w-[128px] border-b border-r">계획</TableHead>
                    <TableHead align="right" className="min-w-[128px] border-b border-r">실적</TableHead>
                    <TableHead align="right" className="min-w-[128px] border-b border-r  text-ssoo-info">차이</TableHead>
                  </Fragment>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {drafts.map((row, rowIndex) => {
                const firstForVendor = !firstVendorRows.has(row.vendorId);
                firstVendorRows.add(row.vendorId);
                const planTotal = sumAmsSourceValues(row.planValues);
                const actualTotal = sumAmsSourceValues(row.actualValues);
                return (
                  <TableRow key={`${row.vendorId}-${row.wbsCode}`} className="border-b">
                    {firstForVendor ? (
                      <TableHead align="center" rowSpan={vendorRowCounts.get(row.vendorId)} className="md:sticky md:left-0 z-20 border-r bg-card  font-semibold">{row.vendorName}</TableHead>
                    ) : null}
                    <TableHead className="md:sticky md:left-[120px] z-20 border-r-2 bg-card font-mono text-caption-2xs">{row.wbsCode}</TableHead>
                    {Array.from({ length: 12 }, (_, monthIndex) => {
                      const plan = row.planValues[monthIndex] ?? '';
                      const actual = row.actualValues[monthIndex] ?? '';
                      const difference = sumAmsSourceValues([actual]) - sumAmsSourceValues([plan]);
                      return (
                        <Fragment key={monthIndex}>
                          <AmsSourceAmountCell row={row} rowIndex={rowIndex} type="plan" monthIndex={monthIndex} value={plan} isSaving={!canWrite || isSaving} onChange={onChange} onPaste={onPaste} />
                          <AmsSourceAmountCell row={row} rowIndex={rowIndex} type="actual" monthIndex={monthIndex} value={actual} isSaving={!canWrite || isSaving} onChange={onChange} onPaste={onPaste} actual />
                          <TableCell className={`border-r bg-ssoo-warning-bg text-right tabular-nums ${internalSourceDifferenceTone(difference)}`}>{formatInternalSourceAmount(difference)}</TableCell>
                        </Fragment>
                      );
                    })}
                    <TableCell className="border-r bg-muted/30 text-right font-semibold tabular-nums">{formatInternalSourceAmount(planTotal)}</TableCell>
                    <TableCell className="border-r bg-muted/30 text-right font-semibold tabular-nums">{formatInternalSourceAmount(actualTotal)}</TableCell>
                    <TableCell className={`bg-ssoo-warning-bg text-right font-semibold tabular-nums ${internalSourceDifferenceTone(actualTotal - planTotal)}`}>{formatInternalSourceAmount(actualTotal - planTotal)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
      <div className="mt-2 text-xs text-muted-foreground">{vendorCount}개 업체 · {drafts.length}개 WBS</div>
    </div>
  );
}

function AmsSourceAmountCell({
  row,
  rowIndex,
  type,
  monthIndex,
  value,
  isSaving,
  onChange,
  onPaste,
  actual = false,
}: {
  row: AmsSourceGridDraftRow;
  rowIndex: number;
  type: 'plan' | 'actual';
  monthIndex: number;
  value: string;
  isSaving: boolean;
  onChange: (rowIndex: number, type: 'plan' | 'actual', monthIndex: number, value: string) => void;
  onPaste: (rowIndex: number, type: 'plan' | 'actual', monthIndex: number, text: string) => void;
  actual?: boolean;
}) {
  return (
    <TableCell layout="control" className={`border-r ${actual ?'bg-ssoo-info-bg':''}`}>
      <Input variant="gridCell"
        type="text"
        inputMode="numeric"
        aria-label={`${row.vendorName} ${row.wbsCode} ${type === 'plan' ? '계획' : '실적'} ${monthIndex + 1}월`}
        value={value}
        placeholder="0"
        disabled={isSaving}
        className=" border-transparent bg-transparent text-right tabular-nums"
        onChange={(event) => onChange(rowIndex, type, monthIndex, event.target.value)}
        onPaste={(event) => {
          event.preventDefault();
          onPaste(rowIndex, type, monthIndex, event.clipboardData.getData('text'));
        }}
      />
    </TableCell>
  );
}

function AmsVendorMappingPanel({
  sectionId,
  contextNotice,
  canWrite,
  rows,
  selectedRow,
  selectedRowKey,
  vendorName,
  vendorContractNo,
  isSaving,
  notice,
  error,
  onSelectRow,
  onChangeVendorName,
  onChangeVendorContractNo,
  onSave,
}: {
  sectionId?: string;
  contextNotice?: ReactNode;
  canWrite: boolean;
  rows: BmsCostPlanPreviewRow[];
  selectedRow: BmsCostPlanPreviewRow | undefined;
  selectedRowKey: string;
  vendorName: string;
  vendorContractNo: string;
  isSaving: boolean;
  notice: string | null;
  error: string | null;
  onSelectRow: (key: string) => void;
  onChangeVendorName: (value: string) => void;
  onChangeVendorContractNo: (value: string) => void;
  onSave: () => void;
}) {
  return (
    <div className="border-b p-4" id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? 'AMS 업체 매핑' : undefined}>
      <h2 className="mb-3 text-sm font-semibold text-foreground">AMS 업체 매핑</h2>
      {contextNotice}
      <SsooFormGrid columns={2}>
        <SsooField label="AMS 매핑 기준"><NativeSelect
            value={selectedRowKey}

            disabled={rows.length === 0 || isSaving}
            onChange={(event) => onSelectRow(event.target.value)}
          >
            {rows.length === 0 ? <option value="">매핑 후보 없음</option> : null}
            {rows.map((row) => (
              <option key={row.key} value={row.key}>
                {[row.businessType, row.industryLine, row.ownerName, row.wbsCode].join(' / ')}
              </option>
            ))}
          </NativeSelect>
        </SsooField>
        <SsooField label="업체명"><Input
            value={vendorName}

            maxLength={200}
            disabled={!canWrite || !selectedRow || isSaving}
            onChange={(event) => onChangeVendorName(event.target.value)}
          />
        </SsooField>
        <SsooField label="계약/발주 번호"><Input
            value={vendorContractNo}

            maxLength={120}
            disabled={!canWrite || !selectedRow || isSaving}
            onChange={(event) => onChangeVendorContractNo(event.target.value)}
          />
        </SsooField>
        <SsooFormRegion><div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <InputMetric label="매핑" value={selectedRow ? amsMappingLabels[selectedRow.amsMappingStatus] : '-'} />
          <InputMetric label="Ready" value={selectedRow ? amsReadinessLabels[selectedRow.amsReadiness] : '-'} />
        </div></SsooFormRegion>
        <SsooFormRegion><Button type="button" onClick={onSave} disabled={!canWrite || !selectedRow || !selectedRow.wbsCode || isSaving}>
          <Save className="mr-2 h-4 w-4" />
          {isSaving ? '저장 중' : 'AMS 업체 매핑 저장'}
        </Button></SsooFormRegion>
      </SsooFormGrid>

      {notice ? <div className="mt-3 text-sm text-ssoo-info">{notice}</div> : null}
      {error ? (
        <SsooErrorNotice className="mt-3 gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </SsooErrorNotice>
      ) : null}
    </div>
  );
}

function AmsExternalMonthlyInputPanel({
  sectionId,
  contextNotice,
  year,
  canWrite,
  canConfirm,
  rows,
  selectedRow,
  selectedRowKey,
  monthlyPlanAmounts,
  monthlyActualAmounts,
  planInputTotal,
  actualInputTotal,
  isSaving,
  isWorkflowBusy,
  notice,
  error,
  onSelectRow,
  onChangePlan,
  onChangeActual,
  onSave,
  onConfirm,
  onReopen,
}: {
  sectionId?: string;
  contextNotice?: ReactNode;
  year: number;
  canWrite: boolean;
  canConfirm: boolean;
  rows: BmsCostPlanPreviewRow[];
  selectedRow: BmsCostPlanPreviewRow | undefined;
  selectedRowKey: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  planInputTotal: number;
  actualInputTotal: number;
  isSaving: boolean;
  isWorkflowBusy: boolean;
  notice: string | null;
  error: string | null;
  onSelectRow: (key: string) => void;
  onChangePlan: (index: number, value: string) => void;
  onChangeActual: (index: number, value: string) => void;
  onSave: () => void;
  onConfirm: () => void;
  onReopen: () => void;
}) {
  const gapTotal = actualInputTotal - planInputTotal;
  const isConfirmed = selectedRow?.amsExternalCostInputStatus === 'confirmed';
  return (
    <div className="border-b p-4" id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '외부원가 월별' : undefined}>
      <h2 className="mb-3 text-sm font-semibold text-foreground">외부원가 월별</h2>
      {contextNotice}
      <SsooFormGrid columns={2}>
        <SsooField label="AMS 외부원가 입력 기준"><NativeSelect
            value={selectedRowKey}

            disabled={rows.length === 0 || isSaving || isWorkflowBusy}
            onChange={(event) => onSelectRow(event.target.value)}
          >
            {rows.length === 0 ? <option value="">입력 후보 없음</option> : null}
            {rows.map((row) => (
              <option key={row.key} value={row.key}>
                {[row.businessType, row.industryLine, row.ownerName, row.wbsCode, row.amsVendorName].join(' / ')}
              </option>
            ))}
          </NativeSelect>
        </SsooField>
        <SsooFormRegion><div className="grid w-full min-w-0 grid-cols-2 gap-2 text-xs text-muted-foreground xl:max-w-[420px] xl:grid-cols-4">
          <InputMetric label="상태" value={selectedRow ? amsExternalInputStatusLabels[selectedRow.amsExternalCostInputStatus] : '-'} tone={isConfirmed ? 'info' : undefined} />
          <InputMetric label="계획" value={formatWon(planInputTotal)} />
          <InputMetric label="실적" value={formatWon(actualInputTotal)} />
          <InputMetric label="Gap" value={formatWon(gapTotal)} tone={gapTotal < 0 ? 'danger' : 'info'} />
        </div></SsooFormRegion>
        <SsooFormRegion><div className="flex flex-wrap gap-2">
          {selectedRow?.amsExternalCostInputId ? (
            isConfirmed ? (
              <Button type="button" variant="outline" onClick={onReopen} disabled={!canConfirm || isSaving || isWorkflowBusy}>
                <RotateCcw className="mr-2 h-4 w-4" />
                {isWorkflowBusy ? '처리 중' : '정산 확정 해제'}
              </Button>
            ) : (
              <Button type="button" variant="outline" onClick={onConfirm} disabled={!canConfirm || isSaving || isWorkflowBusy}>
                <CheckCircle2 className="mr-2 h-4 w-4" />
                {isWorkflowBusy ? '처리 중' : 'AMS 정산 확정'}
              </Button>
            )
          ) : null}
          <Button type="button" onClick={onSave} disabled={!canWrite || !selectedRow || !selectedRow.wbsCode || !selectedRow.amsVendorName || isSaving || isWorkflowBusy || isConfirmed}>
            <Save className="mr-2 h-4 w-4" />
            {isSaving ? '저장 중' : 'AMS 외부원가 월별 저장'}
          </Button>
        </div></SsooFormRegion>
      </SsooFormGrid>

      {notice ? <div className="mt-3 text-sm text-ssoo-info">{notice}</div> : null}
      {error ? (
        <SsooErrorNotice className="mt-3 gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </SsooErrorNotice>
      ) : null}

      <div className="mt-4 grid min-w-0 grid-cols-1 gap-2 xl:grid-cols-2 2xl:grid-cols-3">
        {monthlyPlanAmounts.map((planAmount, index) => (
          <div key={index} className="grid min-w-0 grid-cols-[44px_minmax(0,1fr)_minmax(0,1fr)] items-end gap-2">
            <div className="pb-2 text-sm font-semibold text-foreground">{index + 1}월</div>
            <SsooField label="계획 (원)"><Input
                aria-label={`AMS 외부원가 ${year}년 ${index + 1}월 계획 (원)`}
                type="number"
                min={0}
                value={planAmount}

                disabled={!canWrite || !selectedRow || isSaving || isWorkflowBusy || isConfirmed}
                onChange={(event) => onChangePlan(index, event.target.value)}
              />
            </SsooField>
            <SsooField label="실적 (원)"><Input
                aria-label={`AMS 외부원가 ${year}년 ${index + 1}월 실적 (원)`}
                type="number"
                min={0}
                value={monthlyActualAmounts[index] ?? 0}

                disabled={!canWrite || !selectedRow || isSaving || isWorkflowBusy || isConfirmed}
                onChange={(event) => onChangeActual(index, event.target.value)}
              />
            </SsooField>
          </div>
        ))}
      </div>
    </div>
  );
}

function AccountingPaymentHandoffPanel({
  sectionId,
  canRecord,
  canExecute,
  readVerified,
  recovery,
  preview,
  isLoading,
  isSaving,
  isRecordingEvidence,
  notice,
  error,
  onSave,
  onExecute,
}: {
  sectionId?: string;
  canRecord: boolean;
  canExecute: boolean;
  readVerified: boolean;
  recovery: ReactNode;
  preview: BmsCostPlanAccountingPaymentPreview | null;
  isLoading: boolean;
  isSaving: boolean;
  isRecordingEvidence: boolean;
  notice: ReactNode;
  error: string | null;
  onSave: () => void;
  onExecute: () => void;
}) {
  const codeLabel = useBmsCodeLabel();
  const visibleLines = preview?.lines.slice(0, 6) ?? [];
  const latestEvidence = preview?.latestHandoff?.executionEvidence ?? [];
  const statusLabels: Record<NonNullable<BmsCostPlanAccountingPaymentPreview['latestHandoff']>['status'], string> = {
    'snapshot-created': '인계 자료 기록',
    'execution-evidence-updated': '실행 결과 기록',
    replaced: '새 자료로 대체',
  };
  return (
    <div className="border-b p-4" id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '회계·지급 인계' : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-3" data-bms-cost-index-actions>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">회계·지급 인계</h2>
            <Badge variant={preview?.readiness === 'ready' ? 'default' : 'outline'}>
              {!readVerified ? '현재 상태 미확인' : preview?.readiness === 'ready' ? '인계 기록 가능' : '확정 내역 필요'}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            확정 원가를 인계 자료로 기록합니다. 시험 실행은 확인용 자료만 생성하며 실제 전표 발행·지급·ERP 반영은 하지 않습니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={onExecute} disabled={!canExecute}>
            <FileCheck2 className="mr-2 h-4 w-4" />
            {isRecordingEvidence ? '시험 실행 중' : '회계·지급 시험 실행'}
          </Button>
          <Button type="button" onClick={onSave} disabled={!canRecord}>
            <FileCheck2 className="mr-2 h-4 w-4" />
            {isSaving ? '기록 중' : '인계 자료 기록'}
          </Button>
        </div>
      </div>

      {notice ? <div className="mt-3 text-sm text-ssoo-info">{notice}</div> : null}
      {error ? (
        <SsooErrorNotice className="mt-3 gap-2">
          <AlertCircle className="h-4 w-4" />
          {error}
        </SsooErrorNotice>
      ) : null}

      {recovery}

      {preview ? (
        <div className="mt-4 grid min-w-0 grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-4">
          <InputMetric label="확정 내역" value={`${preview.lineCount}개`} />
          <InputMetric label="내부원가" value={`${preview.internalLineCount}개`} />
          <InputMetric label="AMS 정산" value={`${preview.amsExternalLineCount}개`} />
          <InputMetric label="정산 합계" value={formatWon(preview.settlementAmountTotal)} tone={preview.settlementAmountTotal > 0 ? 'info' : undefined} />
        </div>
      ) : null}

      {preview?.latestHandoff ? (
        <div className="mt-3 rounded-md border bg-ssoo-content-bg px-3 py-2 text-xs text-muted-foreground">
          <p>최근 인계 자료 · {statusLabels[preview.latestHandoff.status] ?? '상태 확인 필요'} · {preview.latestHandoff.lineCount}개 내역 · {formatWon(preview.latestHandoff.settlementAmountTotal)} · {new Date(preview.latestHandoff.savedAt).toLocaleString('ko-KR')}</p>
          <p>실행 자료 {latestEvidence.length}건</p>
          <SsooWorkspaceDisclosure summary="인계 기록 상세">
            <p className="break-all">기록 ID: {preview.latestHandoff.id} · 상태 코드: {preview.latestHandoff.status}</p>
          </SsooWorkspaceDisclosure>
        </div>
      ) : null}

      {latestEvidence.length > 0 ? (
        <SsooWorkspaceDisclosure summary={`실행 자료 상세 · ${latestEvidence.length}건`}>
          <div className="grid gap-2 md:grid-cols-2">
          {latestEvidence.map((step) => (
            <div key={step.key} className="rounded-md border bg-ssoo-content-bg px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-medium text-foreground">{step.evidenceLabel ?? step.key}</span>
                <span className="text-muted-foreground">{step.recordedAt ? new Date(step.recordedAt).toLocaleString('ko-KR') : '수신 시각 없음'}</span>
              </div>
              <div className="mt-1 break-all text-muted-foreground">{step.evidencePath}</div>
            </div>
          ))}
          </div>
        </SsooWorkspaceDisclosure>
      ) : null}

      {preview?.boundaryNotice ? <SsooWorkspaceDisclosure summary="회계·지급 처리 범위 상세"><p className="text-sm text-muted-foreground">{preview.boundaryNotice}</p></SsooWorkspaceDisclosure> : null}

      {preview?.blockedReasons.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {preview.blockedReasons.map((reason) => (
            <Badge key={reason} variant="outline">{reason}</Badge>
          ))}
        </div>
      ) : null}

      {preview?.unavailableActions.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {preview.unavailableActions.map((action) => (
            <Badge key={action} variant="outline">{action}</Badge>
          ))}
        </div>
      ) : null}

      <div className="mt-4 grid gap-2 lg:grid-cols-2">
        {isLoading ? (
          <div className="rounded-md border bg-ssoo-content-bg px-3 py-3 text-sm text-ssoo-info">회계·지급 인계 대상을 불러오는 중입니다.</div>
        ) : null}
        {readVerified && !isLoading && visibleLines.length === 0 ? (
          <div className="rounded-md border bg-ssoo-content-bg px-3 py-3 text-sm text-muted-foreground">확정된 내부원가 또는 AMS 정산 내역이 없습니다.</div>
        ) : null}
        {visibleLines.map((line) => (
          <div key={line.key} className="rounded-md border bg-ssoo-content-bg px-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-foreground">
                {accountingPaymentSourceLabels[line.source]} · {codeLabel('biz_type', line.businessType)}
              </div>
              <div className="min-w-0 break-words text-sm font-semibold text-ssoo-info">{formatWon(line.settlementAmount)}</div>
            </div>
            <div className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
              <span>{codeLabel('group_type', line.industryLine)} / {line.ownerName}</span>
              <span className="sm:text-right">{line.wbsCode ?? 'WBS 미지정'}</span>
              <span>{line.vendorName ?? '내부 원가'}</span>
              <span className="sm:text-right">{line.confirmedAt ? new Date(line.confirmedAt).toLocaleString('ko-KR') : '확정 시각 없음'}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function InputMetric({ label, value, tone }: { label: string; value: string; tone?: 'danger' | 'info' }) {
  const toneClass = tone === 'danger' ? 'text-ssoo-danger' : tone === 'info' ? 'text-ssoo-info' : 'text-foreground';
  return (
    <div className="min-w-0 rounded-md border bg-ssoo-content-bg px-3 py-2">
      <div className="font-medium">{label}</div>
      <div className={`mt-1 break-words text-sm font-semibold ${toneClass}`}>{value}</div>
    </div>
  );
}

function CostPlanTable({ rows, isLoading }: { rows: BmsCostPlanPreviewRow[]; isLoading: boolean }) {
  const codeLabel = useBmsCodeLabel();
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);

  return (
    <SsooWorkspaceSection title="원가 상세" description="금액 단위: 억원" aria-label="원가 상세 표">
    <div className="overflow-auto">
      <SsooDataGrid<BmsCostPlanPreviewRow, unknown> fitViewport heightMode="bounded" density="compact" gridId="bms-cost-plan-diagnostics" preferenceScope={gridPreferenceScope} getRowId={(row) => row.key} selectionScopeKey={"bms-cost-plan-diagnostics"} data={rows} columns={[
        { id: 'businessType', dataType: 'text', header: "사업구분", size: 120, minSize: 110, accessorFn: (row) => codeLabel('biz_type', row.businessType), cell: ({ row: { original: row } }) => (<div className="font-medium text-foreground">{codeLabel('biz_type', row.businessType)}</div>) },
        { id: 'industryLine', dataType: 'text', header: "계열/산업", size: 140, accessorFn: (row) => codeLabel('group_type', row.industryLine), cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{codeLabel('group_type', row.industryLine)}</div>) },
        { id: 'ownerName', dataType: 'text', header: "담당자", size: 220, accessorFn: (row) => row.ownerName, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{row.ownerName}</div>) },
        { id: 'wbsCode', dataType: 'text', header: "WBS", size: 140, accessorFn: (row) => row.wbsCode, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{row.wbsCode ?? '-'}</div>) },
        { id: 'amsReadiness', dataType: 'text', filterValues: Object.values(amsReadinessLabels).map(value => ({ label: value, value })), header: "AMS", size: 140, accessorFn: (row) => amsReadinessLabels[row.amsReadiness], cell: ({ row: { original: row } }) => (<div>
        <Badge variant={row.amsReadiness === 'blocked' ? 'destructive' : row.amsReadiness === 'ready' ? 'default' : 'outline'}>
          {amsReadinessLabels[row.amsReadiness]}
        </Badge>
      </div>) },
        { id: 'amsVendorName', dataType: 'text', header: "업체 매핑", size: 220, accessorFn: (row) => row.amsVendorName, cell: ({ row: { original: row } }) => (<SsooGridText primary={<span className="font-medium text-foreground">{row.amsVendorName ?? '-'}</span>} secondary={row.amsVendorContractNo ?? amsMappingLabels[row.amsMappingStatus]} />) },
        { id: 'amsExternalCostPlanInputAmount', dataType: 'number', align: 'right', header: "AMS 입력 계획", size: 140, accessorFn: (row) => row.amsExternalCostPlanInputAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.amsExternalCostPlanInputAmount)}</div>) },
        { id: 'amsExternalCostActualInputAmount', dataType: 'number', align: 'right', header: "AMS 입력 실적", size: 140, accessorFn: (row) => row.amsExternalCostActualInputAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.amsExternalCostActualInputAmount)}</div>) },
        { id: 'amsExternalCostGapAmount', dataType: 'number', align: 'right', header: "AMS 입력 Gap", size: 140, accessorFn: (row) => row.amsExternalCostGapAmount, cell: ({ row: { original: row } }) => { const amsExternalGapTone = row.amsExternalCostGapAmount < 0 ? 'text-ssoo-danger' : row.amsExternalCostGapAmount > 0 ? 'text-ssoo-info' : 'text-muted-foreground'; return (<div className={`font-semibold ${amsExternalGapTone}`}>{formatTableAmount(row.amsExternalCostGapAmount)}</div>); } },
        { id: 'amsExternalCostInputStatus', dataType: 'text', filterValues: Object.values(amsExternalInputStatusLabels).map(value => ({ label: value, value })), header: "AMS 정산 상태", size: 140, accessorFn: (row) => amsExternalInputStatusLabels[row.amsExternalCostInputStatus], cell: ({ row: { original: row } }) => (<div>
        <Badge variant={row.amsExternalCostInputStatus === 'confirmed' ? 'default' : row.amsExternalCostInputStatus === 'draft' ? 'outline' : 'secondary'}>
          {amsExternalInputStatusLabels[row.amsExternalCostInputStatus]}
        </Badge>
      </div>) },
        { id: 'pipelineInternalCostAmount', dataType: 'number', align: 'right', header: "Pipeline 내부", size: 140, accessorFn: (row) => row.pipelineInternalCostAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.pipelineInternalCostAmount)}</div>) },
        { id: 'pipelineExternalCostAmount', dataType: 'number', align: 'right', header: "Pipeline 외부", size: 140, accessorFn: (row) => row.pipelineExternalCostAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.pipelineExternalCostAmount)}</div>) },
        { id: 'contractInternalCostAmount', dataType: 'number', align: 'right', header: "계약 내부", size: 140, accessorFn: (row) => row.contractInternalCostAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.contractInternalCostAmount)}</div>) },
        { id: 'internalCostPlanInputAmount', dataType: 'number', align: 'right', header: "입력 계획", size: 140, accessorFn: (row) => row.internalCostPlanInputAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.internalCostPlanInputAmount)}</div>) },
        { id: 'internalCostActualInputAmount', dataType: 'number', align: 'right', header: "입력 실적", size: 140, accessorFn: (row) => row.internalCostActualInputAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.internalCostActualInputAmount)}</div>) },
        { id: 'internalCostInputStatus', dataType: 'text', filterValues: Object.values(internalInputStatusLabels).map(value => ({ label: value, value })), header: "입력 상태", size: 140, accessorFn: (row) => internalInputStatusLabels[row.internalCostInputStatus], cell: ({ row: { original: row } }) => (<div>
        <Badge variant={row.internalCostInputStatus === 'confirmed' ? 'default' : row.internalCostInputStatus === 'draft' ? 'outline' : 'secondary'}>
          {internalInputStatusLabels[row.internalCostInputStatus]}
        </Badge>
      </div>) },
        { id: 'internalCostGapAmount', dataType: 'number', align: 'right', header: "내부 Gap", size: 140, accessorFn: (row) => row.internalCostGapAmount, cell: ({ row: { original: row } }) => { const internalGapTone = row.internalCostGapAmount < 0 ? 'text-ssoo-danger' : row.internalCostGapAmount > 0 ? 'text-ssoo-info' : 'text-muted-foreground'; return (<div className={`font-semibold ${internalGapTone}`}>{formatTableAmount(row.internalCostGapAmount)}</div>); } },
        { id: 'externalCostPlanCandidateAmount', dataType: 'number', align: 'right', header: "외부 계획", size: 140, accessorFn: (row) => row.externalCostPlanCandidateAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.externalCostPlanCandidateAmount)}</div>) },
        { id: 'contractExternalActualAmount', dataType: 'number', align: 'right', header: "외부 실적", size: 140, accessorFn: (row) => row.contractExternalActualAmount, cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{formatTableAmount(row.contractExternalActualAmount)}</div>) },
        { id: 'externalCostGapAmount', dataType: 'number', align: 'right', header: "Gap", size: 140, accessorFn: (row) => row.externalCostGapAmount, cell: ({ row: { original: row } }) => { const gapTone = row.externalCostGapAmount < 0 ? 'text-ssoo-danger' : row.externalCostGapAmount > 0 ? 'text-ssoo-info' : 'text-muted-foreground'; return (<div className={`font-semibold ${gapTone}`}>{formatTableAmount(row.externalCostGapAmount)}</div>); } },
        { id: 'blockedReasons', dataType: 'text', header: "차단 사유", size: 220, minSize: 220, flex: 1, accessorFn: (row) => row.blockedReasons.join(', '), cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{row.blockedReasons.length > 0 ? row.blockedReasons.join(', ') : '-'}</div>) }
    ]} loading={isLoading} enableColumnFilters={true} mobileSummaryColumns={["businessType", "wbsCode", "amsReadiness", "blockedReasons"]} emptyState="조회된 원가/AMS 후보가 없습니다."/>
    </div>
    </SsooWorkspaceSection>
  );
}
