import type {
  BmsOpportunityDiscountType,
  BmsIntegrationStatus,
  BmsQuoteWorkflowStatus,
  BmsOpportunityServiceType,
  BmsOpportunityStatus,
} from './opportunity.js';
import type {
  DmsBmsQuoteLifecycleExecutionResult,
} from '../dms/bms-quote-lifecycle.js';
import type { BmsDmsDocumentTemplateOption } from './document-template.js';

export type BmsQuotePreviewStatus = 'candidate' | 'blocked';
export type BmsQuotePreviewLineSection = 'product' | 'service';
export type BmsQuoteSellerCiStatus = 'not-configured' | 'dms-planned' | 'configured';
export type BmsQuoteSellerCiReferenceStatus =
  | 'not-configured'
  | 'planned'
  | 'verified'
  | 'missing'
  | 'invalid'
  | 'unverified';
export type BmsQuotePreviewSellerInfoStatus = 'not-configured' | 'dms-ci-planned' | 'configured';
export type BmsQuotePreviewOwnerContactStatus =
  | 'opportunity-owner-profile'
  | 'opportunity-owner-profile-missing'
  | 'session-user-profile'
  | 'session-user-profile-missing';
export type BmsQuoteDmsDocumentReadiness = 'ready' | 'blocked';
export type BmsQuoteDmsDocumentType = 'quote';
export type BmsQuoteDmsDocumentVariableSource =
  | 'opportunity'
  | 'quote-workflow'
  | 'seller-profile'
  | 'owner-profile'
  | 'dms-boundary';
export type BmsQuoteDmsDocumentHandoffStatus = 'draft-created' | 'execution-evidence-updated' | 'replaced';
export type BmsQuoteDmsTemplateEvidenceState = 'available' | 'missing' | 'unavailable';
export type BmsQuoteDmsTemplateStatus = 'active' | 'archived';
export type BmsQuoteDmsDocumentLifecycleStepKey =
  | 'markdown-draft'
  | 'template-review'
  | 'word-export'
  | 'pdf-export';
export type BmsQuoteDmsDocumentExecutionStepKey = Exclude<
  BmsQuoteDmsDocumentLifecycleStepKey,
  'markdown-draft'
>;
export type BmsQuoteDmsDocumentLifecycleOwner = 'bms' | 'dms';
export type BmsQuoteDmsDocumentLifecycleStatus = 'ready' | 'pending' | 'blocked' | 'completed';

export interface BmsQuoteSellerProfile {
  id: string;
  profileCode: string;
  companyName: string;
  ceoName?: string;
  businessRegistrationNo?: string;
  address?: string;
  tel?: string;
  fax?: string;
  website?: string;
  email?: string;
  ciStatus: BmsQuoteSellerCiStatus;
  ciStorageRef?: string;
  /** 직인 이미지 DMS 저장소 참조. 견적서 대표이사 옆에 표시한다. */
  sealStorageRef?: string;
  ciReferenceStatus?: BmsQuoteSellerCiReferenceStatus;
  ciReferenceCheckedAt?: string;
  ciReferenceReason?: string;
  memo?: string;
  updatedAt: string;
  lastActivity?: string;
}

export interface BmsQuoteSellerProfileUpsertRequest {
  companyName: string;
  ceoName?: string;
  businessRegistrationNo?: string;
  address?: string;
  tel?: string;
  fax?: string;
  website?: string;
  email?: string;
  ciStatus?: BmsQuoteSellerCiStatus;
  ciStorageRef?: string;
  /** 직인 이미지 DMS 저장소 참조. 견적서 대표이사 옆에 표시한다. */
  sealStorageRef?: string;
  memo?: string;
}

export interface BmsQuoteOwnerContactProfile {
  userId: string;
  displayName: string;
  departmentName?: string;
  phone?: string;
  email?: string;
}

export interface BmsQuoteWorkflowUpdateRequest {
  status: BmsQuoteWorkflowStatus;
  clientContactName?: string;
  quoteMemo?: string;
  issuedAt?: string;
  validUntil?: string;
}

export interface BmsQuotePreviewLine {
  id: string;
  section: BmsQuotePreviewLineSection;
  label: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  department?: string;
  memberName?: string;
  grade?: string;
  serviceType?: BmsOpportunityServiceType;
}

export interface BmsQuotePreviewParty {
  customerName: string;
  clientContactName?: string;
  sellerName: string;
  sellerInfoStatus: BmsQuotePreviewSellerInfoStatus;
  sellerProfile?: BmsQuoteSellerProfile;
  ownerName: string;
  ownerContactStatus: BmsQuotePreviewOwnerContactStatus;
  ownerContact?: BmsQuoteOwnerContactProfile;
}

export interface BmsQuotePreviewSummary {
  productSubtotal: number;
  serviceSubtotal: number;
  revenueSubtotal: number;
  specialDiscountType: BmsOpportunityDiscountType;
  specialDiscountValue: number;
  specialDiscountAmount: number;
  quoteTotal: number;
  vatIncluded: false;
  vatNotice: string;
}

export interface BmsQuotePreviewWorkflow {
  sourceOpportunityId: string;
  sourceOpportunityVersion: number;
  sourceOpportunityStatus: BmsOpportunityStatus;
  confirmed: boolean;
  previewStatus: BmsQuotePreviewStatus;
  workflowStatus: BmsQuoteWorkflowStatus;
  quoteNumber: string;
  issuedAt: string;
  validUntil: string;
  validityDays: number;
  paymentTermCode?: string;
  paymentTermLabel: string;
  quoteMemo?: string;
  readOnly: true;
  unavailableActions: string[];
  boundaryNotice: string;
}

export interface BmsQuoteDmsDocumentVariable {
  key: string;
  label: string;
  value: string;
  required: boolean;
  source: BmsQuoteDmsDocumentVariableSource;
}

export interface BmsQuoteDmsDocumentHandoffSummary {
  id: string;
  status: BmsQuoteDmsDocumentHandoffStatus;
  documentTitle: string;
  templateKey: string;
  draftPath: string;
  savedAt: string;
  savedBy?: string;
  memo?: string;
}

export interface BmsQuoteDmsTemplateEvidence {
  state: BmsQuoteDmsTemplateEvidenceState;
  templateKey: string;
  templateName?: string;
  sourcePath?: string;
  status?: BmsQuoteDmsTemplateStatus;
  updatedAt?: string;
  reason?: string;
}

export interface BmsQuoteDmsDocumentLifecycleStep {
  key: BmsQuoteDmsDocumentLifecycleStepKey;
  label: string;
  owner: BmsQuoteDmsDocumentLifecycleOwner;
  status: BmsQuoteDmsDocumentLifecycleStatus;
  evidenceLabel: string;
  evidencePath?: string;
  note: string;
  blockingReasons?: string[];
}

export interface BmsQuoteDmsDocumentPreview {
  opportunityId: string;
  opportunityCode: string;
  quoteNumber: string;
  customerName: string;
  opportunityName: string;
  ownerName: string;
  documentType: BmsQuoteDmsDocumentType;
  documentTitle: string;
  templateKey: string;
  templateEvidence: BmsQuoteDmsTemplateEvidence;
  templateOptions: BmsDmsDocumentTemplateOption[];
  folderHint: string;
  fileNameHint: string;
  draftPathHint: string;
  savedDraftPath?: string;
  readOnly: true;
  readiness: BmsQuoteDmsDocumentReadiness;
  blockedReasons: string[];
  dmsLinkStatus: BmsIntegrationStatus;
  sellerName: string;
  sellerInfoStatus: BmsQuotePreviewSellerInfoStatus;
  sellerProfile?: BmsQuoteSellerProfile;
  variables: BmsQuoteDmsDocumentVariable[];
  lifecycle: BmsQuoteDmsDocumentLifecycleStep[];
  latestHandoff: BmsQuoteDmsDocumentHandoffSummary | null;
  boundaryNotice: string;
  unavailableActions: string[];
  nextAction: string;
}

export interface BmsQuoteDmsDocumentHandoff extends BmsQuoteDmsDocumentHandoffSummary {
  opportunityId: string;
  opportunityCode: string;
  quoteNumber: string;
  documentType: BmsQuoteDmsDocumentType;
  folderHint: string;
  fileNameHint: string;
  documentSnapshot: Omit<BmsQuoteDmsDocumentPreview, 'latestHandoff'>;
  variablesSnapshot: BmsQuoteDmsDocumentVariable[];
  lifecycleSnapshot: BmsQuoteDmsDocumentLifecycleStep[];
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsQuoteDmsDocumentDraftRequest {
  templateKey?: string;
  memo?: string;
}

export interface BmsQuoteDmsDocumentDraft {
  opportunityId: string;
  opportunityCode: string;
  quoteNumber: string;
  documentTitle: string;
  templateKey: string;
  savedPath: string;
  dmsLinkStatus: BmsIntegrationStatus;
  savedAt: string;
  boundaryNotice: string;
  nextAction: string;
  handoff: BmsQuoteDmsDocumentHandoff;
  preview: BmsQuoteDmsDocumentPreview;
}

export interface BmsQuoteDmsDocumentExecutionEvidenceStep {
  key: BmsQuoteDmsDocumentExecutionStepKey;
  evidencePath: string;
  evidenceLabel?: string;
  note?: string;
}

export interface BmsQuoteDmsDocumentExecutionEvidenceRequest {
  steps: BmsQuoteDmsDocumentExecutionEvidenceStep[];
  memo?: string;
}

export interface BmsQuoteDmsDocumentLifecycleExecutionRequest {
  memo?: string;
}

export interface BmsQuoteDmsDocumentExecutionEvidenceResult {
  opportunityId: string;
  opportunityCode: string;
  quoteNumber: string;
  templateKey: string;
  appliedStepKeys: BmsQuoteDmsDocumentExecutionStepKey[];
  recordedAt: string;
  handoff: BmsQuoteDmsDocumentHandoff;
  preview: BmsQuoteDmsDocumentPreview;
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsQuoteDmsDocumentLifecycleExecutionResult extends BmsQuoteDmsDocumentExecutionEvidenceResult {
  dmsExecution: DmsBmsQuoteLifecycleExecutionResult;
}

export interface BmsOpportunityQuotePreview {
  workflow: BmsQuotePreviewWorkflow;
  party: BmsQuotePreviewParty;
  productLines: BmsQuotePreviewLine[];
  serviceLines: BmsQuotePreviewLine[];
  summary: BmsQuotePreviewSummary;
  dmsDocument: BmsQuoteDmsDocumentPreview;
  notes: string[];
}
