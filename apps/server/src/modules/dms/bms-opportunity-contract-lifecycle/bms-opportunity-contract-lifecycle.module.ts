import { Module } from '@nestjs/common';
import { FileModule } from '../file/file.module.js';
import { storageAdapterService } from '../storage/storage-adapter.service.js';
import { TemplatesModule } from '../templates/templates.module.js';
import {
  DMS_BMS_OPPORTUNITY_CONTRACT_LIFECYCLE_STORAGE,
  DmsBmsOpportunityContractLifecycleService,
} from './bms-opportunity-contract-lifecycle.service.js';

@Module({
  imports: [FileModule, TemplatesModule],
  providers: [
    DmsBmsOpportunityContractLifecycleService,
    {
      provide: DMS_BMS_OPPORTUNITY_CONTRACT_LIFECYCLE_STORAGE,
      useValue: storageAdapterService,
    },
  ],
  exports: [DmsBmsOpportunityContractLifecycleService],
})
export class DmsBmsOpportunityContractLifecycleModule {}
