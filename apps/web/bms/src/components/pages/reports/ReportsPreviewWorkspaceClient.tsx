'use client';

import { useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooWorkspaceDisclosure, useSsooMobileViewport, SsooWorkspaceSection, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePage, SsooWorkspaceSummary, SsooGridLink, SsooDataGrid, SsooErrorNotice, SsooSearchInput } from '@ssoo/web-shell';

import { createSharedHttpError } from '@ssoo/web-auth';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, CheckCircle2, RefreshCw, RotateCcw, Search } from 'lucide-react';
import type {
  BmsReportsAttentionItem,
  BmsReportsBreakdown,
  BmsReportsBreakdownKind,
  BmsReportsConfirmationResult,
  BmsReportsMonthlyTrend,
  BmsReportsPreviewRegion,
  BmsReportsPreviewResponse,
} from '@ssoo/types/bms';
import { Badge, Button, NativeSelect } from '@ssoo/web-ui';

import { BusinessOrganizationField, isBmsDivisionFormReady, type BmsBusinessOrganizationOptionsSnapshot } from '@/components/common/BusinessOrganizationField';
import { useAuthStore } from '@/stores/auth.store';
import { useBmsCodeLabel } from '@/hooks/queries/useCommonCodes';
import { useBmsBusinessYearOptions } from '@/hooks/queries/useBusinessYears';
import { useBmsDomainAccess } from '@/hooks/queries/useDomainAccess';
import { toRequiredReportsPreviewQuery, type ReportsPreviewWorkspaceQuery } from './reportsPreviewQuery';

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

const regionLabels: Record<BmsReportsPreviewRegion, string> = {
  all: '전체',
  domestic: '국내',
  overseas: '해외',
  unspecified: '미선택',
};

const breakdownKindLabels: Record<BmsReportsBreakdownKind, string> = {
  'business-type': '사업구분',
  owner: '담당자',
  wbs: 'WBS',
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

function formatRate(value: number) {
  return `${value.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}%`;
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function buildApiHref(query: ReportsPreviewWorkspaceQuery) {
  const params = new URLSearchParams();
  params.set('year', String(query.year));
  if (query.ownerOrganizationId) params.set('ownerOrganizationId', query.ownerOrganizationId);
  if (query.businessType) params.set('businessType', query.businessType);
  if (query.industryLine) params.set('industryLine', query.industryLine);
  if (query.region !== 'all') params.set('region', query.region);
  if (query.search) params.set('search', query.search);
  return `/api/bms/reports/preview?${params.toString()}`;
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return '사업 보고 조회 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || '사업 보고 조회 중 오류가 발생했습니다.';
}

function getYearOptions(year: number) {
  const currentYear = new Date().getFullYear();
  return [...new Set([year, currentYear - 1, currentYear, currentYear + 1, currentYear + 2])]
    .sort((left, right) => left - right);
}

export function ReportsPreviewWorkspaceClient({
  data,
  query,
  active = true,
}: {
  data: BmsReportsPreviewResponse;
  query: ReportsPreviewWorkspaceQuery;
  active?: boolean;
}) {
  const isMobileViewport = useSsooMobileViewport();
  const codeLabel = useBmsCodeLabel();
  const accessToken = useAuthStore((state) => state.accessToken);
  const userId = useAuthStore((state) => state.user?.userId);
  const { access: domainAccess, error: domainAccessError, retry: retryDomainAccess, isLoading: domainAccessLoading } = useBmsDomainAccess(accessToken, query.ownerOrganizationId, active);
  const canConfirmReport = domainAccess?.features.canConfirmReport === true;
  const [currentData, setCurrentData] = useState(data);
  const [filters, setFilters] = useState(query);
  const [isReloading, setIsReloading] = useState(data.breakdowns.length === 0 && data.attentionItems.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirming, setIsConfirming] = useState(false);
  const [confirmationScope, setConfirmationScope] = useState<string | null>(null);
  const mutationSequence = useRef(0);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(null);
  const [confirmationError, setConfirmationError] = useState<string | null>(null);
  const apiHref = useMemo(() => buildApiHref(query), [query]);
  const mutationScope = JSON.stringify([userId, apiHref]);
  const isConfirming = confirming && confirmationScope === mutationScope;
  const { confirm, dialog: reportConfirmation } = useSsooWorkspaceConfirm();
  const pending = useRef(false);
  const mounted = useRef(true);
  const [organizationOptions, setOrganizationOptions] = useState<BmsBusinessOrganizationOptionsSnapshot | null>(null);
  const [snapshot, setSnapshot] = useState<{ apiHref: string; authorizationKey: string; query: ReportsPreviewWorkspaceQuery } | null>(null);
  const requestSequence = useRef(0);
  const loadedHref = useRef<string | null>(null);
  const latest = useRef({ apiHref, accessToken, userId, mutationScope, canConfirmReport, confirmationId: currentData.summary.latestConfirmation?.id });
  latest.current = { apiHref, accessToken, userId, mutationScope, canConfirmReport, confirmationId: currentData.summary.latestConfirmation?.id };
  useSsooUnsavedChanges(false, isConfirming);
  useEffect(() => {
    mutationSequence.current += 1;
    pending.current = false;
    setIsConfirming(false);
    setConfirmationMessage(null);
    setConfirmationError(null);
  }, [mutationScope]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const reportScopeLabel = useCallback((scope: ReportsPreviewWorkspaceQuery = query) => {
    const options = organizationOptions?.authorizationKey === accessToken ? organizationOptions : null;
    const organization = !scope.ownerOrganizationId ? '조회 가능한 전체 조직'
      : options?.status === 'ready' ? options.items.find(item => item.id === scope.ownerOrganizationId)?.name ?? '조직 확인 불가'
      : options?.status === 'unavailable' ? '조직 확인 불가' : '조직 확인 중';
    return [organization, `${scope.year}년`, scope.businessType || '전체 사업', scope.industryLine || '전체 계열', regionLabels[scope.region], scope.search ? `검색: ${scope.search}` : '전체 검색 결과'].join(' · ');
  }, [query, organizationOptions, accessToken]);
  const hasSnapshot = Boolean(accessToken && snapshot?.authorizationKey === accessToken);
  const currentReportVerified = hasSnapshot && snapshot?.apiHref === apiHref && loadedHref.current === apiHref && !isReloading && !loadError;
  const reportReadStatus = currentReportVerified ? '현재 조건 조회 완료' : isReloading ? '현재 보고 확인 중' : '현재 보고 미확인';
  const businessYears = useBmsBusinessYearOptions(query.year, getYearOptions(query.year));
  const yearOptions = businessYears.years;
  const latestConfirmation = currentData.summary.latestConfirmation;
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
    });
  }, [query.ownerOrganizationId, query.year, query.businessType, query.industryLine, query.region, query.search]);

  const loadPreview = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken || signal?.aborted || latest.current.apiHref !== apiHref || latest.current.accessToken !== accessToken) return null;
    const sequence = ++requestSequence.current;
    const isCurrent = () => mounted.current && !signal?.aborted && sequence === requestSequence.current
      && latest.current.apiHref === apiHref && latest.current.accessToken === accessToken;
    setIsReloading(true);
    loadedHref.current = null;
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsReportsPreviewResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      setCurrentData(payload.data);
      setSnapshot({ apiHref, authorizationKey: accessToken, query: payload.data.summary.activeFilters });
      loadedHref.current = apiHref;
      return payload.data;
    } catch (error) {
      if (!isCurrent()) return null;
      setLoadError(error instanceof Error ? error.message : '사업 보고 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) {
        setIsReloading(false);
      }
    }
  }, [accessToken, apiHref]);

  const reloadPreview = useRef(loadPreview);
  reloadPreview.current = loadPreview;

  const confirmReport = useCallback(async () => {
    if (!accessToken || !canConfirmReport || pending.current || !currentReportVerified) return;
    const operation = ++mutationSequence.current;
    const ownsCompletion = () => mounted.current && Boolean(latest.current.accessToken) && mutationSequence.current === operation
      && latest.current.mutationScope === mutationScope;
    pending.current = true;
    setConfirmationScope(mutationScope);
    setIsConfirming(true);
    setConfirmationMessage(null);
    setConfirmationError(null);
    try {
      if (!query.ownerOrganizationId) { setConfirmationError('확정할 사업부를 확인하고 조회해 주세요.'); return; }
      if (!await confirm({ title: '현재 보고를 확정할까요?', description: `${reportScopeLabel()}. 현재 집계 결과를 보고 확정 이력으로 저장합니다. 다른 프로그램의 승인·회계 처리는 변경하지 않습니다.`, confirmLabel: '보고 확정', cancelLabel: '돌아가기' })) return;
      if (!ownsCompletion() || latest.current.apiHref !== apiHref || latest.current.accessToken !== accessToken || !latest.current.canConfirmReport || loadedHref.current !== apiHref) return;
      const response = await fetch('/api/bms/reports/confirm', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(toRequiredReportsPreviewQuery(query)),
      });
      const result = await response.json().catch(() => null) as BackendSuccessResponse<BmsReportsConfirmationResult> | BackendErrorResponse | null;
      if (!response.ok || result?.success !== true) {
        throw createSharedHttpError(response, result, getBackendErrorMessage(result));
      }
      if (!ownsCompletion()) return;
      setConfirmationMessage(`보고 확정 ${formatDateTime(result.data.confirmation.confirmedAt)} · 실적 ${formatEok(result.data.confirmation.actualRevenueTotal)}`);
      await reloadPreview.current();
    } catch (error) {
      if (ownsCompletion()) setConfirmationError(error instanceof Error ? error.message : '보고 확정에 실패했습니다.');
    } finally {
      if (ownsCompletion()) { pending.current = false; setIsConfirming(false); }
    }
  }, [accessToken, canConfirmReport, currentReportVerified, mutationScope, apiHref, confirm, reportScopeLabel, query]);

  const reopenReport = useCallback(async () => {
    if (!accessToken || !latestConfirmation || !canConfirmReport || pending.current || !currentReportVerified) return;
    const operation = ++mutationSequence.current;
    const ownsCompletion = () => mounted.current && Boolean(latest.current.accessToken) && mutationSequence.current === operation
      && latest.current.mutationScope === mutationScope;
    pending.current = true;
    setConfirmationScope(mutationScope);
    setIsConfirming(true);
    setConfirmationMessage(null);
    setConfirmationError(null);
    try {
      if (!await confirm({ title: '보고 확정을 해제할까요?', description: `${reportScopeLabel()}. ${formatDateTime(latestConfirmation.confirmedAt)}에 확정한 보고를 해제합니다. 기존 확정 이력은 유지됩니다.`, confirmLabel: '확정 해제', cancelLabel: '돌아가기', destructive: true })) return;
      if (!ownsCompletion() || latest.current.apiHref !== apiHref || latest.current.accessToken !== accessToken || !latest.current.canConfirmReport || latest.current.confirmationId !== latestConfirmation.id || loadedHref.current !== apiHref) return;
      const response = await fetch(`/api/bms/reports/confirmations/${encodeURIComponent(latestConfirmation.id)}/reopen`, {
        method: 'POST',
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const result = await response.json().catch(() => null) as BackendSuccessResponse<BmsReportsConfirmationResult> | BackendErrorResponse | null;
      if (!response.ok || result?.success !== true) {
        throw createSharedHttpError(response, result, getBackendErrorMessage(result));
      }
      if (!ownsCompletion()) return;
      setConfirmationMessage(`보고 확정 해제 ${formatDateTime(result.data.confirmation.updatedAt)}`);
      await reloadPreview.current();
    } catch (error) {
      if (ownsCompletion()) setConfirmationError(error instanceof Error ? error.message : '보고 확정 해제에 실패했습니다.');
    } finally {
      if (ownsCompletion()) { pending.current = false; setIsConfirming(false); }
    }
  }, [accessToken, canConfirmReport, currentReportVerified, mutationScope, apiHref, confirm, reportScopeLabel, latestConfirmation]);

  useEffect(() => {
    const abortController = new AbortController();
    void loadPreview(abortController.signal);
    return () => { abortController.abort(); requestSequence.current += 1; };
  }, [loadPreview]);

  return (
    <SsooWorkspacePage compact scrollBody title="사업 보고" description={[currentData.summary.boundaryNotice, currentData.summary.unavailableActions.length ? `이 화면에서 처리하지 않는 업무: ${currentData.summary.unavailableActions.join(' · ')}` : ''].filter(Boolean).join(' ')} status={<div className="min-w-0 max-w-full space-y-1 [overflow-wrap:anywhere]">
      <p>조회 대상 · {reportScopeLabel()}</p>
      <p>{reportReadStatus} · {currentReportVerified ? latestConfirmation ? `확정 ${formatDateTime(latestConfirmation.confirmedAt)}` : '미확정' : '현재 확정 상태 미확인'}</p>
    </div>} headerActions={{
      viewerRightSlot: <><div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" type="button" onClick={() => void loadPreview()} disabled={isReloading || isConfirming}>
              <RefreshCw className="mr-2 h-4 w-4" />
              새로고침
            </Button>
            <Button size="sm" type="button" onClick={() => void confirmReport()} disabled={!canConfirmReport || !currentReportVerified || isConfirming} title={domainAccessError ? '접근 권한 조회에 실패했습니다. 다시 확인해 주세요.' : !domainAccess ? '접근 권한을 확인하고 있습니다.' : canConfirmReport ? '현재 보고 확정' : '보고 확정 권한이 없습니다.'}>
              <CheckCircle2 className="mr-2 h-4 w-4" />
              {isConfirming ? '처리 중' : '보고 확정'}
            </Button>
            <Button variant="outline" size="sm" type="button" onClick={() => void reopenReport()} disabled={!canConfirmReport || !latestConfirmation || !currentReportVerified || isConfirming} title={domainAccessError ? '접근 권한 조회에 실패했습니다. 다시 확인해 주세요.' : !domainAccess ? '접근 권한을 확인하고 있습니다.' : canConfirmReport ? '보고 확정 해제' : '보고 확정 해제 권한이 없습니다.'}>
              <RotateCcw className="mr-2 h-4 w-4" />
              확정 해제
            </Button>
      </div></>
    }}>
          {loadError ? (
            <SsooErrorNotice className="gap-2 px-4 py-3" actions={[{ label: '보고 다시 조회', onClick: () => void loadPreview() }]} >
              <AlertCircle className="h-4 w-4" />
              {loadError}
            </SsooErrorNotice>
          ) : null}
          {domainAccess && !canConfirmReport ? (
            <div className="border-b bg-ssoo-warning-bg px-4 py-3 text-sm text-ssoo-warning">보고 확정 권한이 없어 조회만 가능합니다. <Button type="button" variant="outline" size="sm" onClick={retryDomainAccess}>접근 권한 다시 확인</Button></div>
          ) : null}
          {domainAccessLoading ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p> : null}
        {domainAccessError ? (
            <SsooErrorNotice className="px-4 py-3" error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} />
          ) : null}
          {confirmationScope === mutationScope && confirmationMessage ? (
            <div className="border-b px-4 py-3 text-sm text-ssoo-success">{confirmationMessage}</div>
          ) : null}
          {confirmationScope === mutationScope && confirmationError ? (
            <SsooErrorNotice className="gap-2 px-4 py-3">
              <AlertCircle className="h-4 w-4" />
              {confirmationError}
            </SsooErrorNotice>
          ) : null}

      {hasSnapshot && latestConfirmation ? (
          <p className="mt-2 text-xs text-muted-foreground">
            {currentReportVerified ? '최신 확정' : '이전 조회의 최신 확정'}: 영업기회 {formatEok(latestConfirmation.pipelineRevenueTotal)} · 계획 {formatEok(latestConfirmation.planRevenueTotal)} · 실적 {formatEok(latestConfirmation.actualRevenueTotal)} · 확인 {latestConfirmation.attentionItemCount}건
          </p>
        ) : null}
      {hasSnapshot && !currentReportVerified && snapshot ? <p className="text-sm text-muted-foreground">이전 조회 결과 · {reportScopeLabel(snapshot.query)} · 현재 조건의 집계와 확정 상태는 미확인입니다.</p> : null}

      {hasSnapshot ? <SsooWorkspaceSummary label={currentReportVerified ? "업무 요약" : "이전 조회 업무 요약"} items={[
        { id: 'metric-1', label: "영업기회 예상 매출", value: formatEok(currentData.summary.pipelineRevenueTotal), description: `${currentData.summary.opportunityCount}개 영업기회` },
        { id: 'metric-2', label: "계획 매출", value: formatEok(currentData.summary.planRevenueTotal), description: `${currentData.summary.contractCount}개 확정 계약` },
        { id: 'metric-3', label: "실적 매출", value: formatEok(currentData.summary.actualRevenueTotal), description: formatRate(currentData.summary.revenueAchievementRate) },
        { id: 'metric-4', label: "매출 차이", value: formatEok(currentData.summary.revenueDelta), description: formatWon(currentData.summary.revenueDelta) },
        { id: 'metric-5', label: "손익 차이", value: formatEok(currentData.summary.marginDelta), description: formatRate(currentData.summary.marginAchievementRate) }
      ]} /> : null}

      <SsooWorkspaceSection surface="panel" >
        <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([`${query.year}년`, query.businessType || '전체 사업', query.industryLine || '전체 계열', query.search].filter(Boolean).join(' · '))}>
          <form action="/reports" onSubmit={event => { if (pending.current || !isBmsDivisionFormReady(event.currentTarget)) event.preventDefault(); }}><SsooWorkspaceFilters>
            <BusinessOrganizationField onOptionsChange={setOrganizationOptions} name="ownerOrganizationId" purpose="filter" autoSelect={false} value={filters.ownerOrganizationId ?? ''} onChange={ownerOrganizationId => setFilters(current => ({ ...current, ownerOrganizationId }))} />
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
            <SsooWorkspaceFilterField label="국내/해외"><NativeSelect name="region" value={filters.region} onChange={(event) => setFilters((current) => ({ ...current, region: event.target.value as BmsReportsPreviewRegion }))} >
                {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="검색" size="wide"><SsooSearchInput id="bms-reports-search-input" name="search" ariaLabel="BMS 보고서 검색" intent="data-filter" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="고객, 건명, 담당자, WBS" /></SsooWorkspaceFilterField>
            <Button type="submit" disabled={isConfirming}>
              <Search className="mr-2 h-4 w-4" />
              조회
            </Button>
          </SsooWorkspaceFilters></form>
        </SsooWorkspaceDisclosure>

          <div className="border-b px-4 py-2 text-xs text-muted-foreground">
            단위: 억원 · 원천 계약대비실적 표를 월별 trend와 사업구분/담당자/WBS drilldown으로 재구성
          </div>
          {hasSnapshot ? <>
          <MonthlyTrend months={currentData.monthlyTrend} />
          <BreakdownTable rows={currentData.breakdowns} isLoading={isReloading} />
          <AttentionItems items={currentData.attentionItems} />
          </> : <p className="px-4 py-10 text-sm text-muted-foreground">{isReloading ? '보고 지표를 확인하고 있습니다.' : '보고 지표를 아직 확인하지 못했습니다.'}</p>}
      </SsooWorkspaceSection>

      {reportConfirmation}
    </SsooWorkspacePage>
  );
}

function MonthlyTrend({ months }: { months: BmsReportsMonthlyTrend[] }) {
  return (
    <div className="grid min-w-0 grid-cols-1 gap-2 border-b p-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
      {months.map((month) => (
        <div key={month.month} className="min-w-0 rounded-md border bg-ssoo-content-bg px-3 py-2">
          <div className="text-sm font-semibold text-foreground">{month.month}월</div>
          <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] gap-1 break-words text-xs text-muted-foreground">
            <span>계획</span>
            <span className="text-right font-medium text-foreground">{formatEok(month.planRevenueAmount)}</span>
            <span>실적</span>
            <span className="text-right font-medium text-foreground">{formatEok(month.actualRevenueAmount)}</span>
            <span>Gap</span>
            <span className={`text-right font-medium ${month.revenueDelta < 0 ? 'text-ssoo-danger' : 'text-foreground'}`}>{formatEok(month.revenueDelta)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function BreakdownTable({ rows, isLoading }: { rows: BmsReportsBreakdown[]; isLoading: boolean }) {
  const codeLabel = useBmsCodeLabel(['biz_type']);
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);

  if (isLoading && rows.length === 0) {
    return <div className="px-4 py-10 text-center text-sm text-muted-foreground">보고 지표를 조회하는 중입니다.</div>;
  }
  if (rows.length === 0) {
    return <div className="px-4 py-10 text-center text-sm text-muted-foreground">집계할 보고 지표가 없습니다.</div>;
  }

  return (
    <div className="overflow-auto">
      <SsooDataGrid<BmsReportsBreakdown, unknown> fitViewport heightMode="content" density="compact" gridId="bms-reports-breakdown" preferenceScope={gridPreferenceScope} getRowId={(row) => row.id} selectionScopeKey={"bms-reports-breakdown"} data={rows} columns={[
        { id: 'kind', dataType: 'text', filterValues: Object.values(breakdownKindLabels).map(value => ({ label: value, value })), header: "구분", size: 120, minSize: 110, accessorFn: (row) => breakdownKindLabels[row.kind], cell: ({ row: { original: row } }) => (<div className="text-muted-foreground">{breakdownKindLabels[row.kind]}</div>) },
        { id: 'label', dataType: 'text', header: "라벨", size: 200, minSize: 200, flex: 1, accessorFn: (row) => row.kind === 'business-type' ? codeLabel('biz_type', row.label) : row.label, cell: ({ row: { original: row } }) => (<div className="font-medium text-foreground">
                <SsooGridLink asChild><Link className="text-ssoo-primary hover:underline" href={row.href}>{row.kind === 'business-type' ? codeLabel('biz_type', row.label) : row.label}</Link></SsooGridLink>
              </div>) },
        { id: 'opportunityCount', dataType: 'number', align: 'right', header: "Pipeline", size: 140, accessorFn: (row) => row.opportunityCount, cell: ({ row: { original: row } }) => (<div>{row.opportunityCount}</div>) },
        { id: 'contractCount', dataType: 'number', align: 'right', header: "계약", size: 140, accessorFn: (row) => row.contractCount, cell: ({ row: { original: row } }) => (<div>{row.contractCount}</div>) },
        { id: 'pipelineRevenueTotal', dataType: 'number', align: 'right', header: "Pipeline 매출", size: 140, accessorFn: (row) => row.pipelineRevenueTotal, cell: ({ row: { original: row } }) => (<div>{formatTableAmount(row.pipelineRevenueTotal)}</div>) },
        { id: 'planRevenueTotal', dataType: 'number', align: 'right', header: "계획 매출", size: 140, accessorFn: (row) => row.planRevenueTotal, cell: ({ row: { original: row } }) => (<div>{formatTableAmount(row.planRevenueTotal)}</div>) },
        { id: 'actualRevenueTotal', dataType: 'number', align: 'right', header: "실적 매출", size: 140, accessorFn: (row) => row.actualRevenueTotal, cell: ({ row: { original: row } }) => (<div>{formatTableAmount(row.actualRevenueTotal)}</div>) },
        { id: 'revenueDelta', dataType: 'number', align: 'right', header: "매출 Gap", size: 140, accessorFn: (row) => row.revenueDelta, cell: ({ row: { original: row } }) => (<div className={`${row.revenueDelta < 0 ? 'text-ssoo-danger' : 'text-foreground'}`}>{formatTableAmount(row.revenueDelta)}</div>) },
        { id: 'marginDelta', dataType: 'number', align: 'right', header: "손익 Gap", size: 140, accessorFn: (row) => row.marginDelta, cell: ({ row: { original: row } }) => (<div className={`${row.marginDelta < 0 ? 'text-ssoo-danger' : 'text-foreground'}`}>{formatTableAmount(row.marginDelta)}</div>) },
        { id: 'revenueAchievementRate', dataType: 'number', align: 'right', header: "달성률", size: 140, accessorFn: (row) => row.revenueAchievementRate, cell: ({ row: { original: row } }) => (<div>{formatRate(row.revenueAchievementRate)}</div>) }
    ]} loading={isLoading} enableColumnFilters={true} mobileSummaryColumns={["kind", "label", "actualRevenueTotal", "revenueDelta"]} emptyState="집계할 보고 지표가 없습니다."/>
    </div>
  );
}

function AttentionItems({ items }: { items: BmsReportsAttentionItem[] }) {
  return (
    <div className="border-t p-4">
      <div className="text-sm font-semibold text-foreground">보고 확인 항목</div>
      {items.length === 0 ? (
        <div className="mt-3 rounded-md border bg-ssoo-content-bg px-3 py-4 text-sm text-muted-foreground">확인할 항목이 없습니다.</div>
      ) : (
        <div className="mt-3 grid gap-2 lg:grid-cols-2">
          {items.map((item) => (
            <Link key={`${item.kind}:${item.id}`} href={item.href} className="rounded-md border bg-ssoo-content-bg px-3 py-3 hover:border-ssoo-primary">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-foreground">{item.title}</div>
                  <div className="mt-1 truncate text-xs text-muted-foreground">{item.customerName} · {item.ownerName}</div>
                </div>
                <Badge variant="outline">{item.statusLabel}</Badge>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">{item.reason}</div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
