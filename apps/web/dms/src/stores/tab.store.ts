import type { SsooMdiState, SsooMdiActions } from '@ssoo/web-shell';
import { defineSsooHomeEntry, isSsooHomeEntry, createSsooMdiActions, createSsooMdiState, persistSsooMdiState, restoreSsooMdiState } from '@ssoo/web-shell';
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { TabItem, OpenTabOptions } from '@/types/tab';
import { registerUserScopedReset, shouldResetPersistedUserState } from '@/lib/user-scope';

// Home 탭 상수 (닫기 불가)
export const HOME_TAB = {
  ...defineSsooHomeEntry({ path: '/home', pageTitle: '대시보드' }),
  title: '홈',
  path: '/home',
  icon: 'Home',
  closable: false,
} as const;

// 초기 Home 탭 생성
const createHomeTab = (): TabItem => {
  const now = new Date();
  return {
    id: HOME_TAB.id,
    title: HOME_TAB.title,
    path: HOME_TAB.path,
    icon: HOME_TAB.icon,
    isEditing: false,
    closable: HOME_TAB.closable,
    openedAt: now,
    lastActiveAt: now,
  };
};

function normalizeAiTabTitle(path: string, title: string): string {
  if (path.startsWith('/ai/chat')) return 'AI 대화';
  return title;
}

interface TabStore extends SsooMdiState<TabItem>, SsooMdiActions<TabItem, OpenTabOptions> {
  ownerUserId: string | null;
  workspaceRouteHandoff: { fromPath: string; targetTabId: string; ownerUserId: string } | null;
  beginWorkspaceRouteHandoff: (fromPath: string, targetTabId: string) => void;
  clearWorkspaceRouteHandoff: () => void;
  consumeWorkspaceRouteHandoff: (toPath: string, ownerUserId: string | null) => boolean;
}

export const useTabStore = create<TabStore>()(persist((set, get) => ({
  ...createSsooMdiState(createHomeTab()),
  ...createSsooMdiActions<TabItem, OpenTabOptions>({
    read: get, write: patch => set(patch), createHome: createHomeTab,
    restoreTab: tab => ({ ...tab, isEditing: false }),
    prepare: (input, state) => {
      const options = isSsooHomeEntry({ path: input.path }, HOME_TAB) ? { ...input, ...HOME_TAB } : input;
      const { title, path, icon, closable = true, activate = true, reloadOnExisting = false } = options;
      const id = options.id || path.replace(/\//g, '-').replace(/^-/, '');
      const existing = state.tabs.find(tab => tab.id === id);
      return {
        tab: { id, title: normalizeAiTabTitle(path, title), path, icon, isEditing: false, reloadSeq: 0, closable }, activate,
        existingUpdates: existing ? {
          title: normalizeAiTabTitle(existing.path, existing.title),
          ...(activate && reloadOnExisting ? { reloadSeq: (existing.reloadSeq ?? 0) + 1 } : {}),
        } : undefined,
      };
    },
  }),
  ownerUserId: null,
  workspaceRouteHandoff: null,
  beginWorkspaceRouteHandoff: (fromPath, targetTabId) => {
    const state = get();
    const target = state.tabs.find(tab => tab.id === targetTabId);
    const fromSettings = fromPath === '/settings' || fromPath.startsWith('/settings/');
    const targetSettings = target?.path === '/settings' || target?.path.startsWith('/settings/');
    set({ workspaceRouteHandoff: fromSettings && state.ownerUserId && target
      && state.activeTabId === targetTabId && !targetSettings
      ? { fromPath, targetTabId, ownerUserId: state.ownerUserId } : null });
  },
  clearWorkspaceRouteHandoff: () => set({ workspaceRouteHandoff: null }),
  consumeWorkspaceRouteHandoff: (toPath, ownerUserId) => {
    const state = get();
    const handoff = state.workspaceRouteHandoff;
    set({ workspaceRouteHandoff: null });
    return Boolean(handoff && toPath === '/'
      && (handoff.fromPath === '/settings' || handoff.fromPath.startsWith('/settings/'))
      && ownerUserId && handoff.ownerUserId === ownerUserId && state.ownerUserId === ownerUserId
      && state.activeTabId === handoff.targetTabId
      && state.tabs.some(tab => tab.id === handoff.targetTabId
        && tab.path !== '/settings' && !tab.path.startsWith('/settings/')));
  },
}), {
  name: 'dms-tab-store',
  storage: createJSONStorage(() => sessionStorage),
  partialize: state => ({ ...persistSsooMdiState(state), ownerUserId: state.ownerUserId }),
  onRehydrateStorage: () => state => {
    if (!state) return;
    state.tabs = state.tabs.map(tab => ({ ...tab, title: normalizeAiTabTitle(tab.path, tab.title), isEditing: Boolean(tab.isEditing), reloadSeq: tab.reloadSeq ?? 0 }));
    Object.assign(state, restoreSsooMdiState(state, HOME_TAB, createHomeTab));
  },
}));

registerUserScopedReset(next => {
  useTabStore.getState().clearWorkspaceRouteHandoff();
  if (next === null) { useTabStore.getState().syncRecentTabsUserScope(null); return; }
  const state = useTabStore.getState();
  const nonDefault = state.tabs.length !== 1 || state.tabs[0]?.id !== HOME_TAB.id || state.activeTabId !== HOME_TAB.id;
  if (shouldResetPersistedUserState(next, state.ownerUserId, nonDefault)) state.resetTabs();
  if (state.ownerUserId !== next) useTabStore.setState({ ownerUserId: next });
  useTabStore.getState().syncRecentTabsUserScope(next);
});
