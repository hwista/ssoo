/** Actual internal decisions, separate from automatically generated role records. */
export type BmsContractApprovalStatus = 'pending' | 'approved' | 'rejected' | 'withdrawn';
export interface BmsContractApproval {
  id: string;
  contractCode: string;
  contractName: string;
  documentTitle: string;
  requesterId: string;
  requesterName: string;
  approverId: string;
  approverName: string;
  status: BmsContractApprovalStatus;
  reason: string | null;
  requestedAt: string;
  decidedAt: string | null;
  currentVersion: boolean;
  canDecide: boolean;
  canWithdraw: boolean;
}
export interface BmsContractApprovalSource {
  title: string;
  content: string;
  versionKey: string;
}
export interface BmsContractApprovalWorkspace {
  source: BmsContractApprovalSource | null;
  sourceMessage: string | null;
  canRequest: boolean;
  pending: BmsContractApproval | null;
  items: BmsContractApproval[];
  nextCursor: string | null;
}
export interface BmsContractApprovalCandidates {
  items: { id: string; name: string; loginId: string }[];
  nextCursor: string | null;
}
export interface BmsContractApprovalInbox {
  items: BmsContractApproval[];
  nextCursor: string | null;
}
export interface BmsContractApprovalRequest {
  approverId: string;
  versionKey: string;
  requestKey: string;
}
export interface BmsContractApprovalDecision {
  action: 'approve' | 'reject' | 'withdraw';
  reason?: string;
}
