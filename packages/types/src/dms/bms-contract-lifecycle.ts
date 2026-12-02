export type DmsBmsContractLifecycleStepKey =
  | 'template-review'
  | 'attachment-confirmation'
  | 'word-export'
  | 'pdf-export'
  | 'approval';

export type DmsBmsContractLifecycleOwner = 'bms' | 'dms';
export type DmsBmsContractLifecycleStatus = 'ready' | 'pending' | 'blocked' | 'completed';
export type DmsBmsContractArtifactKind =
  | 'export-policy-record'
  | 'template-version-snapshot'
  | 'template-change-review-record'
  | 'template-change-request-ledger'
  | 'template-review-record'
  | 'attachment-confirmation-record'
  | 'attachment-finalization-ledger'
  | 'word-export'
  | 'pdf-export'
  | 'approval-route-record'
  | 'approval-workflow-record'
  | 'approval-route-ledger'
  | 'approval-record';
export type DmsBmsContractLifecycleApprovalStatus = 'approved';
export type DmsBmsContractLifecycleTemplateChangeStatus = 'not-required' | 'approved';
export type DmsBmsContractLifecycleTemplateChangeRequestStatus = 'closed-without-change' | 'approved';
export type DmsBmsContractLifecycleDirectorySyncStatus = 'synced' | 'partial' | 'unavailable';
export type DmsBmsContractLifecycleApprovalRouteLedgerSyncStatus =
  | 'synced'
  | 'synced-with-directory-gaps'
  | 'synced-with-directory-unavailable';
export type DmsBmsContractLifecycleAttachmentFinalizationStatus = 'finalized' | 'deferred';

export interface DmsBmsContractLifecycleVariable {
  key: string;
  label: string;
  value: string;
  required: boolean;
  source: string;
}

export interface DmsBmsContractLifecycleAttachment {
  key: string;
  label: string;
  status: string;
  evidenceLabel?: string;
  evidencePath?: string;
  note: string;
}

export interface DmsBmsContractLifecycleAttachmentFinalizationItem {
  key: string;
  label: string;
  sourceStatus: string;
  finalizationStatus: DmsBmsContractLifecycleAttachmentFinalizationStatus;
  finalized: boolean;
  evidenceLabel?: string;
  evidencePath?: string;
  note: string;
  finalizedAt?: string;
}

export interface DmsBmsContractLifecycleStep {
  key: 'markdown-draft' | DmsBmsContractLifecycleStepKey;
  label: string;
  owner: DmsBmsContractLifecycleOwner;
  status: DmsBmsContractLifecycleStatus;
  evidenceLabel: string;
  evidencePath?: string;
  note: string;
  blockingReasons?: string[];
}

export interface DmsBmsContractLifecycleExecutionRequest {
  contractId: string;
  contractCode: string;
  documentTitle: string;
  templateKey: string;
  draftPath: string;
  variables: DmsBmsContractLifecycleVariable[];
  attachments: DmsBmsContractLifecycleAttachment[];
  lifecycle: DmsBmsContractLifecycleStep[];
  memo?: string;
}

export interface DmsBmsContractLifecycleTemplateVersion {
  templateKey: string;
  templateName: string;
  status: string;
  sourcePath?: string;
  versionId: string;
  capturedAt: string;
}

export interface DmsBmsContractLifecycleApprovalActor {
  sequence: number;
  role: string;
  loginId: string;
  displayName: string;
  status: DmsBmsContractLifecycleApprovalStatus;
  approvedAt: string;
  evidenceLabel: string;
  note: string;
}

export interface DmsBmsContractLifecycleApprovalRoute {
  routeKey: string;
  routeName: string;
  policyVersion: string;
  organizationScope: string;
  requiredRoles: string[];
  externalDirectorySynced: boolean;
  directorySyncStatus: DmsBmsContractLifecycleDirectorySyncStatus;
  directorySource: string;
  directorySyncedAt?: string;
  resolvedActors: DmsBmsContractLifecycleApprovalRouteActor[];
  resolvedAt: string;
}

export interface DmsBmsContractApprovalRoutePolicy {
  routeKey: string;
  routeName: string;
  policyVersion: string;
  organizationScope: string;
  requiredRoles: string[];
}

export interface DmsBmsContractExportPolicy {
  policyKey: string;
  policyVersion: string;
  organizationScope: string;
  markdownRecordRootPath: string;
  storageArtifactRootPath: string;
}

export const DEFAULT_DMS_BMS_CONTRACT_APPROVAL_ROUTE_POLICY = {
  routeKey: 'dms-bms-contract-standard',
  routeName: 'DMS BMS contract standard approval route',
  policyVersion: 'dms-bms-contract-standard@2026-07-09',
  organizationScope: 'global',
  requiredRoles: ['template-owner', 'contract-approver'],
} satisfies DmsBmsContractApprovalRoutePolicy;

export const DEFAULT_DMS_BMS_CONTRACT_EXPORT_POLICY = {
  policyKey: 'dms-bms-contract-export-standard',
  policyVersion: 'dms-bms-contract-export-standard@2026-07-10',
  organizationScope: 'global',
  markdownRecordRootPath: '_generated/bms-contract-lifecycle',
  storageArtifactRootPath: '_assets/bms-contract-lifecycle',
} satisfies DmsBmsContractExportPolicy;

export interface DmsBmsContractLifecycleApprovalRouteActor {
  role: string;
  loginId: string;
  displayName: string;
  directorySource: string;
  userId?: string;
  userName?: string;
  email?: string;
  departmentCode?: string;
  positionCode?: string;
  organizationId?: string;
  organizationCode?: string;
  organizationName?: string;
  organizationScope?: string;
}

export interface DmsBmsContractLifecycleApprovalRouteLedger {
  ledgerId: string;
  syncStatus: DmsBmsContractLifecycleApprovalRouteLedgerSyncStatus;
  routeKey: string;
  policyVersion: string;
  organizationScope: string;
  requiredRoles: string[];
  syncedActorCount: number;
  syncedAt: string;
  directorySyncStatus: DmsBmsContractLifecycleDirectorySyncStatus;
  directorySource: string;
  routeRecordPath: string;
  workflowRecordPath: string;
  evidenceLabel: string;
  resolvedActors: DmsBmsContractLifecycleApprovalRouteActor[];
}

export interface DmsBmsContractLifecycleAttachmentFinalizationLedger {
  ledgerId: string;
  status: DmsBmsContractLifecycleAttachmentFinalizationStatus;
  attachmentCount: number;
  finalizedAttachmentCount: number;
  deferredAttachmentCount: number;
  finalizedAt: string;
  attachmentRecordPath: string;
  evidenceLabel: string;
  items: DmsBmsContractLifecycleAttachmentFinalizationItem[];
  boundaryNotice: string;
}

export interface DmsBmsContractLifecycleExportPolicyRecord {
  policyKey: string;
  policyVersion: string;
  organizationScope: string;
  markdownRecordRootPath: string;
  storageArtifactRootPath: string;
  resolvedRecordPath: string;
  resolvedArtifactPath: string;
  resolvedAt: string;
  evidenceLabel: string;
  boundaryNotice: string;
}

export interface DmsBmsContractLifecycleTemplateChangeReview {
  status: DmsBmsContractLifecycleTemplateChangeStatus;
  reason: string;
  reviewedAt: string;
  reviewerLoginId: string;
  evidenceLabel: string;
}

export interface DmsBmsContractLifecycleTemplateChangeRequestLedger {
  ledgerId: string;
  status: DmsBmsContractLifecycleTemplateChangeRequestStatus;
  changeRequestRequired: boolean;
  templateKey: string;
  templateVersionId: string;
  requestedByLoginId: string;
  requestedAt: string;
  reviewedAt: string;
  reviewStatus: DmsBmsContractLifecycleTemplateChangeStatus;
  evidenceLabel: string;
  reason: string;
  sourcePath?: string;
}

export interface DmsBmsContractLifecycleGovernance {
  templateVersion: DmsBmsContractLifecycleTemplateVersion;
  exportPolicy: DmsBmsContractLifecycleExportPolicyRecord;
  approvalRoute: DmsBmsContractLifecycleApprovalRoute;
  approvalRouteLedger: DmsBmsContractLifecycleApprovalRouteLedger;
  attachmentFinalizationLedger: DmsBmsContractLifecycleAttachmentFinalizationLedger;
  templateChangeReview: DmsBmsContractLifecycleTemplateChangeReview;
  templateChangeRequestLedger: DmsBmsContractLifecycleTemplateChangeRequestLedger;
  approvalActors: DmsBmsContractLifecycleApprovalActor[];
  boundaryNotice: string;
}

export interface DmsBmsContractLifecycleArtifact {
  kind: DmsBmsContractArtifactKind;
  label: string;
  path: string;
  storageUri?: string;
  checksum?: string;
  size?: number;
}

export interface DmsBmsContractLifecycleEvidenceStep {
  key: DmsBmsContractLifecycleStepKey;
  evidencePath: string;
  evidenceLabel?: string;
  note?: string;
}

export interface DmsBmsContractLifecycleExecutionResult {
  contractId: string;
  contractCode: string;
  templateKey: string;
  executedAt: string;
  governance: DmsBmsContractLifecycleGovernance;
  artifacts: DmsBmsContractLifecycleArtifact[];
  evidenceSteps: DmsBmsContractLifecycleEvidenceStep[];
  boundaryNotice: string;
  nextAction: string;
}
