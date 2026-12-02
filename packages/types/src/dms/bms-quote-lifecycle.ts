export type DmsBmsQuoteLifecycleStepKey =
  | 'template-review'
  | 'word-export'
  | 'pdf-export';

export type DmsBmsQuoteLifecycleOwner = 'bms' | 'dms';
export type DmsBmsQuoteLifecycleStatus = 'ready' | 'pending' | 'blocked' | 'completed';
export type DmsBmsQuoteArtifactKind =
  | 'template-version-snapshot'
  | 'template-review-record'
  | 'word-export'
  | 'pdf-export';

export interface DmsBmsQuoteLifecycleVariable {
  key: string;
  label: string;
  value: string;
  required: boolean;
  source: string;
}

export interface DmsBmsQuoteLifecycleStep {
  key: 'markdown-draft' | DmsBmsQuoteLifecycleStepKey;
  label: string;
  owner: DmsBmsQuoteLifecycleOwner;
  status: DmsBmsQuoteLifecycleStatus;
  evidenceLabel: string;
  evidencePath?: string;
  note: string;
  blockingReasons?: string[];
}

export interface DmsBmsQuoteLifecycleExecutionRequest {
  opportunityId: string;
  opportunityCode: string;
  quoteNumber: string;
  documentTitle: string;
  templateKey: string;
  draftPath: string;
  variables: DmsBmsQuoteLifecycleVariable[];
  lifecycle: DmsBmsQuoteLifecycleStep[];
  memo?: string;
}

export interface DmsBmsQuoteLifecycleTemplateVersion {
  templateKey: string;
  templateName: string;
  status: string;
  sourcePath?: string;
  versionId: string;
  capturedAt: string;
}

export interface DmsBmsQuoteLifecycleGovernance {
  templateVersion: DmsBmsQuoteLifecycleTemplateVersion;
  templateReviewPath: string;
  reviewedAt: string;
  reviewerLoginId: string;
  boundaryNotice: string;
}

export interface DmsBmsQuoteLifecycleArtifact {
  kind: DmsBmsQuoteArtifactKind;
  label: string;
  path: string;
  storageUri?: string;
  checksum?: string;
  size?: number;
}

export interface DmsBmsQuoteLifecycleEvidenceStep {
  key: DmsBmsQuoteLifecycleStepKey;
  evidencePath: string;
  evidenceLabel?: string;
  note?: string;
}

export interface DmsBmsQuoteLifecycleExecutionResult {
  opportunityId: string;
  opportunityCode: string;
  quoteNumber: string;
  templateKey: string;
  executedAt: string;
  governance: DmsBmsQuoteLifecycleGovernance;
  artifacts: DmsBmsQuoteLifecycleArtifact[];
  evidenceSteps: DmsBmsQuoteLifecycleEvidenceStep[];
  boundaryNotice: string;
  nextAction: string;
}
