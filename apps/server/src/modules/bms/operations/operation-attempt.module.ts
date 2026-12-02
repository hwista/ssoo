import { Module } from '@nestjs/common';
import { BmsAccessModule } from '../access/access.module.js';
import { DatabaseModule } from '../../../database/database.module.js';
import { BmsOperationAttemptService } from './operation-attempt.service.js';

@Module({
  imports: [DatabaseModule, BmsAccessModule],
  providers: [BmsOperationAttemptService],
  exports: [BmsOperationAttemptService],
})
export class BmsOperationAttemptModule {}
