import type { BmsBusinessYear, BmsBusinessYearCreateInput, BmsBusinessYearUpdateInput } from '@ssoo/types/bms';
import { bmsRequest } from '../client';

const BASE = '/bms/business-years';
const FALLBACK = '사업연도 요청을 처리하지 못했습니다.';

export const businessYearsApi = {
  list: (signal?: AbortSignal) => bmsRequest<BmsBusinessYear[]>({ url: BASE, method: 'GET', signal }, FALLBACK),
  create: (input: BmsBusinessYearCreateInput) => bmsRequest<BmsBusinessYear>({ url: BASE, method: 'POST', data: input }, FALLBACK),
  update: (id: string, input: BmsBusinessYearUpdateInput) => bmsRequest<BmsBusinessYear>({ url: `${BASE}/${encodeURIComponent(id)}`, method: 'PUT', data: input }, FALLBACK),
  remove: (id: string) => bmsRequest<{ id: string }>({ url: `${BASE}/${encodeURIComponent(id)}`, method: 'DELETE' }, FALLBACK),
};
