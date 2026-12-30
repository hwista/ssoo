import type {
  BmsCustomer, BmsCustomerAccessSnapshot, BmsCustomerActivity, BmsCustomerActivityCreateRequest, BmsCustomerGlobalAccessSnapshot,
  BmsCustomerListResponse, BmsCustomerSort, BmsCustomerType, BmsCustomerUpsertRequest, BmsOwnerLookupItem,
} from '@ssoo/types/bms';
import { bmsRequest } from '../client';

const BASE = '/bms/customers';
const FALLBACK = 'BMS 고객 처리 중 오류가 발생했습니다.';
const customerPath = (id: string) => `${BASE}/${encodeURIComponent(id)}`;

export interface CustomerListParams {
  search?: string;
  type: BmsCustomerType | 'all' | 'current';
  sort?: BmsCustomerSort;
}

/** 담당자 후보 조회 경로(`/api` 아래). 고객별 경로는 편집 권한이 있을 때만 쓴다. */
export const customerOwnerLookupPath = (customerId?: string) => customerId ? `${customerPath(customerId)}/owners/lookup` : `${BASE}/owners/lookup`;

export const customersApi = {
  list: (params: CustomerListParams, signal?: AbortSignal) =>
    bmsRequest<BmsCustomerListResponse>({ url: BASE, method: 'GET', params, signal }, FALLBACK),
  get: (target: string, signal?: AbortSignal) => bmsRequest<BmsCustomer>({ url: customerPath(target), method: 'GET', signal }, FALLBACK),
  globalAccess: (signal?: AbortSignal) => bmsRequest<BmsCustomerGlobalAccessSnapshot>({ url: `${BASE}/access`, method: 'GET', signal }, FALLBACK),
  access: (id: string, signal?: AbortSignal) => bmsRequest<BmsCustomerAccessSnapshot>({ url: `${customerPath(id)}/access`, method: 'GET', signal }, FALLBACK),
  create: (body: BmsCustomerUpsertRequest) => bmsRequest<BmsCustomer>({ url: BASE, method: 'POST', data: body }, FALLBACK),
  update: (id: string, body: BmsCustomerUpsertRequest) => bmsRequest<BmsCustomer>({ url: customerPath(id), method: 'PUT', data: body }, FALLBACK),
  createActivity: (id: string, body: BmsCustomerActivityCreateRequest) =>
    bmsRequest<BmsCustomerActivity>({ url: `${customerPath(id)}/activities`, method: 'POST', data: body }, FALLBACK),
  ownerCandidates: (lookupPath: string, search: string, signal?: AbortSignal) =>
    bmsRequest<BmsOwnerLookupItem[]>({ url: lookupPath, method: 'GET', params: { limit: 50, search }, signal }, '담당자 후보를 조회하지 못했습니다.'),
};
