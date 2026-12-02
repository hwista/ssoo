'use client';

import { createAuthUserScopeLifecycle } from '@ssoo/web-auth';
import { useAuthStore } from '@/stores/auth.store';

export const bmsUserScopeLifecycle = createAuthUserScopeLifecycle({
  authStore: useAuthStore,
  logPrefix: '[bms:user-scope]',
});

export const getCurrentUserScopeId = bmsUserScopeLifecycle.getCurrentUserScopeId;
export const registerUserScopedReset = bmsUserScopeLifecycle.registerUserScopedReset;
