import type { BmsContract } from './contract.js';

export type BmsOpportunityStatus = 'draft' | 'qualified' | 'proposal' | 'won' | 'lost' | 'hold';
export type BmsSourceOpportunityStatus = '진행중' | '검토중' | '계약완료' | '실패';
export type BmsOpportunityPriority = 'high' | 'medium' | 'low';
export type BmsIntegrationStatus = 'planned' | 'draft-created' | 'not-implemented';
export type BmsAdminBoundary = 'shared-admin';
export type BmsOpportunitySort = 'customer-asc' | 'updated-desc' | 'revenue-desc' | 'profit-desc' | 'margin-desc';
export type BmsOpportunityLineCategory = 'product' | 'service' | 'internal-cost' | 'external-cost';
export type BmsOpportunityServiceType = 'internal' | 'external';
export type BmsOpportunityDiscountType = 'amount' | 'rate';
export type BmsOpportunityHistoryEventType = 'create' | 'update' | 'delete';
export type BmsQuoteWorkflowStatus = 'draft' | 'review' | 'approved' | 'sent' | 'accepted' | 'rejected' | 'void';

export interface BmsOpportunityListQuery {
  /** Source list searches three display fields and sorts DC/truncation-free totals. */
  view?: 'source-list';
  search?: string;
  status?: BmsOpportunityStatus | 'all';
  sourceStatus?: BmsSourceOpportunityStatus | 'all';
  sort?: BmsOpportunitySort;
}

export type {
  BmsOwnerLookupItem as BmsOpportunityOwnerLookupItem,
  BmsOwnerLookupQuery as BmsOpportunityOwnerLookupQuery,
} from './owner-lookup.js';

export interface BmsOpportunityLine {
  id: string;
  category: BmsOpportunityLineCategory;
  label: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  marginRate?: number;
  truncUnit?: number;
  department?: string;
  memberName?: string;
  grade?: string;
  serviceType?: BmsOpportunityServiceType;
  revenueLinked?: boolean;
  linkedCostLineId?: string;
  revenueUnitPrice?: number;
  /** 라인 메모(예: 출처 업체 견적서 파일명) */
  memo?: string;
}

export interface BmsOpportunityUpsertLine {
  id?: string;
  category: BmsOpportunityLineCategory;
  label: string;
  quantity?: number;
  unitPrice?: number;
  amount?: number;
  marginRate?: number;
  truncUnit?: number;
  department?: string;
  memberName?: string;
  grade?: string;
  serviceType?: BmsOpportunityServiceType;
  revenueLinked?: boolean;
  linkedCostLineId?: string;
  revenueUnitPrice?: number;
  /** 라인 메모(예: 출처 업체 견적서 파일명) */
  memo?: string;
}

export interface BmsOpportunityUpsertRequest {
  /** Owning business organization; absent only for preserved legacy records. */
  ownerOrganizationId?: string;
  /** Execution team on creation (a BMS organization of the division). A team member's own team is used when absent. */
  executionOrgId?: string;
  customerName: string;
  opportunityName: string;
  ownerName: string;
  ownerUserId?: string;
  businessType: string;
  industryLine: string;
  region: 'domestic' | 'overseas' | 'unspecified';
  status: BmsOpportunityStatus;
  priority: BmsOpportunityPriority;
  clientContactName?: string;
  paymentTermCode?: string;
  specialDiscountType?: BmsOpportunityDiscountType;
  specialDiscountValue?: number;
  /** 예상 계약일자(YYYY-MM-DD). 내부인력 단가 적용 연도 기준이며 등록·수정 API에서 필수 */
  expectedContractDate?: string;
  expectedStartDate?: string;
  expectedEndDate?: string;
  nextAction: string;
  revenueLines: BmsOpportunityUpsertLine[];
  costLines: BmsOpportunityUpsertLine[];
}

export interface BmsOpportunity {
  /** Owning business organization; absent only for preserved legacy records. */
  ownerOrganizationId?: string;
  id: string;
  groupId: string;
  customerName: string;
  opportunityName: string;
  ownerName: string;
  ownerUserId?: string;
  businessType: string;
  industryLine: string;
  region: 'domestic' | 'overseas' | 'unspecified';
  status: BmsOpportunityStatus;
  priority: BmsOpportunityPriority;
  version: number;
  versionCount: number;
  isLatest: boolean;
  confirmed: boolean;
  contractCreated: boolean;
  contractCreatedAt?: string;
  contractCode?: string;
  expectedContractDate: string;
  expectedStartDate: string;
  expectedEndDate: string;
  clientContactName?: string;
  paymentTermCode?: string;
  quoteStatus: BmsQuoteWorkflowStatus;
  quoteIssuedAt?: string;
  quoteValidUntil?: string;
  quoteMemo?: string;
  revenueSubtotal: number;
  specialDiscountType: BmsOpportunityDiscountType;
  specialDiscountValue: number;
  specialDiscountAmount: number;
  revenueTotal: number;
  costTotal: number;
  marginTotal: number;
  marginRate: number;
  revenueLines: BmsOpportunityLine[];
  costLines: BmsOpportunityLine[];
  pmsHandoffStatus: BmsIntegrationStatus;
  dmsLinkStatus: BmsIntegrationStatus;
  adminBoundary: BmsAdminBoundary;
  nextAction: string;
  updatedAt: string;
}

export interface BmsOpportunityVersionSummary {
  /** Display totals before DC/truncation; ledger totals below remain unchanged. */
  sourceTotals?: Pick<BmsOpportunity, 'revenueTotal' | 'costTotal' | 'marginTotal' | 'marginRate'>;
  id: string;
  groupId: string;
  customerName: string;
  opportunityName: string;
  ownerName: string;
  version: number;
  isLatest: boolean;
  confirmed: boolean;
  contractCreated: boolean;
  contractCode?: string;
  ownerUserId?: string;
  status: BmsOpportunityStatus;
  quoteStatus: BmsQuoteWorkflowStatus;
  paymentTermCode?: string;
  expectedContractDate: string;
  expectedStartDate: string;
  expectedEndDate: string;
  revenueSubtotal: number;
  specialDiscountAmount: number;
  revenueTotal: number;
  costTotal: number;
  marginTotal: number;
  marginRate: number;
  updatedAt: string;
}

export interface BmsOpportunityVersionListResponse {
  opportunityId: string;
  groupId: string;
  versions: BmsOpportunityVersionSummary[];
}

export interface BmsOpportunityHistoryEntry {
  historySeq: string;
  eventType: BmsOpportunityHistoryEventType;
  eventAt: string;
  eventBy?: string;
  activity?: string;
  source?: string;
  status: BmsOpportunityStatus;
  confirmed: boolean;
  contractCreated: boolean;
  contractCode?: string;
  version: number;
  quoteStatus: BmsQuoteWorkflowStatus;
  paymentTermCode?: string;
  revenueSubtotal: number;
  specialDiscountAmount: number;
  revenueTotal: number;
  costTotal: number;
  marginTotal: number;
  marginRate: number;
}

export interface BmsOpportunityHistoryListResponse {
  opportunityId: string;
  groupId: string;
  items: BmsOpportunityHistoryEntry[];
}

export interface BmsOpportunitySummary {
  totalCount: number;
  filteredCount: number;
  qualifiedCount: number;
  proposalCount: number;
  wonCount: number;
  totalRevenue: number;
  totalCost: number;
  totalMargin: number;
  grossMarginRate: number;
  boundaryNotice: string;
  unimplementedIntegrations: string[];
  activeFilters: Required<Pick<BmsOpportunityListQuery, 'search' | 'status' | 'sort'>>
    & Pick<BmsOpportunityListQuery, 'sourceStatus'>;
}

export interface BmsOpportunityListResponse {
  summary: BmsOpportunitySummary;
  items: BmsOpportunity[];
}

export interface BmsOpportunityDeleteResult {
  deletedOpportunityId: string;
  groupId: string;
  deletedVersion: number;
  nextOpportunityId?: string;
}

export interface BmsOpportunityContractConversionRequest {
  contractStartDate?: string;
  contractEndDate?: string;
  wbsCode?: string;
  nextAction?: string;
}

export interface BmsOpportunityContractConversionResponse {
  opportunity: BmsOpportunity;
  contract: BmsContract;
}
