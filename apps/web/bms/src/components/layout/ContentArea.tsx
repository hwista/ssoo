'use client';
import { SharedApplicationAccess } from '@ssoo/web-auth';
import { SsooWorkspacePage } from '@ssoo/web-shell';

import { SsooErrorPanel } from '@ssoo/web-shell';
import { lazy, Suspense } from 'react';
import { BusinessYearManagementPage } from '@/components/pages/business-years/BusinessYearManagementPage';
import { LaborUnitPriceManagementPage } from '@/components/pages/labor-unit-prices/LaborUnitPriceManagementPage';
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
  parseSsooUserSurfaceRoute,
} from '@ssoo/web-auth';
import { useTabStore, type BmsTabItem } from '@/stores/tab.store';
import { OpportunityWorkspaceMdiPage } from '@/components/pages/opportunities/OpportunityWorkspaceMdiPage';
import { BusinessPlanPerformancePreviewWorkspaceMdiPage } from '@/components/pages/business-plan-performance/BusinessPlanPerformancePreviewWorkspaceMdiPage';
import { BusinessPlanPreviewWorkspaceMdiPage } from '@/components/pages/business-plan/BusinessPlanPreviewWorkspaceMdiPage';
import { CostPlanPreviewWorkspaceMdiPage } from '@/components/pages/cost-plan/CostPlanPreviewWorkspaceMdiPage';
import { ContractWorkspaceMdiPage } from '@/components/pages/contracts/ContractWorkspaceMdiPage';
import { ContractPerformanceWorkspaceMdiPage } from '@/components/pages/contracts/ContractPerformanceWorkspaceMdiPage';
import { CustomerWorkspaceMdiPage } from '@/components/pages/customers/CustomerWorkspaceMdiPage';
import { OperationsPreviewWorkspaceMdiPage } from '@/components/pages/operations/OperationsPreviewWorkspaceMdiPage';
import { QuoteSellerProfileWorkspaceMdiPage } from '@/components/pages/quote-settings/QuoteSellerProfileWorkspaceMdiPage';
import { ReportsPreviewWorkspaceMdiPage } from '@/components/pages/reports/ReportsPreviewWorkspaceMdiPage';
import { BmsCodeManagement } from '@/components/pages/settings/BmsCodeManagement';
import { BmsSettingsWorkspaceMdiPage } from '@/components/pages/settings/BmsSettingsWorkspaceMdiPage';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';
const BMS_LOCAL_PAGE_CONTENT_PAGE_ADAPTER_NAME = SSOO_CONTENT_PAGE_ADAPTER_NAMES.bmsLocalPage;
const GLOBAL_SEARCH_CONTENT_PAGE_ADAPTER_NAME = SSOO_CONTENT_PAGE_ADAPTER_NAMES.globalSearchPage;

const BmsGlobalSearchPage = lazy(() => import('@/components/pages/search/GlobalSearchPage').then((mod) => ({ default: mod.BmsGlobalSearchPage })));

function stripQuery(path: string): string {
  return path.split('?')[0] || '/';
}

function renderBmsPage(tab: BmsTabItem, active = true) {
  const pathname = stripQuery(tab.path);

  if (pathname === SSOO_GLOBAL_SEARCH_APP_PATH) {
    return (
      <Suspense fallback={<SsooContentAreaState variant="loading">페이지 로딩 중...</SsooContentAreaState>}>
        <BmsGlobalSearchPage path={tab.path} />
      </Suspense>
    );
  }

  if (pathname === '/' || pathname === '/opportunities') {
    return <OpportunityWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/contracts') {
    return <ContractWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/customers') {
    return <CustomerWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/contract-performance') {
    return <ContractPerformanceWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/reports') {
    return <ReportsPreviewWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/business-years') return <BusinessYearManagementPage path={tab.path} active={active} />;

  if (pathname === '/labor-unit-prices') return <LaborUnitPriceManagementPage active={active} />;

  if (pathname === '/business-plan') {
    return <BusinessPlanPreviewWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/business-plan-performance') {
    return <BusinessPlanPerformancePreviewWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/cost-plan') {
    return <CostPlanPreviewWorkspaceMdiPage path={tab.path} active={active} />;
  }

  if (pathname === '/operations/access') return <SsooWorkspacePage title="BMS 역할·권한" scrollBody><SharedApplicationAccess application="bms" /></SsooWorkspacePage>;

  if (pathname === '/operations') {
    return <OperationsPreviewWorkspaceMdiPage path={tab.path} />;
  }

  if (pathname === '/quote-settings') {
    return <QuoteSellerProfileWorkspaceMdiPage active={active} />;
  }

  if (pathname === '/operations/settings' || pathname === '/settings') {
    if (new URLSearchParams(tab.path.split('?')[1]).get('view') === 'codes') return <BmsCodeManagement key="bms-codes" path={tab.path} active={active} />;
    return <BmsSettingsWorkspaceMdiPage />;
  }

  return <SsooErrorPanel kind="not-found" title="등록되지 않은 화면입니다" description="다른 탭을 선택하거나 홈으로 이동해 주세요." />;
}

function renderBmsUserSurfaceContentPage(
  tab: BmsTabItem,
  openTab: ReturnType<typeof useTabStore.getState>['openTab'],
) {
  return createSsooUserSurfaceRouteContentPageElement({
    path: tab.path,
    title: tab.title,
    apiBaseUrl: API_BASE_URL,
    onOpenProfileTab: openTab,
  });
}

export function ContentArea() {
  const tabs = useTabStore((state) => state.tabs);
  const activeTabId = useTabStore((state) => state.activeTabId);
  const openTab = useTabStore((state) => state.openTab);
  const pageRoutes = defineSsooMdiPageRegistry<BmsTabItem>([
    {
      key: 'user-surface',
      kind: 'contentPage',
      template: 'SsooContentPageTemplate',
      match: (tab) => Boolean(parseSsooUserSurfaceRoute(tab.path)),
      render: ({ tab }) => renderBmsUserSurfaceContentPage(tab, openTab),
    },
    {
      key: 'global-search-page',
      kind: 'contentPage',
      template: 'domainAdapter',
      adapterName: GLOBAL_SEARCH_CONTENT_PAGE_ADAPTER_NAME,
      match: (tab) => stripQuery(tab.path) === SSOO_GLOBAL_SEARCH_APP_PATH,
      render: ({ tab }) => createSsooContentPageAdapterElement({
        adapterName: GLOBAL_SEARCH_CONTENT_PAGE_ADAPTER_NAME,
        children: renderBmsPage(tab),
      }),
    },
    {
      key: 'bms-local-pages',
      kind: 'contentPage',
      template: 'domainAdapter',
      adapterName: BMS_LOCAL_PAGE_CONTENT_PAGE_ADAPTER_NAME,
      match: () => true,
      render: ({ active, tab }) => createSsooContentPageAdapterElement({
        adapterName: BMS_LOCAL_PAGE_CONTENT_PAGE_ADAPTER_NAME,
        children: renderBmsPage(tab, active),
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
