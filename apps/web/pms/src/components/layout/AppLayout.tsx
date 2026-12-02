'use client';

import { workspaceHref, findWorkspaceTab } from '@/lib/workspace-navigation';
import { useEffect, useMemo } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  getSsooUserSurfaceTabId,
  parseSsooUserSurfaceRouteEntry,
} from '@ssoo/web-auth';
import {
  SSOO_GLOBAL_SEARCH_APP_PATH,
  SSOO_SHELL_METRICS,
  SsooMobileSidebarOverlay,
  SsooWorkbenchShell,
  getSsooGlobalSearchQueryFromPath,
  getSsooGlobalSearchTitle,
} from '@ssoo/web-shell';
import { getPmsCodeRouteEntry } from '@/lib/navigation/code-management';
import { parseProjectEntry } from '@/lib/project-navigation';
import { getProjectProgram, parseProjectProgramEntry, legacyNotificationEntry } from '@/lib/project-programs';
import { HOME_TAB } from '@/stores/tab.store';
import { SsooErrorPanel } from '@ssoo/web-shell';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { PROJECT_SETTINGS_PATH } from '@/lib/constants/routes';
import { useLayoutStore, useSidebarStore, useTabStore } from '@/stores';
import { Sidebar } from './sidebar';
import { Header } from './Header';
import { TabBar } from './TabBar';
import { ContentArea } from './ContentArea';

/**
 * 메인 앱 레이아웃
 * - Desktop: Sidebar + Header + TabBar + Content
 * - Mobile: Header + TabBar + Content + overlay sidebar
 * - 내부 업무는 탭으로 전환하고 공식 검색·사용자 주소는 기존 탭으로 연결
 */
export function AppLayout() {
  const {
    deviceType,
    isMobileMenuOpen,
    toggleMobileMenu,
    closeMobileMenu,
  } = useLayoutStore();
  const { isCollapsed } = useSidebarStore();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openTab = useOpenTabWithConfirm();
  const updateTabPath = useTabStore((state) => state.updateTabPath);
  const currentPath = useMemo(() => {
    const search = searchParams.toString();
    return search ? `${pathname}?${search}` : pathname;
  }, [pathname, searchParams]);
  const projectEntry = useMemo(() => {
    const query = new URLSearchParams(currentPath.split('?')[1] ?? '');
    const program = getProjectProgram(currentPath);
    if ((query.get('entry') === '/project/detail' || pathname === '/project/detail') && !query.has('work')) query.set('work', 'overview');
    return program ? parseProjectProgramEntry(program, query) : parseProjectEntry(query);
  }, [currentPath, pathname]);

  useEffect(() => {
    const enterRoute = async () => {
      const routeQuery = new URLSearchParams(currentPath.split('?')[1] ?? '');
      if (typeof projectEntry === 'string') return;
      const legacyNotification = legacyNotificationEntry(currentPath);
      if (legacyNotification) { await openTab(legacyNotification); return; }
      const saved = findWorkspaceTab(useTabStore.getState().tabs, routeQuery);
      if (saved) { if (useTabStore.getState().activeTabId !== saved.id) useTabStore.getState().activateTab(saved.id); return; }
      const entry = routeQuery.get('entry');
      if (pathname === '/home' || entry === '/home' || (pathname === '/' && !routeQuery.size)) {
        await openTab(HOME_TAB);
        return;
      }
      const standalone = {
        '/my-projects': { code: 'my-projects', title: '내 프로젝트' },
        '/action-required': { code: 'action-required', title: '조치 필요' },
        '/closeout': { code: 'closeout', title: '종료/전환' },
        '/operations': { code: 'operations', title: '전체 운영 현황' },
        '/request/create': { code: 'request.create', title: '프로젝트 등록' },
        '/request': { code: 'request', title: '요청 목록' },
        '/proposal': { code: 'proposal', title: '제안 참조 목록' },
        '/execution': { code: 'execution', title: '수행 목록' },
        '/transition': { code: 'transition', title: '전환 목록' },
      }[entry ?? pathname];
      if (standalone) { await openTab({ menuCode: standalone.code, menuId: standalone.code, title: standalone.title, path: entry ?? pathname }); return; }
      if (pathname === '/admin/templates' && routeQuery.get('workspace')?.startsWith('template-draft.')) {
        await openTab({ menuCode: routeQuery.get('workspace')!, menuId: routeQuery.get('workspace')!, title: '템플릿 원본 확인', path: pathname,
          params: { templateDraft: 'null', sourceProjectId: routeQuery.get('projectId') ?? '', sourceStage: routeQuery.get('stage') ?? '' } });
        return;
      }
      const program = getProjectProgram(currentPath);
      if (program && projectEntry) {
        await openTab(projectEntry);
        return;
      }
      if (pathname === '/work') {
        await openTab({ menuCode: 'work.invalid', menuId: 'work.invalid', title: '프로젝트 업무 확인', path: currentPath, closable: true, activate: true });
        return;
      }
      if (projectEntry) {
        if (typeof projectEntry !== 'string') await openTab(projectEntry);
        return;
      }
      const codeEntry = getPmsCodeRouteEntry(currentPath);
      if (codeEntry) {
        const tabId = await openTab(codeEntry);
        if (tabId) updateTabPath(tabId, codeEntry.path);
        return;
      }
      const managementEntry = {
        '/admin/role': { code: 'admin.role', title: 'PMS 메뉴 권한' },
        '/admin/menu': { code: 'admin.menu', title: 'PMS 메뉴 관리' },
        '/admin/master': { code: 'admin.master', title: '기준정보' },
        '/admin/templates': { code: 'admin.templates', title: '템플릿 관리' },
      }[pathname];
      if (managementEntry) {
        await openTab({ menuCode: managementEntry.code, menuId: managementEntry.code, title: managementEntry.title, path: currentPath, closable: true, activate: true });
        return;
      }
      const workParams = new URLSearchParams(currentPath.split('?')[1] ?? '');
      const workProjectId = workParams.get('projectId');
      const workTab = workParams.get('tab');
      if (workParams.get('workNotification') === 'true' && workProjectId && /^\d+$/.test(workProjectId) && (workTab === 'tasks' || workTab === 'controls')) {
        openTab({ menuCode: 'project.detail', menuId: `project.detail.${workProjectId}`, title: '프로젝트 업무 알림',
          path: '/project/detail', params: { id: workProjectId, managementTab: workTab }, closable: true, activate: true });
        return;
      }
      const userSurfaceRoute = parseSsooUserSurfaceRouteEntry(entry ?? currentPath);
      if (userSurfaceRoute) {
        const tabId = getSsooUserSurfaceTabId(userSurfaceRoute.kind, userSurfaceRoute.userId);
        openTab({
          menuCode: tabId,
          menuId: tabId,
          title: userSurfaceRoute.title,
          path: userSurfaceRoute.path,
          icon: userSurfaceRoute.kind === 'personal-settings' ? 'Settings' : 'User',
          closable: true,
          activate: true,
        });
        return;
      }

      if (!currentPath.startsWith(SSOO_GLOBAL_SEARCH_APP_PATH)) {
        if (currentPath === PROJECT_SETTINGS_PATH) {
          openTab({
            menuCode: 'project.settings',
            menuId: 'pms-settings',
            title: '프로젝트 사용 설정',
            path: PROJECT_SETTINGS_PATH,
            icon: 'Settings',
            closable: true,
            activate: true,
          });
        }
        return;
      }

      const query = getSsooGlobalSearchQueryFromPath(currentPath);
      const tabId = await openTab({
        menuCode: 'PMS-GLOBAL-SEARCH',
        menuId: 'pms-global-search',
        title: getSsooGlobalSearchTitle(query),
        path: currentPath,
        icon: 'Search',
        params: query ? { q: query } : undefined,
        closable: true,
        activate: true,
      });
      if (tabId) updateTabPath(tabId, currentPath);
    };
    void enterRoute();
  }, [currentPath, pathname, projectEntry, openTab, updateTabPath]);

  // Match the Admin workbench: selecting a tab also updates the reload address.
  useEffect(() => {
    const syncAddress = () => {
      const state = useTabStore.getState();
      const active = state.tabs.find(tab => tab.id === state.activeTabId);
      if (!active) return;
      const href = workspaceHref(active);
      if (`${window.location.pathname}${window.location.search}` !== href) window.history.replaceState(null, '', href);
    };
    const unsubscribe = useTabStore.subscribe(syncAddress);
    // Route handling above opens the requested target before synchronizing its address.
    if (typeof projectEntry !== 'string') syncAddress();
    return unsubscribe;
  }, [projectEntry]);

  useEffect(() => {
    if (deviceType === 'desktop' && isMobileMenuOpen) {
      closeMobileMenu();
    }
  }, [closeMobileMenu, deviceType, isMobileMenuOpen]);

  const isMobileViewport = deviceType === 'mobile';
  const mobileSidebarWidth = `min(${SSOO_SHELL_METRICS.sidebar.expandedWidth}px, calc(100vw - 32px))`;

  return (
    <SsooWorkbenchShell
      sidebarMode={isMobileViewport ? 'none' : 'collapsible'}
      sidebarExpanded={!isCollapsed}
      sidebarSlot={isMobileViewport ? (isMobileMenuOpen ? (
        <SsooMobileSidebarOverlay
          id="pms-mobile-sidebar"
          onDismiss={closeMobileMenu}
          label="PMS 모바일 메뉴"
        >
          <Sidebar
            expanded
            width={mobileSidebarWidth}
            onToggleCollapse={closeMobileMenu}
            toggleLabel="모바일 메뉴 닫기"
            variant="mobile"
          />
        </SsooMobileSidebarOverlay>
      ) : null) : (
        <Sidebar />
      )}
      headerSlot={isMobileViewport ? (
        <Header
          mobile
          mobileMenuOpen={isMobileMenuOpen}
          onMobileMenuClick={toggleMobileMenu}
        />
      ) : <Header />}
      tabBarSlot={<TabBar />}
      contentSlot={<>
        {typeof projectEntry === 'string' && <SsooErrorPanel kind="not-found" title={projectEntry}
          actions={[{ label: '홈으로', intent: 'exit', onClick: () => { window.location.href = '/'; } }]} />}
        <div className={typeof projectEntry === 'string' ? 'hidden' : 'flex min-h-0 flex-1 flex-col'}><ContentArea /></div>
      </>}
    />
  );
}
