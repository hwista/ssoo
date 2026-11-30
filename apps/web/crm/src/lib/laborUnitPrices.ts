import type { CrmLaborUnitPrice, CrmLaborUnitPriceCreateInput, CrmLaborUnitPriceUpdateInput } from '@ssoo/types/crm';
import { getSharedAccessToken } from '@ssoo/web-auth';

async function request<T>(path: string, method = 'GET', body?: unknown, signal?: AbortSignal): Promise<T> {
  const accessToken = getSharedAccessToken();
  const response = await fetch(`/api/crm/labor-unit-prices${path}`, {
    method, cache: 'no-store', signal,
    headers: { ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const payload = await response.json().catch(() => null) as { success?: boolean; data?: T; error?: { message?: string }; message?: string } | null;
  if (!response.ok || !payload?.success) throw new Error(payload?.error?.message || payload?.message || '내부인력 단가 요청을 처리하지 못했습니다.');
  return payload.data as T;
}

export const laborUnitPricesApi = {
  list: (year: number, signal?: AbortSignal) => request<CrmLaborUnitPrice[]>(`?year=${year}`, 'GET', undefined, signal),
  create: (input: CrmLaborUnitPriceCreateInput) => request<CrmLaborUnitPrice>('', 'POST', input),
  update: (id: string, input: CrmLaborUnitPriceUpdateInput) => request<CrmLaborUnitPrice>(`/${encodeURIComponent(id)}`, 'PUT', input),
  remove: (id: string) => request<{ id: string }>(`/${encodeURIComponent(id)}`, 'DELETE'),
};
