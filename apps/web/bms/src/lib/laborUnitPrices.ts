import type { BmsLaborUnitPrice, BmsLaborUnitPriceCreateInput, BmsLaborUnitPriceUpdateInput } from '@ssoo/types/bms';
import { getSharedAccessToken } from '@ssoo/web-auth';

/** 단가 등록·수정·삭제 뒤 열려 있는 영업기회·계약 입력이 단가를 다시 읽도록 알린다. */
export const BMS_LABOR_UNIT_PRICES_CHANGED = 'bms-labor-unit-prices-changed';

async function request<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const accessToken = getSharedAccessToken();
  const response = await fetch(`/api/bms/labor-unit-prices${path}`, {
    method, cache: 'no-store', signal,
    headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => null) as { success?: boolean; data?: T; error?: { message?: string }; message?: string } | null;
  if (!response.ok || !payload?.success) throw new Error(payload?.error?.message || payload?.message || '내부인력 단가 요청을 처리하지 못했습니다.');
  if (method !== 'GET') window.dispatchEvent(new Event(BMS_LABOR_UNIT_PRICES_CHANGED));
  return payload.data as T;
}

export const laborUnitPricesApi = {
  list: (year: number, signal?: AbortSignal) => request<BmsLaborUnitPrice[]>(`?year=${year}`, 'GET', undefined, signal),
  create: (input: BmsLaborUnitPriceCreateInput) => request<BmsLaborUnitPrice>('', 'POST', input),
  update: (id: string, input: BmsLaborUnitPriceUpdateInput) => request<BmsLaborUnitPrice>(`/${encodeURIComponent(id)}`, 'PUT', input),
  remove: (id: string) => request<{ id: string }>(`/${encodeURIComponent(id)}`, 'DELETE'),
};
