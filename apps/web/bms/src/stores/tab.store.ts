import { getBmsSessionStorage } from '@/lib/legacy-identity-storage';
import { registerUserScopedReset } from '@/lib/user-scope';
import { createSsooMdiState, persistSsooMdiState, createSsooMdiActions, prepareSsooRouteTab, restoreSsooMdiState } from '@ssoo/web-shell';
import type { SsooRouteTab, SsooRouteTabOptions, SsooMdiState, SsooMdiActions } from '@ssoo/web-shell';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { BMS_HOME_ENTRY, BMS_OPPORTUNITY_WORKSPACE_PATH, BMS_OPPORTUNITY_WORKSPACE_TITLE, normalizeBmsNavigationPath } from '@/lib/bmsNavigation';

export type BmsTabItem = SsooRouteTab;
export type OpenBmsTabOptions = SsooRouteTabOptions;
interface BmsTabStore extends SsooMdiState<BmsTabItem>, SsooMdiActions<BmsTabItem, OpenBmsTabOptions> {}

export const BMS_HOME_TAB = BMS_HOME_ENTRY;
function createHomeTab(): BmsTabItem {
  const now = new Date();
  return { ...BMS_HOME_TAB, openedAt: now, lastActiveAt: now };
}

export const useTabStore = create<BmsTabStore>()(persist((set, get) => ({
  ...createSsooMdiState(createHomeTab()),
  ...createSsooMdiActions<BmsTabItem, OpenBmsTabOptions>({
    read: get, write: patch => set(patch), createHome: createHomeTab,
    getTabIdentity: tab => tab.path,
    prepare: (options, state) => prepareSsooRouteTab({ ...options, path: normalizeBmsNavigationPath(options.path) }, BMS_HOME_TAB, state),
  }),
}), {
      name: 'bms-mdi-tabs',
      version: 1,
      migrate: (persisted) => {
        const state = persisted as Pick<BmsTabStore, 'tabs' | 'activeTabId'>;
        if (!Array.isArray(state?.tabs)) return { tabs: [createHomeTab()], activeTabId: BMS_HOME_TAB.id };
        state.tabs = state.tabs.map((tab) => {
          if (tab.id === BMS_HOME_TAB.id && new URLSearchParams(tab.path.split('?')[1]).get('sourceSurface') !== 'dashboard') {
            return { ...tab, id: 'bms-opportunity-workspace', title: BMS_OPPORTUNITY_WORKSPACE_TITLE, path: tab.path === '/' ? BMS_OPPORTUNITY_WORKSPACE_PATH : normalizeBmsNavigationPath(tab.path), closable: true };
          }
          return tab;
        });
        if (state.activeTabId === BMS_HOME_TAB.id && !state.tabs.some((tab) => tab.id === BMS_HOME_TAB.id)) state.activeTabId = 'bms-opportunity-workspace';
        return state;
      },
      storage: createJSONStorage(getBmsSessionStorage),
      partialize: state => persistSsooMdiState(state),
      onRehydrateStorage: () => state => {
        if (!state) return;
        const normalizedTabs = state.tabs.map((tab) => ({
          ...tab,
          path: normalizeBmsNavigationPath(tab.path),
          ...(tab.id === '/settings' ? { id: '/operations/settings' } : {}),
          openedAt: new Date(tab.openedAt),
          lastActiveAt: new Date(tab.lastActiveAt),
        }));
        state.tabs = normalizedTabs.filter((tab, index) => (
          normalizedTabs.findIndex((candidate) => candidate.id === tab.id) === index
        ));
        if (state.activeTabId === '/settings') {
          state.activeTabId = '/operations/settings';
        }
        Object.assign(state, restoreSsooMdiState(state, BMS_HOME_TAB, createHomeTab));
      },
}));

registerUserScopedReset(next => useTabStore.getState().syncRecentTabsUserScope(next));
