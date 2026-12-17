import { Module } from '@nestjs/common';
import { CommonAiIndexModule } from '../../common/ai-index/ai-index.module.js';
import { VendorQuoteExtractService } from './vendor-quote-extract.service.js';

/** 영업기회·계약 원가 화면이 함께 쓰는 업체 견적서 불러오기 */
@Module({
  imports: [CommonAiIndexModule],
  providers: [VendorQuoteExtractService],
  exports: [VendorQuoteExtractService],
})
export class VendorQuoteModule {}
