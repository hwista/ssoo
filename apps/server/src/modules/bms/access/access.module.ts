import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { AccessFoundationModule } from '../../common/access/access-foundation.module.js';
import { BmsAccessService } from './access.service.js';
import { BmsAccessObjectProvider } from './access-object.provider.js';
import { BmsAccessController } from './access.controller.js';
import { BmsCustomerFeatureGuard } from './bms-customer-feature.guard.js';
import { BmsDomainFeatureGuard } from './bms-domain-feature.guard.js';
import { BmsOpportunityFeatureGuard } from './bms-opportunity-feature.guard.js';
import { BmsOperationsFeatureGuard } from './bms-operations-feature.guard.js';

@Module({
  imports: [DatabaseModule, AccessFoundationModule],
  controllers: [BmsAccessController],
  providers: [BmsAccessService, BmsAccessObjectProvider, BmsOpportunityFeatureGuard, BmsCustomerFeatureGuard, BmsDomainFeatureGuard, BmsOperationsFeatureGuard],
  exports: [BmsAccessService, BmsOpportunityFeatureGuard, BmsCustomerFeatureGuard, BmsDomainFeatureGuard, BmsOperationsFeatureGuard],
})
export class BmsAccessModule {}
