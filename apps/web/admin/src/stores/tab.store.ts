import { registerUserScopedReset } from '@/lib/user-scope';
import { defineSsooHomeEntry, createSsooMdiState, persistSsooMdiState, createSsooMdiActions, prepareSsooRouteTab, restoreSsooMdiState } from '@ssoo/web-shell';
import type { SsooRouteTab, SsooRouteTabOptions, SsooMdiState, SsooMdiActions } from '@ssoo/web-shell';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type AdminTabItem = SsooRouteTab;
export type OpenAdminTabOptions = SsooRouteTabOptions;
interface AdminTabStore extends SsooMdiState<AdminTabItem>, SsooMdiActions<AdminTabItem, OpenAdminTabOptions> {}

export const ADMIN_HOME_TAB = defineSsooHomeEntry({ path: '/', pageTitle: '대시보드' });
function createHomeTab(): AdminTabItem {
  const now = new Date();
  return { ...ADMIN_HOME_TAB, openedAt: now, lastActiveAt: now };
}

export const useTabStore = create<AdminTabStore>()(persist((set, get) => ({
  ...createSsooMdiState(createHomeTab()),
  ...createSsooMdiActions<AdminTabItem, OpenAdminTabOptions>({
    read: get, write: patch => set(patch), createHome: createHomeTab,
    getTabIdentity: tab => tab.path,
    prepare: (options, state) => prepareSsooRouteTab(options, ADMIN_HOME_TAB, state),
  }),
}), {
      name: 'admin-mdi-tabs',
      storage: createJSONStorage(() => sessionStorage),
      partialize: state => persistSsooMdiState(state),
      onRehydrateStorage: () => state => {
        if (!state) return;
        Object.assign(state, restoreSsooMdiState(state, ADMIN_HOME_TAB, createHomeTab));
      },
}));

registerUserScopedReset(next => useTabStore.getState().syncRecentTabsUserScope(next));
