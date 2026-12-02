'use client';

import { useState } from 'react';
import { useApplicationNavigation, SharedApplicationMenuTree } from '@ssoo/web-auth';
import { getSsooAppIdentity, SsooSidebarSurface, SsooSidebarEmptyState } from '@ssoo/web-shell';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { Menu, Search, RefreshCw, ChevronDown, ChevronRight, X, FolderTree } from 'lucide-react';
import { getAdminTabOptions } from './navigation';
import { useTabStore } from '@/stores/tab.store';

interface AdminSidebarProps { isCollapsed: boolean; onToggleCollapse: () => void; toggleLabel?: string; onNavigate?: () => void; }
export function AdminSidebar({ isCollapsed, onToggleCollapse, toggleLabel, onNavigate }: AdminSidebarProps) {
  const navigation = useApplicationNavigation('admin');
  const tabs = useTabStore(state => state.tabs);
  const activeTabId = useTabStore(state => state.activeTabId);
  const openTab = useTabStore(state => state.openTab);
  const activeTab = tabs.find(tab => tab.id === activeTabId);
  const [searchQuery, setSearchQuery] = useState('');
  const [expanded, setExpanded] = useState(true);
  return <SsooSidebarSurface expanded={!isCollapsed} onToggleCollapse={onToggleCollapse} toggleIcon={Menu} toggleLabel={toggleLabel}
    brandTitle={getSsooAppIdentity('admin').brandTitle}
    search={{ inputId: 'ssoo-admin-navigation-search-input', inputName: 'ssoo-admin-navigation-search-query', ariaLabel: 'Admin 메뉴 검색', value: searchQuery, onChange: setSearchQuery, railIcon: Search, onRailSelect: () => { if (isCollapsed) onToggleCollapse(); }, clearLabel: '검색어 지우기', clearIcon: X }}
    refreshAction={{ label: '새로고침', icon: RefreshCw, onClick: navigation.refresh, disabled: navigation.loading, loading: navigation.loading }}
    expandedIcon={ChevronDown} collapsedIcon={ChevronRight}
    sections={[{ id: 'menuTree', title: '전체 메뉴', icon: FolderTree, expanded: !!searchQuery || expanded, onToggle: () => setExpanded(value => !value), children:
      navigation.error ? <SsooErrorNotice message="메뉴를 불러오지 못했습니다." actions={[{ label: '다시 조회', onClick: () => navigation.refresh() }]} />
      : navigation.loading && !navigation.snapshot ? <SsooSidebarEmptyState>메뉴를 불러오는 중…</SsooSidebarEmptyState>
      : <SharedApplicationMenuTree nodes={[...(navigation.snapshot?.generalMenus ?? []), ...(navigation.snapshot?.adminMenus ?? [])]} activePath={activeTab?.path}
        onNavigate={item => { if (item.menuPath && openTab({ ...getAdminTabOptions(item.menuPath), title: item.menuName })) onNavigate?.(); }} />
    }]} />;
}
