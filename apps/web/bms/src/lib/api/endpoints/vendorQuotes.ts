import type { BmsVendorQuoteExtractResult } from '@ssoo/types/bms';
import { bmsRequest } from '../client';

/** 업체 견적서 추출 경로(`/api` 아래). 영업기회·계약이 각자 경로를 쓴다. */
export type VendorQuoteExtractPath = '/bms/opportunities/vendor-quote-extract' | '/bms/contracts/vendor-quote-extract';

export const vendorQuotesApi = {
  /** 견적서 파일을 올려 AI가 정리한 품목을 받는다. 서버는 파일을 저장하지 않는다. */
  extract: (path: VendorQuoteExtractPath, file: File) => {
    const data = new FormData();
    data.set('file', file);
    return bmsRequest<BmsVendorQuoteExtractResult>({ url: path, method: 'POST', data }, '업체 견적서를 불러오지 못했습니다.');
  },
};
