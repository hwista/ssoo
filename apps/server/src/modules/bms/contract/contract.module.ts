import { BmsOwnerLookupModule } from '../owner-lookup/owner-lookup.module.js';
import { ContractApprovalController } from './contract-approval.controller.js';
import { ContractApprovalService } from './contract-approval.service.js';
import { AccessModule as DmsAccessModule } from '../../dms/access/access.module.js';
import { AccessFoundationModule } from '../../common/access/access-foundation.module.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { DmsBmsContractLifecycleModule } from '../../dms/bms-contract-lifecycle/bms-contract-lifecycle.module.js';
import { FileModule } from '../../dms/file/file.module.js';
import { TemplatesModule } from '../../dms/templates/templates.module.js';
import { BmsAccessModule } from '../access/access.module.js';
import { QuoteSettingsModule } from '../quote-settings/quote-settings.module.js';
import { BmsOperationAttemptModule } from '../operations/operation-attempt.module.js';
import { ContractController } from './contract.controller.js';
import { ContractService } from './contract.service.js';
import { VendorQuoteModule } from '../vendor-quote/vendor-quote.module.js';

@Module({
  imports: [BmsOwnerLookupModule, DmsAccessModule, AccessFoundationModule, DatabaseModule, BmsAccessModule, QuoteSettingsModule, FileModule, TemplatesModule, DmsBmsContractLifecycleModule, BmsOperationAttemptModule, VendorQuoteModule],
  controllers: [ContractController, ContractApprovalController],
  providers: [ContractService, ContractApprovalService],
  exports: [ContractService],
})
export class ContractModule {}
