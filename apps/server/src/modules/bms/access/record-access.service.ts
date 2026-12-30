import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { BmsOwnerLookupItem, BmsOwnerLookupQuery, BmsParticipantOrganizationOption, BmsRecordAccessEntry, BmsRecordAccessList, BmsRecordShareRequest } from '@ssoo/types/bms';
import { DatabaseService } from '../../../database/database.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsOwnerLookupService } from '../owner-lookup/owner-lookup.service.js';
import { BmsAccessService, type BmsRecordTargetType } from './access.service.js';

const SOURCE = 'bms-record-access';

interface RecordTarget {
  type: BmsRecordTargetType;
  key: string;
  ownerOrganizationId: bigint | null;
  /** A contract created from an opportunity follows that opportunity group's execution team and shares. */
  sourceOpportunityGroupCode: string | null;
}

/**
 * Who sees one opportunity group or contract beyond its division: the execution team (its members), participant
 * organizations (their AM) and assigned users, each with read or write access. Division-wide writers who can also edit
 * the record (opportunity edit or contract write capability) manage the list.
 */
@Injectable()
export class BmsRecordAccessService {
  constructor(private readonly db: DatabaseService, private readonly access: BmsAccessService, private readonly ownerLookup: BmsOwnerLookupService) {}

  async list(user: TokenPayload, type: BmsRecordTargetType, key: string): Promise<BmsRecordAccessList> {
    const target = await this.target(type, key);
    const decision = await this.access.recordDecision(user, target, target.ownerOrganizationId);
    if (!decision.read) throw new ForbiddenException('이 자료를 볼 권한이 없습니다.');
    const rows = await this.db.client.bmsRecordAccess.findMany({
      where: { isActive: true, OR: [
        { targetType: target.type, targetKey: target.key },
        ...(target.sourceOpportunityGroupCode ? [{ targetType: 'opportunity', targetKey: target.sourceOpportunityGroupCode }] : []),
      ] },
      orderBy: [{ accessKind: 'asc' }, { assignedAt: 'asc' }, { id: 'asc' }],
    });
    const orgIds = [...new Set(rows.flatMap((row) => row.orgId === null ? [] : [row.orgId]))];
    const userIds = [...new Set(rows.flatMap((row) => row.userId === null ? [] : [row.userId]))];
    const [organizations, users] = await Promise.all([
      orgIds.length ? this.db.client.organization.findMany({ where: { orgId: { in: orgIds } }, select: { orgId: true, orgName: true } }) : [],
      userIds.length ? this.db.client.user.findMany({ where: { id: { in: userIds } }, select: { id: true, userName: true } }) : [],
    ]);
    const orgName = new Map(organizations.map((organization) => [organization.orgId, organization.orgName]));
    const userName = new Map(users.map((entry) => [entry.id, entry.userName]));
    const inheritedOnly = target.type === 'contract' && target.sourceOpportunityGroupCode !== null;
    const entries: BmsRecordAccessEntry[] = rows
      // A contract from an opportunity shows the opportunity's execution team; its own rows add shares only.
      .filter((row) => !(inheritedOnly && row.targetType === 'contract' && row.accessKind === 'execution_team'))
      .map((row) => ({
        id: row.id.toString(),
        kind: row.accessKind as BmsRecordAccessEntry['kind'],
        orgId: row.orgId?.toString() ?? null,
        orgName: row.orgId === null ? null : orgName.get(row.orgId) ?? null,
        userId: row.userId?.toString() ?? null,
        userName: row.userId === null ? null : userName.get(row.userId) ?? null,
        accessLevel: row.accessLevel === 'write' ? 'write' : 'read',
        assignedAt: row.assignedAt.toISOString(),
        inherited: row.targetType !== target.type,
      }));
    return {
      targetType: target.type, targetKey: target.key, ownerOrganizationId: target.ownerOrganizationId?.toString() ?? null,
      sourceOpportunityGroupCode: target.sourceOpportunityGroupCode, entries, canManage: await this.canManage(user, target),
    };
  }

  async setExecutionTeam(user: TokenPayload, type: BmsRecordTargetType, key: string, orgId: string | null): Promise<BmsRecordAccessList> {
    const target = await this.managedTarget(user, type, key);
    if (target.sourceOpportunityGroupCode) throw new BadRequestException('영업기회에서 전환한 계약의 실행 팀은 영업기회에서 정합니다.');
    const actor = BigInt(user.userId);
    const next = orgId === null ? null : await this.access.resolveExecutionTeam(actor, target.ownerOrganizationId!, orgId);
    await this.db.client.$transaction(async (tx) => {
      const current = await tx.bmsRecordAccess.findFirst({ where: { targetType: target.type, targetKey: target.key, accessKind: 'execution_team', isActive: true } });
      if (current?.orgId === next) return;
      if (current) await tx.bmsRecordAccess.update({ where: { id: current.id }, data: this.release(actor) });
      if (next !== null) {
        await tx.bmsRecordAccess.create({ data: {
          targetType: target.type, targetKey: target.key, accessKind: 'execution_team', orgId: next,
          createdBy: actor, updatedBy: actor, lastSource: SOURCE, lastActivity: 'bms.record-access.execution-team.set',
        } });
      }
    });
    return this.list(user, type, key);
  }

  async addShare(user: TokenPayload, type: BmsRecordTargetType, key: string, request: BmsRecordShareRequest): Promise<BmsRecordAccessList> {
    const target = await this.managedTarget(user, type, key);
    const actor = BigInt(user.userId);
    if (request.accessLevel !== 'read' && request.accessLevel !== 'write') throw new BadRequestException('접근 수준은 조회 또는 수정입니다.');
    let orgId: bigint | null = null;
    let userId: bigint | null = null;
    if (request.kind === 'participant_org') {
      orgId = this.parseId(request.orgId, '참여 조직을 선택해 주세요.');
      if (orgId === target.ownerOrganizationId) throw new BadRequestException('소유 사업부는 참여 조직으로 지정하지 않습니다.');
      const active = await this.db.client.organization.count({ where: { orgId, isActive: true, orgClass: 'permanent', scope: 'internal' } });
      if (!active) throw new BadRequestException('사용 중인 내부 조직만 참여 조직으로 지정할 수 있습니다.');
    } else if (request.kind === 'assigned_user') {
      userId = this.parseId(request.userId, '할당할 직원을 선택해 주세요.');
      const active = await this.db.client.user.count({ where: { id: userId, isActive: true } });
      if (!active) throw new BadRequestException('사용 중인 직원만 할당할 수 있습니다.');
    } else {
      throw new BadRequestException('공유 대상은 참여 조직 또는 할당 직원입니다.');
    }
    const duplicate = await this.db.client.bmsRecordAccess.count({ where: {
      targetType: target.type, targetKey: target.key, isActive: true, accessKind: request.kind, ...(orgId !== null ? { orgId } : { userId }),
    } });
    if (duplicate) throw new ConflictException('이미 공유된 대상입니다. 접근 수준을 바꾸려면 해제 후 다시 지정해 주세요.');
    await this.db.client.bmsRecordAccess.create({ data: {
      targetType: target.type, targetKey: target.key, accessKind: request.kind, orgId, userId, accessLevel: request.accessLevel,
      createdBy: actor, updatedBy: actor, lastSource: SOURCE, lastActivity: 'bms.record-access.share.add',
    } });
    return this.list(user, type, key);
  }

  async removeShare(user: TokenPayload, type: BmsRecordTargetType, key: string, shareId: string): Promise<BmsRecordAccessList> {
    const target = await this.managedTarget(user, type, key);
    const id = this.parseId(shareId, '해제할 공유 대상이 올바르지 않습니다.');
    const row = await this.db.client.bmsRecordAccess.findFirst({ where: { id, targetType: target.type, targetKey: target.key, isActive: true } });
    if (!row || row.accessKind === 'execution_team') throw new NotFoundException('해제할 공유 대상이 없습니다.');
    await this.db.client.bmsRecordAccess.update({ where: { id }, data: this.release(BigInt(user.userId)) });
    return this.list(user, type, key);
  }

  /** Active internal organizations for the participant organization picker (people who manage shares only). */
  async participantOrganizations(user: TokenPayload): Promise<BmsParticipantOrganizationOption[]> {
    await this.assertShareManager(user);
    const organizations = await this.db.client.organization.findMany({
      where: { isActive: true, orgClass: 'permanent', scope: 'internal' },
      select: { orgId: true, orgName: true, orgType: true, parentOrgId: true }, orderBy: [{ orgName: 'asc' }],
    });
    const nameById = new Map(organizations.map((organization) => [organization.orgId, organization.orgName]));
    return organizations.map((organization) => ({
      id: organization.orgId.toString(), name: organization.orgName, orgType: organization.orgType,
      parentName: organization.parentOrgId === null ? null : nameById.get(organization.parentOrgId) ?? null,
    }));
  }

  /** Active users for the assigned user picker (people who manage shares only). */
  async userCandidates(user: TokenPayload, query: BmsOwnerLookupQuery): Promise<BmsOwnerLookupItem[]> {
    await this.assertShareManager(user);
    return this.ownerLookup.findCandidates(query);
  }

  private async assertShareManager(user: TokenPayload) {
    const access = await this.access.accessScope(user);
    if (access.unrestricted) return;
    if (![...access.scope.divisions.values()].some((division) => division.write)) {
      throw new ForbiddenException('사업부 작성 범위가 있는 사람만 공유 대상을 지정할 수 있습니다.');
    }
    // R4-S3: 조직 범위만으로는 관리하지 않는다. 영업기회 수정이나 계약 작성 기능 권한이 있어야 한다(조회자 제외).
    const [opportunity, domain] = await Promise.all([this.access.getGlobalOpportunityAccess(user), this.access.getDomainAccess(user)]);
    if (!opportunity.features.canEditOpportunity && !domain.features.canWriteContract) {
      throw new ForbiddenException('영업기회 수정이나 계약 작성 권한이 있는 사람만 공유 대상을 지정할 수 있습니다.');
    }
  }

  private async managedTarget(user: TokenPayload, type: BmsRecordTargetType, key: string): Promise<RecordTarget> {
    const target = await this.target(type, key);
    if (!await this.canManage(user, target)) throw new ForbiddenException('소유 사업부의 작성 권한이 있는 사람만 공유 대상을 바꿀 수 있습니다.');
    if (target.ownerOrganizationId === null) throw new BadRequestException('소유 사업부가 없는 이전 자료는 공유 대상을 지정할 수 없습니다.');
    return target;
  }

  private async canManage(user: TokenPayload, target: RecordTarget): Promise<boolean> {
    const access = await this.access.accessScope(user);
    if (access.unrestricted) return true;
    if (target.ownerOrganizationId === null || access.scope.divisions.get(target.ownerOrganizationId)?.write !== true) return false;
    // R4-S3: 소유 사업부 작성 범위에 더해 그 자료의 편집 기능 권한이 있어야 한다.
    return this.canEditRecord(user, target);
  }

  private async canEditRecord(user: TokenPayload, target: RecordTarget): Promise<boolean> {
    if (target.type === 'opportunity') {
      const latest = await this.db.client.bmsOpportunity.findFirst({
        where: { opportunityGroupCode: target.key, isActive: true }, orderBy: { id: 'desc' }, select: { opportunityCode: true },
      });
      if (!latest) return false;
      return (await this.access.getOpportunityAccess(latest.opportunityCode, user)).features.canEditOpportunity;
    }
    try {
      await this.access.assertContractCapability(user, 'canWriteContract', target.key);
      return true;
    } catch (error) {
      if (error instanceof ForbiddenException) return false;
      throw error;
    }
  }

  private async target(type: BmsRecordTargetType, key: string): Promise<RecordTarget> {
    if (type === 'opportunity') {
      const row = await this.db.client.bmsOpportunity.findFirst({ where: { opportunityGroupCode: key, isActive: true }, select: { ownerOrganizationId: true } });
      if (!row) throw new NotFoundException('BMS opportunity not found');
      return { type, key, ownerOrganizationId: row.ownerOrganizationId, sourceOpportunityGroupCode: null };
    }
    const row = await this.db.client.bmsContract.findFirst({ where: { contractCode: key, isActive: true }, select: { ownerOrganizationId: true, sourceOpportunityCode: true } });
    if (!row) throw new NotFoundException('BMS contract not found');
    const source = row.sourceOpportunityCode
      ? await this.db.client.bmsOpportunity.findFirst({ where: { opportunityCode: row.sourceOpportunityCode }, select: { opportunityGroupCode: true } })
      : null;
    return { type, key, ownerOrganizationId: row.ownerOrganizationId, sourceOpportunityGroupCode: source?.opportunityGroupCode ?? null };
  }

  private release(actor: bigint) {
    return { isActive: false, releasedAt: new Date(), updatedBy: actor, lastSource: SOURCE, lastActivity: 'bms.record-access.release' };
  }

  private parseId(value: string | undefined, message: string): bigint {
    if (!value || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) throw new BadRequestException(message);
    return BigInt(value);
  }
}
