'use client';

import { useEffect, useState } from 'react';

interface BusinessOrganizationOption { id: string; name: string; isPrimary?: boolean }

/**
 * 조회 조건에 업무 조직이 없을 때(메뉴로 처음 진입) 본인의 주 소속 조직을 기본값으로 정한다.
 * 주 소속이 없으면 이용 가능한 조직이 하나일 때만 그 조직을 고른다.
 * 사용자가 조직을 비우고 조회한 경우(`ownerOrganizationId=`)는 빈 값을 그대로 둔다.
 */
export function useCrmDefaultBusinessOrganization(accessToken: string | null | undefined, requestedId: string | undefined) {
  const [defaultId, setDefaultId] = useState<string | null>(null);
  useEffect(() => {
    if (requestedId !== undefined || !accessToken) return;
    const controller = new AbortController();
    void fetch('/api/crm/business-organizations', { headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal: controller.signal })
      .then(async response => {
        const payload = await response.json().catch(() => null) as { success?: boolean; data?: BusinessOrganizationOption[] } | null;
        const organizations = response.ok && payload?.success && Array.isArray(payload.data) ? payload.data : [];
        const preferred = organizations.find(organization => organization.isPrimary) ?? (organizations.length === 1 ? organizations[0] : undefined);
        if (!controller.signal.aborted) setDefaultId(preferred?.id ?? '');
      })
      .catch(() => { if (!controller.signal.aborted) setDefaultId(''); });
    return () => controller.abort();
  }, [accessToken, requestedId]);
  if (requestedId !== undefined) return { ownerOrganizationId: requestedId, ready: true };
  return { ownerOrganizationId: defaultId ?? '', ready: defaultId !== null };
}
