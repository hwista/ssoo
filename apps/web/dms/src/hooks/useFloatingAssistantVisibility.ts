'use client';

import { usePathname } from 'next/navigation';
import { useAccessStore, useAuthStore, useTabStore } from '@/stores';
import { resolveFloatingAssistantVisibility } from '@/lib/floatingAssistantVisibility';

export function useFloatingAssistantVisibility() {
  const pathname = usePathname();
  const hasHydrated = useAuthStore(state => state._hasHydrated);
  const isAuthenticated = useAuthStore(state => state.isAuthenticated);
  const canUseAssistant = useAccessStore(state => state.snapshot?.features.canUseAssistant === true);
  const activePath = useTabStore(state => state.tabs.find(tab => tab.id === state.activeTabId)?.path ?? '');
  return {
    pathname,
    ...resolveFloatingAssistantVisibility({ pathname, hasHydrated, isAuthenticated, canUseAssistant, activePath }),
  };
}
