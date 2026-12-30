'use client';

import { useSsooWorkspaceConfirm, useSsooEditorExit, useSsooUnsavedChanges, SsooWorkspaceDisclosure, useSsooMobileViewport, SsooWorkspaceSection, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePage, SsooWorkspaceSummary, SsooErrorNotice, SsooSearchInput } from '@ssoo/web-shell';

import { useRouter } from 'next/navigation';

import { createSharedHttpError } from '@ssoo/web-auth';

import { Fragment, useCallback, useEffect, useId, useMemo, useRef, useState, type ClipboardEvent, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Copy, Plus, RefreshCw, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import type {
  BmsBusinessPlan,
  BmsBusinessPlanListResponse,
  BmsBusinessPlanPreviewRegion,
  BmsBusinessPlanPreviewResponse,
  BmsBusinessPlanPreviewRow,
  BmsBusinessPlanPreviewYear,
} from '@ssoo/types/bms';
import { Badge, Button, Input, NativeSelect, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

import { BusinessPlanImport } from './BusinessPlanImport';
import { BusinessPlanCarryContracts } from './BusinessPlanCarryContracts';
import { useBmsCodeLabel, useBmsCommonCodeOptions, withCurrentCodeOption, type BmsCodeLabel } from '@/hooks/queries/useCommonCodes';
import { BusinessOrganizationFilter, useBmsDivisionQueryDefault, type BmsBusinessOrganizationOptionsSnapshot } from '@/components/common/BusinessOrganizationField';
import { useAuthStore } from '@/stores/auth.store';
import { useBmsBusinessYearOptions } from '@/hooks/queries/useBusinessYears';
import { useBmsDomainAccess } from '@/hooks/queries/useDomainAccess';
import {
  normalizeBusinessPlanPreviewQuery,
  toRequiredBusinessPlanPreviewQuery,
  type BusinessPlanPreviewWorkspaceQuery,
} from './businessPlanPreviewQuery';
import {
  applyBusinessPlanGridPaste,
  businessPlanAmountColumn,
  createEmptyBusinessPlanGridDraft,
  describeBusinessPlanGridPasteError,
  describeBusinessPlanGridPasteNotice,
  formatBusinessPlanAmount,
  formatBusinessPlanAmountTotal,
  sumBusinessPlanAmounts,
  toBusinessPlanGridDraft,
  toBusinessPlanRowRequest,
  type BusinessPlanGridDraft,
} from './businessPlanGrid';

export { normalizeBusinessPlanPreviewQuery } from './businessPlanPreviewQuery';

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

const regionLabels: Record<BmsBusinessPlanPreviewRegion, string> = {
  all: '전체',
  domestic: '국내',
  overseas: '해외',
  unspecified: '미선택',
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

function buildApiHref(query: BusinessPlanPreviewWorkspaceQuery) {
  const params = new URLSearchParams();
  if (query.ownerOrganizationId) params.set('ownerOrganizationId', query.ownerOrganizationId);
  params.set('baseYear', String(query.baseYear));
  if (query.businessType) params.set('businessType', query.businessType);
  if (query.industryLine) params.set('industryLine', query.industryLine);
  if (query.region !== 'all') params.set('region', query.region);
  if (query.search) params.set('search', query.search);
  return `/api/bms/business-plan/preview?${params.toString()}`;
}

/** Same route shape the filter submit produces, for binding the default division into an unscoped query. */
function buildWorkspaceHref(query: BusinessPlanPreviewWorkspaceQuery, ownerOrganizationId: string) {
  const params = new URLSearchParams(buildApiHref({ ...query, ownerOrganizationId }).split('?')[1]);
  if (query.mode === 'source-compatible') params.set('mode', 'source-compatible');
  return `/business-plan?${params.toString()}`;
}

function buildPlansApiHref(query: BusinessPlanPreviewWorkspaceQuery) {
  const params = new URLSearchParams();
  if (query.ownerOrganizationId) params.set('ownerOrganizationId', query.ownerOrganizationId);
  params.set('baseYear', String(query.baseYear));
  return `/api/bms/business-plan/plans?${params.toString()}`;
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return '사업계획 조회 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || '사업계획 조회 중 오류가 발생했습니다.';
}

function getYearOptions(baseYear: number) {
  const currentYear = new Date().getFullYear();
  return [...new Set([baseYear, currentYear - 1, currentYear, currentYear + 1, currentYear + 2])]
    .sort((left, right) => left - right);
}

export function BusinessPlanPreviewWorkspaceClient({
  data,
  query,
  active = true,
}: {
  data: BmsBusinessPlanPreviewResponse;
  query: BusinessPlanPreviewWorkspaceQuery;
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
  const workspaceId = useId();
  const [workspaceLocation, setWorkspaceLocation] = useState('ledger');
  const moveToWorkspaceLocation = (id: string) => {
    const target = document.getElementById(`${workspaceId}-${id}`);
    const lane = target?.closest<HTMLElement>('[data-ssoo-workspace-content-lane]');
    if (!target || !lane) return;
    setWorkspaceLocation(id);
    target.focus({ preventScroll: true });
    lane.scrollTo({ top: lane.scrollTop + target.getBoundingClientRect().top - lane.getBoundingClientRect().top });
    const bounds = lane.getBoundingClientRect();
    const visibleTop = Math.max(0, bounds.top, lane.closest('main')?.getBoundingClientRect().top ?? 0);
    const visibleBottom = Math.min(window.innerHeight, bounds.bottom);
    const anchor = target.offsetHeight <= Math.min(lane.clientHeight, visibleBottom - visibleTop)
      ? target : target.querySelector<HTMLElement>('h2') ?? target;
    const anchorBounds = anchor.getBoundingClientRect();
    if (anchorBounds.top < visibleTop || anchorBounds.bottom > visibleBottom) anchor.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const [organizationOptions, setOrganizationOptions] = useState<BmsBusinessOrganizationOptionsSnapshot | null>(null);
  const organizationOptionsReady = Boolean(accessToken && organizationOptions?.authorizationKey === accessToken && organizationOptions.status === 'ready');
  const { access: domainAccess, error: domainAccessError, retry: retryDomainAccess, isLoading: domainAccessLoading } = useBmsDomainAccess(accessToken, query.ownerOrganizationId, active);
  const canWriteBusinessPlan = domainAccess?.features.canWriteBusinessPlan === true;
  const canConfirmBusinessPlan = domainAccess?.features.canConfirmBusinessPlan === true;
  const canDeleteBusinessPlan = domainAccess?.features.canDeleteBusinessPlan === true;
  const latestAccess = useRef({ accessToken, canWriteBusinessPlan, canConfirmBusinessPlan });
  latestAccess.current = { accessToken, canWriteBusinessPlan, canConfirmBusinessPlan };
  const [currentData, setCurrentData] = useState(data);
  const [planData, setPlanData] = useState<BmsBusinessPlanListResponse | null>(null);
  const [isReloading, setIsReloading] = useState(data.rows.length === 0);
  const [isPlanLoading, setIsPlanLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const apiHref = useMemo(() => buildApiHref(query), [query]);
  const loadSequence = useRef(0);
  const plansApiHref = useMemo(() => buildPlansApiHref(query), [query]);
  const noticeScope = useMemo(() => ({ userId, plansApiHref }), [userId, plansApiHref]);
  const previewSequence = useRef(0);
  const previewScope = useMemo(() => ({ accessToken, apiHref, active }), [accessToken, apiHref, active]);
  const plansScope = useMemo(() => ({ accessToken, plansApiHref, active }), [accessToken, plansApiHref, active]);
  const mutationScope = useMemo(() => ({ userId, apiHref, plansApiHref, mode: query.mode }), [userId, apiHref, plansApiHref, query.mode]);
  const latestContext = useRef({ previewScope, plansScope, mutationScope, noticeScope });
  latestContext.current = { previewScope, plansScope, mutationScope, noticeScope };
  type PlanMutation = { scope: typeof mutationScope; kind: 'snapshot' | 'carry' | 'workflow'; planId?: string };
  const mutationInFlight = useRef<PlanMutation | null>(null);
  const [planMutation, setPlanMutation] = useState<PlanMutation | null>(null);
  const currentMutation = planMutation?.scope === mutationScope ? planMutation : null;
  const isSnapshotSaving = currentMutation?.kind === 'snapshot';
  const isCarryForwardSaving = currentMutation?.kind === 'carry';
  const busyPlanId = currentMutation?.kind === 'workflow' ? currentMutation.planId ?? null : null;
  useEffect(() => {
    mutationInFlight.current = null;
    setPlanMutation(null);
  }, [mutationScope]);
  const [planFeedback, setPlanFeedback] = useState<{ scope: typeof noticeScope; message: string } | null>(null);
  const noticeMounted = useRef(false);
  const latestNoticeContext = useRef({ scope: noticeScope, accessToken });
  latestNoticeContext.current = { scope: noticeScope, accessToken };
  useEffect(() => {
    noticeMounted.current = true;
    return () => { noticeMounted.current = false; };
  }, []);
  const setPlanNotice = useCallback((message: string | null) => {
    if (!noticeMounted.current || !noticeScope.userId || !latestNoticeContext.current.accessToken
      || latestNoticeContext.current.scope !== noticeScope) return;
    setPlanFeedback(message === null ? null : { scope: noticeScope, message });
  }, [noticeScope]);
  const planNotice = accessToken && planFeedback?.scope === noticeScope ? planFeedback.message : null;
  const businessYears = useBmsBusinessYearOptions(query.baseYear, getYearOptions(query.baseYear));
  const yearOptions = businessYears.years;

  useEffect(() => {
    setCurrentData(data);
  }, [data]);

  const loadPreview = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken || !active || signal?.aborted || latestContext.current.previewScope !== previewScope) return null;
    const sequence = ++previewSequence.current;
    const isCurrent = () => noticeMounted.current && !signal?.aborted && sequence === previewSequence.current
      && latestContext.current.previewScope === previewScope;
    setIsReloading(true);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlanPreviewResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      setCurrentData(payload.data);
      return payload.data;
    } catch (error) {
      if (!isCurrent()) return null;
      setLoadError(error instanceof Error ? error.message : '사업계획 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) setIsReloading(false);
    }
  }, [accessToken, active, apiHref, previewScope]);

  const loadPlans = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken || !active || signal?.aborted || latestContext.current.plansScope !== plansScope) return null;
    const sequence = ++loadSequence.current;
    const isCurrent = () => noticeMounted.current && !signal?.aborted && sequence === loadSequence.current
      && latestContext.current.plansScope === plansScope;
    setIsPlanLoading(true);
    setPlanError(null);
    try {
      const response = await fetch(plansApiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlanListResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      setPlanData(payload.data);
      return payload.data;
    } catch (error) {
      if (!isCurrent()) return null;
      setPlanError(error instanceof Error ? error.message : '사업계획 차수 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) setIsPlanLoading(false);
    }
  }, [accessToken, active, plansApiHref, plansScope]);

  const reloadPlans = useRef(loadPlans);
  reloadPlans.current = loadPlans;
  const reloadOwnedPlans = useCallback(() => {
    if (!noticeMounted.current || !latestAccess.current.accessToken || latestContext.current.noticeScope !== noticeScope) return Promise.resolve(null);
    return reloadPlans.current();
  }, [noticeScope]);

  const beginPlanMutation = useCallback((kind: PlanMutation['kind'], planId?: string) => {
    const latest = latestAccess.current;
    if (!noticeMounted.current || !mutationScope.userId || !accessToken || latest.accessToken !== accessToken
      || latestContext.current.mutationScope !== mutationScope
      || (mutationInFlight.current && mutationInFlight.current.scope === mutationScope)
      || !(kind === 'workflow' ? latest.canConfirmBusinessPlan : latest.canWriteBusinessPlan)) return null;
    const operation: PlanMutation = { scope: mutationScope, kind, planId };
    mutationInFlight.current = operation;
    setPlanMutation(operation);
    const ownsCompletion = () => noticeMounted.current && Boolean(latestAccess.current.accessToken)
      && latestContext.current.mutationScope === mutationScope && mutationInFlight.current === operation;
    return { ownsCompletion, finish: () => {
      if (!ownsCompletion()) return;
      mutationInFlight.current = null;
      setPlanMutation(null);
    } };
  }, [accessToken, mutationScope]);

  const saveSnapshot = useCallback(async () => {
    const operation = beginPlanMutation('snapshot');
    if (!operation) return;
    setPlanError(null);
    setPlanNotice(null);
    try {
      const response = await fetch('/api/bms/business-plan/plans/snapshot', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...toRequiredBusinessPlanPreviewQuery(query),
          empty: query.mode === 'source-compatible',
          planName: `${query.baseYear} BMS 사업계획`,
          memo: 'BMS preview에서 저장한 사업계획 차수입니다.',
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlan> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      await reloadPlans.current();
      if (!operation.ownsCompletion()) return;
      setPlanNotice('최초 사업계획 차수가 생성되었습니다.');
    } catch (error) {
      if (operation.ownsCompletion()) setPlanError(error instanceof Error ? error.message : '사업계획 차수 저장에 실패했습니다.');
    } finally {
      operation.finish();
    }
  }, [accessToken, beginPlanMutation, query, setPlanNotice]);

  const carryForwardSnapshot = useCallback(async () => {
    const operation = beginPlanMutation('carry');
    if (!operation) return;
    setPlanError(null);
    setPlanNotice(null);
    try {
      const response = await fetch('/api/bms/business-plan/plans/carry-forward', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...toRequiredBusinessPlanPreviewQuery(query),
          sourceBaseYear: query.baseYear - 1,
          planName: `${query.baseYear} BMS 사업계획 전년 이월`,
          memo: `${query.baseYear - 1}년 확정 사업계획을 ${query.baseYear}년 draft 차수로 이월했습니다.`,
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlan> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      await reloadPlans.current();
      if (!operation.ownsCompletion()) return;
      setPlanNotice('전년 이월실적 불러오기 확인');
    } catch (error) {
      if (operation.ownsCompletion()) setPlanError(error instanceof Error ? error.message : '전년 사업계획 이월에 실패했습니다.');
    } finally {
      operation.finish();
    }
  }, [accessToken, beginPlanMutation, query, setPlanNotice]);

  const runPlanWorkflow = useCallback(async (plan: BmsBusinessPlan, action: 'confirm' | 'reopen') => {
    const operation = beginPlanMutation('workflow', plan.id);
    if (!operation) return;
    setPlanError(null);
    setPlanNotice(null);
    try {
      const response = await fetch(`/api/bms/business-plan/plans/${encodeURIComponent(plan.id)}/${action}`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlan> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!operation.ownsCompletion()) return;
      await reloadPlans.current();
      if (!operation.ownsCompletion()) return;
      setPlanNotice(action === 'confirm' ? '사업계획이 확정되었습니다.' : '사업계획 확정이 해제되었습니다.');
    } catch (error) {
      if (operation.ownsCompletion()) setPlanError(error instanceof Error ? error.message : '사업계획 차수 상태 변경에 실패했습니다.');
    } finally {
      operation.finish();
    }
  }, [accessToken, beginPlanMutation, setPlanNotice]);

  useEffect(() => {
    if (holdUnscopedLoad) return;
    const abortController = new AbortController();
    void loadPreview(abortController.signal);
    return () => { abortController.abort(); previewSequence.current += 1; };
  }, [data, loadPreview, holdUnscopedLoad]);
  useEffect(() => {
    if (holdUnscopedLoad) return;
    const abortController = new AbortController();
    void loadPlans(abortController.signal);
    return () => { abortController.abort(); loadSequence.current += 1; };
  }, [loadPlans, holdUnscopedLoad]);

  if (query.mode === 'source-compatible') {
    return (
        <BusinessPlanLedgerPanel
            active={active}
            key={plansApiHref}
            workspaceId={workspaceId}
            canWrite={canWriteBusinessPlan}
            canConfirm={canConfirmBusinessPlan}
            canDelete={canDeleteBusinessPlan}
            planData={planData}
            isLoading={isPlanLoading}
            isSnapshotSaving={isSnapshotSaving}
            isCarryForwardSaving={isCarryForwardSaving}
            busyPlanId={busyPlanId}
            error={planError}
            notice={planNotice}
            onNotice={setPlanNotice}
            selectionScope={noticeScope}
            accessToken={accessToken}
            previewRowCount={currentData.rows.length}
            onReload={reloadOwnedPlans}
            onSaveSnapshot={() => void saveSnapshot()}
            onCarryForward={() => void carryForwardSnapshot()}
            onConfirm={(plan) => void runPlanWorkflow(plan, 'confirm')}
            onReopen={(plan) => void runPlanWorkflow(plan, 'reopen')}
            sourceCompatible
            ownerOrganizationId={query.ownerOrganizationId}
            baseYear={query.baseYear}
            yearOptions={yearOptions}
            renderWorkspace={({ body, actions, feedback, selectedPlan, selectedIsLatest, pendingLabel, dirty, queryOrganizationLabel, selectedOrganizationLabel }) => (
              <SsooWorkspacePage compact scrollBody title="사업계획 등록" description="년도별 사업계획을 입력합니다." contentDataAttributes={{ "data-source-surface": "business-plan" }}
                status={<div className="min-w-0 space-y-1 break-words text-sm">
                  <p className="text-muted-foreground">차수 조회 · {queryOrganizationLabel} · {query.baseYear}년</p>
                  {pendingLabel ? <p>{pendingLabel} · 확인 필요</p> : selectedPlan ? <>
                    <p className="font-medium">입력 대상 · {selectedOrganizationLabel} · {selectedPlan.baseYear}년 · {selectedPlan.version}차</p>
                    <p className="[overflow-wrap:anywhere]">{selectedPlan.planName} · {selectedIsLatest ? '최신 차수' : '이전 차수 · WBS 외 입력 제한'} · {selectedPlan.confirmed ? '확정' : '작성 중'}{selectedPlan.confirmed ? ` · 확정일시: ${selectedPlan.confirmedAt ? formatDateTime(selectedPlan.confirmedAt) : '-'}` : ''}{dirty ? ' · 미저장 변경' : ''}{isPlanLoading ? ' · 다시 조회 중' : ''}</p>
                  </> : !planError ? <p>{isPlanLoading || !planData ? '차수를 확인하고 있습니다.' : '저장된 차수가 없습니다.'}</p> : null}
                </div>}
                headerActions={{ viewerRightSlot: actions }}
                index={{ ariaLabel: '사업계획 등록 본문 이동', activeItemId: workspaceLocation, items: [
                  { id: 'ledger', label: '조회·차수 관리' },
                  { id: 'rows', label: '행 입력', disabled: !selectedPlan || Boolean(pendingLabel) },
                ], onItemSelect: item => moveToWorkspaceLocation(item.id) }}
                headerSlot={<>
                  {domainAccessLoading ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p> : null}
                  {domainAccessError ? <SsooErrorNotice error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
                  {domainAccess && !canWriteBusinessPlan ? <SsooErrorNotice message="사업계획 입력·수정 권한이 없습니다." actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
                  {feedback}
                </>}
              >{body}</SsooWorkspacePage>
            )}
          />
    );
  }

  const organizationCaption = (id: string | undefined, emptyLabel: string) => {
    if (!id) return emptyLabel;
    if (!organizationOptionsReady) return organizationOptions?.authorizationKey === accessToken && organizationOptions.status === 'unavailable' ? '조직 확인 불가' : '조직 확인 중';
    return organizationOptions?.items.find(item => item.id === id)?.name ?? '조회 후보에 없는 조직';
  };
  return (
    <BusinessPlanLedgerPanel
            active={active}
          workspaceId={workspaceId}
          canWrite={canWriteBusinessPlan}
          canConfirm={canConfirmBusinessPlan}
          canDelete={canDeleteBusinessPlan}
          planData={planData}
          isLoading={isPlanLoading}
          isSnapshotSaving={isSnapshotSaving}
          isCarryForwardSaving={isCarryForwardSaving}
          busyPlanId={busyPlanId}
          error={planError}
          notice={planNotice}
          onNotice={setPlanNotice}
          selectionScope={noticeScope}
          accessToken={accessToken}
          previewRowCount={currentData.rows.length}
          onReload={reloadOwnedPlans}
          onSaveSnapshot={() => void saveSnapshot()}
          onCarryForward={() => void carryForwardSnapshot()}
          onConfirm={(plan) => void runPlanWorkflow(plan, 'confirm')}
          onReopen={(plan) => void runPlanWorkflow(plan, 'reopen')}

      renderWorkspace={({ body, selector, actions, feedback, selectedPlan, selectedIsLatest, pendingLabel, dirty }) => (
        <SsooWorkspacePage compact scrollBody title="사업계획" description={[planData?.summary.boundaryNotice, currentData.summary.boundaryNotice].filter(Boolean).join(' ')}
          status={<div className="min-w-0 space-y-1 break-words text-sm">
            <p className="text-muted-foreground">차수 조회 · {organizationCaption(query.ownerOrganizationId, '전체 조직')} · {query.baseYear}년</p>
            {pendingLabel ? <p>{pendingLabel} · 확인 필요</p> : selectedPlan ? <>
              <p className="font-medium">입력 대상 · {organizationCaption(selectedPlan.ownerOrganizationId, '조직 미지정 자료')} · {selectedPlan.baseYear}년 · {selectedPlan.version}차</p>
              <p className="[overflow-wrap:anywhere]">{selectedPlan.planName} · {selectedIsLatest ? '최신 차수' : '이전 차수 · 행 입력 제한'} · {selectedPlan.confirmed ? '확정' : '작성 중'}{dirty ? ' · 미저장 변경' : ''}{isPlanLoading ? ' · 다시 조회 중' : ''}</p>
            </> : planError ? <SsooErrorNotice error={planError} actions={[{ label: '차수 다시 조회', onClick: () => void loadPlans(), disabled: isPlanLoading }]} /> : <p>{isPlanLoading || !planData ? '차수를 확인하고 있습니다.' : '저장된 차수가 없습니다.'}</p>}
          </div>}
          headerActions={{ viewerRightSlot: actions }}
          index={{ ariaLabel: '사업계획 본문 이동', activeItemId: workspaceLocation, items: [
            { id: 'ledger', label: '차수 관리' },
            { id: 'rows', label: '행 입력', disabled: !selectedPlan || Boolean(pendingLabel) },
            { id: 'preview', label: '입력 후보' },
          ], onItemSelect: item => moveToWorkspaceLocation(item.id) }}
          headerSlot={<>
            {domainAccess && !canWriteBusinessPlan ? <SsooErrorNotice message="사업계획 입력·수정 권한이 없습니다." actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
            {domainAccessLoading ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p> : null}
            {domainAccessError ? <SsooErrorNotice error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
            {selector}{feedback}
          </>}
        >
          {body}
      <SsooWorkspaceSection surface="panel">
        <div id={`${workspaceId}-preview`} tabIndex={-1} aria-label="입력 후보 조회" className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">입력 후보 조회</h2>
          <Button variant="outline" size="sm" type="button" onClick={() => void loadPreview()} disabled={isReloading}>
            <RefreshCw className="mr-2 h-4 w-4" />후보 다시 조회
          </Button>
        </div>
        <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([`${query.baseYear}년`, query.businessType || '전체 사업', query.industryLine || '전체 계열', query.search].filter(Boolean).join(' · '))}>
          <SsooWorkspaceFilters action="/business-plan" onSubmit={(event) => {
            const organization = event.currentTarget.elements.namedItem('ownerOrganizationId');
            if (!organizationOptionsReady || !(organization instanceof HTMLInputElement) || organization.disabled) event.preventDefault();
          }}>
            <BusinessOrganizationFilter value={query.ownerOrganizationId} onOptionsChange={setOrganizationOptions} />
            <SsooWorkspaceFilterField label="기준년도"><NativeSelect name="baseYear" defaultValue={String(query.baseYear)} >
                {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="사업구분"><NativeSelect name="businessType" defaultValue={query.businessType} >
                <option value="">전체</option>
                {currentData.summary.businessTypeOptions.map((option) => <option key={option} value={option}>{codeLabel('biz_type', option)}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="계열/산업"><NativeSelect name="industryLine" defaultValue={query.industryLine} >
                <option value="">전체</option>
                {currentData.summary.industryLineOptions.map((option) => <option key={option} value={option}>{codeLabel('group_type', option)}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="국내/해외"><NativeSelect name="region" defaultValue={query.region} >
                {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="검색" size="wide"><SsooSearchInput id="bms-business-plan-search-input" name="search" ariaLabel="사업계획 검색" intent="data-filter" defaultValue={query.search} placeholder="고객, 건명, 담당자, WBS" /></SsooWorkspaceFilterField>
            <Button type="submit" disabled={!organizationOptionsReady}>
              <Search className="mr-2 h-4 w-4" />
              조회
            </Button>
          </SsooWorkspaceFilters>
        </SsooWorkspaceDisclosure>

          {loadError ? (
            <SsooErrorNotice className="gap-2 px-4 py-3">
              <AlertCircle className="h-4 w-4" />
              {loadError}
            </SsooErrorNotice>
          ) : null}

          <div className="border-b px-4 py-2 text-xs text-muted-foreground">
            단위: 억원 · Pipeline은 실주/보류 제외 영업기회, 계약 계획/실적은 확정 계약 청구 read model 기준
          </div>
      {currentData.summary.unavailableActions.length > 0 ? <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>이 화면에서 처리하지 않는 업무</span>
          {currentData.summary.unavailableActions.map((action) => (
            <Badge key={action} variant="outline">{action}</Badge>
          ))}
        </div> : null}
      <SsooWorkspaceSummary label="업무 요약" items={[
        { id: 'metric-1', label: "계획 범위", value: `${currentData.summary.baseYear}~${currentData.summary.baseYear + currentData.summary.yearCount - 1}`, description: `${currentData.summary.rowCount}개 사업/계열 후보` },
        { id: 'metric-2', label: "영업기회 후보", value: formatEok(currentData.summary.pipelineAmountTotal), description: formatWon(currentData.summary.pipelineAmountTotal) },
        { id: 'metric-3', label: "계약 계획", value: formatEok(currentData.summary.contractPlanAmountTotal), description: formatWon(currentData.summary.contractPlanAmountTotal) },
        { id: 'metric-4', label: "계약 실적", value: formatEok(currentData.summary.contractActualAmountTotal), description: formatWon(currentData.summary.contractActualAmountTotal) },
        { id: 'metric-5', label: "실적 차이", value: formatEok(currentData.summary.actualGapAmountTotal), description: formatWon(currentData.summary.actualGapAmountTotal) }
      ]} />
          <YearSummary years={currentData.years} />
          <BusinessPlanTable rows={currentData.rows} years={currentData.years} isLoading={isReloading} />
          <div className="border-t px-4 py-3 text-xs text-muted-foreground">
            {currentData.summary.rowCount}개 후보 · 저장 차수에서 3개년 매출·외부원가, 행 CRUD, 붙여넣기, 확정·해제를 관리합니다.
          </div>
      </SsooWorkspaceSection>
        </SsooWorkspacePage>
      )}
    />
  );
}

interface BusinessPlanGridPresentation {
  ownerKey: string | null;
  busy: boolean;
  dirty: boolean;
  rowCount: number;
  error: string | null;
  notice: string | null;
}
interface BusinessPlanWorkspacePresentation {
  queryOrganizationLabel?: string;
  selectedOrganizationLabel?: string;
  body: ReactNode;
  selector: ReactNode;
  actions: ReactNode;
  feedback: ReactNode;
  selectedPlan: BmsBusinessPlan | null;
  selectedIsLatest: boolean;
  pendingLabel: string | null;
  dirty: boolean;
}

function BusinessPlanLedgerPanel({
  workspaceId,
  active,
  canWrite,
  canConfirm,
  canDelete,
  planData,
  isLoading,
  isSnapshotSaving,
  isCarryForwardSaving,
  busyPlanId,
  error,
  notice,
  onNotice,
  selectionScope,
  accessToken,
  previewRowCount,
  onReload,
  onSaveSnapshot,
  onCarryForward,
  onConfirm,
  onReopen,
  sourceCompatible = false,
  baseYear,
  ownerOrganizationId,
  yearOptions = [],
  renderWorkspace,
}: {
  workspaceId?: string;
  active: boolean;
  canWrite: boolean;
  canConfirm: boolean;
  canDelete: boolean;
  planData: BmsBusinessPlanListResponse | null;
  isLoading: boolean;
  isSnapshotSaving: boolean;
  isCarryForwardSaving: boolean;
  busyPlanId: string | null;
  error: string | null;
  notice: string | null;
  onNotice: (notice: string | null) => void;
  selectionScope: object;
  accessToken: string | null;
  previewRowCount: number;
  onReload: () => Promise<unknown>;
  onSaveSnapshot: () => void;
  onCarryForward: () => void;
  onConfirm: (plan: BmsBusinessPlan) => void;
  onReopen: (plan: BmsBusinessPlan) => void;
  sourceCompatible?: boolean;
  baseYear?: number;
  ownerOrganizationId?: string;
  yearOptions?: number[];
  renderWorkspace?: (presentation: BusinessPlanWorkspacePresentation) => ReactNode;
}) {
  const router = useRouter();
  const { confirm: confirmPlanAction, dialog: planActionConfirmation } = useSsooWorkspaceConfirm();
  const confirmationPending = useRef(false);
  const authenticated = Boolean(accessToken);
  const confirmationOwner = useMemo(() => ({ selectionScope, active, authenticated }), [selectionScope, active, authenticated]);
  const [organizationOptions, setOrganizationOptions] = useState<BmsBusinessOrganizationOptionsSnapshot | null>(null);
  const organizationOptionsReady = Boolean(accessToken && organizationOptions?.authorizationKey === accessToken && organizationOptions.status === 'ready');
  const latestOrganizationReady = useRef(organizationOptionsReady);
  latestOrganizationReady.current = organizationOptionsReady;
  const gridFormId = useId();
  const [gridGeneration, setGridGeneration] = useState(0);
  const plans = useMemo(() => planData?.items ?? [], [planData]);
  const latestPlan = plans[0];
  const confirmedPlan = plans.find((plan) => plan.confirmed) ?? null;
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [selectionIntent, setSelectionIntent] = useState<{
    scope: object; generation: number; id: string; version?: number;
    previousId: string; kind: 'created' | 'previous';
  } | null>(null);
  const selectionContext = useRef({ scope: selectionScope, generation: 0, accessToken, mounted: false });
  if (selectionContext.current.scope !== selectionScope) {
    selectionContext.current.scope = selectionScope;
    selectionContext.current.generation += 1;
  }
  selectionContext.current.accessToken = accessToken;
  useEffect(() => {
    const context = selectionContext.current;
    context.mounted = true;
    return () => { context.mounted = false; };
  }, []);
  const requestedPlan = selectionIntent?.scope === selectionScope
    && selectionIntent.generation === selectionContext.current.generation ? selectionIntent : null;
  const [localError, setLocalError] = useState<string | null>(null);
  const [versionBusy, setVersionBusy] = useState(false);
  const [gridState, setGridState] = useState<BusinessPlanGridPresentation>({ ownerKey: null, busy: false, dirty: false, rowCount: 0, error: null, notice: null });
  const mutationBusy = versionBusy || gridState.busy || Boolean(busyPlanId) || isSnapshotSaving || isCarryForwardSaving;
  useSsooUnsavedChanges(false, mutationBusy);
  const locked = isLoading || Boolean(error) || mutationBusy;
  useEffect(() => {
    if (requestedPlan) {
      if (!isLoading && !error && plans.some(plan => plan.id === requestedPlan.id)) {
        setSelectionIntent(current => current === requestedPlan ? null : current);
      }
      return;
    }
    if (plans.length === 0) {
      setSelectedPlanId('');
      return;
    }
    if (!selectedPlanId || !plans.some((plan) => plan.id === selectedPlanId)) {
      setSelectedPlanId(plans[0]?.id ?? '');
    }
  }, [plans, selectedPlanId, requestedPlan, isLoading, error]);
  const selectedPlan = requestedPlan
    ? plans.find(plan => plan.id === requestedPlan.id) ?? null
    : plans.find((plan) => plan.id === selectedPlanId) ?? latestPlan ?? null;
  useEffect(() => { setLocalError(null); }, [selectedPlan]);
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: JSON.stringify([ownerOrganizationId, baseYear, selectedPlan?.id ?? 'empty', gridGeneration]),
    dirty: gridState.dirty,
    busy: mutationBusy,
  });
  const discardGrid = () => {
    setGridState({ ownerKey: null, dirty: false, busy: false, rowCount: 0, error: null, notice: null });
    setGridGeneration(value => value + 1);
  };
  const reloadDiscardingDraft = () => void requestExit(() => {
    discardGrid();
    void onReload();
  }, { title: '변경을 버리고 다시 조회할까요?', description: '현재 차수의 저장하지 않은 입력을 버리고 저장된 내용을 다시 불러옵니다.', confirmLabel: '변경 버리고 조회', cancelLabel: '계속 입력', destructive: true });
  const submitConditions = (form: HTMLFormElement) => {
    const organization = form.elements.namedItem('ownerOrganizationId');
    if (!latestOrganizationReady.current || !(organization instanceof HTMLInputElement) || organization.disabled) return;
    const submittedOrganization = organization.value;
    const params = new URLSearchParams();
    new FormData(form).forEach((value, key) => { if (typeof value === 'string') params.set(key, value); });
    const year = form.elements.namedItem('baseYear');
    if (year instanceof HTMLSelectElement) year.value = String(baseYear);
    if (params.get('baseYear') === String(baseYear) && (params.get('ownerOrganizationId') ?? '') === (ownerOrganizationId ?? '')) {
      if (!mutationBusy) void onReload();
      return;
    }
    void requestExit(() => {
      if (!latestOrganizationReady.current || !organization.isConnected || organization.disabled || organization.value !== submittedOrganization) return;
      discardGrid(); router.push(`/business-plan?${params}`);
    }, {
      title: '조회 대상을 변경할까요?', description: '현재 차수의 저장하지 않은 입력을 버리고 선택한 조직·연도의 계획을 조회합니다.', confirmLabel: '변경 버리고 조회', cancelLabel: '계속 입력', destructive: true,
    });
  };
  const selectedIsLatest = Boolean(selectedPlan && latestPlan?.id === selectedPlan.id);
  const selectedEditable = Boolean(canWrite && selectedPlan && selectedIsLatest && !selectedPlan.confirmed);
  const canCreateInitial = canWrite && plans.length === 0 && (sourceCompatible || previewRowCount > 0) && !locked && !requestedPlan;
  const canCarryForward = canWrite && plans.length === 0 && !locked && !requestedPlan;

  const latestPermissions = useRef({ canWrite, canConfirm, canDelete, locked, accessToken });
  latestPermissions.current = { canWrite, canConfirm, canDelete, locked, accessToken };
  const currentPlanAdmission = useRef({ owner: confirmationOwner, plans, latestPlan, selectedPlan, requestedPlan, dirty: gridState.dirty, canConfirm, canDelete, locked });
  currentPlanAdmission.current = { owner: confirmationOwner, plans, latestPlan, selectedPlan, requestedPlan, dirty: gridState.dirty, canConfirm, canDelete, locked };

  const runVersionMutation = async (method: 'POST' | 'DELETE', href: string) => {
    if (requestedPlan) return;
    if (!accessToken || latestPermissions.current.accessToken !== accessToken || latestPermissions.current.locked || !(method === 'DELETE' ? latestPermissions.current.canDelete : latestPermissions.current.canWrite)) return;
    if (gridState.dirty) { setLocalError('변경 내용을 먼저 저장해 주세요.'); return; }
    const owner = selectionScope;
    const generation = ++selectionContext.current.generation;
    const previousId = selectedPlan?.id ?? selectedPlanId;
    setSelectionIntent(null);
    setVersionBusy(true);
    setLocalError(null);
    onNotice(null);
    try {
      const response = await fetch(href, {
        method,
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<unknown> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      const mutationData = 'data' in payload ? payload.data : null;
      const createdId = method === 'POST' && mutationData && typeof mutationData === 'object' && 'id' in mutationData
        ? (mutationData as { id?: unknown }).id
        : null;
      if (typeof createdId === 'string' && selectionContext.current.mounted && selectionContext.current.accessToken
        && selectionContext.current.scope === owner && selectionContext.current.generation === generation) {
        const version = mutationData && typeof mutationData === 'object' && 'version' in mutationData
          && typeof mutationData.version === 'number' ? mutationData.version : undefined;
        setSelectionIntent({ scope: owner, generation, id: createdId, version, previousId, kind: 'created' });
        setSelectedPlanId(createdId);
      }
      await onReload();
      onNotice(method === 'POST' ? '차수 추가가 완료되었습니다.' : '차수 삭제가 완료되었습니다.');
    } catch (mutationError) {
      setLocalError(mutationError instanceof Error ? mutationError.message : '사업계획 차수 처리에 실패했습니다.');
    } finally {
      setVersionBusy(false);
    }
  };

  const latestPlanActions = useRef({ runVersionMutation, onConfirm, onReopen });
  latestPlanActions.current = { runVersionMutation, onConfirm, onReopen };
  const confirmPlanMutation = async (plan: BmsBusinessPlan, action: 'confirm' | 'reopen' | 'delete') => {
    const before = currentPlanAdmission.current;
    const context = selectionContext.current;
    if (!context.mounted || !before.owner.active || !before.owner.authenticated || before.locked || before.requestedPlan || confirmationPending.current) return;
    if (before.dirty) { setLocalError('변경 내용을 먼저 저장해 주세요.'); return; }
    const generation = context.generation;
    confirmationPending.current = true;
    try {
      if (!await confirmPlanAction({
        title: action === 'delete' ? '최신 차수를 삭제할까요?' : action === 'confirm' ? '사업계획을 확정할까요?' : '사업계획 확정을 해제할까요?',
        description: action === 'delete' ? `${plan.baseYear}년 ${plan.version}차의 모든 행을 삭제하시겠습니까?` : action === 'confirm' ? '사업계획을 확정하시겠습니까?' : '확정을 해제하시겠습니까?',
        confirmLabel: action === 'delete' ? '최신 차수 삭제' : action === 'confirm' ? '사업계획 확정' : '확정 해제', destructive: action === 'delete',
      })) return;
      const current = currentPlanAdmission.current;
      const target = current.plans.find(item => item.id === plan.id);
      if (!selectionContext.current.mounted || current.owner !== before.owner || !current.owner.active || !selectionContext.current.accessToken
        || selectionContext.current.generation !== generation || current.locked || current.requestedPlan || current.dirty
        || !target || target.version !== plan.version || target.confirmed !== plan.confirmed || target.updatedAt !== plan.updatedAt
        || current.latestPlan?.id !== target.id || current.selectedPlan?.id !== before.selectedPlan?.id
        || (action === 'delete' ? !current.canDelete || target.confirmed : !current.canConfirm)
        || (action === 'confirm' && target.rows.length === 0)) return;
      if (action === 'delete') await latestPlanActions.current.runVersionMutation('DELETE', `/api/bms/business-plan/plans/${encodeURIComponent(target.id)}`);
      else if (action === 'confirm') latestPlanActions.current.onConfirm(target);
      else latestPlanActions.current.onReopen(target);
    } finally { confirmationPending.current = false; }
  };
  const changeWorkflow = (plan: BmsBusinessPlan, action: 'confirm' | 'reopen') => { void confirmPlanMutation(plan, action); };
  const selectPlan = (id: string) => {
    if (locked) return;
    if (!plans.some(plan => plan.id === id)) return;
    if (!requestedPlan && id === selectedPlan?.id) return;
    const generation = selectionContext.current.generation;
    void requestExit(() => {
      if (!selectionContext.current.mounted || !selectionContext.current.accessToken
        || selectionContext.current.scope !== selectionScope || selectionContext.current.generation !== generation) return;
      selectionContext.current.generation += 1;
      setSelectionIntent(null);
      discardGrid();
      setSelectedPlanId(id);
      setLocalError(null);
    }, { title: '다른 차수로 이동할까요?', description: '현재 차수의 저장하지 않은 입력을 버리고 선택한 차수를 조회합니다.', confirmLabel: '변경 버리고 이동', cancelLabel: '계속 입력', destructive: true });
  };

  const returnToPreviousPlan = () => {
    if (!requestedPlan?.previousId || mutationBusy || isLoading) return;
    if (!selectionContext.current.mounted || !selectionContext.current.accessToken
      || selectionContext.current.scope !== selectionScope || selectionContext.current.generation !== requestedPlan.generation) return;
    const generation = ++selectionContext.current.generation;
    setSelectionIntent({ scope: selectionScope, generation, id: requestedPlan.previousId, previousId: '', kind: 'previous' });
    setSelectedPlanId(requestedPlan.previousId);
    void onReload();
  };
  const requestedPlanLabel = requestedPlan?.kind === 'created'
    ? `생성한 ${requestedPlan.version ? `${requestedPlan.version}차 ` : ''}사업계획`
    : '생성 전 선택한 사업계획';
  const selectionRecovery = requestedPlan && (isLoading || error || !selectedPlan) ? (
    isLoading ? <p role="status" className="px-4 py-3 text-sm text-ssoo-info">{requestedPlanLabel}을 확인하고 있습니다.</p> : (
      <SsooErrorNotice
        message={error ? `${requestedPlanLabel}을 확인하지 못했습니다. 차수 목록을 다시 조회해 주세요.` : `${requestedPlanLabel}을 현재 조회 결과에서 확인하지 못했습니다.`}
        actions={[
          { label: '선택한 차수 다시 조회', onClick: () => { if (!mutationBusy && !isLoading) void onReload(); }, disabled: mutationBusy || isLoading },
          ...(requestedPlan.kind === 'created' && requestedPlan.previousId ? [{ label: '생성 전 차수로 돌아가기', onClick: returnToPreviousPlan, disabled: mutationBusy || isLoading }] : []),
        ]}
      />
    )
  ) : null;
  const pendingOption = requestedPlan && !plans.some(plan => plan.id === requestedPlan.id)
    ? <option value={requestedPlan.id}>{requestedPlanLabel} · 확인 필요</option> : null;

  const gridOwnerKey = selectedPlan ? `${selectedPlan.id}:${gridGeneration}` : null;
  const currentGrid = gridState.ownerKey === gridOwnerKey ? gridState : null;
  const planSelector = !isLoading && (plans.length > 0 || requestedPlan) ? (
            <label className="w-full min-w-0 max-w-[360px] text-xs font-medium text-muted-foreground">
              조회 차수
              <NativeSelect value={requestedPlan?.id ?? selectedPlan?.id ?? ''} disabled={locked} onChange={(event) => selectPlan(event.target.value)} className="mt-1">
                {pendingOption}
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>v{plan.version} · {plan.confirmed ? '확정' : 'draft'} · {plan.planName}</option>
                ))}
              </NativeSelect>
            </label>
  ) : null;
  const workspaceActions = selectedPlan && !requestedPlan ? <>
    <Button type="submit" form={gridFormId} disabled={!selectedEditable || isLoading || Boolean(error) || versionBusy || Boolean(busyPlanId) || !currentGrid || currentGrid.busy || currentGrid.rowCount === 0}>
      <Save className="mr-2 h-4 w-4" />{currentGrid?.busy ? '저장 중' : '전체 행 저장'}
    </Button>
    {selectedIsLatest ? <Button variant="outline" type="button" onClick={() => changeWorkflow(selectedPlan, selectedPlan.confirmed ? 'reopen' : 'confirm')} disabled={!canConfirm || locked || (!selectedPlan.confirmed && selectedPlan.rows.length === 0)}>
      {selectedPlan.confirmed ? '확정 해제' : '확정'}
    </Button> : null}
  </> : null;
  const workspaceReadError = sourceCompatible || selectedPlan || requestedPlan ? error : null;
  const workspaceFeedback = <>
    {notice ? <div className="rounded-md bg-ssoo-success-bg px-4 py-3 text-sm text-ssoo-success" role="status">{notice}</div> : null}
    {workspaceReadError || localError ? <SsooErrorNotice className="px-4 py-3" error={workspaceReadError ?? localError} actions={(workspaceReadError && !requestedPlan) || (sourceCompatible && (workspaceReadError || localError)) ? [{ label: '차수 다시 조회', onClick: sourceCompatible ? reloadDiscardingDraft : () => { if (!isLoading && !mutationBusy) void onReload(); }, disabled: isLoading || mutationBusy }] : undefined}>
      {workspaceReadError && selectedPlan ? <p>이전 조회 결과를 표시하고 있습니다.</p> : null}
    </SsooErrorNotice> : null}
    {selectionRecovery}
    {currentGrid?.error ? <SsooErrorNotice className="px-4 py-2" error={currentGrid.error} /> : null}
    {currentGrid?.notice ? <div className="rounded-md bg-ssoo-success-bg px-4 py-2 text-sm text-ssoo-success" role="status">{currentGrid.notice}</div> : null}
  </>;

  if (sourceCompatible) {
    const sourceOrganizationCaption = (id: string | undefined, emptyLabel: string) => {
      if (!id) return emptyLabel;
      if (!accessToken || organizationOptions?.authorizationKey !== accessToken || organizationOptions.status === 'loading') return '조직 확인 중';
      if (organizationOptions.status === 'unavailable') return '조직 확인 불가';
      return organizationOptions.items.find(item => item.id === id)?.name ?? '조회 후보에 없는 조직';
    };
    const sourceState = selectedPlan ? <div className={`rounded-md border px-4 py-3 text-sm ${selectedPlan.confirmed ? 'border-ssoo-info/30 bg-ssoo-info-bg text-ssoo-info' : 'border-ssoo-warning/30 bg-ssoo-warning-bg text-ssoo-warning'}`}>
      {selectedPlan.confirmed ? `확정 완료 — 확정일시: ${selectedPlan.confirmedAt ? formatDateTime(selectedPlan.confirmedAt) : '-'}` : selectedIsLatest ? '작성 중인 사업계획 차수입니다.' : '이전 차수입니다. WBS 외에는 조회만 가능합니다.'}
    </div> : null;
    const sourceActions = <>
      {renderWorkspace && selectedEditable && !requestedPlan ? <Button type="submit" form={gridFormId} disabled={locked || !currentGrid || currentGrid.busy || currentGrid.rowCount === 0}>{currentGrid?.busy ? '저장 중' : '저장'}</Button> : null}
      {selectedPlan?.confirmed ? <Button variant="outline" type="button" onClick={() => changeWorkflow(selectedPlan, 'reopen')} disabled={!selectedIsLatest || !canConfirm || locked || Boolean(requestedPlan)}>확정해제</Button> : selectedPlan ? <Button variant={renderWorkspace && selectedEditable ? 'outline' : 'default'} type="button" onClick={() => changeWorkflow(selectedPlan, 'confirm')} disabled={!selectedIsLatest || !canConfirm || locked || Boolean(requestedPlan) || selectedPlan.rows.length === 0}>확정</Button> : <Button type="button" onClick={onSaveSnapshot} disabled={!canCreateInitial}>최초 차수 생성</Button>}
    </>;
    const sourceBody = (
      <section className="mt-6">
        {exitConfirmation}{planActionConfirmation}
        <div id={renderWorkspace ? `${workspaceId}-ledger` : undefined} tabIndex={renderWorkspace ? -1 : undefined} aria-label={renderWorkspace ? '조회·차수 관리' : undefined} className="flex flex-wrap items-end justify-between gap-3">
          {renderWorkspace ? <h2 className="w-full text-sm font-semibold">조회·차수 관리</h2> : null}
          <SsooWorkspaceFilters action="/business-plan" onSubmit={(event) => { event.preventDefault(); if (!locked && organizationOptionsReady) submitConditions(event.currentTarget); }}>
            <BusinessOrganizationFilter value={ownerOrganizationId} onOptionsChange={setOrganizationOptions} />
            <Input type="hidden" name="mode" value="source-compatible" />
            <SsooWorkspaceFilterField label="사업년도 *" htmlFor="bp-year">
              <NativeSelect id="bp-year" name="baseYear" disabled={locked || !organizationOptionsReady} defaultValue={String(baseYear)} onChange={(event) => event.currentTarget.form?.requestSubmit()}>{yearOptions.map((year) => <option key={year} value={year}>{year}년</option>)}</NativeSelect>
            </SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="차수" htmlFor="bp-version">
              <NativeSelect id="bp-version" value={requestedPlan?.id ?? selectedPlan?.id ?? ''} disabled={locked} onChange={(event) => selectPlan(event.target.value)}>
                {pendingOption}
                {plans.length === 0 && !requestedPlan ? <option value="">차수 없음</option> : plans.map((plan) => <option key={plan.id} value={plan.id}>{plan.version}차 {plan.confirmed ? '✓' : ''}</option>)}
              </NativeSelect>
            </SsooWorkspaceFilterField>
            <Button type="submit" variant="outline" disabled={locked || !organizationOptionsReady}>조회</Button>
          </SsooWorkspaceFilters>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" type="button" onClick={onCarryForward} disabled={!canCarryForward}>전년도 확정 계획 이월</Button>
            <Button variant="outline" type="button" disabled={!selectedIsLatest || !latestPlan?.rows.length || !canWrite || locked || Boolean(requestedPlan)} onClick={() => latestPlan ? void runVersionMutation('POST', `/api/bms/business-plan/plans/${encodeURIComponent(latestPlan.id)}/versions`) : undefined}>+ 차수 추가</Button>
            {latestPlan && !latestPlan.confirmed ? (
              <Button
                variant="outline"
                type="button"
                disabled={!selectedIsLatest || !canDelete || locked || Boolean(requestedPlan)}
                onClick={() => void confirmPlanMutation(latestPlan, 'delete')}
              >
                최신 차수 삭제
              </Button>
            ) : null}
            {!renderWorkspace ? sourceActions : null}
          </div>
        </div>

        {!renderWorkspace ? <>{sourceState}{workspaceFeedback}</> : null}
        {isLoading ? <div className="mt-4 text-sm text-ssoo-info">사업계획 차수를 불러오는 중입니다.</div> : null}
        {!isLoading && !error && Boolean(planData) && !selectedPlan && !requestedPlan ? <div data-bms-empty="business-plan" className="mt-4 rounded-md border bg-card px-4 py-5 text-sm text-muted-foreground">저장된 차수가 없습니다. 최초 차수를 생성하거나 전년도 확정 계획을 이월하세요.</div> : null}
        {selectedPlan ? <div className="mt-5 overflow-hidden rounded-xl border bg-card"><BusinessPlanSourceGrid active={active} selectionScope={selectionScope} key={`${selectedPlan.id}:${gridGeneration}`} plan={selectedPlan} presentationKey={`${selectedPlan.id}:${gridGeneration}`} externalFormId={renderWorkspace ? gridFormId : undefined} sectionId={renderWorkspace ? `${workspaceId}-rows` : undefined} editable={selectedEditable} canWriteWbs={canWrite} locked={isLoading || Boolean(error) || versionBusy || Boolean(busyPlanId)} onStateChange={setGridState} accessToken={accessToken} onReload={onReload} sourceCompatible /></div> : null}
      </section>
    );
    return renderWorkspace ? renderWorkspace({ body: sourceBody, selector: null, actions: sourceActions, feedback: workspaceFeedback, selectedPlan, selectedIsLatest, pendingLabel: requestedPlan ? requestedPlanLabel : null, dirty: currentGrid?.dirty ?? false,
      queryOrganizationLabel: sourceOrganizationCaption(ownerOrganizationId, '전체 조직'),
      selectedOrganizationLabel: sourceOrganizationCaption(selectedPlan?.ownerOrganizationId, '조직 미지정 자료'),
    }) : sourceBody;
  }

  const body = (
    <SsooWorkspaceSection surface="panel" >
      {exitConfirmation}{planActionConfirmation}
      <div id={renderWorkspace ? `${workspaceId}-ledger` : undefined} tabIndex={renderWorkspace ? -1 : undefined} aria-label={renderWorkspace ? '차수 관리' : undefined} className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">{renderWorkspace ? '차수 관리' : '사업계획 차수 원장'}</h2>
          {!renderWorkspace ? <p className="mt-1 text-xs text-muted-foreground">
            {planData?.summary.boundaryNotice ?? '현재 preview를 기준년도별 draft 차수로 저장하고 확정 상태를 관리합니다.'}
          </p> : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" type="button" onClick={onReload} disabled={isLoading || mutationBusy}>
            <RefreshCw className="mr-2 h-4 w-4" />
            차수 새로고침
          </Button>
          <Button variant="outline" size="sm" type="button" onClick={onCarryForward} disabled={!canCarryForward}>
            <Copy className="mr-2 h-4 w-4" />
            전년 이월
          </Button>
          {latestPlan?.rows.length ? (
            <Button
              variant="outline"
              size="sm"
              type="button"
              disabled={!canWrite || locked || Boolean(requestedPlan)}
              onClick={() => void runVersionMutation('POST', `/api/bms/business-plan/plans/${encodeURIComponent(latestPlan.id)}/versions`)}
            >
              <Copy className="mr-2 h-4 w-4" />
              다음 차수 추가
            </Button>
          ) : null}
          {latestPlan && !latestPlan.confirmed ? (
            <Button
              variant="outline"
              size="sm"
              type="button"
              disabled={!selectedIsLatest || !canDelete || locked || Boolean(requestedPlan)}
              onClick={() => void confirmPlanMutation(latestPlan, 'delete')}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              최신 차수 삭제
            </Button>
          ) : null}
          <Button size="sm" type="button" onClick={onSaveSnapshot} disabled={!canCreateInitial}>
            <Save className="mr-2 h-4 w-4" />
            최초 차수 생성
          </Button>
        </div>
      </div>

      {!renderWorkspace ? <>
      {notice ? <div className="border-b bg-ssoo-success-bg px-4 py-3 text-sm text-ssoo-success" role="status">{notice}</div> : null}

      {error || localError ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {error ?? localError}
        </SsooErrorNotice>
      ) : null}

      {selectionRecovery}
      </> : null}

      <div className="grid grid-cols-1 gap-3 p-4 lg:grid-cols-3">
        <LedgerMetric label="저장 차수" value={`${planData?.summary.rowCount ?? 0}개`} sub={`draft ${planData?.summary.draftCount ?? 0} · confirmed ${planData?.summary.confirmedCount ?? 0}`} />
        <LedgerMetric label="최신 차수" value={latestPlan ? `v${latestPlan.version}` : '-'} sub={latestPlan?.planName ?? '저장된 차수가 없습니다.'} />
        <LedgerMetric label="확정 차수" value={confirmedPlan ? `v${confirmedPlan.version}` : '-'} sub={confirmedPlan?.planName ?? '확정된 차수가 없습니다.'} />
      </div>

      <div className="border-t px-4 py-3">
        {isLoading ? (
          <div className="text-sm text-ssoo-info">사업계획 차수를 불러오는 중입니다.</div>
        ) : plans.length === 0 && !requestedPlan ? (
          <div className="text-sm text-muted-foreground">현재 기준년도에 저장된 사업계획 차수가 없습니다.</div>
        ) : (
          <div className="grid min-w-0 grid-cols-1 gap-2">
            {!renderWorkspace ? planSelector : null}
            {plans.map((plan, index) => (
              <div key={plan.id} className={`flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2 text-left ${selectedPlan?.id === plan.id ? 'border-primary bg-primary/5' : 'bg-ssoo-content-bg'}`}>
                <Button
                  type="button"
                  variant="ghost"
                  size="plain"
                  onClick={() => selectPlan(plan.id)}
                  className="min-w-0 flex-[1_1_240px] justify-start whitespace-normal break-words p-0 text-left hover:bg-transparent"
                  aria-pressed={selectedPlan?.id === plan.id}
                >
                  <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="min-w-0 font-medium text-foreground">{plan.planName}</span>
                    <Badge variant={plan.confirmed ? 'default' : 'outline'}>{plan.confirmed ? '확정' : 'draft'}</Badge>
                    <span className="min-w-0 text-xs text-muted-foreground">{plan.code}</span>
                  </span>
                  <span className="mt-1 block text-xs text-muted-foreground">
                    v{plan.version} · {plan.baseYear} 기준 · 매출 {formatEok(plan.planCandidateAmountTotal)} · 외부원가 {formatEok(plan.planExternalCostAmountTotal)} · {plan.rows.length}행
                  </span>
                  </span>
                </Button>
                <div className="flex flex-wrap gap-2">
                  {renderWorkspace && selectedPlan?.id === plan.id && index === 0 ? null : index === 0 && plan.confirmed ? (
                    <Button variant="outline" size="sm" type="button" onClick={(event) => { event.stopPropagation(); changeWorkflow(plan, 'reopen'); }} disabled={!canConfirm || locked || Boolean(requestedPlan)}>
                      <RotateCcw className="mr-2 h-4 w-4" />
                      확정 해제
                    </Button>
                  ) : index === 0 ? (
                    <Button variant="outline" size="sm" type="button" onClick={(event) => { event.stopPropagation(); changeWorkflow(plan, 'confirm'); }} disabled={!canConfirm || locked || Boolean(requestedPlan) || plan.rows.length === 0}>
                      <CheckCircle2 className="mr-2 h-4 w-4" />
                      확정
                    </Button>
                  ) : <Badge variant="outline">읽기 전용</Badge>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedPlan ? (
        <BusinessPlanSourceGrid
          active={active}
          selectionScope={selectionScope}
          key={`${selectedPlan.id}:${gridGeneration}`}
          plan={selectedPlan}
          presentationKey={`${selectedPlan.id}:${gridGeneration}`}
          externalFormId={renderWorkspace ? gridFormId : undefined}
          sectionId={renderWorkspace ? `${workspaceId}-rows` : undefined}
          canWriteWbs={canWrite}
          locked={isLoading || Boolean(error) || versionBusy || Boolean(busyPlanId)}
          onStateChange={setGridState}
          editable={selectedEditable}
          accessToken={accessToken}
          onReload={onReload}
        />
      ) : null}
    </SsooWorkspaceSection>
  );
  return renderWorkspace ? renderWorkspace({ body, selector: planSelector, actions: workspaceActions, feedback: workspaceFeedback, selectedPlan, selectedIsLatest, pendingLabel: requestedPlan ? requestedPlanLabel : null, dirty: currentGrid?.dirty ?? false }) : body;
}

function BusinessPlanSourceGrid({
  plan,
  active,
  selectionScope,
  presentationKey,
  externalFormId,
  sectionId,
  editable,
  canWriteWbs,
  locked,
  onStateChange,
  accessToken,
  onReload,
  sourceCompatible = false,
}: {
  plan: BmsBusinessPlan;
  active: boolean;
  selectionScope: object;
  presentationKey: string;
  externalFormId?: string;
  sectionId?: string;
  editable: boolean;
  canWriteWbs: boolean;
  locked: boolean;
  onStateChange: (state: BusinessPlanGridPresentation) => void;
  accessToken: string | null;
  onReload: () => Promise<unknown>;
  sourceCompatible?: boolean;
}) {
  const commonCodes = useBmsCommonCodeOptions(['biz_type', 'group_type']);
  // 원천 호환 그리드는 원 단위 금액을 천 단위 구분 기호로 표시한다. 일반 보기는 구분 기호 없이 원 단위다.
  const groupedAmounts = sourceCompatible;
  const [drafts, setDrafts] = useState<BusinessPlanGridDraft[]>(() => (
    plan.rows.map((row) => toBusinessPlanGridDraft(row, plan.baseYear, groupedAmounts))
  ));
  const [draftBaseline, setDraftBaseline] = useState(() => JSON.stringify(drafts));
  const dirty = JSON.stringify(drafts) !== draftBaseline;
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const [rowBusy, setBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const busy = rowBusy || importBusy;
  const [gridError, setGridError] = useState<string | null>(null);
  const [gridNotice, setGridNotice] = useState<string | null>(null);
  useEffect(() => {
    if (dirtyRef.current) return;
    const next = plan.rows.map((row) => toBusinessPlanGridDraft(row, plan.baseYear, groupedAmounts));
    setDrafts(next);
    setDraftBaseline(JSON.stringify(next));
  }, [plan, groupedAmounts]);
  useEffect(() => {
    setGridError(null);
    setGridNotice(null);
  }, [plan.id, groupedAmounts]);

  useSsooUnsavedChanges(dirty, busy);
  useEffect(() => { onStateChange({ ownerKey: presentationKey, busy, dirty, rowCount: drafts.length, error: gridError, notice: gridNotice }); }, [presentationKey, busy, dirty, drafts.length, gridError, gridNotice, onStateChange]);
  const inputLocked = !editable || busy || locked;
  const userId = useAuthStore(state => state.user?.userId);
  const authenticated = Boolean(accessToken);
  const gridOwner = useMemo(() => ({ selectionScope, planId: plan.id, presentationKey, userId, authenticated, active, groupedAmounts }),
    [selectionScope, plan.id, presentationKey, userId, authenticated, active, groupedAmounts]);
  const gridMounted = useRef(false);
  const deleteOperation = useRef<object | null>(null);
  useEffect(() => { gridMounted.current = true; return () => { gridMounted.current = false; deleteOperation.current = null; }; }, []);
  const { confirm: confirmGridAction, dialog: gridActionConfirmation } = useSsooWorkspaceConfirm();
  const currentGridAdmission = useRef({ owner: gridOwner, accessToken, inputLocked, dirty, drafts, onReload });
  currentGridAdmission.current = { owner: gridOwner, accessToken, inputLocked, dirty, drafts, onReload };

  const updateDraft = <K extends keyof BusinessPlanGridDraft>(index: number, key: K, value: BusinessPlanGridDraft[K]) => {
    setDrafts((current) => current.map((draft, draftIndex) => (
      draftIndex === index ? { ...draft, [key]: value } : draft
    )));
  };

  /** 엑셀 범위를 (rowIndex, columnIndex) 셀부터 화면 열 순서대로 채운다. 모자란 행은 추가한다. */
  const pasteIntoGrid = (rowIndex: number, columnIndex: number, text: string) => {
    const result = applyBusinessPlanGridPaste(drafts, rowIndex, columnIndex, text, {
      codeOptions: { businessType: commonCodes.options.biz_type ?? [], industryLine: commonCodes.options.group_type ?? [] },
      canWriteWbs,
      grouped: groupedAmounts,
      baseYear: plan.baseYear,
    });
    setDrafts(result.drafts);
    setGridError(describeBusinessPlanGridPasteError(result));
    setGridNotice(describeBusinessPlanGridPasteNotice(result));
  };

  /** 텍스트 칸은 여러 셀 붙여넣기만 가로채고, 선택 칸은 한 셀 값(코드명 등)도 가로챈다. */
  const handleGridPaste = (rowIndex: number, columnIndex: number, interceptSingleValue = false) => (event: ClipboardEvent<HTMLElement>) => {
    if (inputLocked) return;
    const pasted = event.clipboardData.getData('text');
    if (!interceptSingleValue && !/[\t\r\n]/.test(pasted)) return;
    event.preventDefault();
    pasteIntoGrid(rowIndex, columnIndex, pasted);
  };

  const saveRows = async () => {
    if (!accessToken || inputLocked) return;
    setBusy(true);
    setGridError(null);
    setGridNotice(null);
    try {
      const rows = drafts.map((draft, index) => {
        try { return { ...toBusinessPlanRowRequest(draft, plan.baseYear), ...(draft.rowCode ? { rowCode: draft.rowCode } : {}) }; }
        catch (validationError) { throw new Error(`${index + 1}행: ${validationError instanceof Error ? validationError.message : '입력값을 확인해 주세요.'}`); }
      });
      const response = await fetch(`/api/bms/business-plan/plans/${encodeURIComponent(plan.id)}/rows`, {
        method: 'PUT', cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlan> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      const accepted = payload.data.rows.map((row) => toBusinessPlanGridDraft(row, plan.baseYear, groupedAmounts));
      setDrafts(accepted);
      setDraftBaseline(JSON.stringify(accepted));
      setGridNotice(`${drafts.length}개 사업계획 행을 저장했습니다.`);
      await onReload();
    } catch (saveError) {
      setGridError(saveError instanceof Error ? saveError.message : '사업계획 행 저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const deleteRow = async (index: number) => {
    const before = currentGridAdmission.current;
    const draft = before.drafts[index];
    if (!draft || before.inputLocked || !before.accessToken || !before.owner.active || deleteOperation.current) return;
    if (!draft.rowCode) {
      setDrafts(current => current.filter(item => item !== draft));
      return;
    }
    if (before.dirty) { setGridError('변경 내용을 먼저 저장한 뒤 저장된 행을 삭제해 주세요.'); return; }
    if (!await confirmGridAction({ title: '사업계획 행을 삭제할까요?', description: `${index + 1}행 '${draft.businessName}'을 삭제하시겠습니까?`, confirmLabel: '행 삭제', destructive: true })) return;
    const current = currentGridAdmission.current;
    if (!gridMounted.current || current.owner !== before.owner || !current.owner.active || !current.accessToken || current.inputLocked || current.dirty
      || deleteOperation.current || current.drafts !== before.drafts || !current.drafts.some(item => item.rowCode === draft.rowCode)) return;
    const operation = {};
    deleteOperation.current = operation;
    const owns = () => gridMounted.current && currentGridAdmission.current.owner === before.owner && deleteOperation.current === operation;
    setBusy(true);
    setGridError(null);
    try {
      const response = await fetch(
        `/api/bms/business-plan/plans/${encodeURIComponent(before.owner.planId)}/rows/${encodeURIComponent(draft.rowCode)}`,
        { method: 'DELETE', cache: 'no-store', headers: { Authorization: `Bearer ${current.accessToken}` } },
      );
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<unknown> | BackendErrorResponse | null;
      if (!owns()) return;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      setGridNotice('사업계획 행을 삭제했습니다.');
      await currentGridAdmission.current.onReload();
    } catch (deleteError) {
      if (owns()) setGridError(deleteError instanceof Error ? deleteError.message : '사업계획 행 삭제에 실패했습니다.');
    } finally {
      if (gridMounted.current && deleteOperation.current === operation) { deleteOperation.current = null; setBusy(false); }
    }
  };

  const saveConfirmedWbs = async (index: number) => {
    const draft = drafts[index];
    if (!draft?.rowCode || editable || !canWriteWbs || busy || locked || !accessToken) return;
    if (draft.wbsCode === (plan.rows.find((row) => row.rowCode === draft.rowCode)?.wbsCode ?? '')) return;
    setBusy(true);
    setGridError(null);
    setGridNotice(null);
    try {
      const response = await fetch(
        `/api/bms/business-plan/plans/${encodeURIComponent(plan.id)}/rows/${encodeURIComponent(draft.rowCode)}/wbs`,
        {
          method: 'PUT',
          cache: 'no-store',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ wbsCode: draft.wbsCode }),
        },
      );
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<unknown> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      setDraftBaseline(current => JSON.stringify((JSON.parse(current) as BusinessPlanGridDraft[]).map(row => row.rowCode === draft.rowCode ? { ...row, wbsCode: draft.wbsCode } : row)));
      setGridNotice(`${index + 1}행 WBS 코드를 저장했습니다.`);
      await onReload();
    } catch (wbsError) {
      setGridError(wbsError instanceof Error ? wbsError.message : 'WBS 코드 저장에 실패했습니다.');
    } finally {
      setBusy(false);
    }
  };

  const importControl = <BusinessPlanImport plan={plan} owner={gridOwner} active={active} accessToken={accessToken}
    disabled={!editable || locked || rowBusy} hasLocalRows={dirty || drafts.length > 0} draftDirty={dirty}
    onBusyChange={setImportBusy} onReload={onReload} onAccept={(acceptedPlan) => {
      const current = currentGridAdmission.current;
      if (!gridMounted.current || current.owner !== gridOwner || current.dirty || current.drafts.length || acceptedPlan.id !== current.owner.planId) return false;
      const accepted = acceptedPlan.rows.map(row => toBusinessPlanGridDraft(row, acceptedPlan.baseYear, groupedAmounts));
      setDrafts(accepted); setDraftBaseline(JSON.stringify(accepted));
      return true;
    }} />;

  const periodLabels = [
    ...Array.from({ length: 12 }, (_, index) => `${index + 1}월`),
    `${plan.baseYear + 1}년`,
    `${plan.baseYear + 2}년`,
  ];

  if (sourceCompatible) {
    const monthlyLabels = Array.from({ length: 12 }, (_, index) => `${index + 1}월`);
    return (
      <div id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '사업계획 행 입력' : undefined}>
        {gridActionConfirmation}
        {externalFormId ? <form id={externalFormId} onSubmit={(event) => { event.preventDefault(); void saveRows(); }} /> : null}
        {sectionId ? <h2 className="px-4 py-3 text-sm font-semibold">사업계획 행 입력</h2> : null}
        {importControl}
        {commonCodes.error ? <SsooErrorNotice error={commonCodes.error} actions={[{ label: '공통코드 다시 조회', onClick: commonCodes.reload }]} /> : null}
        {!externalFormId && gridError ? <SsooErrorNotice className="px-4 py-2" error={gridError} /> : null}
        {!externalFormId && gridNotice ? <div className="border-b bg-ssoo-success-bg px-4 py-2 text-sm text-ssoo-success">{gridNotice}</div> : null}
        {editable ? (
          <div className="flex flex-wrap justify-end gap-2 border-b px-4 py-3">
            <BusinessPlanCarryContracts baseYear={plan.baseYear} ownerOrganizationId={plan.ownerOrganizationId} ownerScope={gridOwner} accessToken={accessToken} disabled={inputLocked || !active} onApply={async (candidates) => {
              const before = currentGridAdmission.current;
              if (!gridMounted.current || before.inputLocked || !before.owner.active || !before.accessToken) return false;
              if (before.drafts.some(draft => draft.carriedContractId) && !await confirmGridAction({ title: '기존 이월 행을 바꿀까요?', description: '아직 저장하지 않은 기존 이월 행을 바꾸시겠습니까?', confirmLabel: '이월 행 교체' })) return false;
              const current = currentGridAdmission.current;
              if (!gridMounted.current || current.owner !== before.owner || !current.owner.active || !current.accessToken
                || current.inputLocked || current.drafts !== before.drafts) return false;
              const imported = candidates.map(({ row, contractId }) => ({
                ...createEmptyBusinessPlanGridDraft(), ...row, carriedContractId: contractId,
                customerName: row.customerName ?? '',
                wbsCode: row.wbsCode ?? '',
                amounts: [...row.monthlyRevenueAmounts.flatMap((value, index) => [value, row.monthlyExternalCostAmounts[index] ?? 0]), row.nextYearRevenueAmount, row.nextYearExternalCostAmount, row.followingYearRevenueAmount, row.followingYearExternalCostAmount].map((value) => formatBusinessPlanAmount(value, groupedAmounts)),
              }));
              setDrafts((current) => [...current.filter((draft) => !draft.carriedContractId), ...imported]);
              setGridNotice(`${imported.length}개 이월 행을 추가했습니다. 저장해 주세요.`);
              return true;
            }} />
            <Button type="button" variant="outline" disabled={busy || locked} onClick={() => setDrafts((current) => [...current, createEmptyBusinessPlanGridDraft()])}>+ 행 추가</Button>
            {!externalFormId ? <Button type="button" disabled={busy || locked || drafts.length === 0} onClick={() => void saveRows()}>{busy ? '저장 중' : '저장'}</Button> : null}
          </div>
        ) : null}
        <p className="border-b px-4 py-2 text-xs text-muted-foreground">단위: 원 · 월별 매출·외부원가와 이후 2개년 연간 금액을 입력합니다. 엑셀 범위는 사업구분부터 화면 열 순서대로 붙여 넣을 수 있고, 모자란 행은 추가됩니다.</p>
        <div className="overflow-x-auto">
          <Table density="compact" className="min-w-[6594px] table-fixed">
            <TableHeader className="bg-muted/60 text-muted-foreground">
              <TableRow>
                <TableHead rowSpan={3} className="lg:sticky lg:z-20 bg-muted" style={{ width: 64, left: 0 }}>작업</TableHead>
                <TableHead rowSpan={3} className="lg:sticky lg:z-20 bg-muted" style={{ width: 110, left: 64 }}>사업구분</TableHead>
                <TableHead rowSpan={3} className="lg:sticky lg:z-20 bg-muted" style={{ width: 110, left: 174 }}>계열구분</TableHead>
                <TableHead rowSpan={3} className="lg:sticky lg:z-20 bg-muted" style={{ width: 140, left: 284 }}>고객사</TableHead>
                <TableHead rowSpan={3} className="lg:sticky lg:z-20 bg-muted" style={{ width: 100, left: 424 }}>국내/해외</TableHead>
                <TableHead rowSpan={3} className="lg:sticky lg:z-20 bg-muted" style={{ width: 180, left: 524 }}>사업명</TableHead>
                <TableHead rowSpan={3} className="lg:sticky lg:z-20 bg-muted" style={{ width: 130, left: 704 }}>WBS코드</TableHead>
                <TableHead align="center" colSpan={36}>{plan.baseYear}년 (월별)</TableHead>
                <TableHead align="center" colSpan={3}>{plan.baseYear}년 합계</TableHead>
                <TableHead align="center" colSpan={3}>{plan.baseYear + 1}년 (연간)</TableHead>
                <TableHead align="center" colSpan={3}>{plan.baseYear + 2}년 (연간)</TableHead>
              </TableRow>
              <TableRow>
                {monthlyLabels.map((label) => <TableHead align="center" key={label} colSpan={3}>{label}</TableHead>)}
                <TableHead align="center" colSpan={3}>{plan.baseYear}년 합계</TableHead>
                <TableHead align="center" colSpan={3}>{plan.baseYear + 1}년 합계</TableHead>
                <TableHead align="center" colSpan={3}>{plan.baseYear + 2}년 합계</TableHead>
              </TableRow>
              <TableRow>
                {Array.from({ length: 15 }, (_, index) => <Fragment key={index}><TableHead align="right" className="w-[128px] min-w-[128px]">매출</TableHead><TableHead align="right" className="w-[128px] min-w-[128px]">외부원가</TableHead><TableHead align="right" className="w-[128px] min-w-[128px]">손익</TableHead></Fragment>)}
              </TableRow>
            </TableHeader>
            <TableBody>
              {drafts.length === 0 ? <TableRow><TableCell layout="empty" colSpan={52} className="text-left text-muted-foreground">등록된 사업계획 행이 없습니다.</TableCell></TableRow> : drafts.map((draft, rowIndex) => {
                const monthPairs = Array.from({ length: 12 }, (_, index) => [draft.amounts[index * 2] ?? '', draft.amounts[index * 2 + 1] ?? ''] as const);
                const annualPairs = [
                  [formatBusinessPlanAmountTotal(monthPairs.map((pair) => pair[0]), true), formatBusinessPlanAmountTotal(monthPairs.map((pair) => pair[1]), true)] as const,
                  [draft.amounts[24] ?? '', draft.amounts[25] ?? ''] as const,
                  [draft.amounts[26] ?? '', draft.amounts[27] ?? ''] as const,
                ];
                return (
                  <TableRow key={draft.rowCode ?? `new-${rowIndex}`} data-plan-row={rowIndex}>
                    <TableCell layout="control" className="lg:sticky lg:z-10 bg-card" style={{ left: 0 }}><Button type="button" variant="ghost" size="gridAction" disabled={inputLocked} onClick={() => void deleteRow(rowIndex)} aria-label={`${rowIndex + 1}행 삭제`}><Trash2 className="h-4 w-4" /></Button></TableCell>
                    <TableCell layout="control" className="lg:sticky lg:z-10 bg-card" style={{ left: 64 }}><NativeSelect variant="gridCell" aria-label={`${rowIndex + 1}행 사업구분`} disabled={inputLocked} onPaste={handleGridPaste(rowIndex, 0, true)} value={draft.businessType} onChange={(event) => updateDraft(rowIndex, 'businessType', event.target.value)}><option value="">선택</option>{withCurrentCodeOption(commonCodes.options.biz_type ?? [], draft.businessType).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect></TableCell>
                    <TableCell layout="control" className="lg:sticky lg:z-10 bg-card" style={{ left: 174 }}><NativeSelect variant="gridCell" aria-label={`${rowIndex + 1}행 계열구분`} disabled={inputLocked} onPaste={handleGridPaste(rowIndex, 1, true)} value={draft.industryLine} onChange={(event) => updateDraft(rowIndex, 'industryLine', event.target.value)}><option value="">선택</option>{withCurrentCodeOption(commonCodes.options.group_type ?? [], draft.industryLine).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect></TableCell>
                    <TableCell layout="control" className="lg:sticky lg:z-10 bg-card" style={{ left: 284 }}><Input variant="gridCell" aria-label={`${rowIndex + 1}행 고객사`} disabled={inputLocked} onPaste={handleGridPaste(rowIndex, 2)} maxLength={200} value={draft.customerName} placeholder="고객사" onChange={(event) => updateDraft(rowIndex, 'customerName', event.target.value)} /></TableCell>
                    <TableCell layout="control" className="lg:sticky lg:z-10 bg-card" style={{ left: 424 }}><NativeSelect variant="gridCell" aria-label={`${rowIndex + 1}행 국내/해외`} disabled={inputLocked} onPaste={handleGridPaste(rowIndex, 3, true)} value={draft.region} onChange={(event) => updateDraft(rowIndex, 'region', event.target.value as 'domestic' | 'overseas' | 'unspecified')}><option value="unspecified">미선택</option><option value="domestic">국내</option><option value="overseas">해외</option></NativeSelect></TableCell>
                    <TableCell layout="control" className="lg:sticky lg:z-10 bg-card" style={{ left: 524 }}><Input variant="gridCell" aria-label={`${rowIndex + 1}행 사업명`} disabled={inputLocked} onPaste={handleGridPaste(rowIndex, 4)} value={draft.businessName} onChange={(event) => updateDraft(rowIndex, 'businessName', event.target.value)} /></TableCell>
                    <TableCell layout="control" className="lg:sticky lg:z-10 bg-card" style={{ left: 704 }}><Input variant="gridCell" aria-label={`${rowIndex + 1}행 WBS`} disabled={busy || locked || !canWriteWbs || (!editable && !draft.rowCode)} onPaste={handleGridPaste(rowIndex, 5)} value={draft.wbsCode} placeholder="WBS코드" onChange={(event) => updateDraft(rowIndex, 'wbsCode', event.target.value)} onBlur={() => void saveConfirmedWbs(rowIndex)} /></TableCell>
                    {monthPairs.map((pair, periodIndex) => <SourceBusinessPlanAmountCells key={periodIndex} label={`${rowIndex + 1}행 ${plan.baseYear}년 ${periodIndex + 1}월`} pair={pair} editable={!inputLocked} onChange={(offset, value) => { const amounts = [...draft.amounts]; amounts[periodIndex * 2 + offset] = value; updateDraft(rowIndex, 'amounts', amounts); }} onPaste={(offset, pasted) => pasteIntoGrid(rowIndex, businessPlanAmountColumn((periodIndex * 2) + offset), pasted)} />)}
                    {annualPairs.map((pair, periodIndex) => <SourceBusinessPlanAmountCells key={`annual-${periodIndex}`} label={`${rowIndex + 1}행 ${plan.baseYear + periodIndex}년 합계`} pair={pair} editable={!inputLocked && periodIndex > 0} onChange={(offset, value) => { if (periodIndex === 0) return; const amounts = [...draft.amounts]; const baseIndex = 24 + ((periodIndex - 1) * 2); amounts[baseIndex + offset] = value; updateDraft(rowIndex, 'amounts', amounts); }} onPaste={periodIndex === 0 ? undefined : (offset, pasted) => pasteIntoGrid(rowIndex, businessPlanAmountColumn(24 + ((periodIndex - 1) * 2) + offset), pasted)} />)}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t">
      {gridActionConfirmation}
      {externalFormId ? <form id={externalFormId} onSubmit={(event) => { event.preventDefault(); void saveRows(); }} /> : null}
      <div id={sectionId} tabIndex={sectionId ? -1 : undefined} aria-label={sectionId ? '사업계획 행 입력' : undefined} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">사업계획 행 입력</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {plan.baseYear}년은 12개월 매출·외부원가, 이후 2개년은 연간 매출·외부원가입니다. 숫자 셀에서 탭/줄바꿈 표를 붙여넣을 수 있습니다.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {editable ? (
            <Button type="button" variant="outline" size="sm" disabled={busy || locked} onClick={() => setDrafts((current) => [...current, createEmptyBusinessPlanGridDraft()])}>
              <Plus className="mr-2 h-4 w-4" />
              행 추가
            </Button>
          ) : <Badge variant="outline">확정 또는 이전 차수 · WBS만 편집 가능</Badge>}
          {!externalFormId ? (
          <Button type="button" size="sm" disabled={inputLocked || drafts.length === 0} onClick={() => void saveRows()}>
            <Save className="mr-2 h-4 w-4" />
            전체 행 저장
          </Button>
          ) : null}
        </div>
      </div>
      {importControl}
      {!externalFormId ? <>
      {gridError ? <SsooErrorNotice className="px-4 py-2" error={gridError} /> : null}
      {gridNotice ? <div className="border-t bg-ssoo-success-bg px-4 py-2 text-sm text-ssoo-success">{gridNotice}</div> : null}
      </> : null}
      <div className="overflow-auto border-t">
        <Table density="compact" className="min-w-[4300px]">
          <TableHeader>
            <TableRow>
              <TableHead rowSpan={2} className="w-[68px] min-w-[68px]">작업</TableHead>
              <TableHead rowSpan={2} className="w-[140px] min-w-[140px]">사업구분 *</TableHead>
              <TableHead rowSpan={2} className="w-[140px] min-w-[140px]">계열/산업 *</TableHead>
              <TableHead rowSpan={2} className="w-[120px] min-w-[120px]">담당자 *</TableHead>
              <TableHead rowSpan={2} className="w-[100px] min-w-[100px]">국내/해외 *</TableHead>
              <TableHead rowSpan={2} className="w-[190px] min-w-[190px]">사업명 *</TableHead>
              <TableHead rowSpan={2} className="w-[130px] min-w-[130px]">WBS</TableHead>
              {periodLabels.map((label) => <TableHead align="center" key={label} colSpan={2}>{label}</TableHead>)}
            </TableRow>
            <TableRow>
              {periodLabels.flatMap((label) => [
                <TableHead align="right" key={`${label}-revenue`} className="w-[140px] min-w-[140px]">매출</TableHead>,
                <TableHead align="right" key={`${label}-cost`} className="w-[140px] min-w-[140px]">외부원가</TableHead>,
              ])}
            </TableRow>
          </TableHeader>
          <TableBody>
            {drafts.length === 0 ? (
              <TableRow><TableCell layout="empty" colSpan={35} className="text-left text-muted-foreground"><span className="block w-[220px]">저장된 행이 없습니다. 최신 draft 차수에서 행을 추가해 주세요.</span></TableCell></TableRow>
            ) : drafts.map((draft, rowIndex) => (
              <TableRow key={draft.rowCode ?? `new-${rowIndex}`}>
                <TableCell layout="control">
                  <Button type="button" variant="ghost" size="gridAction" disabled={inputLocked} onClick={() => void deleteRow(rowIndex)} aria-label={`${rowIndex + 1}행 삭제`}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
                <TableCell layout="control"><Input variant="gridCell" disabled={inputLocked} value={draft.businessType} onChange={(event) => updateDraft(rowIndex, 'businessType', event.target.value)} /></TableCell>
                <TableCell layout="control"><Input variant="gridCell" disabled={inputLocked} value={draft.industryLine} onChange={(event) => updateDraft(rowIndex, 'industryLine', event.target.value)} /></TableCell>
                <TableCell layout="control"><Input variant="gridCell" disabled={inputLocked} value={draft.ownerName} onChange={(event) => updateDraft(rowIndex, 'ownerName', event.target.value)} /></TableCell>
                <TableCell layout="control">
                  <NativeSelect variant="gridCell" aria-label={`${rowIndex + 1}행 국내/해외`} disabled={inputLocked} value={draft.region} onChange={(event) => updateDraft(rowIndex, 'region', event.target.value as 'domestic' | 'overseas' | 'unspecified')}>
                    <option value="unspecified">미선택</option><option value="domestic">국내</option><option value="overseas">해외</option>
                  </NativeSelect>
                </TableCell>
                <TableCell layout="control"><Input variant="gridCell" disabled={inputLocked} value={draft.businessName} onChange={(event) => updateDraft(rowIndex, 'businessName', event.target.value)} /></TableCell>
                <TableCell layout="control">
                  <Input variant="gridCell"
                    disabled={busy || locked || !canWriteWbs || (!editable && !draft.rowCode)}
                    value={draft.wbsCode}
                    onChange={(event) => updateDraft(rowIndex, 'wbsCode', event.target.value)}
                    onBlur={() => void saveConfirmedWbs(rowIndex)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' && !editable) event.currentTarget.blur();
                    }}
                    aria-label={`${rowIndex + 1}행 WBS`}
                  />
                </TableCell>
                {draft.amounts.map((value, cellIndex) => (
                  <TableCell layout="control" key={cellIndex}>
                    <Input variant="gridCell"
                      disabled={inputLocked}
                      inputMode="decimal"
                      value={value}
                      className="text-right tabular-nums"
                      onChange={(event) => {
                        const amounts = [...draft.amounts];
                        amounts[cellIndex] = event.target.value;
                        updateDraft(rowIndex, 'amounts', amounts);
                      }}
                      onPaste={(event) => {
                        if (!editable) return;
                        const pasted = event.clipboardData.getData('text');
                        if (!pasted.includes('\t') && !pasted.includes('\n') && !pasted.includes('\r')) return;
                        event.preventDefault();
                        pasteIntoGrid(rowIndex, businessPlanAmountColumn(cellIndex), pasted);
                      }}
                      aria-label={`${rowIndex + 1}행 ${Math.floor(cellIndex / 2) + 1}${cellIndex % 2 === 0 ? ' 매출' : ' 외부원가'}`}
                    />
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function SourceBusinessPlanAmountCells({
  label,
  pair,
  editable,
  onChange,
  onPaste,
}: {
  label: string;
  pair: readonly [string, string];
  editable: boolean;
  onChange: (offset: number, value: string) => void;
  onPaste?: (offset: number, text: string) => void;
}) {
  // 손익도 저장과 같은 정수 원 정밀도로 계산한다.
  const profit = sumBusinessPlanAmounts([pair[0]]) - sumBusinessPlanAmounts([pair[1]]);
  return (
    <>
      <TableCell layout="control"><Input variant="gridCell" aria-label={`${label} 매출 (원)`} disabled={!editable} value={pair[0]} placeholder="0" className="text-right" onChange={(event) => onChange(0, event.target.value)} onPaste={(event) => {
        if (!editable || !onPaste) return;
        const pasted = event.clipboardData.getData('text');
        if (!pasted.includes('\t') && !pasted.includes('\n') && !pasted.includes('\r')) return;
        event.preventDefault();
        onPaste(0, pasted);
      }} /></TableCell>
      <TableCell layout="control"><Input variant="gridCell" aria-label={`${label} 외부원가 (원)`} disabled={!editable} value={pair[1]} placeholder="0" className="text-right" onChange={(event) => onChange(1, event.target.value)} onPaste={(event) => {
        if (!editable || !onPaste) return;
        const pasted = event.clipboardData.getData('text');
        if (!pasted.includes('\t') && !pasted.includes('\n') && !pasted.includes('\r')) return;
        event.preventDefault();
        onPaste(1, pasted);
      }} /></TableCell>
      <TableCell className={`text-right font-medium ${profit < BigInt(0) ?'text-ssoo-danger':'text-ssoo-info'}`}>{profit === BigInt(0) ? '-' : formatBusinessPlanAmount(profit, true)}</TableCell>
    </>
  );
}

function LedgerMetric({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-md border bg-ssoo-content-bg px-4 py-3">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="mt-1 text-lg font-semibold text-foreground">{value}</div>
      <div className="mt-1 truncate text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return date.toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function YearSummary({ years }: { years: BmsBusinessPlanPreviewYear[] }) {
  return (
    <div className="grid grid-cols-1 gap-3 border-b p-4 lg:grid-cols-3">
      {years.map((year) => (
        <div key={year.year} className="rounded-md border bg-ssoo-content-bg px-4 py-3">
          <div className="text-sm font-semibold text-foreground">{year.year}년 후보</div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-muted-foreground">
            <span>Pipeline</span>
            <span className="text-right font-medium text-foreground">{formatEok(year.pipelineAmount)}</span>
            <span>계약 계획</span>
            <span className="text-right font-medium text-foreground">{formatEok(year.contractPlanAmount)}</span>
            <span>계약 실적</span>
            <span className="text-right font-medium text-foreground">{formatEok(year.contractActualAmount)}</span>
            <span>실적 Gap</span>
            <span className={`text-right font-medium ${year.actualGapAmount < 0 ? 'text-ssoo-danger' : 'text-ssoo-info'}`}>{formatEok(year.actualGapAmount)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function BusinessPlanTable({
  rows,
  years,
  isLoading,
}: {
  rows: BmsBusinessPlanPreviewRow[];
  years: BmsBusinessPlanPreviewYear[];
  isLoading: boolean;
}) {
  const columnCount = 4 + (years.length * 4) + 4;
  const codeLabel = useBmsCodeLabel();
  return (
    <div className="overflow-auto">
      <Table density="compact" className="w-full min-w-[1840px]">
        <TableHeader className="sticky top-0 z-10 bg-ssoo-content-bg text-left text-muted-foreground shadow-sm">
          <TableRow>
            <TableHead className="w-[190px] min-w-[190px]" rowSpan={2}>사업구분</TableHead>
            <TableHead className="w-[170px] min-w-[170px]" rowSpan={2}>계열/산업</TableHead>
            <TableHead className="w-[120px] min-w-[120px]" rowSpan={2}>담당자</TableHead>
            <TableHead className="w-[82px] min-w-[82px]" rowSpan={2}>지역</TableHead>
            {years.map((year) => (
              <TableHead align="center" key={year.year} colSpan={4}>{year.year}</TableHead>
            ))}
            <TableHead align="center" colSpan={4}>합계</TableHead>
          </TableRow>
          <TableRow>
            {[...years, { year: 0 }].map((year) => (
              <AmountHeads key={year.year} />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {isLoading ? (
            <TableRow>
              <TableCell layout="empty" className="text-left text-ssoo-info" colSpan={columnCount}>사업계획 preview를 불러오는 중입니다.</TableCell>
            </TableRow>
          ) : null}
          {!isLoading && rows.length === 0 ? (
            <TableRow>
              <TableCell layout="empty" className="text-left text-muted-foreground" colSpan={columnCount}>조회된 사업계획 후보가 없습니다.</TableCell>
            </TableRow>
          ) : null}
          {!isLoading ? rows.map((row) => <BusinessPlanRow key={row.key} row={row} years={years} codeLabel={codeLabel} />) : null}
        </TableBody>
      </Table>
    </div>
  );
}

function AmountHeads() {
  return (
    <>
      <TableHead align="right" className="w-[70px] min-w-[70px]">Pipeline</TableHead>
      <TableHead align="right" className="w-[70px] min-w-[70px]">계획</TableHead>
      <TableHead align="right" className="w-[70px] min-w-[70px]">실적</TableHead>
      <TableHead align="right" className="w-[70px] min-w-[70px]">Gap</TableHead>
    </>
  );
}

function BusinessPlanRow({
  row,
  years,
  codeLabel,
}: {
  row: BmsBusinessPlanPreviewRow;
  years: BmsBusinessPlanPreviewYear[];
  codeLabel: BmsCodeLabel;
}) {
  return (
    <TableRow>
      <TableCell className="font-medium text-foreground">{codeLabel('biz_type', row.businessType)}</TableCell>
      <TableCell className="text-muted-foreground">{codeLabel('group_type', row.industryLine)}</TableCell>
      <TableCell className="text-muted-foreground">{row.ownerName}</TableCell>
      <TableCell className="text-muted-foreground">{regionLabels[row.region]}</TableCell>
      {years.map((year) => {
        const value = row.years.find((item) => item.year === year.year) ?? {
          year: year.year,
          pipelineAmount: 0,
          contractPlanAmount: 0,
          contractActualAmount: 0,
          planCandidateAmount: 0,
          actualGapAmount: 0,
        };
        return <AmountCells key={year.year} value={value} />;
      })}
      <AmountCells value={{
        year: 0,
        pipelineAmount: row.pipelineAmount,
        contractPlanAmount: row.contractPlanAmount,
        contractActualAmount: row.contractActualAmount,
        planCandidateAmount: row.planCandidateAmount,
        actualGapAmount: row.actualGapAmount,
      }} isTotal />
    </TableRow>
  );
}

function AmountCells({ value, isTotal = false }: { value: BmsBusinessPlanPreviewYear; isTotal?: boolean }) {
  const weight = isTotal ? 'font-semibold' : 'font-normal';
  const gapTone = value.actualGapAmount < 0 ? 'text-ssoo-danger' : value.actualGapAmount > 0 ? 'text-ssoo-info' : 'text-muted-foreground';
  return (
    <>
      <TableCell className={`text-right text-muted-foreground ${weight}`}>{formatTableAmount(value.pipelineAmount)}</TableCell>
      <TableCell className={`text-right text-muted-foreground ${weight}`}>{formatTableAmount(value.contractPlanAmount)}</TableCell>
      <TableCell className={`text-right text-muted-foreground ${weight}`}>{formatTableAmount(value.contractActualAmount)}</TableCell>
      <TableCell className={`text-right ${gapTone} ${weight}`}>{formatTableAmount(value.actualGapAmount)}</TableCell>
    </>
  );
}
