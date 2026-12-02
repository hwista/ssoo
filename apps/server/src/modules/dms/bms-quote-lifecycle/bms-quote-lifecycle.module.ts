import { Module } from '@nestjs/common';
import { AccessModule } from '../access/access.module.js';
import { FileModule } from '../file/file.module.js';
import { storageAdapterService } from '../storage/storage-adapter.service.js';
import { TemplatesModule } from '../templates/templates.module.js';
import { DmsBmsQuoteLifecycleController } from './bms-quote-lifecycle.controller.js';
import {
  DMS_BMS_QUOTE_LIFECYCLE_STORAGE,
  DmsBmsQuoteLifecycleService,
} from './bms-quote-lifecycle.service.js';

@Module({
  imports: [AccessModule, FileModule, TemplatesModule],
  controllers: [DmsBmsQuoteLifecycleController],
  providers: [
    DmsBmsQuoteLifecycleService,
    {
      provide: DMS_BMS_QUOTE_LIFECYCLE_STORAGE,
      useValue: storageAdapterService,
    },
  ],
  exports: [DmsBmsQuoteLifecycleService],
})
export class DmsBmsQuoteLifecycleModule {}
