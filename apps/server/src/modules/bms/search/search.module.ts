import { BmsAccessModule } from '../access/access.module.js';
import { Module } from '@nestjs/common';
import { CommonAiIndexModule } from '../../common/ai-index/ai-index.module.js';
import { CodeModule } from '../../common/code/code.module.js';
import { CommonSearchModule } from '../../common/search/search.module.js';
import { CustomerModule } from '../customer/customer.module.js';
import { OpportunityModule } from '../opportunity/opportunity.module.js';
import { BmsAiIndexAdapter } from './bms-ai-index.adapter.js';
import { BmsCommonSearchProvider } from './bms-common-search.provider.js';

@Module({
  imports: [BmsAccessModule, CommonSearchModule, CommonAiIndexModule, CodeModule, OpportunityModule, CustomerModule],
  providers: [BmsCommonSearchProvider, BmsAiIndexAdapter],
})
export class BmsSearchModule {}
