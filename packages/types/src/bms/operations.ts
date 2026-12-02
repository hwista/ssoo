import type {
  BmsQuotePreviewSellerInfoStatus,
  BmsQuoteSellerProfile,
} from './quote.js';
import type { LaunchReadinessSnapshot } from '../common/launch-readiness.js';

export type BmsLaunchReadinessStatus = 'ready' | 'degraded' | 'blocked' | 'not-required';
export type BmsAccountingProviderMode = 'disabled' | 'external-api';

export interface BmsSettingsSource {
  kind: 'database';
  configCode: string;
  lastActivity?: string;
  transactionId?: string;
}

export interface BmsSettings {
  id: string;
  configCode: string;
  revision: number;
  quoteTemplateKey: string;
  contractTemplateKey: string;
  dmsHandoffEnabled: boolean;
  pmsHandoffEnabled: boolean;
  accountingHandoffEnabled: boolean;
  accountingProviderMode: BmsAccountingProviderMode;
  stalledAfterMinutes: number;
  attemptRetentionDays: number;
  memo?: string;
  updatedAt: string;
  updatedBy?: string;
  source: BmsSettingsSource;
}

export interface BmsSettingsUpdateRequest {
  expectedRevision: number;
  quoteTemplateKey: string;
  contractTemplateKey: string;
  dmsHandoffEnabled: boolean;
  pmsHandoffEnabled: boolean;
  accountingHandoffEnabled: boolean;
  accountingProviderMode: BmsAccountingProviderMode;
  stalledAfterMinutes: number;
  attemptRetentionDays: number;
  memo?: string;
}

export interface BmsSettingsHistoryItem extends BmsSettings {
  historySequence: string;
  eventType: 'C' | 'U' | 'D';
  eventAt: string;
  eventBy?: string;
}

export type BmsReadinessCheckKey =
  | 'database'
  | 'settings-persistence'
  | 'access-policy'
  | 'required-codes'
  | 'business-year'
  | 'seller-profile'
  | 'dms-quote-template'
  | 'dms-contract-template'
  | 'pms-handoff'
  | 'accounting-handoff';

export interface BmsReadinessCheck {
  key: BmsReadinessCheckKey;
  label: string;
  status: BmsLaunchReadinessStatus;
  reason: string;
  owner: BmsOperationsPreviewOwner;
  targetSurface?: string;
  checkedAt: string;
}

export interface BmsReadiness {
  status: Exclude<BmsLaunchReadinessStatus, 'not-required'>;
  checkedAt: string;
  blockerCount: number;
  degradedCount: number;
  checks: BmsReadinessCheck[];
}

export interface BmsLaunchReadinessSnapshot extends LaunchReadinessSnapshot {
  owner: 'bms';
  source: 'bms.operations.live-probe';
}

export type BmsDataQualityCheckKey =
  | 'opportunity-latest-version'
  | 'confirmed-contract-wbs'
  | 'contract-billing-total'
  | 'quote-dms-active-handoff'
  | 'contract-dms-active-handoff';

export interface BmsDataQualityCheck {
  key: BmsDataQualityCheckKey;
  label: string;
  status: 'ready' | 'degraded' | 'blocked';
  violationCount: number;
  findingCount: number;
  acceptedExceptionCount: number;
  entityIds: string[];
  reason: string;
  targetSurface: string;
}

export interface BmsDataQualityReport {
  status: 'ready' | 'degraded' | 'blocked';
  checkedAt: string;
  violationCount: number;
  findingCount: number;
  acceptedExceptionCount: number;
  checks: BmsDataQualityCheck[];
}

export type BmsOperationAttemptTarget = 'dms' | 'pms' | 'accounting';
export type BmsOperationAttemptAction =
  | 'quote-dms-lifecycle'
  | 'opportunity-contract-document-lifecycle'
  | 'contract-dms-lifecycle'
  | 'pms-contract-handoff'
  | 'accounting-payment-execution';
export type BmsOperationAttemptStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled';
export type BmsOperationRecoveryStatus = 'not-needed' | 'unresolved' | 'recovering' | 'recovered';

export interface BmsOperationAttempt {
  id: string;
  target: BmsOperationAttemptTarget;
  action: BmsOperationAttemptAction;
  sourceEntityType: string;
  sourceEntityId: string;
  status: BmsOperationAttemptStatus;
  rootAttemptId?: string;
  retryOfAttemptId?: string;
  attemptNumber: number;
  correlationId: string;
  ownerHref: string;
  sourceHref: string;
  retryable: boolean;
  recoveryStatus: BmsOperationRecoveryStatus;
  recoverySummary: string;
  idempotencyKey: string;
  payloadFingerprint: string;
  errorCode?: string;
  errorMessage?: string;
  evidence?: Record<string, unknown>;
  requestedBy?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface BmsOperationAttemptListQuery {
  target?: BmsOperationAttemptTarget;
  status?: BmsOperationAttemptStatus;
  sourceEntityId?: string;
  limit?: number;
}

export interface BmsOperationAttemptListResponse {
  items: BmsOperationAttempt[];
  totalCount: number;
  failedCount: number;
  unresolvedFailedCount: number;
  recoveringFailedCount: number;
  recoveredFailedCount: number;
  runningCount: number;
  stalledCount: number;
  stalledAfterMinutes: number;
}

export type BmsOperationsPreviewReadiness = 'ready' | 'partial' | 'planned' | 'external';
export type BmsOperationsPreviewOwner = 'bms' | 'shared-admin' | 'shared-auth' | 'dms' | 'pms';
export type BmsOperationsCodeGroupKey =
  | 'business-type'
  | 'industry-line'
  | 'payment-term'
  | 'region'
  | 'opportunity-status'
  | 'contract-status';

export interface BmsOperationsPreviewQuery {
  year?: number;
}

export interface BmsOperationsCodeOption {
  code: string;
  label: string;
  usageCount: number;
  source: 'ledger' | 'fixed';
}

export interface BmsOperationsCodeGroup {
  key: BmsOperationsCodeGroupKey;
  label: string;
  owner: BmsOperationsPreviewOwner;
  readiness: BmsOperationsPreviewReadiness;
  options: BmsOperationsCodeOption[];
  boundaryNote: string;
  unavailableActions: string[];
}

export interface BmsOperationsBusinessYear {
  year: number;
  opportunityCount: number;
  contractCount: number;
  billingPlanCount: number;
  selected: boolean;
  owner: BmsOperationsPreviewOwner;
  readiness: BmsOperationsPreviewReadiness;
}

export interface BmsOperationsAdminBoundaryItem {
  key: string;
  label: string;
  owner: BmsOperationsPreviewOwner;
  readiness: BmsOperationsPreviewReadiness;
  bmsActionAvailable: boolean;
  targetSurface: string;
  boundaryNote: string;
}

export interface BmsOperationsSellerProfileStatus {
  profile: BmsQuoteSellerProfile;
  sellerInfoStatus: BmsQuotePreviewSellerInfoStatus;
  readiness: BmsOperationsPreviewReadiness;
  missingFields: string[];
  owner: BmsOperationsPreviewOwner;
  boundaryNote: string;
}

export interface BmsOperationsPreviewSummary {
  selectedYear: number;
  codeGroupCount: number;
  codeOptionCount: number;
  businessYearCount: number;
  adminBoundaryCount: number;
  bmsOwnedCount: number;
  sharedOwnedCount: number;
  dmsOwnedCount: number;
  boundaryNotice: string;
  unavailableActions: string[];
}

export interface BmsOperationsPreviewResponse {
  generatedAt: string;
  summary: BmsOperationsPreviewSummary;
  sellerProfile: BmsOperationsSellerProfileStatus;
  codeGroups: BmsOperationsCodeGroup[];
  businessYears: BmsOperationsBusinessYear[];
  adminBoundaries: BmsOperationsAdminBoundaryItem[];
}
