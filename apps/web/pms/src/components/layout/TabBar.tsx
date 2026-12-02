'use client';

import { useTabStore, HOME_TAB } from '@/stores';
import { SsooMdiTabBar, refreshSsooMdiCache } from '@ssoo/web-shell';
import { useQueryClient } from '@tanstack/react-query';
import { getIconComponent } from '@/lib/utils/icons';

export function TabBar() {
  const lifecycle = useTabStore();
  const queryClient = useQueryClient();
  return <SsooMdiTabBar lifecycle={lifecycle} onRefreshTab={() => refreshSsooMdiCache(queryClient)} tabs={lifecycle.tabs} activeTabId={lifecycle.activeTabId} homeTabId={HOME_TAB.menuCode}
    getTabIcon={tab => {
      const Icon = getIconComponent(tab.icon);
      return Icon ? <Icon /> : null;
    }} />;
}
