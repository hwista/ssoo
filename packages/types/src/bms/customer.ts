export type BmsCustomerType = 'prospect' | 'active' | 'partner' | 'inactive';
export type BmsCustomerActivityType =
  | 'call'
  | 'meeting'
  | 'email'
  | 'proposal'
  | 'contract'
  | 'support'
  | 'opportunity-next-action';
export type BmsCustomerActivityStatus = 'planned' | 'done' | 'cancelled';
export type BmsCustomerRegion = 'domestic' | 'overseas';
export type BmsCustomerSort = 'updated-desc' | 'activity-desc' | 'name-asc';

export interface BmsCustomerActivity {
  id: string;
  code: string;
  customerId: string;
  sourceOpportunityId?: string;
  sourceOpportunityCode?: string;
  type: BmsCustomerActivityType;
  status: BmsCustomerActivityStatus;
  subject: string;
  occurredAt: string;
  dueAt?: string;
  ownerName: string;
  ownerUserId?: string;
  summary: string;
  nextAction?: string;
  updatedAt: string;
}

export interface BmsCustomer {
  /** Owning business organization; absent only for preserved legacy records. */
  ownerOrganizationId?: string;
  id: string;
  code: string;
  customerName: string;
  type: BmsCustomerType;
  industryLine: string;
  region: BmsCustomerRegion;
  ownerName: string;
  ownerUserId?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  sourceOpportunityId?: string;
  latestOpportunityCode?: string;
  latestActivityAt?: string;
  lastInteractionSummary?: string;
  nextAction: string;
  adminBoundary: 'shared-admin';
  activityCount: number;
  recentActivities: BmsCustomerActivity[];
  updatedAt: string;
}

export interface BmsCustomerListQuery {
  search?: string;
  type?: BmsCustomerType | 'all' | 'current';
  sort?: BmsCustomerSort;
  limit?: number;
}

export interface BmsCustomerListSummary {
  totalCount: number;
  filteredCount: number;
  prospectCount: number;
  activeCount: number;
  partnerCount: number;
  inactiveCount: number;
  activityBackfillCount: number;
  activeFilters: Required<Pick<BmsCustomerListQuery, 'search' | 'type' | 'sort'>>;
}

export interface BmsCustomerListResponse {
  summary: BmsCustomerListSummary;
  items: BmsCustomer[];
}

export interface BmsCustomerUpsertRequest {
  /** Owning business organization; absent only for preserved legacy records. */
  ownerOrganizationId?: string;
  customerName: string;
  type?: BmsCustomerType;
  industryLine: string;
  region: BmsCustomerRegion;
  ownerName: string;
  ownerUserId?: string;
  contactName?: string;
  contactEmail?: string;
  contactPhone?: string;
  sourceOpportunityId?: string;
  latestOpportunityCode?: string;
  lastInteractionSummary?: string;
  nextAction: string;
}

export interface BmsCustomerActivityListQuery {
  type?: BmsCustomerActivityType | 'all';
  limit?: number;
}

export interface BmsCustomerActivityCreateRequest {
  sourceOpportunityId?: string;
  sourceOpportunityCode?: string;
  type: BmsCustomerActivityType;
  status?: BmsCustomerActivityStatus;
  subject: string;
  occurredAt?: string;
  dueAt?: string;
  ownerName: string;
  ownerUserId?: string;
  summary: string;
  nextAction?: string;
}

export interface BmsCustomerActivityListResponse {
  customerId: string;
  customerCode: string;
  items: BmsCustomerActivity[];
}

export interface BmsCustomerAiIndexBackfillRequest {
  customerIds?: string[];
  activityIds?: string[];
  limit?: number;
  includeInactive?: boolean;
  reasonCode?: string;
}

export type BmsCustomerAiIndexBackfillEntityType = 'customer' | 'activity';

export interface BmsCustomerAiIndexBackfillItem {
  entityType: BmsCustomerAiIndexBackfillEntityType;
  entityId: string;
  customerId?: string;
  activityId?: string;
  status: 'queued' | 'failed' | 'skipped';
  errorMessage?: string;
}

export interface BmsCustomerAiIndexBackfillResponse {
  sourceApp: 'bms';
  entityTypes: BmsCustomerAiIndexBackfillEntityType[];
  jobType: 'backfill';
  requestedCustomerCount: number;
  requestedActivityCount: number;
  selectedCustomerCount: number;
  selectedActivityCount: number;
  queuedCount: number;
  failedCount: number;
  skippedCount: number;
  limit: number;
  includeInactive: boolean;
  reasonCode: string;
  items: BmsCustomerAiIndexBackfillItem[];
}
