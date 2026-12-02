'use client';

import { SsooWorkspaceSection, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePage, SsooWorkspaceSummary, SsooErrorNotice } from '@ssoo/web-shell';

import { createSharedHttpError } from '@ssoo/web-auth';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, RefreshCw, Search } from 'lucide-react';
import type {
  BmsOperationsAdminBoundaryItem,
  BmsOperationsBusinessYear,
  BmsOperationsCodeGroup,
  BmsOperationsPreviewOwner,
  BmsOperationsPreviewReadiness,
  BmsOperationsPreviewResponse,
} from '@ssoo/types/bms';
import { Badge, Button, NativeSelect, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

import { useAuthStore } from '@/stores/auth.store';
import { useBmsBusinessYearOptions } from '@/lib/useBmsBusinessYears';
import { LaunchOperationsSurface } from './LaunchOperationsSurface';
import type { OperationsPreviewWorkspaceQuery } from './operationsPreviewQuery';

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

const ownerLabels: Record<BmsOperationsPreviewOwner, string> = {
  bms: 'BMS',
  'shared-admin': '공용 Admin',
  'shared-auth': '공용 Auth',
  dms: 'DMS',
  pms: 'PMS',
};

const readinessLabels: Record<BmsOperationsPreviewReadiness, string> = {
  ready: '준비',
  partial: '부분',
  planned: '후속',
  external: '공용',
};

function buildApiHref(query: OperationsPreviewWorkspaceQuery) {
  const params = new URLSearchParams();
  params.set('year', String(query.year));
  return `/api/bms/operations/preview?${params.toString()}`;
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return '운영 기준 preview 조회 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || '운영 기준 preview 조회 중 오류가 발생했습니다.';
}

function getYearOptions(year: number, years: BmsOperationsBusinessYear[]) {
  const currentYear = new Date().getFullYear();
  return [...new Set([year, currentYear - 1, currentYear, currentYear + 1, currentYear + 2, ...years.map((item) => item.year)])]
    .sort((left, right) => left - right);
}

export function OperationsPreviewWorkspaceClient({
  data,
  query,
}: {
  data: BmsOperationsPreviewResponse;
  query: OperationsPreviewWorkspaceQuery;
}) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [currentData, setCurrentData] = useState(data);
  const [selectedYear, setSelectedYear] = useState(query.year);
  const [isReloading, setIsReloading] = useState(data.codeGroups.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const apiHref = useMemo(() => buildApiHref(query), [query]);
  const businessYears = useBmsBusinessYearOptions(selectedYear, getYearOptions(query.year, currentData.businessYears));
  const yearOptions = businessYears.years;

  useEffect(() => {
    setSelectedYear(query.year);
  }, [query.year]);

  useEffect(() => {
    setCurrentData(data);
    if (data.codeGroups.length > 0) {
      setIsReloading(false);
    }
  }, [data]);

  const loadPreview = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      return null;
    }

    setIsReloading(true);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOperationsPreviewResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      setCurrentData(payload.data);
      return payload.data;
    } catch (error) {
      if (signal?.aborted) {
        return null;
      }
      setLoadError(error instanceof Error ? error.message : '운영 기준 preview 조회에 실패했습니다.');
      return null;
    } finally {
      if (!signal?.aborted) {
        setIsReloading(false);
      }
    }
  }, [accessToken, apiHref]);

  useEffect(() => {
    const abortController = new AbortController();
    void loadPreview(abortController.signal);
    return () => abortController.abort();
  }, [loadPreview]);

  return (
    <SsooWorkspacePage compact scrollBody title="운영 기준·제어" headerActions={{
      viewerRightSlot: <><Button variant="outline" size="sm" type="button" onClick={() => void loadPreview()} disabled={isReloading}>
            <RefreshCw className="mr-2 h-4 w-4" />
            새로고침
      </Button></>
    }}>
      <p className="mt-2 text-sm text-muted-foreground">{currentData.summary.boundaryNotice}</p>
      <div className="mt-3 flex flex-wrap gap-2">
          {currentData.summary.unavailableActions.map((action) => (
            <Badge key={action} variant="outline">{action}</Badge>
          ))}
        </div>

        <LaunchOperationsSurface accessToken={accessToken} />

      <SsooWorkspaceSection surface="panel" >
          <h2 className="text-sm font-semibold text-foreground">원천 데모 운영 항목 Preview</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            아래 영역은 100% 이식 범위와 소유 경계를 보존한 참고 화면입니다. 런칭 차단 여부는 위 Live 런칭 운영 상태만 판정합니다.
          </p>
      </SsooWorkspaceSection>

      <SsooWorkspaceSummary label="업무 요약" items={[
        { id: 'metric-1', label: "코드 그룹", value: `${currentData.summary.codeGroupCount}개`, description: `${currentData.summary.codeOptionCount}개 후보` },
        { id: 'metric-2', label: "사업년도", value: `${currentData.summary.businessYearCount}개`, description: `${currentData.summary.selectedYear}년 선택` },
        { id: 'metric-3', label: "BMS 소유", value: `${currentData.summary.bmsOwnedCount}개`, description: "원장/표시 설정" },
        { id: 'metric-4', label: "공용 소유", value: `${currentData.summary.sharedOwnedCount}개`, description: "Admin/Auth 경계" },
        { id: 'metric-5', label: "DMS 소유", value: `${currentData.summary.dmsOwnedCount}개`, description: "CI/템플릿/문서" }
      ]} />

      <SsooWorkspaceSection surface="panel" >
        <form action="/operations"><SsooWorkspaceFilters>
          <SsooWorkspaceFilterField label="기준년도"><NativeSelect name="year" value={String(selectedYear)} onChange={(event) => setSelectedYear(Number(event.target.value))} >
                {yearOptions.map((year) => <option key={year} value={year}>{year}</option>)}
          </NativeSelect></SsooWorkspaceFilterField>
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              조회
            </Button>
        </SsooWorkspaceFilters></form>

          {loadError ? (
            <SsooErrorNotice className="gap-2 px-4 py-3">
              <AlertCircle className="h-4 w-4" />
              {loadError}
            </SsooErrorNotice>
          ) : null}

          <SellerProfilePanel data={currentData} />
          <BusinessYearTable items={currentData.businessYears} isLoading={isReloading} />
          <CodeGroupTable items={currentData.codeGroups} isLoading={isReloading} />
          <AdminBoundaryTable items={currentData.adminBoundaries} isLoading={isReloading} />
      </SsooWorkspaceSection>

    </SsooWorkspacePage>
  );
}

function ReadinessBadge({ value }: { value: BmsOperationsPreviewReadiness }) {
  const variant = value === 'ready' ? 'default' : value === 'planned' ? 'outline' : value === 'external' ? 'secondary' : 'outline';
  return <Badge variant={variant}>{readinessLabels[value]}</Badge>;
}

function OwnerBadge({ value }: { value: BmsOperationsPreviewOwner }) {
  return <Badge variant={value === 'bms' ? 'default' : 'outline'}>{ownerLabels[value]}</Badge>;
}

function SellerProfilePanel({ data }: { data: BmsOperationsPreviewResponse }) {
  const seller = data.sellerProfile;
  return (
    <section className="border-b p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">공급자 회사 정보</h2>
          <p className="mt-1 text-xs text-muted-foreground">{seller.boundaryNote}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <OwnerBadge value={seller.owner} />
          <ReadinessBadge value={seller.readiness} />
        </div>
      </div>
      <div className="mt-3 grid min-w-0 grid-cols-1 gap-3 text-sm md:grid-cols-2 xl:grid-cols-4">
        <InfoItem label="회사명" value={seller.profile.companyName} />
        <InfoItem label="대표이사" value={seller.profile.ceoName ?? '-'} />
        <InfoItem label="사업자번호" value={seller.profile.businessRegistrationNo ?? '-'} />
        <InfoItem label="CI 상태" value={seller.sellerInfoStatus} />
      </div>
      {seller.missingFields.length > 0 ? (
        <SsooErrorNotice as="p" compact className="mt-3">누락 필드: {seller.missingFields.join(', ')}</SsooErrorNotice>
      ) : null}
    </section>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-md border bg-ssoo-content-bg px-3 py-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1 break-words font-medium text-foreground">{value}</div>
    </div>
  );
}

function BusinessYearTable({ items, isLoading }: { items: BmsOperationsBusinessYear[]; isLoading: boolean }) {
  return (
    <section className="border-b">
      <div className="px-4 py-3 text-sm font-semibold text-foreground">사업년도 기준</div>
      <Table density="compact" className="min-w-[640px]">
        <TableHeader className="bg-ssoo-content-bg text-muted-foreground">
          <TableRow>
            <TableHead>사업년도</TableHead>
            <TableHead align="right">영업기회</TableHead>
            <TableHead align="right">계약</TableHead>
            <TableHead align="right">청구계획</TableHead>
            <TableHead>소유</TableHead>
            <TableHead>상태</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? <TableRow><TableCell layout="empty" className="text-left text-ssoo-info" colSpan={6}>사업년도 기준을 불러오는 중입니다.</TableCell></TableRow> : null}
          {!isLoading && items.length === 0 ? <TableRow><TableCell layout="empty" className="text-left text-muted-foreground" colSpan={6}>조회된 사업년도 기준이 없습니다.</TableCell></TableRow> : null}
          {!isLoading ? items.map((item) => (
            <TableRow key={item.year}>
              <TableCell className="font-medium text-foreground">{item.year}{item.selected ? ' · 선택' : ''}</TableCell>
              <TableCell className="text-right text-muted-foreground">{item.opportunityCount}</TableCell>
              <TableCell className="text-right text-muted-foreground">{item.contractCount}</TableCell>
              <TableCell className="text-right text-muted-foreground">{item.billingPlanCount}</TableCell>
              <TableCell><OwnerBadge value={item.owner} /></TableCell>
              <TableCell><ReadinessBadge value={item.readiness} /></TableCell>
            </TableRow>
          )) : null}
        </TableBody>
      </Table>
    </section>
  );
}

function CodeGroupTable({ items, isLoading }: { items: BmsOperationsCodeGroup[]; isLoading: boolean }) {
  return (
    <section className="border-b">
      <div className="px-4 py-3 text-sm font-semibold text-foreground">코드 기준</div>
      <Table density="compact" className="min-w-[980px]">
        <TableHeader className="bg-ssoo-content-bg text-muted-foreground">
          <TableRow>
            <TableHead className="w-[150px]">그룹</TableHead>
            <TableHead>후보 코드</TableHead>
            <TableHead className="w-[110px]">소유</TableHead>
            <TableHead className="w-[90px]">상태</TableHead>
            <TableHead className="w-[360px]">경계</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? <TableRow><TableCell layout="empty" className="text-left text-ssoo-info" colSpan={5}>코드 기준을 불러오는 중입니다.</TableCell></TableRow> : null}
          {!isLoading && items.length === 0 ? <TableRow><TableCell layout="empty" className="text-left text-muted-foreground" colSpan={5}>조회된 코드 기준이 없습니다.</TableCell></TableRow> : null}
          {!isLoading ? items.map((item) => (
            <TableRow key={item.key}>
              <TableCell className="font-medium text-foreground">{item.label}</TableCell>
              <TableCell className="text-muted-foreground">
                <div className="flex flex-wrap gap-1">
                  {item.options.map((option) => (
                    <Badge key={`${item.key}-${option.code}`} variant="outline">{option.label} {option.usageCount}</Badge>
                  ))}
                </div>
              </TableCell>
              <TableCell><OwnerBadge value={item.owner} /></TableCell>
              <TableCell><ReadinessBadge value={item.readiness} /></TableCell>
              <TableCell className="text-muted-foreground">{item.boundaryNote}</TableCell>
            </TableRow>
          )) : null}
        </TableBody>
      </Table>
    </section>
  );
}

function AdminBoundaryTable({ items, isLoading }: { items: BmsOperationsAdminBoundaryItem[]; isLoading: boolean }) {
  return (
    <section>
      <div className="px-4 py-3 text-sm font-semibold text-foreground">공용 운영 경계</div>
      <Table density="compact" className="min-w-[980px]">
        <TableHeader className="bg-ssoo-content-bg text-muted-foreground">
          <TableRow>
            <TableHead className="w-[150px]">항목</TableHead>
            <TableHead className="w-[120px]">소유</TableHead>
            <TableHead className="w-[90px]">상태</TableHead>
            <TableHead className="w-[190px]">대상 surface</TableHead>
            <TableHead>경계</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {isLoading ? <TableRow><TableCell layout="empty" className="text-left text-ssoo-info" colSpan={5}>공용 운영 경계를 불러오는 중입니다.</TableCell></TableRow> : null}
          {!isLoading && items.length === 0 ? <TableRow><TableCell layout="empty" className="text-left text-muted-foreground" colSpan={5}>조회된 공용 운영 경계가 없습니다.</TableCell></TableRow> : null}
          {!isLoading ? items.map((item) => (
            <TableRow key={item.key}>
              <TableCell className="font-medium text-foreground">{item.label}</TableCell>
              <TableCell><OwnerBadge value={item.owner} /></TableCell>
              <TableCell><ReadinessBadge value={item.readiness} /></TableCell>
              <TableCell className="text-muted-foreground">{item.targetSurface}</TableCell>
              <TableCell className="text-muted-foreground">{item.boundaryNote}</TableCell>
            </TableRow>
          )) : null}
        </TableBody>
      </Table>
    </section>
  );
}
