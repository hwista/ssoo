export interface DmsBmsOpportunityContractLifecycleVariable {
  key: string;
  label: string;
  value: string;
  required: boolean;
  source: string;
}

export interface DmsBmsOpportunityContractLifecycleExecutionRequest {
  opportunityId: string;
  opportunityCode: string;
  documentTitle: string;
  fileNameHint: string;
  templateKey: string;
  draftPath: string;
  variables: DmsBmsOpportunityContractLifecycleVariable[];
  memo?: string;
}

export interface DmsBmsOpportunityContractLifecycleTemplateVersion {
  templateKey: string;
  templateName: string;
  status: string;
  sourcePath?: string;
  versionId: string;
  capturedAt: string;
}

export interface DmsBmsOpportunityContractLifecycleArtifact {
  kind: 'template-version-snapshot' | 'template-review-record' | 'word-export';
  label: string;
  path: string;
  storageUri?: string;
  checksum?: string;
  size?: number;
}

export interface DmsBmsOpportunityContractLifecycleExecutionResult {
  opportunityId: string;
  opportunityCode: string;
  templateKey: string;
  executedAt: string;
  governance: {
    templateVersion: DmsBmsOpportunityContractLifecycleTemplateVersion;
    templateReviewPath: string;
    reviewedAt: string;
    reviewerLoginId: string;
    boundaryNotice: string;
  };
  artifacts: DmsBmsOpportunityContractLifecycleArtifact[];
  boundaryNotice: string;
  nextAction: string;
}
