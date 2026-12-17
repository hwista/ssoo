export type BmsBusinessPlanPreviewRegion = 'all' | 'domestic' | 'overseas' | 'unspecified';
export type BmsBusinessPlanPreviewSource = 'pipeline' | 'contract-plan' | 'contract-actual';
export type BmsBusinessPlanPerformanceSource = 'confirmed-plan' | 'pipeline' | 'contract' | 'confirmed-cost' | 'manual-actual' | 'mixed';
export type BmsBusinessPlanPerformanceMode = 'extended-actual' | 'source-compatible';
export type BmsBusinessPlanStatus = 'draft' | 'confirmed';
export type BmsBusinessPlanMonthlyPlanInputMode = 'distributed' | 'manual';

export interface BmsBusinessPlanPreviewQuery {
  ownerOrganizationId?: string;
  baseYear?: number;
  businessType?: string;
  industryLine?: string;
  region?: BmsBusinessPlanPreviewRegion;
  search?: string;
}

export interface BmsBusinessPlanPreviewYear {
  year: number;
  pipelineAmount: number;
  contractPlanAmount: number;
  contractActualAmount: number;
  planCandidateAmount: number;
  actualGapAmount: number;
  planExternalCostAmount?: number;
  monthlyPlanRevenueAmounts?: number[];
  monthlyPlanExternalCostAmounts?: number[];
}

export interface BmsBusinessPlanPreviewRow {
  key: string;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: BmsBusinessPlanPreviewRegion;
  pipelineAmount: number;
  contractPlanAmount: number;
  contractActualAmount: number;
  planCandidateAmount: number;
  actualGapAmount: number;
  businessName?: string;
  customerName?: string;
  wbsCode?: string;
  years: BmsBusinessPlanPreviewYear[];
}

export interface BmsBusinessPlanPreviewSummary {
  baseYear: number;
  yearCount: number;
  rowCount: number;
  pipelineAmountTotal: number;
  contractPlanAmountTotal: number;
  contractActualAmountTotal: number;
  planCandidateAmountTotal: number;
  actualGapAmountTotal: number;
  activeFilters: Required<Omit<BmsBusinessPlanPreviewQuery, 'ownerOrganizationId'>> & Pick<BmsBusinessPlanPreviewQuery, 'ownerOrganizationId'>;
  businessTypeOptions: string[];
  industryLineOptions: string[];
  sourceTypes: BmsBusinessPlanPreviewSource[];
  boundaryNotice: string;
  unavailableActions: string[];
}

export interface BmsBusinessPlanPreviewResponse {
  summary: BmsBusinessPlanPreviewSummary;
  years: BmsBusinessPlanPreviewYear[];
  rows: BmsBusinessPlanPreviewRow[];
}

export interface BmsBusinessPlanLine {
  id: string;
  lineCode: string;
  rowCode: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  businessName: string;
  customerName: string;
  wbsCode?: string;
  pipelineAmount: number;
  contractPlanAmount: number;
  contractActualAmount: number;
  planCandidateAmount: number;
  planExternalCostAmount: number;
  planMarginAmount: number;
  monthlyPlanRevenueAmounts: number[];
  monthlyPlanExternalCostAmounts: number[];
  monthlyPlanInputMode: BmsBusinessPlanMonthlyPlanInputMode;
  monthlyPlanExternalCostInputMode: BmsBusinessPlanMonthlyPlanInputMode;
  actualGapAmount: number;
}

export interface BmsBusinessPlanRowYear {
  lineId: string;
  targetYear: number;
  revenueAmount: number;
  externalCostAmount: number;
  marginAmount: number;
  monthlyRevenueAmounts: number[];
  monthlyExternalCostAmounts: number[];
  monthlyRevenueInputMode: BmsBusinessPlanMonthlyPlanInputMode;
  monthlyExternalCostInputMode: BmsBusinessPlanMonthlyPlanInputMode;
}

export interface BmsBusinessPlanRow {
  rowCode: string;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  businessName: string;
  customerName: string;
  wbsCode?: string;
  years: BmsBusinessPlanRowYear[];
}

export interface BmsBusinessPlan {
  ownerOrganizationId?: string;
  id: string;
  code: string;
  planName: string;
  baseYear: number;
  version: number;
  status: BmsBusinessPlanStatus;
  confirmed: boolean;
  confirmedAt?: string;
  filters: Required<Omit<BmsBusinessPlanPreviewQuery, 'ownerOrganizationId'>> & Pick<BmsBusinessPlanPreviewQuery, 'ownerOrganizationId'>;
  pipelineAmountTotal: number;
  contractPlanAmountTotal: number;
  contractActualAmountTotal: number;
  planCandidateAmountTotal: number;
  planExternalCostAmountTotal: number;
  planMarginAmountTotal: number;
  actualGapAmountTotal: number;
  rowCount: number;
  lines: BmsBusinessPlanLine[];
  rows: BmsBusinessPlanRow[];
  memo?: string;
  updatedAt: string;
}

export interface BmsBusinessPlanListQuery {
  ownerOrganizationId?: string;
  baseYear?: number;
  status?: BmsBusinessPlanStatus | 'all';
  search?: string;
}

export interface BmsBusinessPlanListSummary {
  baseYear?: number;
  rowCount: number;
  draftCount: number;
  confirmedCount: number;
  latestVersion?: number;
  confirmedPlanId?: string;
  activeFilters: Required<Omit<BmsBusinessPlanListQuery, 'ownerOrganizationId'>> & Pick<BmsBusinessPlanListQuery, 'ownerOrganizationId'>;
  boundaryNotice: string;
  unavailableActions: string[];
}

export interface BmsBusinessPlanListResponse {
  summary: BmsBusinessPlanListSummary;
  items: BmsBusinessPlan[];
}

export interface BmsBusinessPlanSnapshotRequest extends BmsBusinessPlanPreviewQuery {
  empty?: boolean;
  planName?: string;
  memo?: string;
}

export interface BmsBusinessPlanCarryForwardRequest extends BmsBusinessPlanSnapshotRequest {
  sourceBaseYear?: number;
}

export interface BmsBusinessPlanMonthlyPlanInputRequest {
  monthlyRevenueAmounts: number[];
  monthlyExternalCostAmounts?: number[];
  memo?: string;
}

export interface BmsBusinessPlanMonthlyPlanInputResult {
  plan: BmsBusinessPlan;
  line: BmsBusinessPlanLine;
  boundaryNotice: string;
}

export interface BmsBusinessPlanRowUpsertRequest {
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  businessName: string;
  /** 선택 입력. 비우면 빈 값으로 저장한다. */
  customerName?: string;
  wbsCode?: string;
  monthlyRevenueAmounts: number[];
  monthlyExternalCostAmounts: number[];
  nextYearRevenueAmount: number;
  nextYearExternalCostAmount: number;
  followingYearRevenueAmount: number;
  followingYearExternalCostAmount: number;
  memo?: string;
}

export interface BmsBusinessPlanRowWbsUpdateRequest {
  wbsCode?: string;
}

export interface BmsBusinessPlanRowMutationResult {
  plan: BmsBusinessPlan;
  rowCode: string;
}

export interface BmsBusinessPlanDeleteResult {
  deletedPlanId: string;
  deletedPlanCode: string;
  baseYear: number;
  previousPlanId?: string;
  previousPlanCode?: string;
}

export interface BmsBusinessPlanPerformanceQuery {
  ownerOrganizationId?: string;
  year?: number;
  mode?: BmsBusinessPlanPerformanceMode;
  businessType?: string;
  industryLine?: string;
  region?: BmsBusinessPlanPreviewRegion;
  search?: string;
}

export interface BmsBusinessPlanPerformanceMonth {
  month: number;
  planRevenueAmount: number;
  planCostAmount: number;
  planMarginAmount: number;
  actualRevenueAmount: number;
  actualCostAmount: number;
  actualMarginAmount: number;
  revenueGapAmount: number;
  costGapAmount: number;
  marginGapAmount: number;
}

export interface BmsBusinessPlanPerformanceRow {
  key: string;
  label: string;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  source: BmsBusinessPlanPerformanceSource;
  wbsCode?: string;
  months: BmsBusinessPlanPerformanceMonth[];
  total: BmsBusinessPlanPerformanceMonth;
}

export interface BmsBusinessPlanPerformanceSummary {
  year: number;
  mode: BmsBusinessPlanPerformanceMode;
  rowCount: number;
  planRevenueTotal: number;
  planCostTotal: number;
  planMarginTotal: number;
  actualRevenueTotal: number;
  actualCostTotal: number;
  actualMarginTotal: number;
  revenueGapTotal: number;
  costGapTotal: number;
  marginGapTotal: number;
  activeFilters: Required<Omit<BmsBusinessPlanPerformanceQuery, 'ownerOrganizationId'>> & Pick<BmsBusinessPlanPerformanceQuery, 'ownerOrganizationId'>;
  businessTypeOptions: string[];
  industryLineOptions: string[];
  planBasisLabel: string;
  actualBasisLabel: string;
  costBasisLabel: string;
  confirmedCostInputCount: number;
  confirmedInternalCostInputCount: number;
  confirmedAmsExternalCostInputCount: number;
  directActualInputCount: number;
  directActualRevenueTotal: number;
  directActualCostTotal: number;
  amsExternalCostAdjustedWbsCount: number;
  amsExternalCostAdjustedPlanAmountTotal: number;
  amsExternalCostAdjustedActualAmountTotal: number;
  confirmedPlanAvailable: boolean;
  confirmedPlanId?: string;
  confirmedPlanCode?: string;
  confirmedPlanName?: string;
  confirmedPlanVersion?: number;
  boundaryNotice: string;
  unavailableActions: string[];
}

export interface BmsBusinessPlanPerformanceResponse {
  summary: BmsBusinessPlanPerformanceSummary;
  months: BmsBusinessPlanPerformanceMonth[];
  rows: BmsBusinessPlanPerformanceRow[];
}

export interface BmsBusinessPlanPerformanceActualInput {
  ownerOrganizationId?: string;
  id: string;
  year: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  wbsCode?: string;
  monthlyRevenueAmounts: number[];
  monthlyCostAmounts: number[];
  revenueAmountTotal: number;
  costAmountTotal: number;
  memo?: string;
  updatedAt: string;
}

export interface BmsBusinessPlanPerformanceActualInputRequest {
  ownerOrganizationId?: string;
  year: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  wbsCode?: string;
  monthlyRevenueAmounts: number[];
  monthlyCostAmounts: number[];
  memo?: string;
}

export interface BmsBusinessPlanPerformanceActualInputResult {
  input: BmsBusinessPlanPerformanceActualInput;
  boundaryNotice: string;
}
