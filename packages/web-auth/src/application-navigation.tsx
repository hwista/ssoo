'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { ApplicationNavigation, SsooAppKey } from '@ssoo/types/common';
import { BarChart3, Calculator, CircleDollarSign, ClipboardList, FilePlus2, Handshake, LineChart, PieChart, ShieldCheck, SlidersHorizontal, UsersRound, Activity, ArrowRightLeft, Bell, Bot, Briefcase, Building2, Calendar, ChartColumn, CheckCircle, CircleHelp, Code, Contact, FileClock, FolderTree, History, Home, Layers, LayoutDashboard, Lightbulb, List, LogOut, Menu, MessageSquare, Rocket, Search, UserCheck, UserCog, UserRound, X, ChevronLeft, AppWindow, ChevronRight, ClipboardCheck, Code2, FileText, Folder, FolderOpen, KeyRound, Mail, Network, Settings, Shield, Star, Ticket, User, Users } from 'lucide-react';
import { SsooSidebarTreeStatusBadge, SsooSidebarEmptyState, SsooSidebarSearchableTree, SsooSidebarTreeActionButton } from '@ssoo/web-shell';
import { createSharedAxiosApiClient } from './axios-api-client';
import { getCommonSearchApiBaseUrl } from './search-routing';

export const SSOO_ACCESS_CHANGED_EVENT = 'ssoo:access-changed';
export function notifyApplicationAccessChanged() { window.dispatchEvent(new Event(SSOO_ACCESS_CHANGED_EVENT)); }

export function useApplicationNavigation(application: SsooAppKey) {
  const [snapshot, setSnapshot] = useState<ApplicationNavigation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    setLoading(true); setError(null);
    try {
      const result = await createSharedAxiosApiClient({ baseURL: getCommonSearchApiBaseUrl() }).get<{ success: boolean; data: ApplicationNavigation }>(`/navigation/${application}/my`);
      if (!result.data.success) throw new Error('메뉴를 조회하지 못했습니다.');
      if (version === generation.current) setSnapshot(result.data.data);
    } catch (cause) { if (version === generation.current) setError(cause); }
    finally { if (version === generation.current) setLoading(false); }
  }, [application]);
  useEffect(() => {
    setSnapshot(null); void refresh();
    const reload = () => { void refresh(); };
    window.addEventListener('focus', reload); window.addEventListener(SSOO_ACCESS_CHANGED_EVENT, reload);
    return () => { generation.current++; window.removeEventListener('focus', reload); window.removeEventListener(SSOO_ACCESS_CHANGED_EVENT, reload); };
  }, [refresh]);
  const favorite = useCallback(async (menuId: string, active: boolean) => {
    const client = createSharedAxiosApiClient({ baseURL: getCommonSearchApiBaseUrl() });
    try {
      if (active) await client.post(`/navigation/${application}/favorites`, { menuId });
      else await client.delete(`/navigation/${application}/favorites/${menuId}`);
      await refresh();
    } catch (cause) { setError(cause); }
  }, [application, refresh]);
  return { snapshot, loading, error, refresh, favorite };
}

interface NavigationNode<T> {
  menuId: string; menuName: string; menuCode: string; menuType: string;
  isEnabled?: boolean; menuNameEn?: string | null; searchKeywords?: string | null; description?: string | null; menuPath?: string | null; icon?: string | null; children?: T[];
}
const ICONS: Record<string, typeof FileText> = { BarChart3, Calculator, CircleDollarSign, ClipboardList, FilePlus2, Handshake, LineChart, PieChart, ShieldCheck, SlidersHorizontal, UsersRound, Activity, ArrowRightLeft, Bell, Bot, Briefcase, Building2, Calendar, ChartColumn, CheckCircle, CircleHelp, Code, Contact, FileClock, FolderTree, History, Home, Layers, LayoutDashboard, Lightbulb, List, LogOut, Menu, MessageSquare, Rocket, Search, UserCheck, UserCog, UserRound, X, ChevronLeft, AppWindow, ClipboardCheck, Code2, FileText, Folder, KeyRound, Mail, Network, Settings, Shield, Star, Ticket, User, Users };

/** Rendering, tree search, ancestor expansion and favorite actions are shared across apps. */
export function SharedApplicationMenuTree<T extends NavigationNode<T>>({ nodes, activePath, activeMenuCode, onNavigate, favoriteIds, onFavorite }: {
  nodes: T[]; activePath?: string; activeMenuCode?: string; onNavigate: (item: T) => void | Promise<void>;
  favoriteIds?: ReadonlySet<string>; onFavorite?: (item: T, active: boolean) => void;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    const ancestors = new Set<string>();
    const visit = (items: T[], parents: string[]) => { for (const item of items) {
      if ((activeMenuCode && item.menuCode === activeMenuCode) || (activePath && item.menuPath === activePath)) parents.forEach(id => ancestors.add(id));
      visit(item.children ?? [], [...parents, item.menuId]);
    } };
    visit(nodes, []); if (ancestors.size) setExpanded(current => new Set([...current, ...ancestors]));
  }, [nodes, activePath, activeMenuCode]);
  return <SsooSidebarSearchableTree<T> nodes={nodes} getNodeId={item => item.menuId} getNodeLabel={item => item.menuName}
    getNodeTitle={item => item.menuName} isNodeDisabled={item => item.isEnabled === false} getNodeChildren={item => item.children ?? []}
    getNodeSearchText={item => [item.menuName, item.menuNameEn ?? '', item.searchKeywords ?? '', item.description ?? '', item.menuCode, item.menuPath ?? '']}
    cloneNodeWithChildren={(item, children) => ({ ...item, children })} isNodeFolder={item => item.menuType === 'group'}
    isNodeExpanded={item => expanded.has(item.menuId)}
    isNodeActive={item => item.menuType !== 'group' && Boolean(activeMenuCode ? item.menuCode === activeMenuCode : activePath === item.menuPath)}
    getNodeIcon={(item, state) => (item.icon ? ICONS[item.icon] : undefined) ?? (state.folder ? state.expanded ? FolderOpen : Folder : FileText)}
    onNodeSelect={item => { if (item.menuType === 'group') setExpanded(current => { const next = new Set(current); if (next.has(item.menuId)) next.delete(item.menuId); else next.add(item.menuId); return next; }); else if (item.menuPath) void onNavigate(item); }}
    renderNodeTrailingAction={(item, state) => item.isEnabled === false ? <SsooSidebarTreeStatusBadge>준비 중</SsooSidebarTreeStatusBadge> : !state.folder && onFavorite ? <SsooSidebarTreeActionButton label={favoriteIds?.has(item.menuId) ? '즐겨찾기 해제' : '즐겨찾기 추가'} icon={Star} active={favoriteIds?.has(item.menuId)} tone="warning" onClick={event => { event.stopPropagation(); onFavorite(item, !favoriteIds?.has(item.menuId)); }} /> : null}
    disclosureIcon={ChevronRight} emptyState={<SsooSidebarEmptyState>접근 가능한 메뉴가 없습니다.</SsooSidebarEmptyState>} />;
}
