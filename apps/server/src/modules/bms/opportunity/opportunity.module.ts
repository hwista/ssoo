import { BmsOwnerLookupModule } from '../owner-lookup/owner-lookup.module.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { CommonAiIndexModule } from '../../common/ai-index/ai-index.module.js';
import { UserModule } from '../../common/user/user.module.js';
import { CodeModule } from '../../common/code/code.module.js';
import { FileModule } from '../../dms/file/file.module.js';
import { DmsBmsQuoteLifecycleModule } from '../../dms/bms-quote-lifecycle/bms-quote-lifecycle.module.js';
import { DmsBmsOpportunityContractLifecycleModule } from '../../dms/bms-opportunity-contract-lifecycle/bms-opportunity-contract-lifecycle.module.js';
import { TemplatesModule } from '../../dms/templates/templates.module.js';
import { BmsAccessModule } from '../access/access.module.js';
import { ContractModule } from '../contract/contract.module.js';
import { QuoteSettingsModule } from '../quote-settings/quote-settings.module.js';
import { VendorQuoteModule } from '../vendor-quote/vendor-quote.module.js';
import { BmsOperationAttemptModule } from '../operations/operation-attempt.module.js';
import { OpportunityController } from './opportunity.controller.js';
import { OpportunityService } from './opportunity.service.js';

@Module({
  imports: [BmsOwnerLookupModule, DatabaseModule, CommonAiIndexModule, UserModule, CodeModule, FileModule, TemplatesModule, DmsBmsQuoteLifecycleModule, DmsBmsOpportunityContractLifecycleModule, BmsAccessModule, ContractModule, QuoteSettingsModule, BmsOperationAttemptModule, VendorQuoteModule],
  controllers: [OpportunityController],
  providers: [OpportunityService],
  exports: [OpportunityService],
})
export class OpportunityModule {}
