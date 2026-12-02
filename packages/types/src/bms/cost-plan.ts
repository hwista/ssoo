export type BmsCostPlanPreviewRegion = 'all' | 'domestic' | 'overseas' | 'unspecified';
export type BmsCostPlanAmsReadiness = 'ready' | 'blocked' | 'planned';
export type BmsCostPlanAmsMappingStatus = 'mapped' | 'unmapped' | 'not-required';
export type BmsCostPlanInternalInputMode = 'candidate' | 'manual';
export type BmsCostPlanInternalInputStatus = 'candidate' | 'draft' | 'confirmed';
export type BmsCostPlanInternalSourceItemCode = 'labor' | 'other' | 'dept_adj' | 'svc' | 'dept_common';
export type BmsCostPlanAmsExternalInputStatus = 'candidate' | 'draft' | 'confirmed';
export type BmsCostPlanAccountingPaymentReadiness = 'ready' | 'blocked';
export type BmsCostPlanAccountingPaymentLineSource = 'internal-cost' | 'ams-external-cost';
export type BmsCostPlanAccountingPaymentHandoffStatus = 'snapshot-created' | 'execution-evidence-updated' | 'replaced';
export type BmsCostPlanAccountingPaymentExecutionStepKey =
  | 'accounting-voucher'
  | 'payment-request'
  | 'payment-execution'
  | 'external-system-sync';
export type BmsCostPlanAccountingPaymentExecutionMode = 'demo' | 'external-api';
export type BmsCostPlanPreviewSource =
  | 'opportunity-cost'
  | 'contract-cost'
  | 'contract-billing-actual'
  | 'internal-cost-input'
  | 'ams-vendor-mapping'
  | 'ams-external-cost-input'
  | 'ams-readiness';

export interface BmsCostPlanPreviewQuery {
  ownerOrganizationId?: string;
  year?: number;
  businessType?: string;
  industryLine?: string;
  region?: BmsCostPlanPreviewRegion;
  search?: string;
}

export interface BmsCostPlanPreviewMonth {
  month: number;
  pipelineInternalCostAmount: number;
  pipelineExternalCostAmount: number;
  contractInternalCostAmount: number;
  internalCostPlanInputAmount: number;
  internalCostActualInputAmount: number;
  internalCostGapAmount: number;
  contractExternalPlanAmount: number;
  contractExternalActualAmount: number;
  amsExternalCostPlanInputAmount: number;
  amsExternalCostActualInputAmount: number;
  amsExternalCostGapAmount: number;
  externalCostPlanCandidateAmount: number;
  externalCostGapAmount: number;
}

export interface BmsCostPlanPreviewRow {
  key: string;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: BmsCostPlanPreviewRegion;
  wbsCode?: string;
  pipelineInternalCostAmount: number;
  pipelineExternalCostAmount: number;
  contractInternalCostAmount: number;
  contractExternalPlanAmount: number;
  contractExternalActualAmount: number;
  internalCostCandidateAmount: number;
  internalCostPlanInputAmount: number;
  internalCostActualInputAmount: number;
  internalCostGapAmount: number;
  internalCostInputMode: BmsCostPlanInternalInputMode;
  internalCostInputStatus: BmsCostPlanInternalInputStatus;
  internalCostInputId?: string;
  internalCostConfirmedAt?: string;
  externalCostPlanCandidateAmount: number;
  externalCostGapAmount: number;
  amsExternalCostInputMode: BmsCostPlanInternalInputMode;
  amsExternalCostInputId?: string;
  amsExternalCostInputStatus: BmsCostPlanAmsExternalInputStatus;
  amsExternalCostConfirmedAt?: string;
  amsExternalCostPlanInputAmount: number;
  amsExternalCostActualInputAmount: number;
  amsExternalCostGapAmount: number;
  amsMappingStatus: BmsCostPlanAmsMappingStatus;
  amsMappingId?: string;
  amsVendorName?: string;
  amsVendorContractNo?: string;
  amsReadiness: BmsCostPlanAmsReadiness;
  amsReadyCount: number;
  amsBlockedCount: number;
  blockedReasons: string[];
  months: BmsCostPlanPreviewMonth[];
}

export interface BmsCostPlanPreviewSummary {
  year: number;
  rowCount: number;
  pipelineInternalCostTotal: number;
  pipelineExternalCostTotal: number;
  contractInternalCostTotal: number;
  contractExternalPlanTotal: number;
  contractExternalActualTotal: number;
  internalCostCandidateTotal: number;
  internalCostPlanInputTotal: number;
  internalCostActualInputTotal: number;
  internalCostGapTotal: number;
  internalCostInputRowCount: number;
  internalCostConfirmedRowCount: number;
  externalCostPlanCandidateTotal: number;
  externalCostGapTotal: number;
  amsExternalCostPlanInputTotal: number;
  amsExternalCostActualInputTotal: number;
  amsExternalCostGapTotal: number;
  amsExternalCostInputRowCount: number;
  amsExternalCostConfirmedRowCount: number;
  amsMappedCount: number;
  amsReadyCount: number;
  amsBlockedCount: number;
  activeFilters: Required<Omit<BmsCostPlanPreviewQuery, 'ownerOrganizationId'>> & Pick<BmsCostPlanPreviewQuery, 'ownerOrganizationId'>;
  businessTypeOptions: string[];
  industryLineOptions: string[];
  sourceTypes: BmsCostPlanPreviewSource[];
  boundaryNotice: string;
  unavailableActions: string[];
}

export interface BmsCostPlanPreviewResponse {
  summary: BmsCostPlanPreviewSummary;
  months: BmsCostPlanPreviewMonth[];
  rows: BmsCostPlanPreviewRow[];
  internalCostSourceGrid: BmsCostPlanInternalSourceGrid;
  amsSourceWorkspace: BmsCostPlanAmsSourceWorkspace;
}

export interface BmsCostPlanInternalSourceItem {
  id?: string;
  itemCode: BmsCostPlanInternalSourceItemCode;
  itemName: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  planAmountTotal: number;
  actualAmountTotal: number;
  differenceAmountTotal: number;
  updatedAt?: string;
}

export interface BmsCostPlanInternalSourceGrid {
  targetYear: number;
  items: BmsCostPlanInternalSourceItem[];
  boundaryNotice: string;
}

export interface BmsCostPlanInternalSourceItemInput {
  itemCode: BmsCostPlanInternalSourceItemCode;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
}

export interface BmsCostPlanInternalSourceGridRequest {
  ownerOrganizationId?: string;
  targetYear: number;
  items: BmsCostPlanInternalSourceItemInput[];
}

export interface BmsCostPlanInternalSourceGridResult {
  grid: BmsCostPlanInternalSourceGrid;
  boundaryNotice: string;
}

export interface BmsCostPlanAmsSourceEligibleWbs {
  wbsCode: string;
  contractId: string;
  contractCode: string;
  customerName: string;
  contractName: string;
  label: string;
}

export interface BmsCostPlanAmsSourceVendorWbs {
  id: string;
  wbsCode: string;
  contractId?: string;
}

export interface BmsCostPlanAmsSourceVendor {
  id: string;
  targetYear: number;
  vendorName: string;
  wbs: BmsCostPlanAmsSourceVendorWbs[];
  updatedAt: string;
}

export interface BmsCostPlanAmsSourceExternalCostRow {
  id?: string;
  vendorId: string;
  vendorName: string;
  wbsCode: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  planAmountTotal: number;
  actualAmountTotal: number;
  differenceAmountTotal: number;
  updatedAt?: string;
}

export interface BmsCostPlanAmsSourceWorkspace {
  targetYear: number;
  eligibleWbs: BmsCostPlanAmsSourceEligibleWbs[];
  vendors: BmsCostPlanAmsSourceVendor[];
  externalCostRows: BmsCostPlanAmsSourceExternalCostRow[];
  boundaryNotice: string;
}

export interface BmsCostPlanAmsSourceVendorCreateRequest {
  ownerOrganizationId?: string;
  targetYear: number;
  vendorName: string;
}

export interface BmsCostPlanAmsSourceVendorWbsRequest {
  ownerOrganizationId?: string;
  targetYear: number;
  wbsCodes: string[];
}

export interface BmsCostPlanAmsSourceExternalCostRowInput {
  vendorId: string;
  wbsCode: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
}

export interface BmsCostPlanAmsSourceExternalCostRequest {
  ownerOrganizationId?: string;
  targetYear: number;
  rows: BmsCostPlanAmsSourceExternalCostRowInput[];
}

export interface BmsCostPlanAmsSourceWorkspaceResult {
  workspace: BmsCostPlanAmsSourceWorkspace;
  boundaryNotice: string;
}

export interface BmsCostPlanInternalMonthlyInput {
  ownerOrganizationId?: string;
  id: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsCostPlanPreviewRegion, 'all'>;
  wbsCode?: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  planAmountTotal: number;
  actualAmountTotal: number;
  gapAmountTotal: number;
  status: BmsCostPlanInternalInputStatus;
  confirmed: boolean;
  confirmedAt?: string;
  memo?: string;
  updatedAt: string;
}

export interface BmsCostPlanInternalMonthlyInputRequest {
  ownerOrganizationId?: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsCostPlanPreviewRegion, 'all'>;
  wbsCode?: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  memo?: string;
}

export interface BmsCostPlanInternalMonthlyInputResult {
  input: BmsCostPlanInternalMonthlyInput;
  boundaryNotice: string;
}

export interface BmsCostPlanInternalMonthlyWorkflowResult {
  input: BmsCostPlanInternalMonthlyInput;
  boundaryNotice: string;
}

export interface BmsCostPlanAmsVendorWbsMapping {
  ownerOrganizationId?: string;
  id: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsCostPlanPreviewRegion, 'all'>;
  wbsCode: string;
  vendorName: string;
  vendorContractNo?: string;
  memo?: string;
  updatedAt: string;
}

export interface BmsCostPlanAmsVendorWbsMappingRequest {
  ownerOrganizationId?: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsCostPlanPreviewRegion, 'all'>;
  wbsCode: string;
  vendorName: string;
  vendorContractNo?: string;
  memo?: string;
}

export interface BmsCostPlanAmsVendorWbsMappingResult {
  mapping: BmsCostPlanAmsVendorWbsMapping;
  boundaryNotice: string;
}

export interface BmsCostPlanAmsExternalMonthlyInput {
  ownerOrganizationId?: string;
  id: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsCostPlanPreviewRegion, 'all'>;
  wbsCode: string;
  vendorName: string;
  vendorContractNo?: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  planAmountTotal: number;
  actualAmountTotal: number;
  gapAmountTotal: number;
  status: BmsCostPlanAmsExternalInputStatus;
  confirmed: boolean;
  confirmedAt?: string;
  memo?: string;
  updatedAt: string;
}

export interface BmsCostPlanAmsExternalMonthlyInputRequest {
  ownerOrganizationId?: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsCostPlanPreviewRegion, 'all'>;
  wbsCode: string;
  vendorName: string;
  vendorContractNo?: string;
  monthlyPlanAmounts: number[];
  monthlyActualAmounts: number[];
  memo?: string;
}

export interface BmsCostPlanAmsExternalMonthlyInputResult {
  input: BmsCostPlanAmsExternalMonthlyInput;
  boundaryNotice: string;
}

export interface BmsCostPlanAmsExternalMonthlyWorkflowResult {
  input: BmsCostPlanAmsExternalMonthlyInput;
  boundaryNotice: string;
}

export interface BmsCostPlanAccountingPaymentLine {
  key: string;
  source: BmsCostPlanAccountingPaymentLineSource;
  sourceId: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsCostPlanPreviewRegion, 'all'>;
  wbsCode?: string;
  vendorName?: string;
  vendorContractNo?: string;
  planAmountTotal: number;
  actualAmountTotal: number;
  gapAmountTotal: number;
  settlementAmount: number;
  confirmedAt?: string;
  memo?: string;
}

export interface BmsCostPlanAccountingPaymentExecutionEvidenceStep {
  key: BmsCostPlanAccountingPaymentExecutionStepKey;
  evidencePath: string;
  evidenceLabel?: string;
  note?: string;
  recordedAt?: string;
}

export interface BmsCostPlanAccountingPaymentHandoffSummary {
  ownerOrganizationId?: string;
  id: string;
  status: BmsCostPlanAccountingPaymentHandoffStatus;
  targetYear: number;
  lineCount: number;
  settlementAmountTotal: number;
  savedAt: string;
  savedBy?: string;
  memo?: string;
  executionEvidence: BmsCostPlanAccountingPaymentExecutionEvidenceStep[];
  executionEvidenceUpdatedAt?: string;
}

export interface BmsCostPlanAccountingPaymentPreview {
  targetYear: number;
  readiness: BmsCostPlanAccountingPaymentReadiness;
  blockedReasons: string[];
  lineCount: number;
  internalLineCount: number;
  amsExternalLineCount: number;
  settlementAmountTotal: number;
  lines: BmsCostPlanAccountingPaymentLine[];
  latestHandoff: BmsCostPlanAccountingPaymentHandoffSummary | null;
  boundaryNotice: string;
  unavailableActions: string[];
  nextAction: string;
}

export interface BmsCostPlanAccountingPaymentHandoff extends BmsCostPlanAccountingPaymentHandoffSummary {
  previewSnapshot: Omit<BmsCostPlanAccountingPaymentPreview, 'latestHandoff'>;
  linesSnapshot: BmsCostPlanAccountingPaymentLine[];
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsCostPlanAccountingPaymentHandoffRequest extends BmsCostPlanPreviewQuery {
  memo?: string;
}

export interface BmsCostPlanAccountingPaymentHandoffResult {
  handoff: BmsCostPlanAccountingPaymentHandoff;
  preview: BmsCostPlanAccountingPaymentPreview;
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsCostPlanAccountingPaymentExecutionEvidenceRequest {
  steps: BmsCostPlanAccountingPaymentExecutionEvidenceStep[];
  memo?: string;
}

export interface BmsCostPlanAccountingPaymentExecutionEvidenceResult {
  handoffId: string;
  appliedStepKeys: BmsCostPlanAccountingPaymentExecutionStepKey[];
  recordedAt: string;
  handoff: BmsCostPlanAccountingPaymentHandoff;
  preview: BmsCostPlanAccountingPaymentPreview;
  boundaryNotice: string;
  nextAction: string;
}

export interface BmsCostPlanAccountingPaymentExecutionRequest {
  mode?: BmsCostPlanAccountingPaymentExecutionMode;
  memo?: string;
}

export interface BmsCostPlanAccountingPaymentExecutionArtifact {
  key: BmsCostPlanAccountingPaymentExecutionStepKey;
  label: string;
  evidencePath: string;
  referenceNo: string;
  amount: number;
  executedAt: string;
}

export interface BmsCostPlanAccountingPaymentExecutionResult extends BmsCostPlanAccountingPaymentExecutionEvidenceResult {
  externalExecution: {
    providerMode: BmsCostPlanAccountingPaymentExecutionMode;
    providerName?: string;
    providerRequestId?: string;
    executedAt: string;
    executionId: string;
    settlementAmountTotal: number;
    artifacts: BmsCostPlanAccountingPaymentExecutionArtifact[];
    boundaryNotice: string;
    nextAction: string;
  };
}
