'use client';

import {
  createAuthUserScopeLifecycle,
  useUserScopeQueryCacheReset,
  type ClearableQueryClient,
} from '@ssoo/web-auth';
import { useAuthStore } from '@/stores/auth.store';

export const bmsUserScopeLifecycle = createAuthUserScopeLifecycle({
  authStore: useAuthStore,
  logPrefix: '[bms:user-scope]',
});

export const getCurrentUserScopeId = bmsUserScopeLifecycle.getCurrentUserScopeId;
export const registerUserScopedReset = bmsUserScopeLifecycle.registerUserScopedReset;

/** 사용자가 바뀌면 이전 사용자의 조회 캐시를 비운다. */
export function useBmsUserScopeQueryCacheReset(queryClient: ClearableQueryClient): void {
  useUserScopeQueryCacheReset({
    lifecycle: bmsUserScopeLifecycle,
    queryClient,
  });
}
