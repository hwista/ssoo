'use client';

import { SsooMdiTabBar, refreshSsooMdiCache } from '@ssoo/web-shell';
import { useQueryClient } from '@tanstack/react-query';
import { ADMIN_HOME_TAB, useTabStore } from '@/stores/tab.store';
import { getAdminTabIcon } from './navigation';
import { parseSsooUserSurfaceRoute, useApplicationNavigation, usePlatformAccess } from '@ssoo/web-auth';

export function AdminTabBar() {
  const lifecycle = useTabStore();
  const queryClient = useQueryClient();
  const { tabs, activeTabId, reorderTabs: reorderStoredTabs } = lifecycle;
  const access = usePlatformAccess();
  const navigation = useApplicationNavigation('admin');
  const canManage = access?.snapshot.isPlatformAdmin === true && access.snapshot.status === 'active';
  const isTabAvailable = (tab: typeof tabs[number]) => {
    if (canManage) return true;
    const path = tab.path.split('?')[0];
    const commonManagement = path === '/roles'
      && new URLSearchParams(tab.path.split('?')[1]).get('tab') === 'application-access'
      && Boolean(navigation.snapshot?.manageableApplications.length);
    return commonManagement || ['/', '/my-organizations', '/my-services'].includes(path) || !!parseSsooUserSurfaceRoute(path)
      || (path === '/approvals' && access?.snapshot.canReview === true);
  };
  const visibleTabs = tabs.filter(isTabAvailable);
  const reorderTabs = (from: number, to: number) => {
    const source = visibleTabs[from];
    const target = visibleTabs[to];
    if (source && target) reorderStoredTabs(tabs.indexOf(source), tabs.indexOf(target));
  };

  return (
    <SsooMdiTabBar
      lifecycle={lifecycle} onRefreshTab={() => refreshSsooMdiCache(queryClient)}
      tabs={visibleTabs}
      isTabAvailable={isTabAvailable}
      activeTabId={activeTabId}
      homeTabId={ADMIN_HOME_TAB.id}
      getTabIcon={(tab) => {
        const Icon = getAdminTabIcon(tab.path);
        return <Icon />;
      }}
      onReorderTabs={reorderTabs}
    />
  );
}
