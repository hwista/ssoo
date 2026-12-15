import type { CrmBusinessPlanPreviewQuery, CrmBusinessPlanPreviewRegion } from '@ssoo/types/crm';

export interface BusinessPlanPreviewWorkspaceQuery {
  /** undefined = 조회 조건 없음(본인 주 소속 조직을 기본값으로 사용), '' = 조직을 비우고 조회 */
  ownerOrganizationId?: string;
  baseYear: number;
  businessType: string;
  industryLine: string;
  region: CrmBusinessPlanPreviewRegion;
  search: string;
  mode: 'operations' | 'source-compatible';
}

export function normalizeBusinessPlanPreviewQuery(path: string): BusinessPlanPreviewWorkspaceQuery {
  const [, queryString = ''] = path.split('?');
  const searchParams = new URLSearchParams(queryString);
  const baseYear = Number(searchParams.get('baseYear') ?? new Date().getFullYear());
  const region = searchParams.get('region') as CrmBusinessPlanPreviewRegion | null;
  return {
    baseYear: Number.isFinite(baseYear) && baseYear >= 2000 ? Math.trunc(baseYear) : new Date().getFullYear(),
    ownerOrganizationId: searchParams.has('ownerOrganizationId') ? (searchParams.get('ownerOrganizationId') ?? '').trim() : undefined,
    businessType: (searchParams.get('businessType') ?? '').trim(),
    industryLine: (searchParams.get('industryLine') ?? '').trim(),
    region: region && ['all', 'domestic', 'overseas', 'unspecified'].includes(region) ? region : 'all',
    search: (searchParams.get('search') ?? '').trim(),
    mode: searchParams.get('mode') === 'source-compatible' ? 'source-compatible' : 'operations',
  };
}

export function toRequiredBusinessPlanPreviewQuery(
  query: BusinessPlanPreviewWorkspaceQuery,
): Required<Omit<CrmBusinessPlanPreviewQuery, 'ownerOrganizationId'>> & Pick<CrmBusinessPlanPreviewQuery, 'ownerOrganizationId'> {
  return {
    baseYear: query.baseYear,
    ownerOrganizationId: query.ownerOrganizationId || undefined,
    businessType: query.businessType,
    industryLine: query.industryLine,
    region: query.region,
    search: query.search,
  };
}

export function normalizeBusinessPlanPreviewQueryRecord(
  query: Record<string, string | string[] | undefined> = {},
): BusinessPlanPreviewWorkspaceQuery {
  const value = (key: string) => {
    const raw = query[key];
    return Array.isArray(raw) ? raw[0] ?? '' : raw ?? '';
  };
  const baseYear = Number(value('baseYear') || new Date().getFullYear());
  const region = value('region') as CrmBusinessPlanPreviewRegion;
  return {
    baseYear: Number.isFinite(baseYear) && baseYear >= 2000 ? Math.trunc(baseYear) : new Date().getFullYear(),
    ownerOrganizationId: query.ownerOrganizationId === undefined ? undefined : value('ownerOrganizationId').trim(),
    businessType: value('businessType').trim(),
    industryLine: value('industryLine').trim(),
    region: ['all', 'domestic', 'overseas', 'unspecified'].includes(region) ? region : 'all',
    search: value('search').trim(),
    mode: value('mode') === 'source-compatible' ? 'source-compatible' : 'operations',
  };
}
