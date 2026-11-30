import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../../database/database.module.js';
import { CrmAccessModule } from '../access/access.module.js';
import { LaborUnitPriceController } from './labor-unit-price.controller.js';
import { LaborUnitPriceService } from './labor-unit-price.service.js';

@Module({
  imports: [DatabaseModule, CrmAccessModule],
  controllers: [LaborUnitPriceController],
  providers: [LaborUnitPriceService],
  exports: [LaborUnitPriceService],
})
export class LaborUnitPriceModule {}
