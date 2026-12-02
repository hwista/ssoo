import { registerUserScopedReset } from '@/lib/user-scope';
import { defineSsooHomeEntry, createSsooMdiState, persistSsooMdiState, createSsooMdiActions, prepareSsooRouteTab, restoreSsooMdiState } from '@ssoo/web-shell';
import type { SsooRouteTab, SsooRouteTabOptions, SsooMdiState, SsooMdiActions } from '@ssoo/web-shell';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { APP_HOME_PATH } from '@/lib/constants/routes';

export type SnsTabItem = SsooRouteTab;
export type OpenSnsTabOptions = SsooRouteTabOptions;
interface SnsTabStore extends SsooMdiState<SnsTabItem>, SsooMdiActions<SnsTabItem, OpenSnsTabOptions> {}

export const SNS_HOME_TAB = defineSsooHomeEntry({ path: APP_HOME_PATH, pageTitle: '피드' });
function createHomeTab(): SnsTabItem {
  const now = new Date();
  return { ...SNS_HOME_TAB, openedAt: now, lastActiveAt: now };
}

export const useTabStore = create<SnsTabStore>()(persist((set, get) => ({
  ...createSsooMdiState(createHomeTab()),
  ...createSsooMdiActions<SnsTabItem, OpenSnsTabOptions>({
    read: get, write: patch => set(patch), createHome: createHomeTab,
    getTabIdentity: tab => tab.path,
    prepare: (options, state) => prepareSsooRouteTab(options, SNS_HOME_TAB, state),
  }),
}), {
      name: 'sns-mdi-tabs',
      storage: createJSONStorage(() => sessionStorage),
      partialize: state => persistSsooMdiState(state),
      onRehydrateStorage: () => state => {
        if (!state) return;
        Object.assign(state, restoreSsooMdiState(state, SNS_HOME_TAB, createHomeTab));
      },
}));

registerUserScopedReset(next => useTabStore.getState().syncRecentTabsUserScope(next));
