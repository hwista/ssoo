import type { BmsDomainAccessSnapshot } from '@ssoo/types/bms';
import { bmsRequest } from '../client';

export const accessApi = {
  /** BMS 도메인 접근 스냅샷. 소유 조직을 주면 그 조직 기준 권한을 함께 판정한다. */
  get: (ownerOrganizationId?: string, signal?: AbortSignal) =>
    bmsRequest<BmsDomainAccessSnapshot>({
      url: '/bms/access', method: 'GET', signal,
      params: ownerOrganizationId ? { ownerOrganizationId } : undefined,
    }, 'BMS 권한을 확인할 수 없습니다.'),
};
