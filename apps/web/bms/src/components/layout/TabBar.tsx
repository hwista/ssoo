'use client';

import { BarChart3, Home } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { SsooMdiTabBar } from '@ssoo/web-shell';
import { BMS_HOME_TAB, useTabStore } from '@/stores/tab.store';

export function TabBar() {
  const router = useRouter();
  const lifecycle = useTabStore();
  // BMS uses direct API reads. The common lifecycle remounts the requested pane.
  return <SsooMdiTabBar lifecycle={lifecycle} onRefreshTab={async () => { router.refresh(); }} tabs={lifecycle.tabs} activeTabId={lifecycle.activeTabId} homeTabId={BMS_HOME_TAB.id}
    getTabIcon={tab => tab.path === BMS_HOME_TAB.path ? <Home /> : <BarChart3 />}
    onNavigateTab={tab => {
      if (`${window.location.pathname}${window.location.search}` !== tab.path) router.push(tab.path);
    }} />;
}
