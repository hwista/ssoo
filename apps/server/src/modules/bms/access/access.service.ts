import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  BmsCustomerAccessFeatures,
  BmsCustomerAccessSnapshot,
  BmsCustomerGlobalAccessSnapshot,
  BmsDomainAccessFeatures,
  BmsDomainAccessSnapshot,
  BmsOperationsAccessFeatures,
  BmsOperationsAccessSnapshot,
  BmsOpportunityAccessFeatures,
  BmsOpportunityAccessSnapshot,
  BmsOpportunityGlobalAccessSnapshot,
} from '@ssoo/types/bms';
import { DatabaseService } from '../../../database/database.service.js';
import { AccessFoundationService } from '../../common/access/access-foundation.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { activeMembershipWhere, PlatformAdmissionService } from '../../common/onboarding/platform-admission.service.js';

const BMS_OPPORTUNITY_OBJECT_TYPE = 'bms.opportunity';
const BMS_CUSTOMER_OBJECT_TYPE = 'bms.customer';

const BMS_OPPORTUNITY_PERMISSION_CODES = {
  read: 'bms.opportunity.read',
  write: 'bms.opportunity.write',
  confirm: 'bms.opportunity.confirm',
  manageVersion: 'bms.opportunity.version.manage',
} as const;

const BMS_CUSTOMER_PERMISSION_CODES = {
  read: 'bms.customer.read',
  write: 'bms.customer.write',
  activityRead: 'bms.customer.activity.read',
  activityWrite: 'bms.customer.activity.write',
} as const;

const BMS_OPERATIONS_PERMISSION_CODES = {
  read: 'bms.operations.read',
  execute: 'bms.operations.execute',
  manageSettings: 'bms.settings.manage',
} as const;

const BMS_DOMAIN_PERMISSION_CODES = {
  businessYearRead: 'bms.business-year.read',
  businessYearManage: 'bms.business-year.manage',
  contractRead: 'bms.contract.read',
  contractWrite: 'bms.contract.write',
  contractConfirm: 'bms.contract.confirm',
  businessPlanRead: 'bms.business-plan.read',
  businessPlanWrite: 'bms.business-plan.write',
  businessPlanConfirm: 'bms.business-plan.confirm',
  businessPlanDelete: 'bms.business-plan.delete',
  costPlanRead: 'bms.cost-plan.read',
  costPlanWrite: 'bms.cost-plan.write',
  costPlanConfirm: 'bms.cost-plan.confirm',
  reportRead: 'bms.report.read',
  reportConfirm: 'bms.report.confirm',
  quoteSettingsRead: 'bms.quote-settings.read',
  quoteSettingsManage: 'bms.quote-settings.manage',
} as const;

const CAPABILITY_ERROR_MESSAGES: Record<BmsOpportunityCapabilityKey, string> = {
  canViewOpportunity: 'BMS 영업기회를 조회할 권한이 없습니다.',
  canCreateOpportunity: 'BMS 영업기회를 등록할 권한이 없습니다.',
  canEditOpportunity: 'BMS 영업기회를 수정할 권한이 없습니다.',
  canConfirmOpportunity: 'BMS 영업기회를 확정하거나 확정 해제할 권한이 없습니다.',
  canAddVersion: 'BMS 영업기회 차수를 추가할 권한이 없습니다.',
};

const CUSTOMER_CAPABILITY_ERROR_MESSAGES: Record<BmsCustomerCapabilityKey, string> = {
  canViewCustomer: 'BMS 고객을 조회할 권한이 없습니다.',
  canCreateCustomer: 'BMS 고객을 등록할 권한이 없습니다.',
  canEditCustomer: 'BMS 고객을 수정할 권한이 없습니다.',
  canViewCustomerActivity: 'BMS 고객 활동을 조회할 권한이 없습니다.',
  canCreateCustomerActivity: 'BMS 고객 활동을 등록할 권한이 없습니다.',
};

const OPERATIONS_CAPABILITY_ERROR_MESSAGES: Record<BmsOperationsCapabilityKey, string> = {
  canReadOperations: 'BMS 운영 현황을 조회할 권한이 없습니다.',
  canExecuteOperations: 'BMS 운영 작업을 실행하거나 재시도할 권한이 없습니다.',
  canManageSettings: 'BMS 시스템 설정을 변경할 권한이 없습니다.',
};

const DOMAIN_CAPABILITY_ERROR_MESSAGES: Record<BmsDomainAccessCapabilityKey, string> = {
  canReadBusinessYear: 'BMS 사업연도를 조회할 권한이 없습니다.',
  canManageBusinessYear: 'BMS 사업연도를 관리할 권한이 없습니다.',
  canReadContract: 'BMS 계약을 조회할 권한이 없습니다.',
  canWriteContract: 'BMS 계약을 등록하거나 수정할 권한이 없습니다.',
  canConfirmContract: 'BMS 계약을 확정하거나 확정 해제할 권한이 없습니다.',
  canReadBusinessPlan: 'BMS 사업계획을 조회할 권한이 없습니다.',
  canWriteBusinessPlan: 'BMS 사업계획을 등록하거나 수정할 권한이 없습니다.',
  canConfirmBusinessPlan: 'BMS 사업계획을 확정하거나 확정 해제할 권한이 없습니다.',
  canDeleteBusinessPlan: 'BMS 사업계획 차수를 삭제할 권한이 없습니다.',
  canReadCostPlan: 'BMS 원가계획을 조회할 권한이 없습니다.',
  canWriteCostPlan: 'BMS 원가계획을 등록하거나 수정할 권한이 없습니다.',
  canConfirmCostPlan: 'BMS 원가계획을 확정하거나 확정 해제할 권한이 없습니다.',
  canReadReport: 'BMS 보고를 조회할 권한이 없습니다.',
  canConfirmReport: 'BMS 보고를 확정하거나 확정 해제할 권한이 없습니다.',
  canReadQuoteSettings: 'BMS 공급자 설정을 조회할 권한이 없습니다.',
  canManageQuoteSettings: 'BMS 공급자 설정을 변경할 권한이 없습니다.',
};

const buildOpportunityFeatures = (enabled: boolean): BmsOpportunityAccessFeatures => ({
  canViewOpportunity: enabled,
  canCreateOpportunity: enabled,
  canEditOpportunity: enabled,
  canConfirmOpportunity: enabled,
  canAddVersion: enabled,
});

const buildCustomerFeatures = (enabled: boolean): BmsCustomerAccessFeatures => ({
  canViewCustomer: enabled,
  canCreateCustomer: enabled,
  canEditCustomer: enabled,
  canViewCustomerActivity: enabled,
  canCreateCustomerActivity: enabled,
});

const buildOperationsFeatures = (enabled: boolean): BmsOperationsAccessFeatures => ({
  canReadOperations: enabled,
  canExecuteOperations: enabled,
  canManageSettings: enabled,
});

const buildDomainFeatures = (enabled: boolean): BmsDomainAccessFeatures => ({
  canReadBusinessYear: enabled,
  canManageBusinessYear: enabled,
  canReadContract: enabled,
  canWriteContract: enabled,
  canConfirmContract: enabled,
  canReadBusinessPlan: enabled,
  canWriteBusinessPlan: enabled,
  canConfirmBusinessPlan: enabled,
  canDeleteBusinessPlan: enabled,
  canReadCostPlan: enabled,
  canWriteCostPlan: enabled,
  canConfirmCostPlan: enabled,
  canReadReport: enabled,
  canConfirmReport: enabled,
  canReadQuoteSettings: enabled,
  canManageQuoteSettings: enabled,
});

export type BmsOpportunityCapabilityKey = keyof BmsOpportunityAccessFeatures;
export type BmsCustomerCapabilityKey = keyof BmsCustomerAccessFeatures;
export type BmsOperationsCapabilityKey = keyof BmsOperationsAccessFeatures;
export type BmsDomainAccessCapabilityKey = keyof BmsDomainAccessFeatures;

interface BmsOpportunityAccessRow {
  id: bigint;
  opportunityCode: string;
  opportunityGroupCode: string;
  ownerName: string;
  ownerUserId: bigint | null;
  ownerOrganizationId: bigint | null;
}

interface BmsCustomerAccessRow {
  id: bigint;
  customerCode: string;
  ownerName: string;
  ownerUserId: bigint | null;
  ownerOrganizationId: bigint | null;
}

@Injectable()
export class BmsAccessService {
  constructor(
    private readonly db: DatabaseService,
    private readonly accessFoundationService: AccessFoundationService,
    private readonly admission: PlatformAdmissionService = new PlatformAdmissionService(db),
  ) {}

  async businessOrganizationScope(user: TokenPayload): Promise<bigint[] | null> {
    return this.accessFoundationService.getBusinessOrganizationScope(BigInt(user.userId), 'bms');
  }

  /** The BMS default is the account's membership, not its potentially wider read scope. */
  async myDivision(user: TokenPayload): Promise<Array<{ id: string; name: string }>> {
    const userId = BigInt(user.userId);
    const memberships = await this.db.client.userOrganizationRelation.findMany({
      where: activeMembershipWhere(userId),
      select: { orgId: true, isPrimary: true },
    });
    const primary = memberships.filter((membership) => membership.isPrimary);
    const candidates = primary.length ? primary : memberships;
    if (candidates.length !== 1) return [];
    const organizations = await this.admission.businessOrganizations(userId, 'bms');
    const division = organizations.find((organization) => organization.orgId === candidates[0].orgId);
    return division ? [{ id: division.orgId.toString(), name: division.orgName }] : [];
  }

  /** Aggregate workspaces need one explicit organization; only admitted legacy users retain the old unselected view. */
  async resolveReadOrganization(user: TokenPayload, requestedId?: string): Promise<bigint | null> {
    const scope = await this.businessOrganizationScope(user);
    if (!requestedId) {
      if (scope === null) return null;
      if (scope.length === 1) return scope[0];
      throw new BadRequestException({ code: 'BUSINESS_ORGANIZATION_REQUIRED', message: '조회할 업무 조직을 선택해 주세요.' });
    }
    if (!/^[1-9]\d{0,18}$/.test(requestedId) || BigInt(requestedId) > 9223372036854775807n) {
      throw new BadRequestException('업무 조직 ID가 올바르지 않습니다.');
    }
    const id = BigInt(requestedId);
    if (scope !== null && !scope.includes(id)) throw new ForbiddenException('해당 조직의 BMS 이용 승인이 필요합니다.');
    return id;
  }

  async assertOrganizationCapability(user: TokenPayload, capability: BmsDomainAccessCapabilityKey, organizationId: bigint | null) {
    const scope = await this.businessOrganizationScope(user);
    const access = await this.getDomainAccess(user, organizationId);
    if ((scope !== null && (organizationId === null || !scope.includes(organizationId))) || !access.features[capability]) {
      throw new ForbiddenException(DOMAIN_CAPABILITY_ERROR_MESSAGES[capability]);
    }
  }

  async actorForUser(userId?: bigint): Promise<TokenPayload> {
    if (!userId) throw new ForbiddenException('BMS 작업자 인증이 필요합니다.');
    const user = await this.db.client.user.findUnique({ where: { id: userId }, select: { authAccount: { select: { loginId: true } }, userName: true, isActive: true } });
    if (!user?.isActive || !user.authAccount) throw new ForbiddenException('BMS 작업자 인증이 필요합니다.');
    return { userId: userId.toString(), loginId: user.authAccount.loginId, userName: user.userName };
  }

  async resolveWriteOrganization(userId: bigint | undefined, requestedId: string | undefined, capability: BmsDomainAccessCapabilityKey) {
    const user = await this.actorForUser(userId);
    const organizationId = await this.admission.resolveBusinessOrganization(BigInt(user.userId), 'bms', requestedId);
    await this.assertOrganizationCapability(user, capability, organizationId);
    return { user, organizationId };
  }

  async getGlobalOpportunityAccess(user: TokenPayload): Promise<BmsOpportunityGlobalAccessSnapshot> {
    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user);

    if (actionContext.policy.hasSystemOverride) {
      return {
        features: buildOpportunityFeatures(true),
        policy: actionContext.policy,
      };
    }

    return {
      features: this.buildFeaturesFromPermissionCodes(actionContext.grantedPermissionCodes),
      policy: actionContext.policy,
    };
  }

  async getOpportunityAccess(
    id: string,
    user: TokenPayload,
  ): Promise<BmsOpportunityAccessSnapshot> {
    const row = await this.findOpportunityRow(id);
    if (!row) {
      throw new NotFoundException('BMS opportunity not found');
    }

    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user, { serviceCode: 'bms', organizationId: row.ownerOrganizationId ?? null });
    const isOpportunityOwnerUserMatch = this.isOwnerUserMatch(row.ownerUserId, user);
    const isOpportunityOwnerNameMatch = this.isOwnerNameMatch(row.ownerName, user);

    if (actionContext.policy.hasSystemOverride) {
      return {
        opportunityId: row.opportunityCode,
        groupId: row.opportunityGroupCode,
        features: buildOpportunityFeatures(true),
        roles: {
          isOpportunityOwnerUserMatch,
          isOpportunityOwnerNameMatch,
          ownerUserId: row.ownerUserId?.toString() ?? null,
          ownerName: row.ownerName,
        },
        policy: actionContext.policy,
      };
    }

    const domainGrantedPermissionCodes = new Set<string>();
    if (isOpportunityOwnerUserMatch || isOpportunityOwnerNameMatch) {
      for (const permission of await this.accessFoundationService.getScopedRolePermissionCodes('bms', ['bms.opportunity-owner'], 'object:bms.opportunity')) domainGrantedPermissionCodes.add(permission);
    }

    const objectContext = await this.accessFoundationService.resolveObjectPermissionContext({
      user,
      targetObjectType: BMS_OPPORTUNITY_OBJECT_TYPE,
      targetObjectId: row.opportunityCode,
      scopedObjectId: row.id.toString(),
      targetOrganizationId: row.ownerOrganizationId ?? null,
      actionContext,
      domainGrantedPermissionCodes,
    });

    const scope = await this.businessOrganizationScope(user);
    const withinOrganization = scope === null || (row.ownerOrganizationId != null && scope.includes(row.ownerOrganizationId));
    return {
      opportunityId: row.opportunityCode,
      groupId: row.opportunityGroupCode,
      features: withinOrganization ? this.buildFeaturesFromPermissionCodes(objectContext.grantedPermissionCodes) : buildOpportunityFeatures(false),
      roles: {
        isOpportunityOwnerUserMatch,
        isOpportunityOwnerNameMatch,
        ownerUserId: row.ownerUserId?.toString() ?? null,
        ownerName: row.ownerName,
      },
      policy: objectContext.policy,
    };
  }

  async assertOpportunityCapability(
    user: TokenPayload,
    capability: BmsOpportunityCapabilityKey,
    opportunityId?: string,
  ): Promise<BmsOpportunityGlobalAccessSnapshot | BmsOpportunityAccessSnapshot> {
    const snapshot = opportunityId
      ? await this.getOpportunityAccess(opportunityId, user)
      : await this.getGlobalOpportunityAccess(user);

    if (!snapshot.features[capability]) {
      throw new ForbiddenException(CAPABILITY_ERROR_MESSAGES[capability]);
    }

    return snapshot;
  }

  async getGlobalCustomerAccess(user: TokenPayload): Promise<BmsCustomerGlobalAccessSnapshot> {
    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user);

    if (actionContext.policy.hasSystemOverride) {
      return {
        features: buildCustomerFeatures(true),
        policy: actionContext.policy,
      };
    }

    return {
      features: this.buildCustomerFeaturesFromPermissionCodes(
        this.mapOpportunityPermissionsToCustomerCompatCodes(actionContext.grantedPermissionCodes),
      ),
      policy: actionContext.policy,
    };
  }

  async getCustomerAccess(
    id: string,
    user: TokenPayload,
  ): Promise<BmsCustomerAccessSnapshot> {
    const row = await this.findCustomerRow(id);
    if (!row) {
      throw new NotFoundException('BMS customer not found');
    }

    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user, { serviceCode: 'bms', organizationId: row.ownerOrganizationId ?? null });
    const isCustomerOwnerUserMatch = this.isOwnerUserMatch(row.ownerUserId, user);
    const isCustomerOwnerNameMatch = this.isOwnerNameMatch(row.ownerName, user);

    if (actionContext.policy.hasSystemOverride) {
      return {
        customerId: row.id.toString(),
        customerCode: row.customerCode,
        features: buildCustomerFeatures(true),
        roles: {
          isCustomerOwnerUserMatch,
          isCustomerOwnerNameMatch,
          ownerUserId: row.ownerUserId?.toString() ?? null,
          ownerName: row.ownerName,
        },
        policy: actionContext.policy,
      };
    }

    const domainGrantedPermissionCodes = this.mapOpportunityPermissionsToCustomerCompatCodes(
      actionContext.grantedPermissionCodes,
    );
    if (isCustomerOwnerUserMatch || isCustomerOwnerNameMatch) {
      for (const permission of await this.accessFoundationService.getScopedRolePermissionCodes('bms', ['bms.customer-owner'], 'object:bms.customer')) domainGrantedPermissionCodes.add(permission);
    }

    const objectContext = await this.accessFoundationService.resolveObjectPermissionContext({
      user,
      targetObjectType: BMS_CUSTOMER_OBJECT_TYPE,
      targetObjectId: row.customerCode,
      scopedObjectId: row.id.toString(),
      targetOrganizationId: row.ownerOrganizationId ?? null,
      actionContext,
      domainGrantedPermissionCodes,
    });

    const scope = await this.businessOrganizationScope(user);
    const withinOrganization = scope === null || (row.ownerOrganizationId != null && scope.includes(row.ownerOrganizationId));
    return {
      customerId: row.id.toString(),
      customerCode: row.customerCode,
      features: withinOrganization ? this.buildCustomerFeaturesFromPermissionCodes(objectContext.grantedPermissionCodes) : buildCustomerFeatures(false),
      roles: {
        isCustomerOwnerUserMatch,
        isCustomerOwnerNameMatch,
        ownerUserId: row.ownerUserId?.toString() ?? null,
        ownerName: row.ownerName,
      },
      policy: objectContext.policy,
    };
  }

  async assertCustomerCapability(
    user: TokenPayload,
    capability: BmsCustomerCapabilityKey,
    customerId?: string,
  ): Promise<BmsCustomerGlobalAccessSnapshot | BmsCustomerAccessSnapshot> {
    const snapshot = customerId
      ? await this.getCustomerAccess(customerId, user)
      : await this.getGlobalCustomerAccess(user);

    if (!snapshot.features[capability]) {
      throw new ForbiddenException(CUSTOMER_CAPABILITY_ERROR_MESSAGES[capability]);
    }

    return snapshot;
  }

  async getOperationsAccess(user: TokenPayload): Promise<BmsOperationsAccessSnapshot> {
    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user);
    if (actionContext.policy.hasSystemOverride) {
      return {
        features: buildOperationsFeatures(true),
        policy: actionContext.policy,
      };
    }

    const permissions = actionContext.grantedPermissionCodes;
    const canManageSettings = permissions.has(BMS_OPERATIONS_PERMISSION_CODES.manageSettings);
    const canExecuteOperations = permissions.has(BMS_OPERATIONS_PERMISSION_CODES.execute) || canManageSettings;
    const canReadOperations = permissions.has(BMS_OPERATIONS_PERMISSION_CODES.read)
      || canExecuteOperations;
    return {
      features: {
        canReadOperations,
        canExecuteOperations,
        canManageSettings,
      },
      policy: actionContext.policy,
    };
  }

  async getDomainAccess(user: TokenPayload, organizationId?: bigint | null): Promise<BmsDomainAccessSnapshot> {
    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user, organizationId === undefined ? undefined : { serviceCode: 'bms', organizationId });
    if (actionContext.policy.hasSystemOverride) {
      return {
        features: buildDomainFeatures(true),
        policy: actionContext.policy,
      };
    }

    return {
      features: this.buildDomainFeaturesFromPermissionCodes(actionContext.grantedPermissionCodes),
      policy: actionContext.policy,
    };
  }

  async assertContractCapability(user: TokenPayload, capability: BmsDomainAccessCapabilityKey, id: string) {
    const numericId = /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n ? BigInt(id) : null;
    const row = await this.db.client.bmsContract.findFirst({ where: { isActive: true, OR: [
      { contractCode: id }, ...(numericId ? [{ id: numericId }] : []),
    ] }, select: { ownerOrganizationId: true } });
    if (!row) throw new NotFoundException('BMS contract not found');
    const scope = await this.businessOrganizationScope(user);
    const context = await this.accessFoundationService.resolveActionPermissionContext(user, { serviceCode: 'bms', organizationId: row.ownerOrganizationId });
    if ((scope !== null && (row.ownerOrganizationId === null || !scope.includes(row.ownerOrganizationId)))
      || (!context.policy.hasSystemOverride && !this.buildDomainFeaturesFromPermissionCodes(context.grantedPermissionCodes)[capability])) {
      throw new ForbiddenException(DOMAIN_CAPABILITY_ERROR_MESSAGES[capability]);
    }
  }

  async assertDomainCapability(
    user: TokenPayload,
    capability: BmsDomainAccessCapabilityKey,
  ): Promise<BmsDomainAccessSnapshot> {
    const snapshot = await this.getDomainAccess(user);
    if (!snapshot.features[capability]) {
      throw new ForbiddenException(DOMAIN_CAPABILITY_ERROR_MESSAGES[capability]);
    }
    return snapshot;
  }

  async assertOperationsCapability(
    user: TokenPayload,
    capability: BmsOperationsCapabilityKey,
  ): Promise<BmsOperationsAccessSnapshot> {
    const snapshot = await this.getOperationsAccess(user);
    if (!snapshot.features[capability]) {
      throw new ForbiddenException(OPERATIONS_CAPABILITY_ERROR_MESSAGES[capability]);
    }
    return snapshot;
  }

  private buildFeaturesFromPermissionCodes(permissionCodes: Set<string>): BmsOpportunityAccessFeatures {
    const canWrite = permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.write);
    const canConfirm = permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.confirm);
    const canAddVersion = permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.manageVersion);
    const canView =
      permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.read)
      || canWrite
      || canConfirm
      || canAddVersion;

    return {
      canViewOpportunity: canView,
      canCreateOpportunity: canWrite,
      canEditOpportunity: canWrite,
      canConfirmOpportunity: canConfirm,
      canAddVersion,
    };
  }

  private buildCustomerFeaturesFromPermissionCodes(permissionCodes: Set<string>): BmsCustomerAccessFeatures {
    const canWrite = permissionCodes.has(BMS_CUSTOMER_PERMISSION_CODES.write);
    const canActivityWrite = permissionCodes.has(BMS_CUSTOMER_PERMISSION_CODES.activityWrite) || canWrite;
    const canActivityRead =
      permissionCodes.has(BMS_CUSTOMER_PERMISSION_CODES.activityRead)
      || canActivityWrite;
    const canView =
      permissionCodes.has(BMS_CUSTOMER_PERMISSION_CODES.read)
      || canWrite
      || canActivityRead;

    return {
      canViewCustomer: canView,
      canCreateCustomer: canWrite,
      canEditCustomer: canWrite,
      canViewCustomerActivity: canActivityRead || canView,
      canCreateCustomerActivity: canActivityWrite,
    };
  }

  private buildDomainFeaturesFromPermissionCodes(permissionCodes: Set<string>): BmsDomainAccessFeatures {
    const canWriteContract = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.contractWrite);
    const canConfirmContract = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.contractConfirm);
    const canWriteBusinessPlan = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.businessPlanWrite);
    const canConfirmBusinessPlan = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.businessPlanConfirm);
    const canWriteCostPlan = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.costPlanWrite);
    const canConfirmCostPlan = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.costPlanConfirm);
    const canConfirmReport = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.reportConfirm);
    const canManageQuoteSettings = permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.quoteSettingsManage);

    return {
      canReadContract: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.contractRead)
        || canWriteContract
        || canConfirmContract,
      canWriteContract,
      canConfirmContract,
      canReadBusinessPlan: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.businessPlanRead)
        || canWriteBusinessPlan
        || canConfirmBusinessPlan,
      canWriteBusinessPlan,
      canConfirmBusinessPlan,
      canDeleteBusinessPlan: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.businessPlanDelete),
      canReadCostPlan: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.costPlanRead)
        || canWriteCostPlan
        || canConfirmCostPlan,
      canWriteCostPlan,
      canConfirmCostPlan,
      canReadReport: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.reportRead) || canConfirmReport,
      canConfirmReport,
      canReadQuoteSettings: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.quoteSettingsRead)
        || canManageQuoteSettings,
      canManageQuoteSettings,
      canReadBusinessYear: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.businessYearRead)
        || permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.businessYearManage),
      canManageBusinessYear: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.businessYearManage),
    };
  }

  private mapOpportunityPermissionsToCustomerCompatCodes(permissionCodes: Set<string>): Set<string> {
    const mappedCodes = new Set(permissionCodes);
    const hasOpportunityWrite = permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.write);
    const hasOpportunityRead =
      permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.read)
      || hasOpportunityWrite
      || permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.confirm)
      || permissionCodes.has(BMS_OPPORTUNITY_PERMISSION_CODES.manageVersion);

    if (hasOpportunityRead) {
      mappedCodes.add(BMS_CUSTOMER_PERMISSION_CODES.read);
      mappedCodes.add(BMS_CUSTOMER_PERMISSION_CODES.activityRead);
    }

    if (hasOpportunityWrite) {
      mappedCodes.add(BMS_CUSTOMER_PERMISSION_CODES.write);
      mappedCodes.add(BMS_CUSTOMER_PERMISSION_CODES.activityWrite);
    }

    return mappedCodes;
  }

  private async findOpportunityRow(id: string): Promise<BmsOpportunityAccessRow | null> {
    const normalizedId = id.trim();
    const numericId = /^\d+$/.test(normalizedId) ? BigInt(normalizedId) : null;

    return this.db.client.bmsOpportunity.findFirst({
      where: {
        isActive: true,
        OR: [
          { opportunityCode: normalizedId },
          ...(numericId ? [{ id: numericId }] : []),
        ],
      },
      select: {
        id: true,
        opportunityCode: true,
        opportunityGroupCode: true,
        ownerName: true,
        ownerUserId: true,
        ownerOrganizationId: true,
      },
    }) as Promise<BmsOpportunityAccessRow | null>;
  }

  private async findCustomerRow(id: string): Promise<BmsCustomerAccessRow | null> {
    const normalizedId = id.trim();
    const numericId = /^\d+$/.test(normalizedId) ? BigInt(normalizedId) : null;

    return this.db.client.bmsCustomer.findFirst({
      where: {
        isActive: true,
        OR: [
          { customerCode: normalizedId },
          ...(numericId ? [{ id: numericId }] : []),
        ],
      },
      select: {
        id: true,
        customerCode: true,
        ownerName: true,
        ownerUserId: true,
        ownerOrganizationId: true,
      },
    }) as Promise<BmsCustomerAccessRow | null>;
  }

  private isOwnerUserMatch(ownerUserId: bigint | null | undefined, user: TokenPayload): boolean {
    return ownerUserId !== null && ownerUserId !== undefined && ownerUserId.toString() === user.userId;
  }

  private isOwnerNameMatch(ownerName: string | null | undefined, user: TokenPayload): boolean {
    const normalizedOwnerName = this.normalizeIdentity(ownerName);
    if (!normalizedOwnerName) {
      return false;
    }

    return [
      user.loginId,
      user.userName,
    ].some((candidate) => this.normalizeIdentity(candidate) === normalizedOwnerName);
  }

  private normalizeIdentity(value: string | null | undefined): string {
    return value?.trim().toLowerCase() ?? '';
  }
}
