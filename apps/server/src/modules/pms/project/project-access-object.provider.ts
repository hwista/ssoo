import { Injectable, type OnModuleInit } from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service.js';
import { AccessObjectRegistry } from '../../common/access/access-object-registry.js';
import { participationId } from '../../common/onboarding/participation-write.service.js';

@Injectable()
export class ProjectAccessObjectProvider implements OnModuleInit {
  constructor(private readonly db: DatabaseService, private readonly registry: AccessObjectRegistry) {}
  onModuleInit() {
    this.registry.register({ application: 'pms', type: 'pms.project', label: '프로젝트', search: async query => {
      const rows = await this.db.project.findMany({ where: { isActive: true, projectName: { contains: query, mode: 'insensitive' } }, select: { id: true, projectName: true }, orderBy: { id: 'desc' }, take: 30 });
      return rows.map(row => ({ id: row.id.toString(), label: row.projectName }));
    }, resolve: async id => {
      const row = await this.db.project.findFirst({ where: { id: participationId(id), isActive: true }, select: { id: true, projectName: true, ownerOrganizationId: true } });
      return row ? { id: row.id.toString(), label: row.projectName, organizationId: row.ownerOrganizationId?.toString() ?? null } : null;
    } });
  }
}
