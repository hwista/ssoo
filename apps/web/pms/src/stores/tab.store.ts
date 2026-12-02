import { defineSsooHomeEntry, isSsooHomeEntry, createSsooMdiActions, createSsooMdiState, persistSsooMdiState, restoreSsooMdiState } from '@ssoo/web-shell';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { shouldResetPersistedUserState } from '@ssoo/web-auth';
import { normalizeProjectReturn, projectReturnParams } from '@/lib/project-navigation';
import type {
  TabItem,
  OpenTabOptions,
  TabStoreState,
  TabStoreActions,
} from '@/types';

// Home 탭 상수 (닫기 불가)
export const HOME_TAB = {
  ...defineSsooHomeEntry({ id: 'HOME', path: '/home', pageTitle: '홈' }),
  menuCode: 'HOME',
  menuId: 'home',
  title: '홈',
  icon: 'Home',
  path: '/home',
  closable: false,
} as const;

// 초기 Home 탭 생성
const createHomeTab = (): TabItem => {
  const now = new Date();
  return {
    id: HOME_TAB.menuCode,
    menuCode: HOME_TAB.menuCode,
    menuId: HOME_TAB.menuId,
    title: HOME_TAB.title,
    icon: HOME_TAB.icon,
    path: HOME_TAB.path,
    closable: HOME_TAB.closable,
    openedAt: now,
    lastActiveAt: now,
  };
};

// 탭 ID 생성 (menuCode + params 조합)
const generateTabId = (menuCode: string, params?: Record<string, string>): string => {
  if (menuCode.startsWith('work.')) return params?.id ? `${menuCode}?id=${params.id}` : menuCode;
  if (menuCode === 'project.detail' && params?.id) return `project.detail?id=${params.id}`;
  if (!params || Object.keys(params).length === 0) {
    return menuCode;
  }
  const paramStr = Object.entries(params)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  return `${menuCode}?${paramStr}`;
};

interface TabStore extends TabStoreState, TabStoreActions {
  ownerUserId: string | null;
  syncUserScope: (next: string | null) => void;
  updateTabPath: (tabId: string, path: string) => void;
  updateTabParams: (tabId: string, params: Record<string, string>) => void;
}

export const useTabStore = create<TabStore>()(persist((set, get) => ({
  ...createSsooMdiState(createHomeTab()),
  ...createSsooMdiActions<TabItem, OpenTabOptions>({
    read: get, write: patch => set(patch), createHome: createHomeTab,
    prepare: (input, state) => {
      let options = input;
      if (isSsooHomeEntry({ id: options.menuCode, path: options.path }, HOME_TAB)) options = { ...options, ...HOME_TAB, params: undefined };
      if (options.path === '/project-settings') options = { ...options, menuCode: 'project.settings' };
      if (options.path === '/project/detail') {
        const source = state.tabs.find(tab => tab.id === state.activeTabId);
        if (source && source.path !== '/project/detail') options = { ...options, params: {
          managementTab: 'overview', targetItemCode: '', targetStatusCode: '', ...options.params,
          returnTabId: source.id, returnMenuCode: source.menuCode, returnTitle: source.title,
          returnPath: source.path ?? '/my-projects', returnParams: JSON.stringify(projectReturnParams(source.params)),
        } };
      }
      const { menuCode, menuId, title, icon, path, params, closable = true, activate = true } = options;
      const id = generateTabId(menuCode, params);
      const projectTab = menuCode === 'project.detail' || menuCode.startsWith('work.');
      const existing = state.tabs.find(tab => projectTab
        ? tab.menuCode === menuCode && ((menuCode.startsWith('work.') && params?.id === undefined) || tab.params?.id === params?.id)
        : path === '/project-settings' ? tab.path === path : tab.id === id);
      // An ordinary menu activation resumes its saved view. An explicit query
      // or different destination goes through the shared dirty/busy admission.
      const updatePath = path !== undefined && (path.includes('?') || path.split('?')[0] !== existing?.path?.split('?')[0]);
      return {
        tab: { id, menuCode, menuId, title, icon, path, params, closable }, activate,
        existingId: existing?.id ?? null,
        existingUpdates: { ...(updatePath ? { path } : {}), ...(projectTab ? { title } : {}), ...(params ? { params: normalizeProjectReturn({ ...existing?.params, ...params }) } : {}) },
        replaceId: options.replaceExisting ? state.tabs.find(tab => tab.menuCode === menuCode)?.id : undefined,
      };
    },
  }),
  ownerUserId: null,
  syncUserScope: next => {
    const state = get();
    if (next === null || shouldResetPersistedUserState(next, state.ownerUserId, state.tabs.some(tab => tab.closable))) state.resetTabs();
    set({ ownerUserId: next });
    get().syncRecentTabsUserScope(next);
  },
  updateTabParams: (id, params) => {
    const existing = get().tabs.find(tab => tab.id === id);
    if (existing) get().updateTab(id, { params: normalizeProjectReturn({ ...existing.params, ...params }) });
  },
  updateTabPath: (id, path) => get().updateTab(id, { path }),
  getTabByMenuCode: (menuCode, params) => {
    const tabId = generateTabId(menuCode, params);
    return get().tabs.find(tab => menuCode === 'project.detail' || menuCode.startsWith('work.')
      ? tab.menuCode === menuCode && tab.params?.id === params?.id : tab.id === tabId);
  },
}), {
  name: 'ssoo-tabs',
  storage: createJSONStorage(() => sessionStorage),
  partialize: state => ({ ...persistSsooMdiState(state), ownerUserId: state.ownerUserId, tabs: state.tabs.map(tab => ({ ...tab, params: normalizeProjectReturn(tab.params) })), activeTabId: state.activeTabId }),
  onRehydrateStorage: () => state => {
    if (!state) return;
    state.tabs = state.tabs.map(tab => ({ ...tab, params: normalizeProjectReturn(tab.params) }));
    Object.assign(state, restoreSsooMdiState(state, HOME_TAB, createHomeTab));
  },
}));
