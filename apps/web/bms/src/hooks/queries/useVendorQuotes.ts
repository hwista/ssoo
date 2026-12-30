'use client';

import { useMutation } from '@tanstack/react-query';
import { vendorQuotesApi, type VendorQuoteExtractPath } from '@/lib/api/endpoints/vendorQuotes';

/** 업체 견적서 추출(저장 없음). */
export function useVendorQuoteExtract(path: VendorQuoteExtractPath) {
  return useMutation({ mutationFn: (file: File) => vendorQuotesApi.extract(path, file) });
}
