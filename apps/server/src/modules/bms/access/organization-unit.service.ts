import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { BmsOrganizationUnit } from '@ssoo/types/bms';
import { DatabaseService } from '../../../database/database.service.js';

const SOURCE = 'bms-organization-unit';

/**
 * BMS organization mapping (docs/bms/planning/2026-12-11-organization-scope-design.md): which organization uses BMS and
 * which organization acts as its BMS division. The mapping is explicit; the organization type is only shown.
 */
@Injectable()
export class BmsOrganizationUnitService {
  constructor(private readonly db: DatabaseService) {}

  async list(): Promise<BmsOrganizationUnit[]> {
    const [organizations, units] = await Promise.all([
      this.db.client.organization.findMany({
        where: { isActive: true, orgClass: 'permanent', scope: 'internal' },
        select: { orgId: true, orgName: true, orgType: true, parentOrgId: true }, orderBy: [{ orgName: 'asc' }],
      }),
      this.db.client.bmsOrgUnit.findMany({ where: { isActive: true }, select: { orgId: true, divisionOrgId: true } }),
    ]);
    const nameById = new Map(organizations.map((organization) => [organization.orgId, organization.orgName]));
    const divisionByOrg = new Map(units.filter((unit) => nameById.has(unit.orgId)).map((unit) => [unit.orgId, unit.divisionOrgId]));
    return organizations.map((organization) => {
      const divisionOrgId = divisionByOrg.get(organization.orgId) ?? null;
      return {
        orgId: organization.orgId.toString(),
        orgName: organization.orgName,
        orgType: organization.orgType,
        parentOrgId: organization.parentOrgId?.toString() ?? null,
        divisionOrgId: divisionOrgId?.toString() ?? null,
        divisionName: divisionOrgId === null ? null : nameById.get(divisionOrgId) ?? null,
        isDivision: divisionOrgId === organization.orgId,
        memberCount: [...divisionByOrg].filter(([orgId, division]) => division === organization.orgId && orgId !== organization.orgId).length,
      };
    });
  }

  /** Maps an organization to a division (itself makes it a division), or removes the mapping with null. */
  async set(orgId: bigint, divisionOrgId: bigint | null, operatorUserId: bigint): Promise<BmsOrganizationUnit[]> {
    await this.db.client.$transaction(async (tx) => {
      const organization = await tx.organization.findFirst({ where: { orgId, isActive: true, orgClass: 'permanent', scope: 'internal' }, select: { orgId: true } });
      if (!organization) throw new NotFoundException('사용 중인 내부 조직이 아닙니다.');
      const current = await tx.bmsOrgUnit.findUnique({ where: { orgId } });
      const wasDivision = current?.isActive === true && current.divisionOrgId === orgId;
      if (wasDivision && divisionOrgId !== orgId) {
        const members = await tx.bmsOrgUnit.count({ where: { divisionOrgId: orgId, isActive: true, orgId: { not: orgId } } });
        if (members > 0) throw new ConflictException(`이 사업부에 연결된 조직 ${members}개를 먼저 다른 사업부로 옮기거나 해제해 주세요.`);
      }
      if (divisionOrgId !== null && divisionOrgId !== orgId) {
        const division = await tx.bmsOrgUnit.findUnique({ where: { orgId: divisionOrgId } });
        if (!division?.isActive || division.divisionOrgId !== divisionOrgId) throw new BadRequestException('BMS 사업부로 지정된 조직에만 연결할 수 있습니다.');
        const active = await tx.organization.count({ where: { orgId: divisionOrgId, isActive: true, orgClass: 'permanent' } });
        if (!active) throw new BadRequestException('사용 중인 조직에만 연결할 수 있습니다.');
      }
      const audit = { updatedBy: operatorUserId, lastSource: SOURCE, lastActivity: divisionOrgId === null ? 'bms.organization-unit.remove' : 'bms.organization-unit.set' };
      if (divisionOrgId === null) {
        if (current?.isActive) await tx.bmsOrgUnit.update({ where: { orgId }, data: { isActive: false, ...audit } });
        return;
      }
      if (current) {
        if (!current.isActive || current.divisionOrgId !== divisionOrgId) await tx.bmsOrgUnit.update({ where: { orgId }, data: { divisionOrgId, isActive: true, ...audit } });
        return;
      }
      await tx.bmsOrgUnit.create({ data: { orgId, divisionOrgId, createdBy: operatorUserId, ...audit } });
    });
    return this.list();
  }
}
