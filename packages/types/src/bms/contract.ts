import type {
  DmsBmsContractLifecycleGovernance,
} from '../dms/bms-contract-lifecycle.js';
import type { BmsDmsDocumentTemplateOption } from './document-template.js';
import type {
  BmsAdminBoundary,
  BmsIntegrationStatus,
  BmsOpportunityDiscountType,
  BmsOpportunityLineCategory,
  BmsOpportunityServiceType,
} from './opportunity.js';
import type {
  BmsQuotePreviewSellerInfoStatus,
  BmsQuoteSellerCiReferenceStatus,
  BmsQuoteSellerProfile,
} from './quote.js';

export type BmsContractStatus = 'review' | 'active' | 'completed' | 'terminated';
export type BmsContractSort = 'updated-desc' | 'revenue-desc' | 'margin-desc' | 'start-asc' | 'created-desc' | 'customer-asc';
export type BmsBillingSplitTarget = 'revenue' | 'external-cost' | 'both';
export type BmsContractPerformanceRegion = 'all' | 'domestic' | 'overseas' | 'unspecified';

export interface BmsContractListQuery {
  view?: 'source-list';
  search?: string;
  status?: BmsContractStatus | 'all';
  sort?: BmsContractSort;
}

export interface BmsContractPerformanceQuery {
  mode?: 'operations' | 'source-compatible';
  year?: number;
  businessType?: string;
  industryLine?: string;
  region?: BmsContractPerformanceRegion;
  search?: string;
}

export interface BmsContractLine {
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

export interface BmsContractBillingPlanLine {
  id: string;
  billingYm: string;
  revenueAmount: number;
  externalCostAmount: number;
}

export interface BmsContractBillingActualLine {
  id: string;
  billingYm: string;
  revenueAmount: number;
  externalCostAmount: number;
}

export interface BmsContractUpsertLine {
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

export interface BmsContractBillingPlanUpsertLine {
  billingYm: string;
  revenueAmount?: number;
  externalCostAmount?: number;
}

export interface BmsContractBillingActualUpsertLine {
  billingYm: string;
  revenueAmount?: number;
  externalCostAmount?: number;
}

export interface BmsContractUpsertRequest {
  /** Owning business organization; absent only for preserved legacy records. */
  ownerOrganizationId?: string;
  /** Execution team on creation without a source opportunity (a contract from an opportunity follows its opportunity). */
  executionOrgId?: string;
  sourceOpportunityId?: string;
  sourceOpportunityCode?: string;
  customerName: string;
  contractName: string;
  ownerName: string;
  clientContactName?: string;
  ownerUserId?: string;
  businessType: string;
  industryLine: string;
  region: 'domestic' | 'overseas' | 'unspecified';
  status?: BmsContractStatus;
  /** 계약일자(YYYY-MM-DD). 내부인력 단가 적용 연도 기준이며 등록·수정 API에서 필수. 영업기회 계약 전환 시에는 비어 있다. */
  contractDate?: string;
  contractStartDate: string;
  contractEndDate: string;
  wbsCode?: string;
  paymentTermCode?: string;
  specialDiscountType?: BmsOpportunityDiscountType;
  specialDiscountValue?: number;
  revenueLines: BmsContractUpsertLine[];
  costLines: BmsContractUpsertLine[];
  billingPlan?: BmsContractBillingPlanUpsertLine[];
  nextAction?: string;
}

export interface BmsContractBillingActualUpsertRequest {
  lines: BmsContractBillingActualUpsertLine[];
}

export interface BmsContract {
  /** Owning business organization; absent only for preserved legacy records. */
  ownerOrganizationId?: string;
  id: string;
  code: string;
  sourceOpportunityId?: string;
  sourceOpportunityCode?: string;
  customerName: string;
  contractName: string;
  ownerName: string;
  clientContactName?: string;
  ownerUserId?: string;
  businessType: string;
  industryLine: string;
  region: 'domestic' | 'overseas' | 'unspecified';
  status: BmsContractStatus;
  confirmed: boolean;
  contractDate: string;
  contractStartDate: string;
  contractEndDate: string;
  wbsCode?: string;
  paymentTermCode?: string;
  revenueSubtotal: number;
  specialDiscountType: BmsOpportunityDiscountType;
  specialDiscountValue: number;
  specialDiscountAmount: number;
  revenueTotal: number;
  costTotal: number;
  externalCostTotal: number;
  marginTotal: number;
  marginRate: number;
  revenueLines: BmsContractLine[];
  costLines: BmsContractLine[];
  billingPlan: BmsContractBillingPlanLine[];
  pmsHandoffStatus: BmsIntegrationStatus;
  dmsLinkStatus: BmsIntegrationStatus;
  adminBoundary: BmsAdminBoundary;
  nextAction: string;
  createdAt?: string;
  updatedAt: string;
}

export type BmsContractPmsHandoffReadiness = 'ready' | 'blocked';

export interface BmsContractPmsHandoffFinancialSnapshot {
  revenueTotal: number;
  costTotal: number;
  externalCostTotal: number;
  marginTotal: number;
  marginRate: number;
  billingPlanCount: number;
  billingRevenueTotal: number;
  billingExternalCostTotal: number;
}

export interface BmsContractPmsHandoffPreview {
  ownerOrganizationId?: string;
  contractId: string;
  contractCode: string;
  sourceOpportunityId?: string;
  sourceOpportunityCode?: string;
  customerName: string;
  contractName: string;
  ownerName: string;
  clientContactName?: string;
  ownerUserId?: string;
  businessType: string;
  industryLine: string;
  region: 'domestic' | 'overseas' | 'unspecified';
  contractStartDate: string;
  contractEndDate: string;
  wbsCode?: string;
  confirmed: boolean;
  readiness: BmsContractPmsHandoffReadiness;
  blockedReasons: string[];
  handoffStatus: BmsIntegrationStatus;
  financials: BmsContractPmsHandoffFinancialSnapshot;
  revenueLines: BmsContractLine[];
  costLines: BmsContractLine[];
  billingPlan: BmsContractBillingPlanLine[];
  boundaryNotice: string;
  nextAction: string;
}

export type BmsContractDmsDocumentReadiness = 'ready' | 'blocked';
export type BmsContractDmsDocumentType = 'contract';
export type BmsContractDmsDocumentVariableSource =
  | 'contract'
  | 'billing-plan'
  | 'seller-profile'
  | 'dms-boundary';
export type BmsContractDmsDocumentAttachmentStatus = 'ready' | 'planned' | 'blocked';
export type BmsContractDmsDocumentHandoffStatus = 'draft-created' | 'execution-evidence-updated' | 'replaced';
export type BmsContractDmsDocumentLifecycleStepKey =
  | 'markdown-draft'
  | 'template-review'
  | 'attachment-confirmation'
  | 'word-export'
  | 'pdf-export'
  | 'approval';
export type BmsContractDmsDocumentExecutionStepKey = Exclude<
  BmsContractDmsDocumentLifecycleStepKey,
  'markdown-draft'
>;
export type BmsContractDmsDocumentLifecycleOwner = 'bms' | 'dms';
export type BmsContractDmsDocumentLifecycleStatus = 'ready' | 'pending' | 'blocked' | 'completed';

export interface BmsContractDmsDocumentVariable {
  key: string;
  label: string;
  value: string;
  required: boolean;
  source: BmsContractDmsDocumentVariableSource;
}

export interface BmsContractDmsDocumentAttachment {
  key: string;
  label: string;
  status: BmsContractDmsDocumentAttachmentStatus;
  evidenceLabel?: string;
  evidencePath?: string;
  referenceStatus?: BmsQuoteSellerCiReferenceStatus;
  referenceCheckedAt?: string;
  referenceReason?: string;
  note: string;
}

export interface BmsContractDmsDocumentLifecycleStep {
  key: BmsContractDmsDocumentLifecycleStepKey;
  label: string;
  owner: BmsContractDmsDocumentLifecycleOwner;
  status: BmsContractDmsDocumentLifecycleStatus;
  evidenceLabel: string;
  evidencePath?: string;
  note: string;
  blockingReasons?: string[];
}

export interface BmsContractDmsDocumentHandoffSummary {
  id: string;
  status: BmsContractDmsDocumentHandoffStatus;
  documentTitle: string;
  templateKey: string;
  draftPath: string;
  savedAt: string;
  savedBy?: string;
  memo?: string;
}

export interface BmsContractDmsDocumentPreview {
  contractId: string;
  contractCode: string;
  sourceOpportunityId?: string;
  sourceOpportunityCode?: string;
  customerName: string;
  contractName: string;
  ownerName: string;
  clientContactName?: string;
  ownerUserId?: string;
  contractStartDate: string;
  contractEndDate: string;
  wbsCode?: string;
  paymentTermCode?: string;
  revenueTotal: number;
  externalCostTotal: number;
  marginTotal: number;
  documentType: BmsContractDmsDocumentType;
  documentTitle: string;
  templateKey: string;
  templateOptions: BmsDmsDocumentTemplateOption[];
  folderHint: string;
  fileNameHint: string;
  draftPathHint: string;
  savedDraftPath?: string;
  readOnly: true;
  confirmed: boolean;
  readiness: BmsContractDmsDocumentReadiness;
  blockedReasons: string[];
  dmsLinkStatus: BmsIntegrationStatus;
  sellerName: string;
  sellerInfoStatus: BmsQuotePreviewSellerInfoStatus;
  sellerProfile?: BmsQuoteSellerProfile;
  variables: BmsContractDmsDocumentVariable[];
  attachments: BmsContractDmsDocumentAttachment[];
  lifecycle: BmsContractDmsDocumentLifecycleStep[];
  latestHandoff: BmsContractDmsDocumentHandoffSummary | null;
  boundaryNotice: string;
  unavailableActions: string[];
  nextAction: string;
}

export interface BmsContractDmsDocumentHandoff extends BmsContractDmsDocumentHandoffSummary {
  contractId: string;
  contractCode: string;
  documentType: BmsContractDmsDocumentType;
  folderHint: string;
  fileNameHint: string;
  documentSnapshot: Omit<BmsContractDmsDocumentPreview, 'latestHandoff'>;
  variablesSnapshot: BmsContractDmsDocumentVariable[];
  attachmentsSnapshot: BmsContractDmsDocumentAttachment[];
  lifecycleSnapshot: BmsContractDmsDocumentLifecycleStep[];
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsContractDmsDocumentDraftRequest {
  templateKey?: string;
  memo?: string;
}

export interface BmsContractDmsDocumentDraft {
  contractId: string;
  contractCode: string;
  documentTitle: string;
  templateKey: string;
  savedPath: string;
  dmsLinkStatus: BmsIntegrationStatus;
  savedAt: string;
  boundaryNotice: string;
  nextAction: string;
  handoff: BmsContractDmsDocumentHandoff;
  preview: BmsContractDmsDocumentPreview;
}

export interface BmsContractDmsDocumentExecutionEvidenceStep {
  key: BmsContractDmsDocumentExecutionStepKey;
  evidencePath: string;
  evidenceLabel?: string;
  note?: string;
}

export interface BmsContractDmsDocumentExecutionEvidenceRequest {
  steps: BmsContractDmsDocumentExecutionEvidenceStep[];
  memo?: string;
}

export interface BmsContractDmsDocumentLifecycleExecutionRequest {
  memo?: string;
}

export interface BmsContractDmsDocumentExecutionEvidenceResult {
  contractId: string;
  contractCode: string;
  templateKey: string;
  appliedStepKeys: BmsContractDmsDocumentExecutionStepKey[];
  recordedAt: string;
  handoff: BmsContractDmsDocumentHandoff;
  preview: BmsContractDmsDocumentPreview;
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsContractDmsDocumentLifecycleExecutionArtifact {
  kind: string;
  label: string;
  path: string;
  storageUri?: string;
  checksum?: string;
  size?: number;
}

export interface BmsContractDmsDocumentLifecycleExecutionResult extends BmsContractDmsDocumentExecutionEvidenceResult {
  dmsExecution: {
    executedAt: string;
    governance: DmsBmsContractLifecycleGovernance;
    artifacts: BmsContractDmsDocumentLifecycleExecutionArtifact[];
    evidenceSteps: BmsContractDmsDocumentExecutionEvidenceStep[];
    boundaryNotice: string;
    nextAction: string;
  };
}

export interface BmsContractSummary {
  totalCount: number;
  filteredCount: number;
  reviewCount: number;
  activeCount: number;
  completedCount: number;
  totalRevenue: number;
  totalCost: number;
  totalExternalCost: number;
  totalMargin: number;
  grossMarginRate: number;
  boundaryNotice: string;
  unimplementedIntegrations: string[];
  activeFilters: Required<Omit<BmsContractListQuery, 'view'>> & Pick<BmsContractListQuery, 'view'>;
}

export interface BmsContractListResponse {
  summary: BmsContractSummary;
  items: BmsContract[];
}

export interface BmsBillingSplitPreviewRequest {
  startDate: string;
  endDate: string;
  totalRevenue: number;
  totalExternalCost: number;
  target?: BmsBillingSplitTarget;
  periodMonths?: number;
  truncUnit?: number;
  includeLastMonth?: boolean;
}

export interface BmsBillingSplitPreviewLine {
  billingYm: string;
  revenueAmount: number;
  externalCostAmount: number;
  isRemainderRow: boolean;
}

export interface BmsBillingSplitPreviewResponse {
  target: BmsBillingSplitTarget;
  periodMonths: number;
  truncUnit: number;
  includeLastMonth: boolean;
  lines: BmsBillingSplitPreviewLine[];
  summary: {
    totalRevenue: number;
    splitRevenueTotal: number;
    revenueDelta: number;
    totalExternalCost: number;
    splitExternalCostTotal: number;
    externalCostDelta: number;
    boundaryNotice: string;
  };
}

export interface BmsContractBillingActualSummary {
  planRevenueTotal: number;
  planExternalCostTotal: number;
  actualRevenueTotal: number;
  actualExternalCostTotal: number;
  revenueDelta: number;
  externalCostDelta: number;
  revenueAchievementRate: number;
  externalCostAchievementRate: number;
  boundaryNotice: string;
}

export interface BmsContractBillingActualResponse {
  contractId: string;
  contractCode: string;
  confirmed: boolean;
  planLines: BmsContractBillingPlanLine[];
  actualLines: BmsContractBillingActualLine[];
  summary: BmsContractBillingActualSummary;
}

export interface BmsContractPerformanceMonth {
  month: number;
  planRevenueAmount: number;
  planExternalCostAmount: number;
  planMarginAmount: number;
  actualRevenueAmount: number;
  actualExternalCostAmount: number;
  actualMarginAmount: number;
  revenueDelta: number;
  externalCostDelta: number;
  marginDelta: number;
}

export interface BmsContractPerformanceRow {
  /** Selected year contains a billing-plan row, including zero amounts. */
  hasBillingPlanInYear?: boolean;
  contractId: string;
  contractCode: string;
  customerName: string;
  contractName: string;
  ownerName: string;
  businessType: string;
  industryLine: string;
  region: 'domestic' | 'overseas' | 'unspecified';
  wbsCode?: string;
  contractStartDate: string;
  contractEndDate: string;
  months: BmsContractPerformanceMonth[];
  total: BmsContractPerformanceMonth;
}

export interface BmsContractPerformanceSummary {
  year: number;
  contractCount: number;
  planRevenueTotal: number;
  planExternalCostTotal: number;
  planMarginTotal: number;
  actualRevenueTotal: number;
  actualExternalCostTotal: number;
  actualMarginTotal: number;
  revenueDelta: number;
  externalCostDelta: number;
  marginDelta: number;
  revenueAchievementRate: number;
  externalCostAchievementRate: number;
  activeFilters: Required<Omit<BmsContractPerformanceQuery, 'mode'>> & Pick<BmsContractPerformanceQuery, 'mode'>;
  businessTypeOptions: string[];
  industryLineOptions: string[];
  boundaryNotice: string;
}

export interface BmsContractPerformanceResponse {
  summary: BmsContractPerformanceSummary;
  items: BmsContractPerformanceRow[];
}
