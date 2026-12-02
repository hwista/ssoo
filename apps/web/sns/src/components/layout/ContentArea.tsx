'use client';

import { SsooErrorPanel } from '@ssoo/web-shell';
import { SsooAccessRecovery } from '@ssoo/web-shell';
import { useAccessStore } from '@/stores/access.store';

import { Suspense, lazy, useEffect } from 'react';
import {
  SSOO_CONTENT_PAGE_ADAPTER_NAMES,
  SSOO_GLOBAL_SEARCH_APP_PATH,
  SsooContentAreaEmptyState,
  SsooContentAreaState,
  SsooRegisteredMdiContentArea,
  createSsooContentPageAdapterElement,
  defineSsooMdiPageRegistry,
} from '@ssoo/web-shell';
import {
  createSsooUserSurfaceRouteContentPageElement,
  getSsooUserSurfaceTabId,
  getSsooUserSurfaceTabTitle,
  parseSsooUserSurfaceRoute,
  parseSsooUserSurfaceRouteEntry,
  type SsooUserSurfaceRoute,
} from '@ssoo/web-auth';
import { useTabStore, type SnsTabItem } from '@/stores';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
const GLOBAL_SEARCH_CONTENT_PAGE_ADAPTER_NAME = SSOO_CONTENT_PAGE_ADAPTER_NAMES.globalSearchPage;
const ROUTE_HANDOFF_CONTENT_PAGE_ADAPTER_NAME = SSOO_CONTENT_PAGE_ADAPTER_NAMES.routeHandoffPage;
const SNS_LOCAL_PAGE_CONTENT_PAGE_ADAPTER_NAME = SSOO_CONTENT_PAGE_ADAPTER_NAMES.snsLocalPage;

const BookmarksPage = lazy(() => import('@/components/pages/bookmarks/BookmarksPage').then(mod => ({ default: mod.BookmarksPage })));
const SkillsPage = lazy(() => import('@/components/pages/skills/SkillsPage').then(mod => ({ default: mod.SkillsPage })));
const FeedPage = lazy(() => import('@/components/pages/feed/FeedPage').then((mod) => ({ default: mod.FeedPage })));
const PostDetailPage = lazy(() => import('@/components/pages/feed/PostDetailPage').then((mod) => ({ default: mod.PostDetailPage })));
const BoardListPage = lazy(() => import('@/components/pages/board/BoardListPage').then((mod) => ({ default: mod.BoardListPage })));
const BoardDetailPage = lazy(() => import('@/components/pages/board/BoardDetailPage').then((mod) => ({ default: mod.BoardDetailPage })));
const SearchPage = lazy(() => import('@/components/pages/search/SearchPage').then((mod) => ({ default: mod.SearchPage })));
const SnsGlobalSearchPage = lazy(() => import('@/components/pages/global-search/GlobalSearchPage').then((mod) => ({ default: mod.SnsGlobalSearchPage })));

function stripQuery(path: string): string {
  return path.split('?')[0] || '/';
}

function getPathTail(path: string, prefix: string): string {
  return decodeURIComponent(stripQuery(path).slice(prefix.length));
}

function LegacyUserSurfaceRedirect({
  tabId,
  route,
  openTab,
  closeTab,
}: {
  tabId: string;
  route: SsooUserSurfaceRoute;
  openTab: ReturnType<typeof useTabStore.getState>['openTab'];
  closeTab: ReturnType<typeof useTabStore.getState>['closeTab'];
}) {
  useEffect(() => {
    openTab({
      id: getSsooUserSurfaceTabId(route.kind, route.userId),
      title: getSsooUserSurfaceTabTitle(route.kind),
      path: route.path,
      closable: true,
      activate: true,
    });
    closeTab(tabId);
  }, [closeTab, openTab, route, tabId]);

  return (
    <SsooContentAreaState variant="loading">
      사용자 표면으로 이동 중...
    </SsooContentAreaState>
  );
}

function renderSnsUserSurfaceContentPage(
  tab: SnsTabItem,
  openTab: ReturnType<typeof useTabStore.getState>['openTab'],
) {
  return createSsooUserSurfaceRouteContentPageElement({
    path: tab.path,
    title: tab.title,
    apiBaseUrl: API_BASE_URL,
    onOpenProfileTab: openTab,
  });
}

function renderSnsPage(tab: SnsTabItem) {
  const pathname = stripQuery(tab.path);

  if (pathname === '/') {
    return <FeedPage />;
  }
  if (pathname.startsWith('/post/')) {
    return <PostDetailPage postId={pathname.slice('/post/'.length)} />;
  }
  if (pathname === '/bookmarks') return <BookmarksPage />;
  if (pathname === '/skills') return <SkillsPage />;
  if (pathname === '/board') {
    return <BoardListPage />;
  }
  if (pathname.startsWith('/board/')) {
    return <BoardDetailPage boardId={getPathTail(pathname, '/board/')} />;
  }
  if (pathname === SSOO_GLOBAL_SEARCH_APP_PATH) {
    return <SnsGlobalSearchPage path={tab.path} />;
  }
  if (pathname === '/search') {
    return <SearchPage />;
  }

  return (
    <SsooErrorPanel kind="not-found" title="등록되지 않은 화면입니다" description="다른 탭을 선택하거나 홈으로 이동해 주세요." />
  );
}

function renderSnsRegisteredPage(tab: SnsTabItem) {
  return (
      <Suspense fallback={<SsooContentAreaState variant="loading">페이지 로딩 중...</SsooContentAreaState>}>
        {renderSnsPage(tab)}
      </Suspense>
  );
}

function renderSnsGlobalSearchContentPage(tab: SnsTabItem) {
  return createSsooContentPageAdapterElement({
    adapterName: GLOBAL_SEARCH_CONTENT_PAGE_ADAPTER_NAME,
    children: (
      <Suspense fallback={<SsooContentAreaState variant="loading">페이지 로딩 중...</SsooContentAreaState>}>
        <SnsGlobalSearchPage path={tab.path} />
      </Suspense>
    ),
  });
}

function renderSnsUserSurfaceHandoffContentPage(
  tab: SnsTabItem,
  openTab: ReturnType<typeof useTabStore.getState>['openTab'],
  closeTab: ReturnType<typeof useTabStore.getState>['closeTab'],
) {
  const route = parseSsooUserSurfaceRouteEntry(tab.path);

  return createSsooContentPageAdapterElement({
    adapterName: ROUTE_HANDOFF_CONTENT_PAGE_ADAPTER_NAME,
    children: route ? (
      <LegacyUserSurfaceRedirect
        tabId={tab.id}
        route={route}
        openTab={openTab}
        closeTab={closeTab}
      />
    ) : (
      <SsooErrorPanel kind="not-found" title="등록되지 않은 화면입니다" description="다른 탭을 선택하거나 홈으로 이동해 주세요." />
    ),
  });
}

function ContentBody() {
  const tabs = useTabStore((state) => state.tabs);
  const activeTabId = useTabStore((state) => state.activeTabId);
  const openTab = useTabStore((state) => state.openTab);
  const closeTab = useTabStore((state) => state.closeTab);
  const pageRoutes = defineSsooMdiPageRegistry<SnsTabItem>([
    {
      key: 'user-surface',
      kind: 'contentPage',
      template: 'SsooContentPageTemplate',
      match: (tab) => Boolean(parseSsooUserSurfaceRoute(tab.path)),
      render: ({ tab }) => renderSnsUserSurfaceContentPage(tab, openTab),
    },
    {
      key: 'legacy-user-surface-handoff',
      kind: 'contentPage',
      template: 'domainAdapter',
      adapterName: ROUTE_HANDOFF_CONTENT_PAGE_ADAPTER_NAME,
      match: (tab) => !parseSsooUserSurfaceRoute(tab.path) && Boolean(parseSsooUserSurfaceRouteEntry(tab.path)),
      render: ({ tab }) => renderSnsUserSurfaceHandoffContentPage(tab, openTab, closeTab),
    },
    {
      key: 'global-search-page',
      kind: 'contentPage',
      template: 'domainAdapter',
      adapterName: GLOBAL_SEARCH_CONTENT_PAGE_ADAPTER_NAME,
      match: (tab) => stripQuery(tab.path) === SSOO_GLOBAL_SEARCH_APP_PATH,
      render: ({ tab }) => renderSnsGlobalSearchContentPage(tab),
    },
    {
      key: 'sns-local-pages',
      kind: 'contentPage',
      template: 'domainAdapter',
      adapterName: SNS_LOCAL_PAGE_CONTENT_PAGE_ADAPTER_NAME,
      match: () => true,
      render: ({ tab }) => createSsooContentPageAdapterElement({
        adapterName: SNS_LOCAL_PAGE_CONTENT_PAGE_ADAPTER_NAME,
        children: renderSnsRegisteredPage(tab),
      }),
    },
  ]);

  return (
    <SsooRegisteredMdiContentArea
      registerModifiedTabs={useTabStore.getState().registerModifiedTabs}
      registerBusyTabs={useTabStore.getState().registerBusyTabs}
      isTabModified={useTabStore.getState().isTabModified}
      isTabBusy={useTabStore.getState().isTabBusy}
      getTabPath={tab => tab.path}
      onTabPathChange={(id, path) => useTabStore.getState().updateTab(id, { path })}
      tabs={tabs}
      activeTabId={activeTabId}
      getTabId={(tab) => tab.id}
      routes={pageRoutes}
      emptySlot={<SsooContentAreaEmptyState>탭을 선택하세요.</SsooContentAreaEmptyState>}
    />
  );
}

/** Keep the shell usable and preserve mounted drafts after transient access refresh failures. */
export function ContentArea() {
  const error = useAccessStore(state => state.error);
  const hasSnapshot = useAccessStore(state => state.snapshot !== null);
  const retrying = useAccessStore(state => state.isLoading);
  const hydrate = useAccessStore(state => state.hydrate);
  return <SsooAccessRecovery error={error} hasSnapshot={hasSnapshot} retrying={retrying} onRetry={hydrate}>
    <ContentBody />
  </SsooAccessRecovery>;
}
