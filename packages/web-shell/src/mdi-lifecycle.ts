import { isSsooHomeEntry, normalizeSsooHomeTabs, type SsooHomeEntry } from './home-navigation';

/** Shared tab policy. Applications supply identities and domain metadata, never admission/close policy. */
export const SSOO_MDI_MAX_TABS = 16;

export type SsooMdiCloseKind = 'single' | 'selection' | 'others' | 'right' | 'unpinned' | 'all';
export interface SsooMdiCloseRequest {
  kind: 'others' | 'right' | 'unpinned' | 'all';
  anchorId?: string;
  availableIds?: readonly string[];
}

function orderPinnedTabs<T extends SsooMdiTab>(tabs: readonly T[]): T[] {
  return [...tabs.filter(tab => !tab.closable), ...tabs.filter(tab => tab.closable && tab.pinned), ...tabs.filter(tab => tab.closable && !tab.pinned)];
}

export function canReorderSsooMdiTabs(tabs: readonly SsooMdiTab[], from: number, to: number): boolean {
  return Number.isInteger(from) && Number.isInteger(to) && Boolean(tabs[from]?.closable && tabs[to]?.closable)
    && Boolean(tabs[from].pinned) === Boolean(tabs[to].pinned);
}

export function getSsooMdiCloseTargets<T extends SsooMdiTab>(tabs: readonly T[], request: SsooMdiCloseRequest): T[] {
  const anchor = tabs.findIndex(tab => tab.id === request.anchorId);
  if ((request.kind === 'others' || request.kind === 'right') && anchor < 0) return [];
  return tabs.filter((tab, index) => tab.closable && (!request.availableIds || request.availableIds.includes(tab.id))
    && (request.kind === 'all' || !tab.pinned)
    && (request.kind !== 'others' || tab.id !== request.anchorId)
    && (request.kind !== 'right' || index > anchor));
}

export interface SsooMdiTab {
  id: string;
  title: string;
  path?: string;
  closable: boolean;
  pinned?: boolean;
  contextLabel?: string;
  refreshVersion?: number;
  openedAt: Date;
  lastActiveAt: Date;
}

export interface SsooMdiPrompt {
  kind: 'capacity' | 'replace' | 'navigate' | 'close' | 'refresh';
  requestedTitle?: string;
  targetIds: string[];
  closeKind?: SsooMdiCloseKind;
  anchorId?: string;
}

export interface SsooMdiState<T extends SsooMdiTab> {
  tabs: T[];
  activeTabId: string | null;
  maxTabs: number;
  tabPrompt: SsooMdiPrompt | null;
  recentlyClosedTabs: T[];
  recentTabsOwnerId: string | null;
  refreshingTabId: string | null;
  tabError: string | null;
}

export interface SsooMdiOpenRequest<T extends SsooMdiTab> {
  tab: Omit<T, 'openedAt' | 'lastActiveAt'>;
  /** null means a domain identity changed and an ID collision must become a new instance. */
  existingId?: string | null;
  existingUpdates?: Partial<T>;
  replaceId?: string;
  activate?: boolean;
}

export interface SsooMdiLifecycle<T extends SsooMdiTab> {
  tabPrompt: SsooMdiPrompt | null;
  maxTabs: number;
  recentlyClosedTabs: T[];
  refreshingTabId: string | null;
  tabError: string | null;
  setTabPinned: (id: string, pinned: boolean) => void;
  requestCloseTabs: (request: string[] | SsooMdiCloseRequest) => void;
  reopenTab: (id: string) => void;
  clearRecentlyClosedTabs: () => void;
  requestRefreshTab: (id: string) => void;
  registerTabRefresh: (refresh: (tab: T) => Promise<unknown>) => () => void;
  dismissTabError: () => void;
  closeTab: (id: string) => boolean;
  activateTab: (id: string) => void;
  reorderTabs: (from: number, to: number) => void;
  confirmTabPrompt: (selectedId?: string, selectedCloseIds?: readonly string[]) => void;
  cancelTabPrompt: () => void;
  registerTabNavigation: (navigate: (tab: T) => void) => () => void;
  registerModifiedTabs: (read: (id: string) => boolean) => () => void;
  isTabModified: (id: string) => boolean;
  registerBusyTabs: (read: (id: string) => boolean) => () => void;
  isTabBusy: (id: string) => boolean;
}

export interface SsooMdiActions<T extends SsooMdiTab, O> extends Omit<SsooMdiLifecycle<T>, 'tabPrompt' | 'maxTabs' | 'recentlyClosedTabs' | 'refreshingTabId' | 'tabError'> {
  openTab: (options: O) => string;
  requestOpenTab: (options: O) => Promise<string>;
  requestCloseTab: (id: string) => Promise<boolean>;
  closeAllTabs: () => void;
  closeOtherTabs: (id: string) => void;
  resetTabs: () => void;
  syncRecentTabsUserScope: (userId: string | null) => void;
  updateTab: (id: string, updates: Partial<T>) => void;
  updateTabTitle: (id: string, title: string) => void;
  getActiveTab: () => T | undefined;
}

export function createSsooMdiState<T extends SsooMdiTab>(home: T): SsooMdiState<T> {
  return { tabs: [home], activeTabId: home.id, maxTabs: SSOO_MDI_MAX_TABS, tabPrompt: null, recentlyClosedTabs: [], recentTabsOwnerId: null, refreshingTabId: null, tabError: null };
}

export function restoreSsooMdiDates<T extends SsooMdiTab>(tabs: T[]): T[] {
  return tabs.map(tab => ({ ...tab, openedAt: new Date(tab.openedAt), lastActiveAt: new Date(tab.lastActiveAt) }));
}

export interface SsooRouteTab extends SsooMdiTab { path: string }
export interface SsooRouteTabOptions {
  id?: string;
  title: string;
  path: string;
  closable?: boolean;
  activate?: boolean;
}

export function prepareSsooRouteTab(options: SsooRouteTabOptions, home: SsooHomeEntry, state: Pick<SsooMdiState<SsooRouteTab>, 'tabs'>): SsooMdiOpenRequest<SsooRouteTab> {
  if (isSsooHomeEntry({ path: options.path }, home)) options = { ...options, ...home };
  const id = options.id || options.path.replace(/[/?#=&]/g, '-').replace(/^-+|-+$/g, '') || home.id;
  const existing = state.tabs.find(tab => tab.id === id) ?? state.tabs.find(tab => tab.path === options.path);
  return { tab: { id, title: options.title, path: options.path, closable: options.closable ?? id !== home.id },
    existingId: existing?.id, activate: options.activate,
    existingUpdates: { title: existing && existing.id !== id ? existing.title : options.title, path: options.path } };
}

export function persistSsooMdiState<T extends SsooMdiTab>(state: SsooMdiState<T>) {
  return { tabs: state.tabs, activeTabId: state.activeTabId, recentlyClosedTabs: state.recentlyClosedTabs, recentTabsOwnerId: state.recentTabsOwnerId };
}

export function restoreSsooMdiState<T extends SsooMdiTab>(state: Pick<SsooMdiState<T>, 'tabs' | 'activeTabId'> & Partial<Pick<SsooMdiState<T>, 'recentlyClosedTabs' | 'recentTabsOwnerId'>>, home: SsooHomeEntry, createHome: () => T) {
  const restored = normalizeSsooHomeTabs(restoreSsooMdiDates(state.tabs), state.activeTabId, home, createHome);
  return { ...restored, tabs: orderPinnedTabs(restored.tabs),
    maxTabs: SSOO_MDI_MAX_TABS, tabPrompt: null, recentlyClosedTabs: restoreSsooMdiDates(state.recentlyClosedTabs ?? []).filter(tab => tab.closable).slice(0, 15), recentTabsOwnerId: state.recentTabsOwnerId ?? null, refreshingTabId: null, tabError: null };
}

export function createSsooMdiActions<T extends SsooMdiTab, O>(adapter: {
  read: () => SsooMdiState<T>;
  write: (patch: Partial<SsooMdiState<T>>) => void;
  createHome: () => T;
  prepare: (options: O, state: SsooMdiState<T>) => SsooMdiOpenRequest<T>;
  restoreTab?: (tab: T) => T;
  getTabIdentity?: (tab: Pick<T, 'id' | 'path'>) => string;
}): SsooMdiActions<T, O> {
  let pending: { request?: SsooMdiOpenRequest<T>; resolve?: (id: string) => void } | null = null;
  let refresh: ((tab: T) => Promise<unknown>) | undefined;
  let refreshGeneration = 0;
  let navigate: ((tab: T) => void) | undefined;
  const modifiedReaders = new Set<(id: string) => boolean>();
  const busyReaders = new Set<(id: string) => boolean>();
  const modified = (id: string) => [...modifiedReaders].some(readModified => readModified(id));
  const busy = (id: string) => [...busyReaders].some(readBusy => readBusy(id));
  const read = adapter.read;
  const write = (patch: Partial<SsooMdiState<T>>) => adapter.write(patch.tabs ? { ...patch, tabs: orderPinnedTabs(patch.tabs) } : patch);
  const sameIdentity = (left: Pick<T, 'id' | 'path'>, right: Pick<T, 'id' | 'path'>) => adapter.getTabIdentity
    ? adapter.getTabIdentity(left) === adapter.getTabIdentity(right) : left.id === right.id;
  const findExisting = (request: SsooMdiOpenRequest<T>, tabs: T[]) => {
    const existingId = request.existingId === undefined ? request.tab.id : request.existingId;
    return tabs.find(tab => tab.id === existingId)
      ?? (request.existingId !== null && adapter.getTabIdentity ? tabs.find(tab => sameIdentity(tab, request.tab)) : undefined);
  };
  const notify = () => {
    const state = read();
    const active = state.tabs.find(tab => tab.id === state.activeTabId);
    if (active) navigate?.(active);
  };
  const finish = (id: string) => {
    const resolve = pending?.resolve;
    pending = null;
    write({ tabPrompt: null });
    resolve?.(id);
  };
  const remember = (removed: T[], state = read()) => [...removed.slice().reverse(), ...state.recentlyClosedTabs]
    .filter((tab, index, all) => all.findIndex(item => sameIdentity(item, tab)) === index).slice(0, 15);
  const remove = (ids: string[], preferredActiveId?: string) => {
    const state = read();
    const removable = new Set(state.tabs.filter(tab => tab.closable && ids.includes(tab.id)).map(tab => tab.id));
    const tabs = state.tabs.filter(tab => !removable.has(tab.id));
    const oldIndex = state.tabs.findIndex(tab => tab.id === state.activeTabId);
    const activeTabId = removable.has(state.activeTabId ?? '')
      ? tabs.find(tab => tab.id === preferredActiveId)?.id ?? tabs[Math.min(Math.max(oldIndex, 0), tabs.length - 1)]?.id ?? null : state.activeTabId;
    const refreshCanceled = removable.has(state.refreshingTabId ?? '');
    if (refreshCanceled) refreshGeneration++;
    write({ tabs, activeTabId, ...(refreshCanceled ? { refreshingTabId: null } : {}), recentlyClosedTabs: remember(state.tabs.filter(tab => removable.has(tab.id)), state) });
  };
  const commitOpen = (request: SsooMdiOpenRequest<T>, removeIds: string[] = [], discardPaneId?: string): string => {
    const state = read();
    const tabs = state.tabs.filter(tab => !tab.closable || tab.pinned || !removeIds.includes(tab.id));
    const existing = findExisting(request, tabs);
    const activate = request.activate !== false;
    if (existing) {
      const refreshCanceled = state.refreshingTabId === existing.id
        && request.existingUpdates?.path !== undefined && request.existingUpdates.path !== existing.path;
      if (refreshCanceled) refreshGeneration++;
      write({ tabs: tabs.map(tab => tab.id === existing.id
        ? { ...tab, ...request.existingUpdates, id: tab.id,
          ...(tab.id === discardPaneId ? { refreshVersion: (tab.refreshVersion ?? 0) + 1 } : {}),
          ...(activate ? { lastActiveAt: new Date() } : {}) } : tab),
      ...(refreshCanceled ? { refreshingTabId: null } : {}),
      activeTabId: activate ? existing.id : state.activeTabId, recentlyClosedTabs: state.recentlyClosedTabs.filter(tab => !sameIdentity(tab, existing)) });
      if (activate) notify();
      return existing.id;
    }
    if (tabs.length >= SSOO_MDI_MAX_TABS) return '';
    let id = request.tab.id;
    for (let suffix = 1; tabs.some(tab => tab.id === id); suffix++) id = `${request.tab.id}#${suffix}`;
    const now = new Date();
    const tab = { ...request.tab, id, openedAt: now, lastActiveAt: now } as T;
    const retainedActive = tabs.some(item => item.id === state.activeTabId) ? state.activeTabId : tabs.at(-1)?.id ?? id;
    write({ tabs: [...tabs, tab], activeTabId: activate ? id : retainedActive,
      recentlyClosedTabs: remember(state.tabs.filter(item => !tabs.includes(item)), state).filter(item => !sameIdentity(item, tab)) });
    if (activate) notify();
    return id;
  };
  const promptOpen = (request: SsooMdiOpenRequest<T>): string => {
    const state = read();
    const existing = findExisting(request, state.tabs);
    if (existing) {
      const changingPath = request.existingUpdates?.path !== undefined && request.existingUpdates.path !== existing.path;
      if (changingPath && (modified(existing.id) || busy(existing.id))) {
        if (state.tabPrompt) return '';
        pending = { request };
        write({ tabPrompt: { kind: 'navigate', requestedTitle: request.tab.title, targetIds: [existing.id] } });
        return '';
      }
      return commitOpen(request);
    }
    if (state.tabPrompt) return '';
    const replace = state.tabs.find(tab => tab.id === request.replaceId && tab.closable && !tab.pinned);
    if (replace || state.tabs.length >= SSOO_MDI_MAX_TABS) {
      pending = { request };
      write({ tabPrompt: { kind: replace ? 'replace' : 'capacity', requestedTitle: request.tab.title, targetIds: replace ? [replace.id] : [] } });
      return '';
    }
    return commitOpen(request);
  };
  const close = (ids: string[], kind: SsooMdiCloseKind = 'single', anchorId?: string): boolean => {
    const targets = read().tabs.filter(tab => tab.closable && (kind === 'single' || kind === 'all' || !tab.pinned) && ids.includes(tab.id));
    if (!targets.length || read().tabPrompt) return false;
    if (kind !== 'single' || targets.some(tab => modified(tab.id) || busy(tab.id))) {
      pending = {};
      write({ tabPrompt: { kind: 'close', closeKind: kind, anchorId, targetIds: targets.map(tab => tab.id) } });
      return false;
    }
    remove(targets.map(tab => tab.id));
    notify();
    return true;
  };
  return {
    setTabPinned: (id, pinned) => {
      if (read().tabPrompt) return;
      const target = read().tabs.find(tab => tab.id === id && tab.closable);
      if (!target || Boolean(target.pinned) === pinned) return;
      const remaining = read().tabs.filter(tab => tab.id !== id);
      const boundary = remaining.filter(tab => !tab.closable || tab.pinned).length;
      remaining.splice(boundary, 0, { ...target, pinned });
      write({ tabs: remaining });
    },
    requestCloseTabs: request => {
      if (Array.isArray(request)) close(request, 'selection');
      else close(getSsooMdiCloseTargets(read().tabs, request).map(tab => tab.id), request.kind, request.anchorId);
    },
    clearRecentlyClosedTabs: () => write({ recentlyClosedTabs: [] }),
    reopenTab: id => {
      const closed = read().recentlyClosedTabs.find(tab => tab.id === id);
      if (!closed) return;
      const restored = adapter.restoreTab?.(closed) ?? closed;
      promptOpen({ tab: { ...restored, pinned: false, refreshVersion: (restored.refreshVersion ?? 0) + 1 } });
    },
    requestRefreshTab: id => {
      if (read().tabPrompt || read().refreshingTabId || !read().tabs.some(tab => tab.id === id)) return;
      pending = {};
      write({ tabPrompt: { kind: 'refresh', targetIds: [id] }, tabError: null });
    },
    registerTabRefresh: callback => { refresh = callback; return () => { if (refresh === callback) refresh = undefined; }; },
    dismissTabError: () => write({ tabError: null }),
    openTab: options => promptOpen(adapter.prepare(options, read())),
    requestOpenTab: options => {
      const hadPrompt = Boolean(read().tabPrompt);
      const id = promptOpen(adapter.prepare(options, read()));
      if (id || hadPrompt || !pending) return Promise.resolve(id);
      return new Promise(resolve => { if (pending) pending.resolve = resolve; else resolve(''); });
    },
    closeTab: id => close([id]),
    requestCloseTab: id => {
      const hadPrompt = Boolean(read().tabPrompt);
      const closed = close([id]);
      if (closed || hadPrompt || !pending) return Promise.resolve(closed);
      return new Promise(resolve => { if (pending) pending.resolve = result => resolve(Boolean(result)); else resolve(false); });
    },
    closeAllTabs: () => { close(read().tabs.filter(tab => tab.closable).map(tab => tab.id), 'unpinned'); },
    closeOtherTabs: id => { if (read().tabs.some(tab => tab.id === id)) close(read().tabs.filter(tab => tab.id !== id).map(tab => tab.id), 'others', id); },
    syncRecentTabsUserScope: userId => {
      if (read().recentTabsOwnerId === userId) return;
      write({ recentTabsOwnerId: userId, recentlyClosedTabs: [] });
    },
    resetTabs: () => {
      refreshGeneration++;
      finish('');
      write(createSsooMdiState(adapter.createHome()));
    },
    activateTab: id => {
      if (!read().tabs.some(tab => tab.id === id)) return;
      write({ activeTabId: id, tabs: read().tabs.map(tab => tab.id === id ? { ...tab, lastActiveAt: new Date() } : tab) });
      notify();
    },
    reorderTabs: (from, to) => {
      const tabs = [...read().tabs];
      if (read().tabPrompt || !canReorderSsooMdiTabs(tabs, from, to)) return;
      const [moved] = tabs.splice(from, 1);
      tabs.splice(to, 0, moved);
      write({ tabs });
    },
    confirmTabPrompt: (selectedId, selectedCloseIds) => {
      const prompt = read().tabPrompt;
      if (!prompt || !pending) return;
      if (prompt.kind === 'refresh') {
        const target = read().tabs.find(tab => tab.id === prompt.targetIds[0]);
        if (!target) { finish(''); return; }
        if (busy(target.id)) return;
        const generation = ++refreshGeneration;
        finish('');
        write({ refreshingTabId: target.id, tabError: null });
        void (async () => {
          try {
            if (!refresh) throw new Error('화면의 새로고침 연결을 확인해 주세요.');
            await refresh(target);
            if (generation !== refreshGeneration) return;
            write({ tabs: read().tabs.map(tab => tab.id === target.id ? { ...tab, refreshVersion: (tab.refreshVersion ?? 0) + 1 } : tab) });
          } catch {
            if (generation === refreshGeneration) write({ tabError: '화면을 새로고침하지 못했습니다. 기존 화면을 유지했습니다. 다시 시도해 주세요.' });
          } finally {
            if (generation === refreshGeneration) write({ refreshingTabId: null });
          }
        })();
        return;
      }
      if (prompt.kind === 'close') {
        const selected = selectedCloseIds ?? prompt.targetIds;
        if (!selected.length) return;
        const ids = read().tabs.filter(tab => tab.closable && prompt.targetIds.includes(tab.id) && selected.includes(tab.id)
          && (prompt.closeKind === 'single' || prompt.closeKind === 'all' || !tab.pinned)).map(tab => tab.id);
        if (!ids.length) { finish(''); return; }
        if (ids.some(busy)) return;
        remove(ids, prompt.anchorId);
        finish('closed');
        notify();
        return;
      }
      const request = pending.request;
      if (!request) return;
      if (prompt.kind === 'navigate') {
        const target = read().tabs.find(tab => tab.id === prompt.targetIds[0]);
        if (!target) { finish(''); return; }
        if (busy(target.id)) return;
        // Explicit discard resets this pane's editor scope together with its destination.
        const id = commitOpen(request, [], modified(target.id) ? target.id : undefined);
        if (id) finish(id);
        return;
      }
      const targetId = prompt.kind === 'replace' ? prompt.targetIds[0] : selectedId;
      const target = read().tabs.find(tab => tab.id === targetId && tab.closable && !tab.pinned);
      if (target && busy(target.id)) return;
      if (!target && read().tabs.length >= SSOO_MDI_MAX_TABS) return;
      const id = commitOpen(request, target ? [target.id] : []);
      if (id) finish(id);
    },
    cancelTabPrompt: () => finish(''),
    updateTab: (id, updates) => {
      const state = read();
      const target = state.tabs.find(tab => tab.id === id);
      if (!target || (!target.closable && (updates.id !== undefined || updates.closable === true || updates.path !== undefined))) return;
      if (updates.id && updates.id !== id && state.tabs.some(tab => tab.id === updates.id)) return;
      write({ tabs: state.tabs.map(tab => tab.id === id ? { ...tab, ...updates } : tab),
        activeTabId: updates.id && state.activeTabId === id ? updates.id : state.activeTabId });
    },
    updateTabTitle: (id, title) => write({ tabs: read().tabs.map(tab => tab.id === id ? { ...tab, title } : tab) }),
    getActiveTab: () => read().tabs.find(tab => tab.id === read().activeTabId),
    registerTabNavigation: callback => { navigate = callback; return () => { if (navigate === callback) { navigate = undefined; } }; },
    registerModifiedTabs: callback => {
      modifiedReaders.add(callback);
      write({ tabs: [...read().tabs] });
      return () => { modifiedReaders.delete(callback); write({ tabs: [...read().tabs] }); };
    },
    isTabModified: id => Boolean(modified?.(id)),
    registerBusyTabs: callback => {
      busyReaders.add(callback);
      write({ tabs: [...read().tabs] });
      return () => { busyReaders.delete(callback); write({ tabs: [...read().tabs] }); };
    },
    isTabBusy: busy,
  };
}
