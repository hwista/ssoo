export type BmsReportsPreviewRegion = 'all' | 'domestic' | 'overseas' | 'unspecified';
export type BmsReportsBreakdownKind = 'business-type' | 'owner' | 'wbs';
export type BmsReportsAttentionKind = 'opportunity' | 'contract';
export type BmsReportsConfirmationStatus = 'confirmed' | 'reopened';

export interface BmsReportsPreviewQuery {
  ownerOrganizationId?: string;
  year?: number;
  businessType?: string;
  industryLine?: string;
  region?: BmsReportsPreviewRegion;
  search?: string;
}

export interface BmsReportsConfirmRequest extends BmsReportsPreviewQuery {
  memo?: string;
}

export interface BmsReportsMonthlyTrend {
  month: number;
  planRevenueAmount: number;
  planExternalCostAmount: number;
  planMarginAmount: number;
  actualRevenueAmount: number;
  actualExternalCostAmount: number;
  actualMarginAmount: number;
  revenueDelta: number;
  marginDelta: number;
  revenueAchievementRate: number;
}

export interface BmsReportsBreakdown {
  id: string;
  kind: BmsReportsBreakdownKind;
  label: string;
  opportunityCount: number;
  contractCount: number;
  pipelineRevenueTotal: number;
  pipelineMarginTotal: number;
  planRevenueTotal: number;
  planMarginTotal: number;
  actualRevenueTotal: number;
  actualMarginTotal: number;
  revenueDelta: number;
  marginDelta: number;
  revenueAchievementRate: number;
  marginAchievementRate: number;
  href: string;
}

export interface BmsReportsAttentionItem {
  id: string;
  kind: BmsReportsAttentionKind;
  title: string;
  customerName: string;
  ownerName: string;
  statusLabel: string;
  reason: string;
  amount: number;
  href: string;
  updatedAt: string;
}

export interface BmsReportsPreviewSummary {
  year: number;
  opportunityCount: number;
  contractCount: number;
  pipelineRevenueTotal: number;
  pipelineMarginTotal: number;
  planRevenueTotal: number;
  planMarginTotal: number;
  actualRevenueTotal: number;
  actualMarginTotal: number;
  revenueDelta: number;
  marginDelta: number;
  revenueAchievementRate: number;
  marginAchievementRate: number;
  activeFilters: Required<Omit<BmsReportsPreviewQuery, 'ownerOrganizationId'>> & Pick<BmsReportsPreviewQuery, 'ownerOrganizationId'>;
  businessTypeOptions: string[];
  industryLineOptions: string[];
  boundaryNotice: string;
  unavailableActions: string[];
  latestConfirmation: BmsReportsConfirmationSummary | null;
}

export interface BmsReportsPreviewResponse {
  summary: BmsReportsPreviewSummary;
  monthlyTrend: BmsReportsMonthlyTrend[];
  breakdowns: BmsReportsBreakdown[];
  attentionItems: BmsReportsAttentionItem[];
}

export interface BmsReportsConfirmationSummary {
  ownerOrganizationId?: string;
  id: string;
  year: number;
  status: BmsReportsConfirmationStatus;
  query: Required<Omit<BmsReportsPreviewQuery, 'ownerOrganizationId'>> & Pick<BmsReportsPreviewQuery, 'ownerOrganizationId'>;
  opportunityCount: number;
  contractCount: number;
  breakdownCount: number;
  attentionItemCount: number;
  pipelineRevenueTotal: number;
  planRevenueTotal: number;
  actualRevenueTotal: number;
  revenueDelta: number;
  marginDelta: number;
  memo?: string;
  confirmedAt: string;
  reopenedAt?: string;
  updatedAt: string;
}

export interface BmsReportsConfirmation extends BmsReportsConfirmationSummary {
  summarySnapshot: Omit<BmsReportsPreviewSummary, 'latestConfirmation'>;
  monthlyTrendSnapshot: BmsReportsMonthlyTrend[];
  breakdownsSnapshot: BmsReportsBreakdown[];
  attentionItemsSnapshot: BmsReportsAttentionItem[];
}

export interface BmsReportsConfirmationResult {
  confirmation: BmsReportsConfirmation;
  boundaryNotice: string;
}
