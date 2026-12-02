'use client';

import { useRouter } from 'next/navigation';
import { SsooMdiTabBar, refreshSsooMdiCache } from '@ssoo/web-shell';
import { useQueryClient } from '@tanstack/react-query';
import { SNS_HOME_TAB, useTabStore } from '@/stores';
import { getSnsShellTabIcon } from './shell-navigation';

export function TabBar() {
  const router = useRouter();
  const lifecycle = useTabStore();
  const queryClient = useQueryClient();
  return <SsooMdiTabBar lifecycle={lifecycle} onRefreshTab={() => refreshSsooMdiCache(queryClient)} tabs={lifecycle.tabs} activeTabId={lifecycle.activeTabId} homeTabId={SNS_HOME_TAB.id}
    getTabIcon={tab => { const Icon = getSnsShellTabIcon(tab.path); return <Icon />; }}
    onNavigateTab={tab => {
      if (`${window.location.pathname}${window.location.search}` !== tab.path) router.push(tab.path);
    }} />;
}
