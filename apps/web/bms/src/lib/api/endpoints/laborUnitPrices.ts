import type { BmsLaborUnitPrice, BmsLaborUnitPriceCreateInput, BmsLaborUnitPriceUpdateInput } from '@ssoo/types/bms';
import { bmsRequest } from '../client';

const BASE = '/bms/labor-unit-prices';
const FALLBACK = '내부인력 단가 요청을 처리하지 못했습니다.';

export const laborUnitPricesApi = {
  list: (year: number, signal?: AbortSignal) => bmsRequest<BmsLaborUnitPrice[]>({ url: BASE, method: 'GET', params: { year }, signal }, FALLBACK),
  create: (input: BmsLaborUnitPriceCreateInput) => bmsRequest<BmsLaborUnitPrice>({ url: BASE, method: 'POST', data: input }, FALLBACK),
  update: (id: string, input: BmsLaborUnitPriceUpdateInput) => bmsRequest<BmsLaborUnitPrice>({ url: `${BASE}/${encodeURIComponent(id)}`, method: 'PUT', data: input }, FALLBACK),
  remove: (id: string) => bmsRequest<{ id: string }>({ url: `${BASE}/${encodeURIComponent(id)}`, method: 'DELETE' }, FALLBACK),
};
