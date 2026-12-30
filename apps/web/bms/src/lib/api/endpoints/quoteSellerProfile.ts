import type { BmsQuoteSellerProfile, BmsQuoteSellerProfileUpsertRequest } from '@ssoo/types/bms';
import { apiClient, bmsRequest } from '../client';

const BASE = '/bms/quote-seller-profile';
const FALLBACK = 'BMS 견적 공급자 정보 처리 중 오류가 발생했습니다.';

export type QuoteSellerImageKind = 'ci' | 'seal';

export interface QuoteSellerImageUploadResult {
  fileName: string;
  size: number;
  mimeType: string;
  storageRef: string;
  checksum: string;
  provider: string;
}

export interface QuoteSellerImageBytes {
  contentType: string;
  bytes: ArrayBuffer;
}

export const quoteSellerProfileApi = {
  get: (signal?: AbortSignal) => bmsRequest<BmsQuoteSellerProfile>({ url: BASE, method: 'GET', signal }, FALLBACK),
  update: (body: BmsQuoteSellerProfileUpsertRequest) => bmsRequest<BmsQuoteSellerProfile>({ url: BASE, method: 'PUT', data: body }, FALLBACK),
  uploadImage: (kind: QuoteSellerImageKind, file: File) => {
    const data = new FormData();
    data.set('file', file);
    return bmsRequest<QuoteSellerImageUploadResult>({ url: `${BASE}/${kind}`, method: 'POST', data }, FALLBACK);
  },
  /** 저장된 CI·직인 원본. 견적 미리보기·인쇄에 data URL로 넣기 위해 바이트와 형식을 그대로 받는다. */
  image: async (kind: QuoteSellerImageKind, signal?: AbortSignal): Promise<QuoteSellerImageBytes> => {
    const response = await apiClient.request<ArrayBuffer>({ url: `${BASE}/${kind}`, method: 'GET', responseType: 'arraybuffer', signal });
    const contentType = String(response.headers['content-type'] ?? '').split(';', 1)[0]?.trim() ?? '';
    return { contentType, bytes: response.data };
  },
};
