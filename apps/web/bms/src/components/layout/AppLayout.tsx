'use client';

import { SharedApplicationMenuTree, useApplicationNavigation } from '@ssoo/web-auth';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { isSsooHomeEntry } from '@ssoo/web-shell';

import type { ReactNode } from 'react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  getSsooUserSurfaceTabId,
  parseSsooUserSurfaceRouteEntry,
} from '@ssoo/web-auth';
import {
  getSsooAppIdentity,
  SsooSidebarEmptyState,
  SsooSidebarSearchableTree,
  SsooSidebarSurface,
  SsooMobileSidebarOverlay,
  SsooWorkbenchShell,
  useSsooMobileViewport,
} from '@ssoo/web-shell';

import { BarChart3, ChevronDown, ChevronRight, FolderTree, Layers, Menu, RefreshCw, Search, Star, X } from 'lucide-react';
import { BMS_HOME_TAB, useTabStore } from '@/stores/tab.store';
import { getBmsWorkspaceTabOptions } from '@/lib/bmsWorkspaceRoutes';
import { TabBar } from './TabBar';
import { ContentArea } from './ContentArea';
import { Header } from './Header';

const BMS_APP_IDENTITY = getSsooAppIdentity('bms');



export function AppLayout({ children }: { children: ReactNode }) {
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const isMobileViewport = useSsooMobileViewport();
  const toggleSidebar = () => setIsSidebarCollapsed((current) => !current);
  const closeMobileMenu = useCallback(() => setIsMobileMenuOpen(false), []);
  const toggleMobileMenu = useCallback(() => setIsMobileMenuOpen((current) => !current), []);
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openTab = useTabStore((state) => state.openTab);
  const [tabsHydrated, setTabsHydrated] = useState(false);
  const currentPath = useMemo(() => {
    const search = searchParams.toString();
    return search ? `${pathname}?${search}` : pathname;
  }, [pathname, searchParams]);

  useEffect(() => {
    const unsubscribe = useTabStore.persist.onFinishHydration(() => setTabsHydrated(true));
    if (useTabStore.persist.hasHydrated()) setTabsHydrated(true);
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!tabsHydrated) return;
    const workspaceTab = getBmsWorkspaceTabOptions(currentPath);
    const userSurfaceRoute = parseSsooUserSurfaceRouteEntry(currentPath);
    const requestedTab = workspaceTab ?? (userSurfaceRoute ? {
      id: getSsooUserSurfaceTabId(userSurfaceRoute.kind, userSurfaceRoute.userId),
      title: userSurfaceRoute.title,
      path: userSurfaceRoute.path,
      closable: true,
    } : BMS_HOME_TAB);

    if (!openTab(requestedTab)) {
      // Direct navigation may already have changed the URL; keep the mounted draft and repair it.
      const { tabs, activeTabId } = useTabStore.getState();
      const activeTab = tabs.find((tab) => tab.id === activeTabId);
      router.replace(activeTab?.path ?? BMS_HOME_TAB.path, { scroll: false });
    } else if (requestedTab.path !== currentPath) {
      router.replace(requestedTab.path, { scroll: false });
    }
  }, [currentPath, openTab, router, tabsHydrated]);

  useEffect(() => {
    if (!isMobileViewport && isMobileMenuOpen) {
      closeMobileMenu();
    }
  }, [closeMobileMenu, isMobileMenuOpen, isMobileViewport]);

  void children;

  return (
    <>
      <SsooWorkbenchShell
        sidebarMode={isMobileViewport ? 'none' : 'collapsible'}
        sidebarExpanded={!isSidebarCollapsed}
        sidebarSlot={isMobileViewport ? (isMobileMenuOpen ? (
          <SsooMobileSidebarOverlay
            id="bms-mobile-sidebar"
            label="BMS 모바일 메뉴"
            onDismiss={closeMobileMenu}
          >
            <BmsSidebar
              isCollapsed={false}
              onToggleCollapse={closeMobileMenu}
              toggleLabel="모바일 메뉴 닫기"
              onNavigate={closeMobileMenu}
            />
          </SsooMobileSidebarOverlay>
        ) : null) : (
          <BmsSidebar
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={toggleSidebar}
          />
        )}
        headerSlot={isMobileViewport ? (
          <Header
            mobile
            mobileMenuOpen={isMobileMenuOpen}
            onMobileMenuClick={toggleMobileMenu}
          />
        ) : <Header />}
        tabBarSlot={<TabBar />}
        contentSlot={<ContentArea />}
      />
    </>
  );
}

function BmsSidebar({
  isCollapsed,
  onToggleCollapse,
  toggleLabel,
  onNavigate,
}: {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  toggleLabel?: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const tabs = useTabStore((state) => state.tabs);
  const activeTabId = useTabStore((state) => state.activeTabId);
  const openTab = useTabStore((state) => state.openTab);
  const activateTab = useTabStore((state) => state.activateTab);
  const activeTab = tabs.find((tab) => tab.id === activeTabId);
  const [searchQuery, setSearchQuery] = useState('');
  const navigation = useApplicationNavigation('bms');
  const [expandedSections, setExpandedSections] = useState({
    favorites: true,
    openTabs: false,
    menuTree: true,
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections((current) => ({ ...current, [section]: !current[section] }));
  };


  return (
    <SsooSidebarSurface
      expanded={!isCollapsed}
      onToggleCollapse={onToggleCollapse}
      toggleIcon={Menu}
      toggleLabel={toggleLabel}
      brandTitle={BMS_APP_IDENTITY.brandTitle}
      search={{
        inputId: 'ssoo-bms-navigation-search-input',
        inputName: 'ssoo-bms-navigation-search-query',
        ariaLabel: 'BMS 메뉴 검색',
        value: searchQuery,
        onChange: setSearchQuery,
        railIcon: Search,
        onRailSelect: () => {
          if (isCollapsed) {
            onToggleCollapse();
          }
        },
        clearLabel: '검색어 지우기',
        clearIcon: X,
      }}
      refreshAction={{
        label: '새로고침',
        icon: RefreshCw,
        onClick: navigation.refresh,
        disabled: navigation.loading,
        loading: navigation.loading,
      }}
      expandedIcon={ChevronDown}
      collapsedIcon={ChevronRight}
      sections={[
        {
          id: 'favorites',
          title: '즐겨찾기',
          icon: Star,
          expanded: expandedSections.favorites,
          onToggle: () => toggleSection('favorites'),
          children: navigation.snapshot?.favorites.length ? <SharedApplicationMenuTree nodes={navigation.snapshot.favorites.map(item => ({ ...item, menuType: 'menu' }))} activePath={activeTab?.path}
            onNavigate={item => { if (item.menuPath && openTab({ ...(getBmsWorkspaceTabOptions(item.menuPath) ?? { id: item.menuPath, path: item.menuPath, closable: true }), title: item.menuName })) onNavigate?.(); }} /> : <SsooSidebarEmptyState>즐겨찾기한 메뉴가 없습니다.</SsooSidebarEmptyState>,
        },
        {
          id: 'openTabs',
          title: '현재 열린 페이지',
          icon: Layers,
          expanded: expandedSections.openTabs,
          onToggle: () => toggleSection('openTabs'),
          children: tabs.filter((tab) => !isSsooHomeEntry(tab, BMS_HOME_TAB)).length > 0 ? (
            <SsooSidebarSearchableTree<(typeof tabs)[number]>
              nodes={tabs.filter((tab) => !isSsooHomeEntry(tab, BMS_HOME_TAB))}
              getNodeId={(tab) => tab.id}
              getNodeLabel={(tab) => tab.title}
              getNodeTitle={(tab) => tab.title}
              getNodeSearchText={(tab) => [tab.title, tab.path]}
              getNodeIcon={() => BarChart3}
              isNodeActive={(tab) => tab.id === activeTabId}
              onNodeSelect={(tab) => {
                activateTab(tab.id);
                router.push(tab.path);
                onNavigate?.();
              }}
              disclosureIcon={ChevronRight}
              emptyState={<SsooSidebarEmptyState>열린 페이지가 없습니다.</SsooSidebarEmptyState>}
            />
          ) : (
            <SsooSidebarEmptyState>열린 페이지가 없습니다.</SsooSidebarEmptyState>
          ),
        },
        {
          id: 'menuTree',
          title: '전체 메뉴',
          icon: FolderTree,
          expanded: expandedSections.menuTree,
          onToggle: () => toggleSection('menuTree'),
          children: (
            navigation.error ? <SsooErrorNotice message="메뉴를 불러오지 못했습니다." actions={[{ label: '다시 조회', onClick: () => navigation.refresh() }]} />
            : navigation.loading && !navigation.snapshot ? <SsooSidebarEmptyState>메뉴를 불러오는 중…</SsooSidebarEmptyState>
            : <SharedApplicationMenuTree nodes={[...(navigation.snapshot?.generalMenus ?? []), ...(navigation.snapshot?.adminMenus ?? [])]} activePath={activeTab?.path}
              favoriteIds={new Set(navigation.snapshot?.favorites.map(item => item.menuId))}
              onFavorite={(item, active) => { void navigation.favorite(item.menuId, active); }}
              onNavigate={item => { if (item.menuPath && openTab({ ...(getBmsWorkspaceTabOptions(item.menuPath) ?? { id: item.menuPath, path: item.menuPath, closable: true }), title: item.menuName })) onNavigate?.(); }} />
          ),
        },
      ]}
    />
  );
}
