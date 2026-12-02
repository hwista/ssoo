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
