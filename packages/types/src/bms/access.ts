import type { PermissionResolutionTrace } from '../common/access';

export interface BmsOpportunityAccessFeatures {
  canViewOpportunity: boolean;
  canCreateOpportunity: boolean;
  canEditOpportunity: boolean;
  canConfirmOpportunity: boolean;
  canAddVersion: boolean;
}

export interface BmsCustomerAccessFeatures {
  canViewCustomer: boolean;
  canCreateCustomer: boolean;
  canEditCustomer: boolean;
  canViewCustomerActivity: boolean;
  canCreateCustomerActivity: boolean;
}

export interface BmsOperationsAccessFeatures {
  canReadOperations: boolean;
  canExecuteOperations: boolean;
  canManageSettings: boolean;
}

/**
 * BMS 도메인별 전역 action 권한입니다.
 *
 * 기존 opportunity capability는 객체 owner/exception 호환 때문에 별도로 유지하고,
 * 계약·사업계획·원가·보고·공급자 설정은 이 snapshot을 정본으로 사용합니다.
 */
export interface BmsDomainAccessFeatures {
  canReadBusinessYear: boolean;
  canManageBusinessYear: boolean;
  canReadLaborUnitPrice: boolean;
  canManageLaborUnitPrice: boolean;
  canReadContract: boolean;
  canWriteContract: boolean;
  canConfirmContract: boolean;
  canReadBusinessPlan: boolean;
  canWriteBusinessPlan: boolean;
  canConfirmBusinessPlan: boolean;
  canDeleteBusinessPlan: boolean;
  canReadCostPlan: boolean;
  canWriteCostPlan: boolean;
  canConfirmCostPlan: boolean;
  canReadReport: boolean;
  canConfirmReport: boolean;
  canReadQuoteSettings: boolean;
  canManageQuoteSettings: boolean;
}

export interface BmsOpportunityAccessRoles {
  isOpportunityOwnerUserMatch: boolean;
  isOpportunityOwnerNameMatch: boolean;
  ownerUserId: string | null;
  ownerName: string | null;
}

export interface BmsCustomerAccessRoles {
  isCustomerOwnerUserMatch: boolean;
  isCustomerOwnerNameMatch: boolean;
  ownerUserId: string | null;
  ownerName: string | null;
}

export interface BmsOpportunityGlobalAccessSnapshot {
  features: BmsOpportunityAccessFeatures;
  policy: PermissionResolutionTrace;
}

export interface BmsCustomerGlobalAccessSnapshot {
  features: BmsCustomerAccessFeatures;
  policy: PermissionResolutionTrace;
}

export interface BmsOperationsAccessSnapshot {
  features: BmsOperationsAccessFeatures;
  policy: PermissionResolutionTrace;
}

export interface BmsDomainAccessSnapshot {
  features: BmsDomainAccessFeatures;
  policy: PermissionResolutionTrace;
}

export interface BmsOpportunityAccessSnapshot extends BmsOpportunityGlobalAccessSnapshot {
  opportunityId: string;
  groupId: string;
  roles: BmsOpportunityAccessRoles;
}

export interface BmsCustomerAccessSnapshot extends BmsCustomerGlobalAccessSnapshot {
  customerId: string;
  customerCode: string;
  roles: BmsCustomerAccessRoles;
}

/** A division the person reads in BMS; `canWrite` marks division-wide write scope (division-level data). */
export interface BmsDivisionOption {
  id: string;
  name: string;
  canWrite: boolean;
}

/** Execution team choices for a new record; `required` is true for team members (their own team). */
export interface BmsExecutionTeamOptions {
  required: boolean;
  items: Array<{ id: string; name: string }>;
}

/** An internal organization that can be named as a participant organization (its AM sees the record). */
export interface BmsParticipantOrganizationOption {
  id: string;
  name: string;
  orgType: string;
  parentName: string | null;
}

export type BmsRecordAccessTargetType = 'opportunity' | 'contract';
export type BmsRecordAccessKind = 'execution_team' | 'participant_org' | 'assigned_user';
export type BmsRecordAccessLevel = 'read' | 'write';

/** One active execution team, participant organization (its AM sees the record) or assigned user of a record. */
export interface BmsRecordAccessEntry {
  id: string;
  kind: BmsRecordAccessKind;
  orgId: string | null;
  orgName: string | null;
  userId: string | null;
  userName: string | null;
  accessLevel: BmsRecordAccessLevel;
  assignedAt: string;
  /** Inherited from the source opportunity of a contract; managed there. */
  inherited: boolean;
}

export interface BmsRecordAccessList {
  targetType: BmsRecordAccessTargetType;
  targetKey: string;
  ownerOrganizationId: string | null;
  /** Set for a contract converted from an opportunity: its execution team and shares are managed on that opportunity. */
  sourceOpportunityGroupCode: string | null;
  entries: BmsRecordAccessEntry[];
  canManage: boolean;
}

export interface BmsRecordShareRequest {
  kind: 'participant_org' | 'assigned_user';
  orgId?: string;
  userId?: string;
  accessLevel: BmsRecordAccessLevel;
}

export interface BmsExecutionTeamRequest {
  orgId: string | null;
}

/**
 * One active internal organization with its BMS mapping: whether it uses BMS and which organization acts as its BMS
 * division (a division maps to itself). Unmapped organizations do not own BMS data.
 */
export interface BmsOrganizationUnit {
  orgId: string;
  orgName: string;
  orgType: string;
  parentOrgId: string | null;
  divisionOrgId: string | null;
  divisionName: string | null;
  isDivision: boolean;
  /** Organizations mapped to this division (other than itself); a division with members cannot be unmapped. */
  memberCount: number;
}

export interface BmsOrganizationUnitRequest {
  /** Null removes the mapping (the organization stops using BMS). */
  divisionOrgId: string | null;
}
