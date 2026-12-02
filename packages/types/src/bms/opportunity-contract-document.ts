import type { BmsDmsDocumentTemplateOption } from './document-template.js';

export type BmsOpportunityContractDocumentVariableKey =
  | '공급자_회사명'
  | '공급자_대표자'
  | '공급자_사업자번호'
  | '공급자_주소'
  | '공급자_전화'
  | '고객사명'
  | '건명'
  | '계약금액'
  | '계약금액_한글'
  | '외부원가'
  | '순이익'
  | '계약시작일'
  | '계약종료일'
  | '계약기간'
  | '사업구분'
  | '담당자명'
  | '담당자부서'
  | '담당자연락처'
  | '담당자이메일'
  | '수금조건'
  | '작성일'
  | '계약년도';

export type BmsOpportunityContractDocumentVariableSource =
  | 'opportunity'
  | 'seller-profile'
  | 'owner-profile'
  | 'system-date';

export interface BmsOpportunityContractDocumentVariable {
  key: BmsOpportunityContractDocumentVariableKey;
  label: string;
  value: string;
  required: boolean;
  source: BmsOpportunityContractDocumentVariableSource;
}

export type BmsOpportunityContractDocumentLifecycleStepKey =
  | 'markdown-draft'
  | 'template-review'
  | 'word-export';

export interface BmsOpportunityContractDocumentLifecycleStep {
  key: BmsOpportunityContractDocumentLifecycleStepKey;
  label: string;
  owner: 'bms' | 'dms';
  status: 'ready' | 'pending' | 'blocked' | 'completed';
  evidenceLabel: string;
  evidencePath?: string;
  note: string;
  blockingReasons?: string[];
}

export interface BmsOpportunityContractDocumentArtifact {
  kind: 'word-export';
  label: string;
  path: string;
  storageUri: string;
  checksum?: string;
  size?: number;
}

export interface BmsOpportunityContractDocumentHandoffSummary {
  id: string;
  status: 'draft-created' | 'execution-completed' | 'replaced';
  templateKey: string;
  draftPath: string;
  savedAt: string;
  savedBy?: string;
  memo?: string;
  artifact?: BmsOpportunityContractDocumentArtifact;
}

export interface BmsOpportunityContractDocumentPreview {
  opportunityId: string;
  opportunityCode: string;
  opportunityVersion: number;
  customerName: string;
  opportunityName: string;
  confirmed: boolean;
  latestVersion: boolean;
  documentTitle: string;
  templateKey: string;
  templateOptions: BmsDmsDocumentTemplateOption[];
  folderHint: string;
  fileNameHint: string;
  draftPathHint: string;
  readiness: 'ready' | 'blocked';
  blockedReasons: string[];
  variables: BmsOpportunityContractDocumentVariable[];
  lifecycle: BmsOpportunityContractDocumentLifecycleStep[];
  latestHandoff: BmsOpportunityContractDocumentHandoffSummary | null;
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsOpportunityContractDocumentDraftRequest {
  templateKey?: string;
  memo?: string;
}

export interface BmsOpportunityContractDocumentDraftResult {
  preview: BmsOpportunityContractDocumentPreview;
  handoff: BmsOpportunityContractDocumentHandoffSummary;
}

export interface BmsOpportunityContractDocumentLifecycleExecutionRequest {
  memo?: string;
}

export interface BmsOpportunityContractDocumentLifecycleExecutionResult {
  preview: BmsOpportunityContractDocumentPreview;
  handoff: BmsOpportunityContractDocumentHandoffSummary;
  artifact: BmsOpportunityContractDocumentArtifact;
  boundaryNotice: string;
  nextAction: string;
}
