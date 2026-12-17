import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  BmsCustomerAccessFeatures,
  BmsCustomerAccessSnapshot,
  BmsCustomerGlobalAccessSnapshot,
  BmsDomainAccessFeatures,
  BmsDomainAccessSnapshot,
  BmsExecutionTeamOptions,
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
import { resolveBmsOrganizationScope, type BmsOrganizationScope, type BmsOrgUnitRow } from './organization-scope.js';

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
  laborUnitPriceRead: 'bms.labor-unit-price.read',
  laborUnitPriceManage: 'bms.labor-unit-price.manage',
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
  canReadLaborUnitPrice: 'BMS 내부인력 단가를 조회할 권한이 없습니다.',
  canManageLaborUnitPrice: 'BMS 내부인력 단가를 관리할 권한이 없습니다.',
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
  canReadLaborUnitPrice: enabled,
  canManageLaborUnitPrice: enabled,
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

/** Division-level data (plans, cost plans, reports) is written only by people with division-wide write scope. */
const DIVISION_WRITE_CAPABILITIES = new Set<BmsDomainAccessCapabilityKey>([
  'canWriteBusinessPlan', 'canConfirmBusinessPlan', 'canDeleteBusinessPlan', 'canWriteCostPlan', 'canConfirmCostPlan', 'canConfirmReport',
]);
const RECORD_WRITE_OPPORTUNITY_FEATURES: Array<keyof BmsOpportunityAccessFeatures> = ['canCreateOpportunity', 'canEditOpportunity', 'canConfirmOpportunity', 'canAddVersion'];
const RECORD_WRITE_CONTRACT_CAPABILITIES = new Set<BmsDomainAccessCapabilityKey>(['canWriteContract', 'canConfirmContract']);

export type BmsRecordTargetType = 'opportunity' | 'contract';

export interface BmsAccessScope {
  /** Platform administrators and migrated legacy accounts keep the unscoped policy. */
  unrestricted: boolean;
  scope: BmsOrganizationScope;
  units: BmsOrgUnitRow[];
  /** Memberships with an active BMS approval grant (assigned-user shares take the role from these). */
  grantedOrgIds: bigint[];
}

export interface BmsRecordDecision {
  read: boolean;
  write: boolean;
  /** Membership whose BMS approval supplies the role; null keeps the unscoped (owner organization) evaluation. */
  via: bigint | null;
}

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

  /** Divisions whose division-level data the person reads; null keeps the unscoped legacy/administrator policy. */
  async businessOrganizationScope(user: TokenPayload): Promise<bigint[] | null> {
    const access = await this.accessScope(user);
    return access.unrestricted ? null : [...access.scope.divisionData.keys()];
  }

  /** Scope from BMS-approved memberships, the explicit BMS organization mapping and the organization tree. */
  async accessScope(user: TokenPayload): Promise<BmsAccessScope> {
    const userId = BigInt(user.userId);
    const unrestricted = await this.accessFoundationService.getBusinessOrganizationScope(userId, 'bms') === null;
    const [grants, memberships, nodes, mappings] = await Promise.all([
      this.admission.grants(userId),
      this.db.client.userOrganizationRelation.findMany({ where: activeMembershipWhere(userId), select: { orgId: true, isLeader: true, positionCode: true } }),
      this.db.client.organization.findMany({ where: { isActive: true, orgClass: 'permanent' }, select: { orgId: true, parentOrgId: true } }),
      this.db.client.bmsOrgUnit.findMany({ where: { isActive: true }, select: { orgId: true, divisionOrgId: true } }),
    ]);
    const activeOrgIds = new Set(nodes.map((node) => node.orgId));
    const units = mappings.filter((unit) => activeOrgIds.has(unit.orgId) && activeOrgIds.has(unit.divisionOrgId));
    const grantedOrgIds = [...new Set(grants.flatMap((grant) => grant.serviceCode === 'bms' && grant.sourceCode === 'approval' && grant.orgId !== null ? [grant.orgId] : []))];
    const approved = memberships.filter((membership) => grantedOrgIds.includes(membership.orgId))
      .map((membership) => ({ orgId: membership.orgId, isLeader: membership.isLeader, duty: membership.positionCode }));
    return { unrestricted, scope: resolveBmsOrganizationScope(approved, units, nodes), units, grantedOrgIds };
  }

  /**
   * The BMS default division is the division mapped to the primary (or sole) membership, when the person reads it.
   * Leaders above divisions have no default; they choose among `divisionOptions`.
   */
  async myDivision(user: TokenPayload): Promise<Array<{ id: string; name: string }>> {
    const userId = BigInt(user.userId);
    const memberships = await this.db.client.userOrganizationRelation.findMany({
      where: activeMembershipWhere(userId),
      select: { orgId: true, isPrimary: true },
    });
    const primary = memberships.filter((membership) => membership.isPrimary);
    const candidates = primary.length ? primary : memberships;
    if (candidates.length !== 1) return [];
    const access = await this.accessScope(user);
    const divisionOrgId = access.units.find((unit) => unit.orgId === candidates[0].orgId)?.divisionOrgId;
    if (divisionOrgId === undefined) return [];
    if (!access.unrestricted && !access.scope.divisionData.has(divisionOrgId)) return [];
    const division = await this.db.client.organization.findFirst({ where: { orgId: divisionOrgId, isActive: true }, select: { orgId: true, orgName: true } });
    return division ? [{ id: division.orgId.toString(), name: division.orgName }] : [];
  }

  /** Divisions the person reads, for leaders who choose a division. Administrators see every mapped division. */
  async divisionOptions(user: TokenPayload): Promise<Array<{ id: string; name: string; canWrite: boolean }>> {
    const access = await this.accessScope(user);
    const divisionIds = access.unrestricted
      ? access.units.filter((unit) => unit.orgId === unit.divisionOrgId).map((unit) => unit.orgId)
      : [...access.scope.divisionData.keys()];
    if (!divisionIds.length) return [];
    const organizations = await this.db.client.organization.findMany({ where: { orgId: { in: divisionIds }, isActive: true }, select: { orgId: true, orgName: true }, orderBy: { orgName: 'asc' } });
    return organizations.map((organization) => ({
      id: organization.orgId.toString(), name: organization.orgName,
      canWrite: access.unrestricted || access.scope.divisions.get(organization.orgId)?.write === true,
    }));
  }

  /**
   * Division that owns a new opportunity or contract: one the person writes for, or the team member's own division.
   * Customers are the division's shared master and pass `includeTeams: false`: only division-wide writers add them.
   */
  async resolveRecordDivision(
    userId: bigint, requestedId: string | null | undefined, tx?: Parameters<PlatformAdmissionService['resolveBusinessOrganization']>[3], includeTeams = true,
  ): Promise<bigint> {
    const user = await this.actorForUser(userId);
    const access = await this.accessScope(user);
    if (access.unrestricted) return this.admission.resolveBusinessOrganization(userId, 'bms', requestedId, tx);
    requestedId ??= undefined;
    const candidates = [...new Set([
      ...[...access.scope.divisions].filter(([, division]) => division.write).map(([id]) => id),
      ...(includeTeams ? [...access.scope.teams.values()].map((team) => team.divisionOrgId) : []),
    ])];
    if (requestedId === undefined && candidates.length === 1) return candidates[0];
    const id = this.parseOrganizationId(requestedId, '자료를 소유할 사업부를 선택해 주세요.');
    if (!candidates.includes(id)) throw new ForbiddenException({ code: 'BUSINESS_ORGANIZATION_FORBIDDEN', message: '이 사업부에 자료를 등록할 권한이 없습니다.' });
    return id;
  }

  /**
   * Execution team for a new opportunity or contract in a division. A team member's records belong to their own team;
   * division-wide writers may name any BMS organization of the division, or none.
   */
  async resolveExecutionTeam(userId: bigint, divisionOrgId: bigint, requestedId: string | null | undefined): Promise<bigint | null> {
    const access = await this.accessScope(await this.actorForUser(userId));
    const ownTeams = [...access.scope.teams].filter(([, team]) => team.divisionOrgId === divisionOrgId).map(([id]) => id);
    const divisionWriter = access.unrestricted || access.scope.divisions.get(divisionOrgId)?.write === true;
    if (requestedId === undefined || requestedId === null || requestedId === '') {
      if (divisionWriter) return null;
      if (ownTeams.length === 1) return ownTeams[0];
      throw new BadRequestException({ code: 'EXECUTION_TEAM_REQUIRED', message: '실행 팀을 선택해 주세요.' });
    }
    const id = this.parseOrganizationId(requestedId, '실행 팀이 올바르지 않습니다.');
    // The division itself is no execution team: leaving the team empty is the division working directly.
    if (id === divisionOrgId || !access.units.some((unit) => unit.orgId === id && unit.divisionOrgId === divisionOrgId)) {
      throw new BadRequestException({ code: 'EXECUTION_TEAM_OUTSIDE_DIVISION', message: '실행 팀은 같은 사업부에 연결된 BMS 조직이어야 합니다.' });
    }
    if (!divisionWriter && !ownTeams.includes(id)) throw new ForbiddenException({ code: 'EXECUTION_TEAM_FORBIDDEN', message: '본인 팀만 실행 팀으로 지정할 수 있습니다.' });
    return id;
  }

  /**
   * Execution team choices for a new record in a division. Team members get their own team(s) and must pick one;
   * division-wide writers get every other BMS organization of the division and may leave it empty (the division works directly).
   */
  async executionTeamOptions(user: TokenPayload, divisionOrgId: bigint): Promise<BmsExecutionTeamOptions> {
    const access = await this.accessScope(user);
    const divisionWriter = access.unrestricted || access.scope.divisions.get(divisionOrgId)?.write === true;
    const ids = divisionWriter
      ? access.units.filter((unit) => unit.divisionOrgId === divisionOrgId && unit.orgId !== divisionOrgId).map((unit) => unit.orgId)
      : [...access.scope.teams].filter(([, team]) => team.divisionOrgId === divisionOrgId).map(([id]) => id);
    const organizations = ids.length ? await this.db.client.organization.findMany({
      where: { orgId: { in: ids }, isActive: true }, select: { orgId: true, orgName: true }, orderBy: { orgName: 'asc' },
    }) : [];
    return { required: !divisionWriter, items: organizations.map((organization) => ({ id: organization.orgId.toString(), name: organization.orgName })) };
  }

  /** Records the execution team of a new opportunity group or stand-alone contract inside the creating transaction. */
  async assignExecutionTeam(
    tx: { bmsRecordAccess: { create(args: { data: { targetType: string; targetKey: string; accessKind: string; orgId: bigint; createdBy: bigint; updatedBy: bigint; lastSource: string; lastActivity: string } }): Promise<unknown> } },
    target: { type: BmsRecordTargetType; key: string }, divisionOrgId: bigint, requestedId: string | null | undefined, userId: bigint,
  ): Promise<bigint | null> {
    const orgId = await this.resolveExecutionTeam(userId, divisionOrgId, requestedId);
    if (orgId === null) return null;
    await tx.bmsRecordAccess.create({ data: {
      targetType: target.type, targetKey: target.key, accessKind: 'execution_team', orgId, createdBy: userId, updatedBy: userId,
      lastSource: 'bms-record-access', lastActivity: 'bms.record-access.execution-team.create',
    } });
    return orgId;
  }

  /**
   * Read/write decision for one opportunity group or contract, including execution team and shares.
   * `key` is the opportunity group code or contract code; a contract also takes the shares of its source opportunity group.
   */
  async recordDecision(user: TokenPayload, target: { type: BmsRecordTargetType; key: string; sourceOpportunityGroupCode?: string | null }, ownerOrganizationId: bigint | null, access?: BmsAccessScope): Promise<BmsRecordDecision> {
    const resolved = access ?? await this.accessScope(user);
    if (resolved.unrestricted) return { read: true, write: true, via: null };
    const decision: BmsRecordDecision = { read: false, write: false, via: null };
    const allow = (write: boolean, via: bigint) => {
      if (!decision.read || (write && !decision.write)) decision.via = via;
      decision.read = true;
      decision.write ||= write;
    };
    const division = ownerOrganizationId === null ? undefined : resolved.scope.divisions.get(ownerOrganizationId);
    if (division) allow(division.write, division.via);
    const rows = await this.db.client.bmsRecordAccess.findMany({
      where: { isActive: true, OR: [
        { targetType: target.type, targetKey: target.key },
        ...(target.sourceOpportunityGroupCode ? [{ targetType: 'opportunity', targetKey: target.sourceOpportunityGroupCode }] : []),
      ] },
      select: { accessKind: true, orgId: true, userId: true, accessLevel: true },
    });
    for (const row of rows) {
      if (row.accessKind === 'execution_team' && row.orgId !== null && resolved.scope.teams.has(row.orgId)) allow(true, row.orgId);
      else if (row.accessKind === 'participant_org' && row.orgId !== null && resolved.scope.amOrgIds.has(row.orgId)) allow(row.accessLevel === 'write', row.orgId);
      else if (row.accessKind === 'assigned_user' && row.userId?.toString() === user.userId && resolved.grantedOrgIds.length) allow(row.accessLevel === 'write', resolved.grantedOrgIds[0]);
    }
    return decision;
  }

  /**
   * List filter for opportunities or contracts: division-wide divisions plus the records reached through execution team or
   * shares. A contract is also reached through the opportunity it came from. Null keeps the unscoped policy.
   */
  async recordVisibility(user: TokenPayload, type: BmsRecordTargetType): Promise<{ divisionIds: bigint[]; keys: string[] } | null> {
    const access = await this.accessScope(user);
    if (access.unrestricted) return null;
    const reach = [
      ...(access.scope.teams.size ? [{ accessKind: 'execution_team', orgId: { in: [...access.scope.teams.keys()] } }] : []),
      ...(access.scope.amOrgIds.size ? [{ accessKind: 'participant_org', orgId: { in: [...access.scope.amOrgIds] } }] : []),
      { accessKind: 'assigned_user', userId: BigInt(user.userId) },
    ];
    const rows = await this.db.client.bmsRecordAccess.findMany({
      where: { isActive: true, targetType: { in: type === 'contract' ? ['contract', 'opportunity'] : ['opportunity'] }, OR: reach },
      select: { targetType: true, targetKey: true },
    });
    const keys = new Set(rows.filter((row) => row.targetType === type).map((row) => row.targetKey));
    if (type === 'contract') {
      const groups = [...new Set(rows.filter((row) => row.targetType === 'opportunity').map((row) => row.targetKey))];
      if (groups.length) {
        const opportunities = await this.db.client.bmsOpportunity.findMany({ where: { opportunityGroupCode: { in: groups } }, select: { opportunityCode: true } });
        const contracts = opportunities.length ? await this.db.client.bmsContract.findMany({
          where: { sourceOpportunityCode: { in: opportunities.map((row) => row.opportunityCode) } }, select: { contractCode: true },
        }) : [];
        for (const contract of contracts) keys.add(contract.contractCode);
      }
    }
    return { divisionIds: [...access.scope.divisions.keys()], keys: [...keys] };
  }

  private parseOrganizationId(value: string | undefined, message: string): bigint {
    if (!value || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) {
      throw new BadRequestException({ code: 'BUSINESS_ORGANIZATION_REQUIRED', message });
    }
    return BigInt(value);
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
    const access = await this.getDomainAccess(user, organizationId);
    if (!access.features[capability]) throw new ForbiddenException(DOMAIN_CAPABILITY_ERROR_MESSAGES[capability]);
  }

  async actorForUser(userId?: bigint): Promise<TokenPayload> {
    if (!userId) throw new ForbiddenException('BMS 작업자 인증이 필요합니다.');
    const user = await this.db.client.user.findUnique({ where: { id: userId }, select: { authAccount: { select: { loginId: true } }, userName: true, isActive: true } });
    if (!user?.isActive || !user.authAccount) throw new ForbiddenException('BMS 작업자 인증이 필요합니다.');
    return { userId: userId.toString(), loginId: user.authAccount.loginId, userName: user.userName };
  }

  /** Division for division-level writes (plans, cost plans, report confirmation): one with division-wide write scope. */
  async resolveWriteOrganization(userId: bigint | undefined, requestedId: string | undefined, capability: BmsDomainAccessCapabilityKey) {
    const user = await this.actorForUser(userId);
    const access = await this.accessScope(user);
    let organizationId: bigint;
    if (access.unrestricted) organizationId = await this.admission.resolveBusinessOrganization(BigInt(user.userId), 'bms', requestedId);
    else {
      const writable = [...access.scope.divisions].filter(([, division]) => division.write).map(([id]) => id);
      if (requestedId === undefined && writable.length === 1) organizationId = writable[0];
      else {
        organizationId = this.parseOrganizationId(requestedId, '자료를 소유할 사업부를 선택해 주세요.');
        if (!access.scope.divisionData.has(organizationId)) throw new ForbiddenException({ code: 'BUSINESS_ORGANIZATION_FORBIDDEN', message: '해당 사업부의 BMS 이용 승인이 필요합니다.' });
      }
    }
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

    const features = this.buildFeaturesFromPermissionCodes(actionContext.grantedPermissionCodes);
    // Creating needs a division to own the record: one written division-wide, or the person's own team.
    const access = await this.accessScope(user);
    if (!access.unrestricted && ![...access.scope.divisions.values()].some((division) => division.write) && !access.scope.teams.size) {
      features.canCreateOpportunity = false;
    }
    return {
      features,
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

    const decision = await this.recordDecision(user, { type: 'opportunity', key: row.opportunityGroupCode }, row.ownerOrganizationId ?? null);
    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user, { serviceCode: 'bms', organizationId: decision.via ?? row.ownerOrganizationId ?? null });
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
      // The membership organization that reaches the record: its grants apply, as in the action context above.
      targetOrganizationId: decision.via ?? row.ownerOrganizationId ?? null,
      actionContext,
      domainGrantedPermissionCodes,
    });

    const features = decision.read ? this.buildFeaturesFromPermissionCodes(objectContext.grantedPermissionCodes) : buildOpportunityFeatures(false);
    if (!decision.write) for (const feature of RECORD_WRITE_OPPORTUNITY_FEATURES) features[feature] = false;
    return {
      opportunityId: row.opportunityCode,
      groupId: row.opportunityGroupCode,
      features,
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

    const features = this.buildCustomerFeaturesFromPermissionCodes(
      this.mapOpportunityPermissionsToCustomerCompatCodes(actionContext.grantedPermissionCodes),
    );
    // Customers are added by people who write for a whole division.
    const access = await this.accessScope(user);
    if (!access.unrestricted && ![...access.scope.divisions.values()].some((division) => division.write)) features.canCreateCustomer = false;
    return {
      features,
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

    const access = await this.accessScope(user);
    const owner = row.ownerOrganizationId ?? null;
    const via = access.unrestricted || owner === null ? owner : access.scope.divisionData.get(owner) ?? null;
    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(user, { serviceCode: 'bms', organizationId: via });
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
      targetOrganizationId: via,
      actionContext,
      domainGrantedPermissionCodes,
    });

    // Customers are the division's shared master: everyone in the division reads them; division-wide writers maintain them.
    const withinOrganization = access.unrestricted || (owner !== null && access.scope.divisionData.has(owner));
    const canMaintain = access.unrestricted || (owner !== null && access.scope.divisions.get(owner)?.write === true);
    const features = withinOrganization ? this.buildCustomerFeaturesFromPermissionCodes(objectContext.grantedPermissionCodes) : buildCustomerFeatures(false);
    if (!canMaintain) Object.assign(features, { canCreateCustomer: false, canEditCustomer: false, canCreateCustomerActivity: false });
    return {
      customerId: row.id.toString(),
      customerCode: row.customerCode,
      features,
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

  /**
   * Domain features, globally or for one division. For a division the role comes from the membership that reaches it;
   * without division-wide write scope, division-level writes are off, and a division outside the scope gives no features.
   */
  async getDomainAccess(user: TokenPayload, organizationId?: bigint | null): Promise<BmsDomainAccessSnapshot> {
    const access = organizationId === undefined ? null : await this.accessScope(user);
    const scoped = access !== null && !access.unrestricted;
    const via = scoped && organizationId !== null && organizationId !== undefined ? access.scope.divisionData.get(organizationId) : undefined;
    const actionContext = await this.accessFoundationService.resolveActionPermissionContext(
      user, organizationId === undefined ? undefined : { serviceCode: 'bms', organizationId: scoped ? via ?? null : organizationId },
    );
    if (actionContext.policy.hasSystemOverride) {
      return {
        features: buildDomainFeatures(true),
        policy: actionContext.policy,
      };
    }
    if (scoped && via === undefined) return { features: buildDomainFeatures(false), policy: actionContext.policy };

    const features = this.buildDomainFeaturesFromPermissionCodes(actionContext.grantedPermissionCodes);
    if (scoped && organizationId && !access.scope.divisions.get(organizationId)?.write) {
      for (const capability of DIVISION_WRITE_CAPABILITIES) features[capability] = false;
    }
    return { features, policy: actionContext.policy };
  }

  async assertContractCapability(user: TokenPayload, capability: BmsDomainAccessCapabilityKey, id: string) {
    const numericId = /^[1-9]\d{0,18}$/.test(id) && BigInt(id) <= 9223372036854775807n ? BigInt(id) : null;
    const row = await this.db.client.bmsContract.findFirst({ where: { isActive: true, OR: [
      { contractCode: id }, ...(numericId ? [{ id: numericId }] : []),
    ] }, select: { ownerOrganizationId: true, contractCode: true, sourceOpportunityCode: true } });
    if (!row) throw new NotFoundException('BMS contract not found');
    const decision = await this.recordDecision(user, { type: 'contract', key: row.contractCode, sourceOpportunityGroupCode: await this.opportunityGroupOf(row.sourceOpportunityCode) }, row.ownerOrganizationId);
    const context = await this.accessFoundationService.resolveActionPermissionContext(user, { serviceCode: 'bms', organizationId: decision.via ?? row.ownerOrganizationId });
    if (context.policy.hasSystemOverride) return;
    const allowed = decision.read && this.buildDomainFeaturesFromPermissionCodes(context.grantedPermissionCodes)[capability]
      && (decision.write || !RECORD_WRITE_CONTRACT_CAPABILITIES.has(capability));
    if (!allowed) throw new ForbiddenException(DOMAIN_CAPABILITY_ERROR_MESSAGES[capability]);
  }

  private async opportunityGroupOf(opportunityCode: string | null): Promise<string | null> {
    if (!opportunityCode) return null;
    const row = await this.db.client.bmsOpportunity.findFirst({ where: { opportunityCode }, select: { opportunityGroupCode: true } });
    return row?.opportunityGroupCode ?? null;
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
      canReadLaborUnitPrice: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.laborUnitPriceRead)
        || permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.laborUnitPriceManage),
      canManageLaborUnitPrice: permissionCodes.has(BMS_DOMAIN_PERMISSION_CODES.laborUnitPriceManage),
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
