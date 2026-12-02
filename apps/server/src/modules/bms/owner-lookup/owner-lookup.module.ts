import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { BmsOwnerLookupService } from './owner-lookup.service.js';

@Module({
  imports: [DatabaseModule],
  providers: [BmsOwnerLookupService],
  exports: [BmsOwnerLookupService],
})
export class BmsOwnerLookupModule {}
