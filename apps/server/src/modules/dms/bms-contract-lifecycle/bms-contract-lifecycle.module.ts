import { Module } from '@nestjs/common';
import { BmsAccessModule } from '../../bms/access/access.module.js';
import { DatabaseModule } from '../../../database/database.module.js';
import { AccessModule } from '../access/access.module.js';
import { FileModule } from '../file/file.module.js';
import { storageAdapterService } from '../storage/storage-adapter.service.js';
import { TemplatesModule } from '../templates/templates.module.js';
import { DmsBmsContractLifecycleController } from './bms-contract-lifecycle.controller.js';
import {
  DMS_BMS_CONTRACT_LIFECYCLE_STORAGE,
  DmsBmsContractLifecycleService,
} from './bms-contract-lifecycle.service.js';

@Module({
  imports: [AccessModule, DatabaseModule, FileModule, TemplatesModule, BmsAccessModule],
  controllers: [DmsBmsContractLifecycleController],
  providers: [
    DmsBmsContractLifecycleService,
    {
      provide: DMS_BMS_CONTRACT_LIFECYCLE_STORAGE,
      useValue: storageAdapterService,
    },
  ],
  exports: [DmsBmsContractLifecycleService],
})
export class DmsBmsContractLifecycleModule {}
