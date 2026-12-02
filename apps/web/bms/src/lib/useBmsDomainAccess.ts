'use client';

import type { BmsDomainAccessSnapshot } from '@ssoo/types/bms';
import { useCallback, useEffect, useRef, useState } from 'react';

interface BackendSuccessResponse<T> {
  success: boolean;
  data: T;
}

export function useBmsDomainAccess(accessToken?: string | null, ownerOrganizationId?: string, active = true) {
  const [requestVersion, setRequestVersion] = useState(0);
  const retry = useCallback(() => setRequestVersion(version => version + 1), []);
  const requestKey = JSON.stringify([accessToken, ownerOrganizationId, active, requestVersion]);
  const currentRequestKey = useRef(requestKey);
  currentRequestKey.current = requestKey;
  const [result, setResult] = useState<{ key: string; access: BmsDomainAccessSnapshot | null; error: string | null }>({ key: '', access: null, error: null });
  const isCurrentResult = active && result.key === requestKey;
  const access = isCurrentResult ? result.access : null;
  const error = isCurrentResult ? result.error : null;

  useEffect(() => {
    const controller = new AbortController();
    const isCurrent = () => !controller.signal.aborted && currentRequestKey.current === requestKey;
    setResult({ key: requestKey, access: null, error: null });
    if (!accessToken || !active) {
      return () => controller.abort();
    }
    fetch(`/api/bms/access${ownerOrganizationId ? `?ownerOrganizationId=${encodeURIComponent(ownerOrganizationId)}` : ''}`, {
      cache: 'no-store',
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: controller.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsDomainAccessSnapshot> | null;
        if (!response.ok || !payload?.success) throw new Error('BMS 권한을 확인할 수 없습니다.');
        if (!isCurrent()) return;
        setResult({ key: requestKey, access: payload.data, error: null });
      })
      .catch((cause: unknown) => {
        if (!isCurrent()) return;
        setResult({ key: requestKey, access: null, error: cause instanceof Error ? cause.message : 'BMS 권한을 확인할 수 없습니다.' });
      });
    return () => controller.abort();
  }, [accessToken, active, ownerOrganizationId, requestKey]);

  return { access, error, retry, isLoading: active && access === null && error === null };
}
