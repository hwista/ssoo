'use client';

import { useSsooEditorDraft, useSsooEditorExit, useSsooUnsavedChanges, SsooWorkspaceDisclosure, useSsooMobileViewport, SsooWorkspaceSummary, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePage, SsooErrorNotice, SsooSearchInput } from '@ssoo/web-shell';

import { createSharedHttpError } from '@ssoo/web-auth';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useBmsCommonCodeOptions, withCurrentCodeOption } from '@/lib/bmsCommonCodeOptions';
import { RefreshCw, Save, Search } from 'lucide-react';
import type {
  BmsBusinessPlanPerformanceActualInputRequest,
  BmsBusinessPlanPerformanceActualInputResult,
  BmsBusinessPlanPerformanceMonth,
  BmsBusinessPlanPerformanceMode,
  BmsBusinessPlanPerformanceResponse,
  BmsBusinessPlanPerformanceRow,
  BmsBusinessPlanPerformanceSource,
  BmsBusinessPlanPreviewRegion,
} from '@ssoo/types/bms';
import { Badge, Button, Input, NativeSelect, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

import { BusinessOrganizationField, type BmsBusinessOrganizationOptionsSnapshot } from '@/components/common/BusinessOrganizationField';
import { useAuthStore } from '@/stores/auth.store';
import { useBmsBusinessYearOptions } from '@/lib/useBmsBusinessYears';
import { useBmsDomainAccess } from '@/lib/useBmsDomainAccess';
import type { BusinessPlanPerformancePreviewWorkspaceQuery } from './businessPlanPerformancePreviewQuery';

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

type PerformanceRowKind = 'plan' | 'actual' | 'gap';

interface DirectActualDraft {
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  wbsCode: string;
  monthlyRevenueAmounts: number[];
  monthlyCostAmounts: number[];
  memo: string;
}

const regionLabels: Record<BmsBusinessPlanPreviewRegion, string> = {
  all: '전체',
  domestic: '국내',
  overseas: '해외',
  unspecified: '미선택',
};

const sourceLabels: Record<BmsBusinessPlanPerformanceSource, string> = {
  'confirmed-plan': '확정계획',
  pipeline: 'Pipeline',
  contract: '계약',
  'confirmed-cost': '확정원가',
  'manual-actual': '직접실적',
  mixed: '혼합',
};

const rowKindLabels: Record<PerformanceRowKind, string> = {
  plan: '계획',
  actual: '실적',
  gap: '차이',
};

const performanceModeLabels: Record<BmsBusinessPlanPerformanceMode, string> = {
  'source-compatible': '원천 호환 · 계약 청구계획',
  'extended-actual': 'SSOO 확장 · 청구실적/직접실적',
};

function formatWon(value: number) {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

function formatEok(value: number) {
  return `${(Math.round(value / 1000000) / 100).toLocaleString('ko-KR')}억`;
}

function formatTableAmount(value: number, sourceCompatible = false) {
  if (Math.round(value) === 0) {
    return '-';
  }
  if (sourceCompatible) return (value / 100000000).toFixed(2);
  return (value / 100000000).toLocaleString('ko-KR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function buildApiHref(query: BusinessPlanPerformancePreviewWorkspaceQuery) {
  const params = new URLSearchParams();
  if (query.ownerOrganizationId) params.set('ownerOrganizationId', query.ownerOrganizationId);
  params.set('year', String(query.year));
  params.set('mode', query.mode);
  if (query.businessType) params.set('businessType', query.businessType);
  if (query.industryLine) params.set('industryLine', query.industryLine);
  if (query.region !== 'all') params.set('region', query.region);
  if (query.search) params.set('search', query.search);
  return `/api/bms/business-plan/performance-preview?${params.toString()}`;
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return '사업계획대비실적 preview 조회 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || '사업계획대비실적 preview 조회 중 오류가 발생했습니다.';
}

function getYearOptions(year: number) {
  const currentYear = new Date().getFullYear();
  return [...new Set([year, currentYear - 1, currentYear, currentYear + 1, currentYear + 2])]
    .sort((left, right) => left - right);
}

function createDirectActualDraft(query: BusinessPlanPerformancePreviewWorkspaceQuery): DirectActualDraft {
  return {
    businessType: query.businessType,
    industryLine: query.industryLine,
    ownerName: '',
    region: query.region === 'unspecified' ? 'unspecified' : query.region === 'overseas' ? 'overseas' : 'domestic',
    wbsCode: '',
    monthlyRevenueAmounts: Array.from({ length: 12 }, () => 0),
    monthlyCostAmounts: Array.from({ length: 12 }, () => 0),
    memo: '',
  };
}

function toInputAmount(value: string): number {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
}

export function BusinessPlanPerformancePreviewWorkspaceClient({
  data,
  query,
  active = true,
}: {
  active?: boolean;
  data: BmsBusinessPlanPerformanceResponse;
  query: BusinessPlanPerformancePreviewWorkspaceQuery;
}) {
  const isMobileViewport = useSsooMobileViewport();
  const router = useRouter();
  const commonCodes = useBmsCommonCodeOptions(['biz_type', 'group_type']);
  const requestSequence = useRef(0);
  const accessToken = useAuthStore((state) => state.accessToken);
  const userId = useAuthStore((state) => state.user?.userId);
  const { access: domainAccess, error: domainAccessError, retry: retryDomainAccess, isLoading: accessLoading } = useBmsDomainAccess(accessToken, query.ownerOrganizationId, active);
  const canWriteBusinessPlan = domainAccess?.features.canWriteBusinessPlan === true;
  const [currentData, setCurrentData] = useState(data);
  const [isReloading, setIsReloading] = useState(data.rows.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const draftScope = JSON.stringify([userId, query.ownerOrganizationId ?? '', query.year, query.mode]);
  const editorBaseline = useMemo(() => ({ scope: draftScope, ownerOrganizationId: query.ownerOrganizationId ?? '', year: query.year, fields: createDirectActualDraft(query) }), [draftScope, query]);
  const directActualEditor = useSsooEditorDraft(editorBaseline);
  const directActualDraft = directActualEditor.value.fields;
  const draftScopeMatches = directActualEditor.value.scope === draftScope;
  const [savingScope, setSavingScope] = useState<string | null>(null);
  const [feedbackScope, setFeedbackScope] = useState<string | null>(null);
  const [directActualMessage, setDirectActualMessage] = useState<string | null>(null);
  const [directActualError, setDirectActualError] = useState<string | null>(null);
  const apiHref = useMemo(() => buildApiHref(query), [query]);
  const mutationScope = JSON.stringify([userId, apiHref]);
  const isDirectActualSaving = savingScope === mutationScope;
  const mutationSequence = useRef(0);
  const inFlight = useRef<{ operation: number; scope: string } | null>(null);
  const mounted = useRef(true);
  const inputReady = active && Boolean(accessToken) && canWriteBusinessPlan && draftScopeMatches && query.mode === 'extended-actual';
  const latest = useRef({ apiHref, accessToken, mutationScope, inputReady, active });
  latest.current = { apiHref, accessToken, mutationScope, inputReady, active };
  const latestEditor = useRef(directActualEditor);
  latestEditor.current = directActualEditor;
  const [organizationSelection, setOrganizationSelection] = useState(query.ownerOrganizationId ?? '');
  const [organizationOptions, setOrganizationOptions] = useState<BmsBusinessOrganizationOptionsSnapshot | null>(null);
  useEffect(() => setOrganizationSelection(query.ownerOrganizationId ?? ''), [query.ownerOrganizationId]);
  const currentOrganizations = organizationOptions?.authorizationKey === accessToken ? organizationOptions : null;
  const draftOrganization = !directActualEditor.value.ownerOrganizationId ? '업무 조직 미선택'
    : currentOrganizations?.status === 'ready' ? currentOrganizations.items.find(item => item.id === directActualEditor.value.ownerOrganizationId)?.name ?? '조직 확인 불가'
    : currentOrganizations?.status === 'unavailable' ? '조직 확인 불가' : '조직 확인 중';
  const directActualContext = `${draftOrganization} · ${directActualEditor.value.year}년 직접실적`;
  const queryOrganization = !query.ownerOrganizationId ? '업무 조직 미선택'
    : currentOrganizations?.status === 'ready' ? currentOrganizations.items.find(item => item.id === query.ownerOrganizationId)?.name ?? '조직 확인 불가'
    : currentOrganizations?.status === 'unavailable' ? '조직 확인 불가' : '조직 확인 중';
  const canSaveDirectActual = Boolean(inputReady && !isDirectActualSaving && directActualDraft.businessType.trim() && directActualDraft.industryLine.trim() && directActualDraft.ownerName.trim());
  const previousUser = useRef(userId);
  useEffect(() => {
    if (previousUser.current !== userId) {
      previousUser.current = userId;
      latestEditor.current.accept(editorBaseline);
    }
  }, [editorBaseline, userId]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    mutationSequence.current += 1;
    inFlight.current = null;
    setSavingScope(null);
    setFeedbackScope(null);
    setDirectActualMessage(null);
    setDirectActualError(null);
  }, [mutationScope]);
  useSsooUnsavedChanges(false, isDirectActualSaving);
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: mutationScope,
    dirty: directActualEditor.dirty,
    busy: isDirectActualSaving,
  });
  const updateDirectActualDraft = (next: DirectActualDraft) => {
    if (!latest.current.inputReady || inFlight.current?.scope === latest.current.mutationScope) return;
    directActualEditor.setField('fields', next);
    setDirectActualMessage(null);
    setDirectActualError(null);
  };

  const businessYears = useBmsBusinessYearOptions(query.year, getYearOptions(query.year));
  const yearOptions = businessYears.years;
  const businessTypeOptions = currentData.summary.businessTypeOptions.reduce((options, value) => withCurrentCodeOption(options, value), withCurrentCodeOption(commonCodes.options.biz_type ?? [], query.businessType));
  const industryLineOptions = currentData.summary.industryLineOptions.reduce((options, value) => withCurrentCodeOption(options, value), withCurrentCodeOption(commonCodes.options.group_type ?? [], query.industryLine));

  useEffect(() => {
    setCurrentData(data);
    if (data.rows.length > 0) {
      setIsReloading(false);
    }
  }, [data]);

  const loadPreview = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken || signal?.aborted || !latest.current.active || latest.current.apiHref !== apiHref || latest.current.accessToken !== accessToken) return null;
    const sequence = ++requestSequence.current;
    const isCurrent = () => mounted.current && !signal?.aborted && sequence === requestSequence.current
      && latest.current.active && latest.current.apiHref === apiHref && latest.current.accessToken === accessToken;
    setIsReloading(true);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlanPerformanceResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      setCurrentData(payload.data);
      return payload.data;
    } catch (error) {
      if (!isCurrent()) {
        return null;
      }
      setLoadError(error instanceof Error ? error.message : '사업계획대비실적 preview 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) {
        setIsReloading(false);
      }
    }
  }, [accessToken, apiHref]);

  const reloadPreview = useRef(loadPreview);
  reloadPreview.current = loadPreview;
  const updateQuery = (patch: Partial<BusinessPlanPerformancePreviewWorkspaceQuery>) => {
    if (!latest.current.active || inFlight.current?.scope === latest.current.mutationScope) return;
    const next = { ...query, ...patch };
    if (buildApiHref(next) === apiHref) { void reloadPreview.current(); return; }
    void requestExit(() => {
      if (!latest.current.active || latest.current.mutationScope !== mutationScope || inFlight.current?.scope === mutationScope) return;
      const params = new URLSearchParams({ mode: next.mode, year: String(next.year) });
      for (const key of ['ownerOrganizationId', 'businessType', 'industryLine', 'region', 'search'] as const) if (next[key]) params.set(key, next[key]);
      directActualEditor.accept({ scope: JSON.stringify([userId, next.ownerOrganizationId ?? '', next.year, next.mode]), ownerOrganizationId: next.ownerOrganizationId ?? '', year: next.year, fields: createDirectActualDraft(next) });
      setDirectActualMessage(null);
      setDirectActualError(null);
      router.replace(`/business-plan-performance?${params}`, { scroll: false });
    }, { title: '조회 대상을 변경할까요?', description: '현재 조직·연도의 저장하지 않은 직접실적 입력을 버리고 선택한 조건을 조회합니다.', confirmLabel: '변경 버리고 조회', cancelLabel: '계속 입력', destructive: true });
  };

  const saveDirectActual = useCallback(async () => {
    if (!accessToken || !latest.current.inputReady || latest.current.mutationScope !== mutationScope || inFlight.current?.scope === mutationScope) return;
    const submitted = directActualEditor.value;
    const payload: BmsBusinessPlanPerformanceActualInputRequest = {
      ownerOrganizationId: query.ownerOrganizationId || undefined,
      year: query.year,
      businessType: directActualDraft.businessType.trim(),
      industryLine: directActualDraft.industryLine.trim(),
      ownerName: directActualDraft.ownerName.trim(),
      region: directActualDraft.region,
      wbsCode: directActualDraft.wbsCode.trim() || undefined,
      monthlyRevenueAmounts: directActualDraft.monthlyRevenueAmounts,
      monthlyCostAmounts: directActualDraft.monthlyCostAmounts,
      memo: directActualDraft.memo.trim() || undefined,
    };
    setFeedbackScope(mutationScope);
    if (!payload.businessType || !payload.industryLine || !payload.ownerName) {
      setDirectActualError('사업구분, 계열/산업, 담당자를 입력해야 합니다.');
      setDirectActualMessage(null);
      return;
    }
    const operation = ++mutationSequence.current;
    inFlight.current = { operation, scope: mutationScope };
    const ownsCompletion = () => mounted.current && Boolean(latest.current.accessToken)
      && latest.current.mutationScope === mutationScope && mutationSequence.current === operation && inFlight.current?.operation === operation;
    setSavingScope(mutationScope);
    setDirectActualError(null);
    setDirectActualMessage(null);
    try {
      const response = await fetch('/api/bms/business-plan/performance-actual/monthly', {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const result = await response.json().catch(() => null) as BackendSuccessResponse<BmsBusinessPlanPerformanceActualInputResult> | BackendErrorResponse | null;
      if (!response.ok || result?.success !== true) {
        throw createSharedHttpError(response, result, getBackendErrorMessage(result));
      }
      if (!ownsCompletion()) return;
      latestEditor.current.accept(submitted);
      setDirectActualMessage(`직접 실적 ${formatWon(result.data.input.revenueAmountTotal)} / 원가 ${formatWon(result.data.input.costAmountTotal)} 저장`);
      await reloadPreview.current();
    } catch (error) {
      if (ownsCompletion()) setDirectActualError(error instanceof Error ? error.message : '직접 실적 저장에 실패했습니다.');
    } finally {
      if (ownsCompletion()) { inFlight.current = null; setSavingScope(null); }
    }
  }, [accessToken, directActualDraft, directActualEditor.value, mutationScope, query.ownerOrganizationId, query.year]);

  useEffect(() => {
    if (!active) return;
    const abortController = new AbortController();
    void loadPreview(abortController.signal);
    return () => { abortController.abort(); requestSequence.current += 1; };
  }, [active, loadPreview]);

  if (query.mode === 'source-compatible') {
    return (
      <SsooWorkspacePage compact scrollBody title="사업계획대비실적 (월별)" contentDataAttributes={{ "data-source-surface": "business-plan-performance" }}>

        <p className="mt-1 text-sm text-muted-foreground">확정 사업계획 대비 계약 청구계획 실적을 조회합니다.</p>
        <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([`${query.year}년`, query.businessType || '전체 사업', query.industryLine || '전체 계열', query.search].filter(Boolean).join(' · '))}>
          <form action="/business-plan-performance" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); updateQuery({ ownerOrganizationId: String(form.get('ownerOrganizationId') ?? '') }); }}><SsooWorkspaceFilters>
            <BusinessOrganizationField onOptionsChange={setOrganizationOptions} purpose="filter" autoSelect={false} name="ownerOrganizationId" value={query.ownerOrganizationId ?? ''} onChange={(ownerOrganizationId) => updateQuery({ ownerOrganizationId })} />
            <Input type="hidden" name="mode" value="source-compatible" />
            <SourceBprField label="사업년도 *" htmlFor="bpr-year"><NativeSelect id="bpr-year" name="year" value={String(query.year)} onChange={(event) => updateQuery({ year: Number(event.target.value) })}>{yearOptions.map((year) => <option key={year} value={year}>{year}년</option>)}</NativeSelect></SourceBprField>
            <SourceBprField label="사업구분" htmlFor="bpr-biz-type"><NativeSelect id="bpr-biz-type" name="businessType" value={query.businessType} onChange={(event) => updateQuery({ businessType: event.target.value })}><option value="">전체</option>{businessTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect></SourceBprField>
            <SourceBprField label="계열구분" htmlFor="bpr-group-type"><NativeSelect id="bpr-group-type" name="industryLine" value={query.industryLine} onChange={(event) => updateQuery({ industryLine: event.target.value })}><option value="">전체</option>{industryLineOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect></SourceBprField>
            <SourceBprField label="국내/해외" htmlFor="bpr-domestic"><NativeSelect id="bpr-domestic" name="region" value={query.region} onChange={(event) => updateQuery({ region: event.target.value as BmsBusinessPlanPreviewRegion })}>{Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SourceBprField>
            <Button type="submit" variant="outline">조회</Button>
          </SsooWorkspaceFilters></form>
        </SsooWorkspaceDisclosure>
        <p className="mt-4 text-sm text-muted-foreground">{currentData.summary.confirmedPlanAvailable ? `사업계획 ${query.year}년 ${currentData.summary.confirmedPlanVersion ?? '-'}차 (확정) 기준` : '확정된 사업계획이 없습니다.'}</p>
        {loadError ? <SsooErrorNotice className="mt-3 px-4 py-3" error={loadError} actions={[{ label: '다시 조회', onClick: () => void loadPreview() }]} /> : null}
        {commonCodes.error ? <SsooErrorNotice error={commonCodes.error} actions={[{ label: '공통코드 다시 조회', onClick: commonCodes.reload }]} /> : null}
        <div className="mt-5 overflow-x-auto rounded-xl border bg-card">
            <PerformanceTable rows={currentData.rows} months={currentData.months} isLoading={isReloading} sourceCompatible />
          </div>
        <p className="mt-3 text-sm text-muted-foreground">단위: 억원 · {currentData.summary.rowCount}개 WBS그룹 · {query.year}년 계획 vs 확정계약 청구계획</p>
      {exitConfirmation}</SsooWorkspacePage>
    );
  }

  return (
    <SsooWorkspacePage compact scrollBody title="사업계획대비실적 Preview" status={
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="min-w-0 break-words">{draftScopeMatches ? '조회·입력 대상' : '조회 대상'}: {queryOrganization} · {query.year}년</span>
        {!draftScopeMatches ? <span className="min-w-0 break-words">입력 대상: {directActualContext}</span> : null}
        <Badge variant={directActualEditor.dirty ? 'secondary' : 'outline'}>{isDirectActualSaving ? '저장 중' : directActualEditor.dirty ? '미저장 변경' : '변경 없음'}</Badge>
      </div>
    } headerActions={{
      viewerRightSlot: <>
        <Button variant="outline" size="pageAction" type="button" onClick={() => void loadPreview()} disabled={isReloading || isDirectActualSaving}>
          <RefreshCw className="mr-2 h-4 w-4" />
          새로고침
        </Button>
        <Button type="button" size="pageAction" onClick={() => void saveDirectActual()} disabled={!canSaveDirectActual}>
          <Save className="mr-2 h-4 w-4" />
          {isDirectActualSaving ? '저장 중' : '직접 실적 저장'}
        </Button>
      </>
    }} headerSlot={<>
        {domainAccessError ? <SsooErrorNotice error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
        {query.mode === 'extended-actual' && accessLoading ? <p role="status" className="text-sm text-muted-foreground">직접실적 입력 권한을 확인하고 있습니다. 기존 입력은 유지됩니다.</p> : null}
        {query.mode === 'extended-actual' && domainAccess && !canWriteBusinessPlan ? <SsooErrorNotice message="직접실적 변경 권한이 없습니다. 기존 입력은 유지됩니다." actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
        {!draftScopeMatches ? <SsooErrorNotice message="조회 대상이 변경되어 이전 조직·연도의 직접실적 입력을 보존하고 있습니다." actions={[{ label: '이전 입력 폐기 후 현재 대상 입력', onClick: () => void requestExit(() => directActualEditor.reset()) }]} /> : null}
      {loadError ? <SsooErrorNotice error={loadError} actions={[{ label: '다시 조회', onClick: () => void loadPreview() }]} /> : null}
      {feedbackScope === mutationScope && directActualMessage ? <p role="status" className="text-sm text-ssoo-success">{directActualMessage}</p> : null}
      {feedbackScope === mutationScope && directActualError ? <SsooErrorNotice error={directActualError} /> : null}
    </>}>
      <p className="mt-2 text-sm text-muted-foreground">{currentData.summary.boundaryNotice}</p>
      <div className="mt-3 flex flex-wrap gap-2">
          <Badge variant="secondary">{currentData.summary.planBasisLabel}</Badge>
          <Badge variant={currentData.summary.mode === 'source-compatible' ? 'default' : 'secondary'}>{performanceModeLabels[currentData.summary.mode]}</Badge>
          <Badge variant="secondary">실적: {currentData.summary.actualBasisLabel}</Badge>
          <Badge variant="secondary">{currentData.summary.costBasisLabel}</Badge>
          {currentData.summary.confirmedPlanCode ? (
            <Badge variant="outline">{currentData.summary.confirmedPlanCode} · {currentData.summary.confirmedPlanName}</Badge>
          ) : null}
          {currentData.summary.confirmedCostInputCount > 0 ? (
            <Badge variant="outline">
              확정원가 {currentData.summary.confirmedCostInputCount}개 · 내부 {currentData.summary.confirmedInternalCostInputCount} · AMS {currentData.summary.confirmedAmsExternalCostInputCount}
            </Badge>
          ) : null}
          {currentData.summary.directActualInputCount > 0 ? (
            <Badge variant="outline">
              직접실적 {currentData.summary.directActualInputCount}개 · 매출 {formatWon(currentData.summary.directActualRevenueTotal)}
            </Badge>
          ) : null}
          {currentData.summary.amsExternalCostAdjustedWbsCount > 0 ? (
            <Badge variant="outline">
              AMS 중복조정 {currentData.summary.amsExternalCostAdjustedWbsCount} WBS · 계약 외부원가 제외 {formatWon(currentData.summary.amsExternalCostAdjustedActualAmountTotal)}
            </Badge>
          ) : null}
          {currentData.summary.unavailableActions.map((action) => (
            <Badge key={action} variant="outline">{action}</Badge>
          ))}
        </div>

      <SsooWorkspaceSummary label="사업계획대비실적 요약" items={[
        { id: 'metric-1', label: '기준년도', value: `${currentData.summary.year}년`, description: `${currentData.summary.rowCount}개 후보` },
        { id: 'metric-2', label: '계획 매출', value: formatEok(currentData.summary.planRevenueTotal), description: formatWon(currentData.summary.planRevenueTotal) },
        { id: 'metric-3', label: '실적 매출', value: formatEok(currentData.summary.actualRevenueTotal), description: formatWon(currentData.summary.actualRevenueTotal) },
        ...(currentData.summary.mode === 'extended-actual' ? [{ id: 'metric-4', label: '직접 실적', value: `${currentData.summary.directActualInputCount}개`, description: `매출 ${formatWon(currentData.summary.directActualRevenueTotal)} · 원가 ${formatWon(currentData.summary.directActualCostTotal)}` }] : []),
        { id: 'metric-5', label: '매출 차이', value: formatEok(currentData.summary.revenueGapTotal), description: formatWon(currentData.summary.revenueGapTotal) },
        { id: 'metric-6', label: '손익 차이', value: formatEok(currentData.summary.marginGapTotal), description: formatWon(currentData.summary.marginGapTotal) }
      ]} />

        {query.mode === 'extended-actual' ? (
          <DirectActualInputPanel
            inputBlocked={!inputReady || isDirectActualSaving}
            draft={directActualDraft}
            contextLabel={directActualContext}
            businessTypeOptions={currentData.summary.businessTypeOptions}
            industryLineOptions={currentData.summary.industryLineOptions}
            onDraftChange={updateDirectActualDraft}
          />
        ) : null}

        <section className="mt-4 min-w-0 rounded-md border bg-card">
        <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([`${query.year}년`, query.businessType || '전체 사업', query.industryLine || '전체 계열', query.search].filter(Boolean).join(' · '))}>
          <form action="/business-plan-performance" onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            updateQuery({ ownerOrganizationId: String(form.get('ownerOrganizationId') ?? ''), year: Number(form.get('year')), mode: form.get('mode') === 'source-compatible' ? 'source-compatible' : 'extended-actual', businessType: String(form.get('businessType') ?? ''), industryLine: String(form.get('industryLine') ?? ''), region: String(form.get('region') ?? 'all') as BmsBusinessPlanPreviewRegion, search: String(form.get('search') ?? '') });
          }}><SsooWorkspaceFilters>
            <BusinessOrganizationField name="ownerOrganizationId" purpose="filter" autoSelect={false} readOnly={isDirectActualSaving} value={organizationSelection} onChange={setOrganizationSelection} onOptionsChange={setOrganizationOptions} />
            <SsooWorkspaceFilterField label="비교 기준"><NativeSelect name="mode" defaultValue={query.mode} >
                {Object.entries(performanceModeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="기준년도"><NativeSelect name="year" defaultValue={String(query.year)} >
                {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="사업구분"><NativeSelect name="businessType" defaultValue={query.businessType} >
                <option value="">전체</option>
                {currentData.summary.businessTypeOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="계열/산업"><NativeSelect name="industryLine" defaultValue={query.industryLine} >
                <option value="">전체</option>
                {currentData.summary.industryLineOptions.map((option) => <option key={option} value={option}>{option}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="국내/해외"><NativeSelect name="region" defaultValue={query.region} >
                {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="검색" size="wide"><SsooSearchInput id="bms-business-plan-performance-search-input" name="search" ariaLabel="사업계획 대비 실적 검색" intent="data-filter" defaultValue={query.search} placeholder="고객, 건명, 담당자, WBS" /></SsooWorkspaceFilterField>
            <Button type="submit" disabled={isDirectActualSaving}>
              <Search className="mr-2 h-4 w-4" />
              조회
            </Button>
          </SsooWorkspaceFilters></form>
        </SsooWorkspaceDisclosure>



          <div className="border-b px-4 py-2 text-xs text-muted-foreground">
            단위: 억원 · 계획은 {currentData.summary.confirmedPlanAvailable ? '확정 사업계획 차수의 월별 매출·외부원가 우선, 미입력 line은 월 균등 배분' : currentData.summary.mode === 'source-compatible' ? '확정 사업계획 없음' : 'pipeline 후보와 확정 계약 청구계획'} 기준 · 실적은 {currentData.summary.actualBasisLabel} 기준 · 원가는 {currentData.summary.costBasisLabel} 기준
            {currentData.summary.amsExternalCostAdjustedWbsCount > 0 ? ` · AMS 확정 WBS ${currentData.summary.amsExternalCostAdjustedWbsCount}개는 계약 외부원가 실적 ${formatWon(currentData.summary.amsExternalCostAdjustedActualAmountTotal)}를 제외` : ''}
          </div>
          <MonthSummary months={currentData.months} />
          <PerformanceTable rows={currentData.rows} months={currentData.months} isLoading={isReloading} />
          <div className="border-t px-4 py-3 text-xs text-muted-foreground">
            {currentData.summary.rowCount}개 후보 · {currentData.summary.mode === 'source-compatible' ? '원천 기준: 확정 계약 청구계획을 실적으로 비교' : `확정원가 ${currentData.summary.confirmedCostInputCount}개 · AMS 조정 WBS ${currentData.summary.amsExternalCostAdjustedWbsCount}개`} · {currentData.summary.confirmedPlanAvailable ? '확정 사업계획 차수 기준 읽기 전용 비교' : '확정 사업계획 차수 없이 읽기 전용 후보 비교'}
          </div>
        </section>

    {exitConfirmation}</SsooWorkspacePage>
  );
}

function SourceBprField({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) {
  return <div className="w-[160px]"><label htmlFor={htmlFor} className="mb-1 block text-sm text-muted-foreground">{label}</label>{children}</div>;
}

function DirectActualInputPanel({
  inputBlocked,
  contextLabel,
  draft,
  businessTypeOptions,
  industryLineOptions,
  onDraftChange,
}: {
  inputBlocked: boolean;
  contextLabel: string;
  draft: DirectActualDraft;
  businessTypeOptions: string[];
  industryLineOptions: string[];
  onDraftChange: (draft: DirectActualDraft) => void;
}) {
  const revenueTotal = draft.monthlyRevenueAmounts.reduce((sum, amount) => sum + amount, 0);
  const costTotal = draft.monthlyCostAmounts.reduce((sum, amount) => sum + amount, 0);
  const updateField = <K extends keyof DirectActualDraft>(key: K, value: DirectActualDraft[K]) => {
    onDraftChange({ ...draft, [key]: value });
  };
  const updateMonth = (
    key: 'monthlyRevenueAmounts' | 'monthlyCostAmounts',
    index: number,
    value: string,
  ) => {
    const next = [...draft[key]];
    next[index] = toInputAmount(value);
    onDraftChange({ ...draft, [key]: next });
  };

  return (
    <fieldset disabled={inputBlocked} className="mt-4 min-w-0 rounded-md border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">실적 직접 입력</h2>
          <p className="mt-1 text-xs text-muted-foreground">{contextLabel}</p>
          <p className="mt-1 text-xs text-muted-foreground">별도 manual-actual row · 매출 {formatWon(revenueTotal)} · 원가 {formatWon(costTotal)}</p>
        </div>
      </div>
      <div className="grid grid-cols-1 gap-3 border-b p-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        <label className="text-sm font-medium text-muted-foreground">
          사업구분
          <Input
            value={draft.businessType}
            list="bms-business-plan-performance-business-types"
            onChange={(event) => updateField('businessType', event.target.value)}
            className="mt-1"
          />
        </label>
        <label className="text-sm font-medium text-muted-foreground">
          계열/산업
          <Input
            value={draft.industryLine}
            list="bms-business-plan-performance-industry-lines"
            onChange={(event) => updateField('industryLine', event.target.value)}
            className="mt-1"
          />
        </label>
        <label className="text-sm font-medium text-muted-foreground">
          담당자
          <Input value={draft.ownerName} onChange={(event) => updateField('ownerName', event.target.value)} className="mt-1" />
        </label>
        <label className="text-sm font-medium text-muted-foreground">
          국내/해외
          <NativeSelect value={draft.region} onChange={(event) => updateField('region', event.target.value === 'unspecified' ? 'unspecified' : event.target.value === 'overseas' ? 'overseas' : 'domestic')} className="mt-1">
            <option value="unspecified">미선택</option><option value="domestic">국내</option>
            <option value="overseas">해외</option>
          </NativeSelect>
        </label>
        <label className="text-sm font-medium text-muted-foreground">
          WBS
          <Input value={draft.wbsCode} onChange={(event) => updateField('wbsCode', event.target.value)} className="mt-1" />
        </label>
        <label className="text-sm font-medium text-muted-foreground">
          메모
          <Input value={draft.memo} onChange={(event) => updateField('memo', event.target.value)} className="mt-1" />
        </label>
        <datalist id="bms-business-plan-performance-business-types">
          {businessTypeOptions.map((option) => <option key={option} value={option} />)}
        </datalist>
        <datalist id="bms-business-plan-performance-industry-lines">
          {industryLineOptions.map((option) => <option key={option} value={option} />)}
        </datalist>
      </div>
      <div className="grid grid-cols-1 gap-2 p-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
        {draft.monthlyRevenueAmounts.map((revenueAmount, index) => (
          <div key={index + 1} className="rounded-md border bg-ssoo-content-bg p-2">
            <div className="text-xs font-semibold text-foreground">{index + 1}월</div>
            <label className="mt-2 block text-caption-2xs font-medium text-muted-foreground">
              매출
              <Input
                type="number"
                min={0}
                value={revenueAmount || ''}
                onChange={(event) => updateMonth('monthlyRevenueAmounts', index, event.target.value)}
                className="mt-1"
              />
            </label>
            <label className="mt-2 block text-caption-2xs font-medium text-muted-foreground">
              원가
              <Input
                type="number"
                min={0}
                value={draft.monthlyCostAmounts[index] || ''}
                onChange={(event) => updateMonth('monthlyCostAmounts', index, event.target.value)}
                className="mt-1"
              />
            </label>
          </div>
        ))}
      </div>
    </fieldset>
  );
}

function MonthSummary({ months }: { months: BmsBusinessPlanPerformanceMonth[] }) {
  return (
    <div className="grid grid-cols-1 gap-2 border-b p-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
      {months.map((month) => (
        <div key={month.month} className="rounded-md border bg-ssoo-content-bg px-3 py-2">
          <div className="text-xs font-semibold text-foreground">{month.month}월</div>
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>계획</span>
            <span className="font-medium text-foreground">{formatEok(month.planRevenueAmount)}</span>
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>실적</span>
            <span className="font-medium text-foreground">{formatEok(month.actualRevenueAmount)}</span>
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted-foreground">
            <span>차이</span>
            <span className={`font-medium ${month.revenueGapAmount < 0 ? 'text-ssoo-danger' : 'text-ssoo-info'}`}>{formatEok(month.revenueGapAmount)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function PerformanceTable({
  rows,
  months,
  isLoading,
  sourceCompatible = false,
}: {
  rows: BmsBusinessPlanPerformanceRow[];
  months: BmsBusinessPlanPerformanceMonth[];
  isLoading: boolean;
  sourceCompatible?: boolean;
}) {
  const columnCount = (sourceCompatible ? 6 : 5) + ((months.length + 1) * 3);
  return (
    <div className="overflow-auto">
      <Table density="compact" className={sourceCompatible ?'w-[3062px] min-w-[3062px] table-fixed':'w-full min-w-[2920px]'}>
        <TableHeader className="sticky top-0 z-10 bg-ssoo-content-bg text-left text-muted-foreground shadow-sm">
          <TableRow>
            <TableHead className={sourceCompatible ?'lg:sticky lg:z-20 bg-ssoo-content-bg':'w-[150px]'} style={sourceCompatible ? { left: 0, width: 72 } : undefined} rowSpan={2}>사업구분</TableHead>
            <TableHead className={sourceCompatible ?'lg:sticky lg:z-20 bg-ssoo-content-bg':'w-[150px]'} style={sourceCompatible ? { left: 72, width: 80 } : undefined} rowSpan={2}>{sourceCompatible ? '계열구분' : '계열/산업'}</TableHead>
            {sourceCompatible ? <>
              <TableHead className={sourceCompatible ?'lg:sticky lg:z-20 bg-ssoo-content-bg':'w-[100px]'} style={sourceCompatible ? { left: 152, width: 60 } : undefined} rowSpan={2}>국내/해외</TableHead>
              <TableHead className={sourceCompatible ?'lg:sticky lg:z-20 bg-ssoo-content-bg':'w-[220px]'} style={sourceCompatible ? { left: 212, width: 200 } : undefined} rowSpan={2}>사업명</TableHead>
              <TableHead className={sourceCompatible ?'lg:sticky lg:z-20 bg-ssoo-content-bg':'w-[140px]'} style={sourceCompatible ? { left: 412, width: 90 } : undefined} rowSpan={2}>WBS코드</TableHead>
            </> : <>
              <TableHead className="w-[220px]" rowSpan={2}>사업/WBS</TableHead>
              <TableHead className="w-[88px]" rowSpan={2}>출처</TableHead>
            </>}
            <TableHead className={sourceCompatible ?'lg:sticky lg:z-20 bg-ssoo-content-bg':'w-[56px]'} style={sourceCompatible ? { left: 502, width: 64 } : undefined} rowSpan={2}>구분</TableHead>
            {months.map((month) => (
              <TableHead align="center" key={month.month} colSpan={3}>{month.month}월</TableHead>
            ))}
            <TableHead align="center" colSpan={3}>합계</TableHead>
          </TableRow>
          <TableRow>
            {[...months, { month: 0 }].map((month) => (
              <AmountHeads key={month.month} sourceCompatible={sourceCompatible} />
            ))}
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {isLoading ? (
            <TableRow>
              <TableCell layout="empty" className="text-left text-ssoo-info" colSpan={columnCount}>사업계획대비실적 preview를 불러오는 중입니다.</TableCell>
            </TableRow>
          ) : null}
          {!isLoading && rows.length === 0 ? (
            <TableRow>
              <TableCell layout="empty" className="text-left text-muted-foreground" colSpan={columnCount}>조회된 사업계획대비실적 후보가 없습니다.</TableCell>
            </TableRow>
          ) : null}
          {!isLoading ? rows.map((row) => <PerformanceRows key={row.key} row={row} months={months} sourceCompatible={sourceCompatible} />) : null}
          {!isLoading && rows.length > 0 ? <PerformanceRows row={createTotalRow(months)} months={months} sourceCompatible={sourceCompatible} total /> : null}
        </TableBody>
      </Table>
    </div>
  );
}

function AmountHeads({ sourceCompatible = false }: { sourceCompatible?: boolean }) {
  return (
    <>
      <TableHead align="right" style={{ width: sourceCompatible ? 64 : 70 }}>매출</TableHead>
      <TableHead align="right" style={{ width: sourceCompatible ? 64 : 70 }}>원가</TableHead>
      <TableHead align="right" style={{ width: sourceCompatible ? 64 : 70 }}>손익</TableHead>
    </>
  );
}

function PerformanceRows({
  row,
  months,
  sourceCompatible = false,
  total = false,
}: {
  row: BmsBusinessPlanPerformanceRow;
  months: BmsBusinessPlanPerformanceMonth[];
  sourceCompatible?: boolean;
  total?: boolean;
}) {
  const rowKinds: PerformanceRowKind[] = ['plan', 'actual', 'gap'];
  return (
    <>
      {rowKinds.map((kind) => (
        <TableRow data-performance-key={row.key} data-row-kind={kind} data-total={total ? true : undefined} key={`${row.key}-${kind}`} className={kind === 'gap' ? 'bg-ssoo-warning-bg' : kind === 'actual' ? 'bg-ssoo-info-bg' : undefined}>
          <TableCell style={sourceCompatible ? { left: 0 } : undefined} className={`font-medium text-foreground ${sourceCompatible ?'lg:sticky lg:z-10 bg-card':''}`}>{kind === 'plan' ? row.businessType : ''}</TableCell>
          <TableCell style={sourceCompatible ? { left: 72 } : undefined} className={`text-muted-foreground ${sourceCompatible ?'lg:sticky lg:z-10 bg-card':''}`}>{kind === 'plan' ? row.industryLine : ''}</TableCell>
          {sourceCompatible ? <>
            <TableCell style={sourceCompatible ? { left: 152 } : undefined} className={`text-muted-foreground ${sourceCompatible ?'lg:sticky lg:z-10 bg-card':''}`}>{kind === 'plan' && !total ? regionLabels[row.region] : ''}</TableCell>
            <TableCell style={sourceCompatible ? { left: 212 } : undefined} className={`font-medium text-foreground ${sourceCompatible ?'lg:sticky lg:z-10 bg-card':''}`}>{kind === 'plan' ? row.label : ''}</TableCell>
            <TableCell style={sourceCompatible ? { left: 412 } : undefined} className={`text-muted-foreground ${sourceCompatible ?'lg:sticky lg:z-10 bg-card':''}`}>{kind === 'plan' && !total ? row.wbsCode || '-' : ''}</TableCell>
          </> : <>
            <TableCell className="text-muted-foreground">
              {kind === 'plan' && !total ? <div><div className="font-medium text-foreground">{row.label}</div><div className="mt-0.5 text-caption-2xs text-muted-foreground">{row.wbsCode || 'WBS 미지정'} · {row.ownerName} · {regionLabels[row.region]}</div></div> : null}
            </TableCell>
            <TableCell>{kind === 'plan' && !total ? <SourceBadge value={row.source} /> : null}</TableCell>
          </>}
          <TableCell style={sourceCompatible ? { left: 502 } : undefined} className={`font-medium text-muted-foreground whitespace-nowrap ${sourceCompatible ?'lg:sticky lg:z-10 bg-card':''}`}>{rowKindLabels[kind]}</TableCell>
          {months.map((month) => <AmountCells sourceCompatible={sourceCompatible} key={month.month} month={getMonthForKind(row.months[month.month - 1], kind)} kind={kind} />)}
          <AmountCells sourceCompatible={sourceCompatible} month={getMonthForKind(row.total, kind)} kind={kind} isTotal />
        </TableRow>
      ))}
    </>
  );
}

function createTotalRow(months: BmsBusinessPlanPerformanceMonth[]): BmsBusinessPlanPerformanceRow {
  const total = months.reduce((sum, month) => ({
    month: 0,
    planRevenueAmount: sum.planRevenueAmount + month.planRevenueAmount, planCostAmount: sum.planCostAmount + month.planCostAmount,
    planMarginAmount: sum.planMarginAmount + month.planMarginAmount, actualRevenueAmount: sum.actualRevenueAmount + month.actualRevenueAmount,
    actualCostAmount: sum.actualCostAmount + month.actualCostAmount, actualMarginAmount: sum.actualMarginAmount + month.actualMarginAmount,
    revenueGapAmount: sum.revenueGapAmount + month.revenueGapAmount, costGapAmount: sum.costGapAmount + month.costGapAmount, marginGapAmount: sum.marginGapAmount + month.marginGapAmount,
  }), { month: 0, planRevenueAmount: 0, planCostAmount: 0, planMarginAmount: 0, actualRevenueAmount: 0, actualCostAmount: 0, actualMarginAmount: 0, revenueGapAmount: 0, costGapAmount: 0, marginGapAmount: 0 });
  return { key: '__total__', label: '', businessType: '합계', industryLine: '', ownerName: '', region: 'unspecified', source: 'mixed', months, total };
}

function SourceBadge({ value }: { value: BmsBusinessPlanPerformanceSource }) {
  const variant = value === 'pipeline' ? 'outline' : value === 'contract' || value === 'confirmed-cost' ? 'secondary' : 'default';
  return <Badge variant={variant}>{sourceLabels[value]}</Badge>;
}

function getMonthForKind(month: BmsBusinessPlanPerformanceMonth | undefined, kind: PerformanceRowKind): Pick<BmsBusinessPlanPerformanceMonth, 'planRevenueAmount' | 'planCostAmount' | 'planMarginAmount'> {
  const value = month ?? {
    month: 0,
    planRevenueAmount: 0,
    planCostAmount: 0,
    planMarginAmount: 0,
    actualRevenueAmount: 0,
    actualCostAmount: 0,
    actualMarginAmount: 0,
    revenueGapAmount: 0,
    costGapAmount: 0,
    marginGapAmount: 0,
  };
  if (kind === 'actual') {
    return {
      planRevenueAmount: value.actualRevenueAmount,
      planCostAmount: value.actualCostAmount,
      planMarginAmount: value.actualMarginAmount,
    };
  }
  if (kind === 'gap') {
    return {
      planRevenueAmount: value.revenueGapAmount,
      planCostAmount: value.costGapAmount,
      planMarginAmount: value.marginGapAmount,
    };
  }
  return value;
}

function AmountCells({
  month,
  kind,
  isTotal = false,
  sourceCompatible = false,
}: {
  month: Pick<BmsBusinessPlanPerformanceMonth, 'planRevenueAmount' | 'planCostAmount' | 'planMarginAmount'>;
  kind: PerformanceRowKind;
  isTotal?: boolean;
  sourceCompatible?: boolean;
}) {
  const weight = isTotal ? 'font-semibold' : 'font-normal';
  const tone = kind === 'gap' && month.planRevenueAmount < 0 ? 'text-ssoo-danger' : kind === 'gap' && month.planRevenueAmount > 0 ? 'text-ssoo-info' : 'text-muted-foreground';
  return (
    <>
      <TableCell className={`text-right ${tone} ${weight}`}>{formatTableAmount(month.planRevenueAmount, sourceCompatible)}</TableCell>
      <TableCell className={`text-right text-muted-foreground ${weight}`}>{formatTableAmount(month.planCostAmount, sourceCompatible)}</TableCell>
      <TableCell className={`text-right ${month.planMarginAmount < 0 ?'text-ssoo-danger': month.planMarginAmount> 0 ?'text-ssoo-info':'text-muted-foreground'} ${weight}`}>{formatTableAmount(month.planMarginAmount, sourceCompatible)}</TableCell>
    </>
  );
}
