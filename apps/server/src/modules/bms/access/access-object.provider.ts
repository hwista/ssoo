import { Injectable, type OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service.js';
import { AccessObjectRegistry } from '../../common/access/access-object-registry.js';
import { participationId } from '../../common/onboarding/participation-write.service.js';

@Injectable()
export class BmsAccessObjectProvider implements OnModuleInit {
  constructor(private readonly db: DatabaseService, private readonly registry: AccessObjectRegistry) {}
  onModuleInit() {
    this.registry.register({ application: 'bms', type: 'bms.opportunity', label: '영업기회', search: async query => {
      const rows = await this.db.client.bmsOpportunity.findMany({ where: { isActive: true, opportunityName: { contains: query, mode: 'insensitive' } }, select: { id: true, opportunityName: true }, orderBy: { id: 'desc' }, take: 30 });
      return rows.map(row => ({ id: row.id.toString(), label: row.opportunityName }));
    }, resolve: async id => {
      const row = await this.db.client.bmsOpportunity.findFirst({ where: { id: participationId(id), isActive: true }, select: { id: true, opportunityName: true, opportunityCode: true, ownerOrganizationId: true } });
      return row ? { id: row.id.toString(), label: row.opportunityName, inspectionObjectId: row.opportunityCode, organizationId: row.ownerOrganizationId?.toString() ?? null } : null;
    } });
    this.registry.register({ application: 'bms', type: 'bms.customer', label: '고객', search: async query => {
      const rows = await this.db.client.bmsCustomer.findMany({ where: { isActive: true, customerName: { contains: query, mode: 'insensitive' } }, select: { id: true, customerName: true }, orderBy: { id: 'desc' }, take: 30 });
      return rows.map(row => ({ id: row.id.toString(), label: row.customerName }));
    }, resolve: async id => {
      const row = await this.db.client.bmsCustomer.findFirst({ where: { id: participationId(id), isActive: true }, select: { id: true, customerName: true, customerCode: true, ownerOrganizationId: true } });
      return row ? { id: row.id.toString(), label: row.customerName, inspectionObjectId: row.customerCode, organizationId: row.ownerOrganizationId?.toString() ?? null } : null;
    } });
  }
}
