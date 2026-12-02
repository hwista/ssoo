import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { TemplatesModule } from '../../dms/templates/templates.module.js';
import { BmsAccessModule } from '../access/access.module.js';
import { ContractModule } from '../contract/contract.module.js';
import { CostPlanModule } from '../cost-plan/cost-plan.module.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { QuoteSettingsModule } from '../quote-settings/quote-settings.module.js';
import { OperationsController } from './operations.controller.js';
import { BmsSettingsController } from './settings.controller.js';
import { BmsDataQualityService } from './data-quality.service.js';
import { OperationsService } from './operations.service.js';
import { BmsOperationAttemptModule } from './operation-attempt.module.js';
import { BmsOperationRetryService } from './operation-retry.service.js';
import { BmsLaunchReadinessService } from './launch-readiness.service.js';
import { BmsReadinessService } from './readiness.service.js';
import { BmsSettingsService } from './settings.service.js';

@Module({
  imports: [DatabaseModule, BmsAccessModule, OpportunityModule, ContractModule, CostPlanModule, QuoteSettingsModule, TemplatesModule, BmsOperationAttemptModule],
  controllers: [OperationsController, BmsSettingsController],
  providers: [OperationsService, BmsSettingsService, BmsReadinessService, BmsLaunchReadinessService, BmsDataQualityService, BmsOperationRetryService],
  exports: [BmsSettingsService, BmsReadinessService, BmsLaunchReadinessService, BmsDataQualityService],
})
export class OperationsModule {}
