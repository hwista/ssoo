import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { BmsAccessModule } from '../access/access.module.js';
import { ContractModule } from '../contract/contract.module.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { BmsOperationAttemptModule } from '../operations/operation-attempt.module.js';
import { AccountingPaymentExternalExecutorService } from './accounting-payment-external-executor.service.js';
import { CostPlanController } from './cost-plan.controller.js';
import { CostPlanService } from './cost-plan.service.js';

@Module({
  imports: [DatabaseModule, BmsAccessModule, OpportunityModule, ContractModule, BmsOperationAttemptModule],
  controllers: [CostPlanController],
  providers: [AccountingPaymentExternalExecutorService, CostPlanService],
  exports: [CostPlanService],
})
export class CostPlanModule {}
