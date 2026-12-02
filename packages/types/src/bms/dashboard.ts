import type {
  BmsContractSummary,
} from './contract.js';
import type {
  BmsOpportunity,
  BmsSourceOpportunityStatus,
  BmsOpportunityStatus,
  BmsOpportunitySummary,
} from './opportunity.js';
import type {
  BmsQuotePreviewSellerInfoStatus,
} from './quote.js';

export type BmsDashboardQueueKey =
  | 'quote'
  | 'contract-conversion'
  | 'pms-handoff'
  | 'dms-document';

export type BmsDashboardQueueState = 'ready' | 'blocked' | 'watch';

export type BmsDashboardNextActionKind = 'opportunity' | 'contract';

export interface BmsDashboardPipelineStage {
  status: BmsOpportunityStatus;
  label: string;
  count: number;
  revenueTotal: number;
  marginTotal: number;
}

export interface BmsDashboardQueue {
  key: BmsDashboardQueueKey;
  label: string;
  count: number;
  readyCount: number;
  blockedCount: number;
  amountTotal: number;
  href: string;
  state: BmsDashboardQueueState;
  description: string;
}

export interface BmsDashboardNextAction {
  id: string;
  kind: BmsDashboardNextActionKind;
  title: string;
  customerName: string;
  ownerName: string;
  statusLabel: string;
  nextAction: string;
  amount: number;
  href: string;
  updatedAt: string;
}

export interface BmsDashboardSourceConfirmedSummary {
  totalGroupCount: number;
  /** One latest confirmed version per group, including groups with a newer draft. */
  confirmedLatestCount: number;
  revenueTotal: number;
  costTotal: number;
  marginTotal: number;
  marginRate: number;
}

export interface BmsDashboardSourceStatusDistribution {
  status: BmsSourceOpportunityStatus;
  count: number;
  percentage: number;
}

export interface BmsDashboardSourceRecentOpportunity {
  id: BmsOpportunity['id'];
  customerName: string;
  opportunityName: string;
  ownerName: string;
  status: BmsSourceOpportunityStatus;
  updatedAt: string;
  href: string;
}

export interface BmsDashboardSourceCompatibility {
  calculationBasis: 'latest-confirmed-version-raw-total';
  calculationNotice: string;
  confirmedSummary: BmsDashboardSourceConfirmedSummary;
  statusDistribution: BmsDashboardSourceStatusDistribution[];
  recentOpportunities: BmsDashboardSourceRecentOpportunity[];
}

export interface BmsDashboardResponse {
  generatedAt: string;
  boundaryNotice: string;
  sellerInfoStatus: BmsQuotePreviewSellerInfoStatus;
  opportunitySummary: BmsOpportunitySummary;
  contractSummary: BmsContractSummary;
  pipeline: BmsDashboardPipelineStage[];
  queues: BmsDashboardQueue[];
  nextActions: BmsDashboardNextAction[];
  sourceCompatibility: BmsDashboardSourceCompatibility;
  unimplementedIntegrations: string[];
}
