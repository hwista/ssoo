'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useSettingsPageNavigationStore, useTabStore, HOME_TAB } from '@/stores';
import { useAssistantPanelStore } from '@/stores';
import { useEditorMultiStore } from '@/stores/editor-core.store';
import { SsooMdiTabBar, refreshSsooMdiCache } from '@ssoo/web-shell';
import { useQueryClient } from '@tanstack/react-query';
import { X, Minimize2, Home, FileText, Bot, Search, Sparkles, FileSearch, Settings, FilePenLine } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { isSettingsTabPath } from '@/components/pages/settings/_utils/settingsNavigation';
import { APP_HOME_PATH } from '@/lib/constants/routes';

/**
 * DMS 탭바 컴포넌트
 * - 열린 문서 탭 목록 표시
 * - 탭 활성화, 닫기
 * - 스크롤 네비게이션
 * - 드래그로 탭 순서 변경
 */
export function TabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const lifecycle = useTabStore();
  const queryClient = useQueryClient();
  const { tabs, activeTabId } = lifecycle;
  const exitSettings = useSettingsPageNavigationStore((state) => state.exitSettings);
  const openPanel = useAssistantPanelStore((state) => state.openPanel);
  const editors = useEditorMultiStore((state) => state.editors);

  // 탭 아이콘 결정 (tab.icon 필드 기반)
  const TAB_ICON_MAP: Record<string, LucideIcon> = {
    Home,
    Bot,
    Search,
    FileSearch,
    Sparkles,
    FileText,
    Settings,
  };

  const getTabIcon = (tab: typeof tabs[0]): LucideIcon => {
    if (tab.id === HOME_TAB.id) return Home;
    if (tab.icon && TAB_ICON_MAP[tab.icon]) return TAB_ICON_MAP[tab.icon];
    return FileText;
  };

  if (tabs.length === 0) {
    return null;
  }

  return (
    <SsooMdiTabBar
      lifecycle={lifecycle} onRefreshTab={() => refreshSsooMdiCache(queryClient)}
      tabs={tabs}
      activeTabId={activeTabId}
      homeTabId={HOME_TAB.id}
      getTabIcon={(tab) => {
        if (tab.isEditing) {
          return <FilePenLine />;
        }
        const IconComponent = getTabIcon(tab);
        return <IconComponent />;
      }}
      getTabIconTone={(tab) => (tab.isEditing ? 'editing' : 'default')}
      getTabModified={(tab) => Boolean(editors[tab.id]?.hasUnsavedChanges)}
      getTabStatusTone={(tab) => (
        tab.isEditing
          ? (editors[tab.id]?.hasUnsavedChanges ? 'danger' : 'primary')
          : 'transparent'
      )}
      getTabActionIcon={(tab) => (
        tab.closable
          ? (tab.path.startsWith('/ai/chat') ? <Minimize2 /> : <X />)
          : null
      )}
      onNavigateTab={tab => {
        lifecycle.clearWorkspaceRouteHandoff();
        if (isSettingsTabPath(tab.path)) {
          if (`${window.location.pathname}${window.location.search}` !== tab.path) router.push(tab.path);
        } else if (pathname === '/settings' || pathname.startsWith('/settings/')) {
          lifecycle.beginWorkspaceRouteHandoff(pathname, tab.id);
          exitSettings();
          router.replace(APP_HOME_PATH);
        }
      }}
      onActionTab={async (tab, event) => {
        event.stopPropagation();
        if (tab.path.startsWith('/ai/chat')) {
          if (await lifecycle.requestCloseTab(tab.id)) openPanel();
        } else lifecycle.closeTab(tab.id);
      }}
    />
  );
}
