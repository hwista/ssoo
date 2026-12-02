import { useCallback } from 'react';
import { useTabStore } from '@/stores';
import type { OpenTabOptions } from '@/types';
import { withProjectReturn } from '@/lib/project-navigation';

/** Domain return context; admission and confirmation belong to the shared lifecycle. */
export function openPmsTab(options: OpenTabOptions): Promise<string> {
  const store = useTabStore.getState();
  return store.requestOpenTab(withProjectReturn(options, store.tabs.find(tab => tab.id === store.activeTabId)));
}
export function useOpenTabWithConfirm() {
  return useCallback(openPmsTab, []);
}
