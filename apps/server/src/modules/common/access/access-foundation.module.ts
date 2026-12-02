import { ApplicationAccessHistoryService } from './application-access-history.service.js';
import { NavigationRoleService } from '../navigation/navigation-role.service.js';
import { NavigationController } from '../navigation/navigation.controller.js';
import { NavigationAdminService } from '../navigation/navigation-admin.service.js';
import { NavigationService } from '../navigation/navigation.service.js';
import { Global, Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { AccessOperationsController } from './access-operations.controller.js';
import { AccessOperationsService } from './access-operations.service.js';
import { AccessFoundationService } from './access-foundation.service.js';
import { ScopedAccessService } from './scoped-access.service.js';
import { ApplicationAccessService } from './application-access.service.js';
import { ApplicationAccessController } from './application-access.controller.js';
import { AccessObjectRegistry } from './access-object-registry.js';
import { OrganizationOperationsController } from './organization-operations.controller.js';
import { OrganizationOperationsService } from './organization-operations.service.js';
import { CommonPermissionsController } from './common-permissions.controller.js';
import { CommonPermissionsService } from './common-permissions.service.js';
import { OperationHistoryController } from './operation-history.controller.js';
import { OperationHistoryService } from './operation-history.service.js';

@Global()
@Module({
  imports: [DatabaseModule],
  controllers: [NavigationController, AccessOperationsController, ApplicationAccessController, OrganizationOperationsController, CommonPermissionsController, OperationHistoryController],
  providers: [ApplicationAccessHistoryService, NavigationRoleService, NavigationAdminService, NavigationService, AccessFoundationService, ScopedAccessService, ApplicationAccessService, AccessObjectRegistry, AccessOperationsService, OrganizationOperationsService, CommonPermissionsService, OperationHistoryService],
  exports: [AccessFoundationService, AccessObjectRegistry, ApplicationAccessService, NavigationService, NavigationAdminService, NavigationRoleService],
})
export class AccessFoundationModule {}
