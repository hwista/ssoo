'use client';

import { usePathname, useRouter } from 'next/navigation';
import type { CommonSearchResult } from '@ssoo/types/common';
import { useCommonGlobalSearchAdapter } from '@ssoo/web-auth';
import { SSOO_GLOBAL_SEARCH_APP_PATH, SsooGlobalSearchPage } from '@ssoo/web-shell';
import { findProjectProgram, projectProgramEntry } from '@/lib/project-programs';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabStore } from '@/stores';

export function PmsGlobalSearchPage() {
  const currentTab = useCurrentTab();
  const pathname = usePathname();
  const router = useRouter();
  const openTab = useOpenTabWithConfirm();
  const updateTabPath = useTabStore((state) => state.updateTabPath);
  const globalSearch = useCommonGlobalSearchAdapter({
    currentApp: 'pms',
    currentPath: currentTab?.path,
    openCurrentAppResult: (result: CommonSearchResult) => {
      const projectId = result.metadata?.projectId ?? (result.entityType === 'project' ? result.id : '');
      const program = result.entityType === 'task' ? findProjectProgram('tasks', 'tasks')
        : result.entityType === 'projectIssue' ? result.metadata?.ownerProgram === 'feedback' ? findProjectProgram('review', 'feedback') : findProjectProgram('controls', 'issue')
        : result.entityType === 'projectMember' ? findProjectProgram('members')
        : result.entityType === 'projectStatus' ? findProjectProgram('overview', 'status')
        : result.entityType === 'project' ? findProjectProgram('overview', 'information') : undefined;
      if (program && projectId) {
        const entry = projectProgramEntry(program, projectId);
        void openTab({ ...entry, params: { ...entry.params,
          ...(result.entityType === 'task' ? { targetItemCode: result.metadata?.taskCode ?? result.metadata?.taskId ?? result.id } : {}),
          ...(result.entityType === 'projectIssue' ? { targetItemCode: result.metadata?.issueId ?? result.id } : {}),
          ...(result.entityType === 'projectStatus' ? { targetStatusCode: result.metadata?.statusCode ?? '' } : {}),
        } });
        return;
      }
      void openTab({ menuCode: `PMS-SEARCH-${result.entityType.toUpperCase()}`, menuId: `pms-search-${result.id}`,
        title: result.title, path: result.target.path, icon: 'Search',
        params: { id: projectId || result.id }, closable: true, activate: true });
    },
  });

  return (
    <SsooGlobalSearchPage
      sidecarNarrowBehavior="auto-close"
      initialQuery={globalSearch.initialQuery}
      initialSourceApp={globalSearch.initialSourceApp}
      search={globalSearch.search}
      onOpenResult={globalSearch.openResult}
      onSourceFilterChange={(sourceApp, context) => {
        if (!currentTab) return;
        const params = new URLSearchParams();
        if (context.sourceQuery) params.set('q', context.sourceQuery);
        if (sourceApp) params.set('sourceApp', sourceApp);
        const query = params.toString();
        const path = query ? `${SSOO_GLOBAL_SEARCH_APP_PATH}?${query}` : SSOO_GLOBAL_SEARCH_APP_PATH;
        updateTabPath(currentTab.id, path);
        if (pathname === SSOO_GLOBAL_SEARCH_APP_PATH) router.replace(path);
      }}
    />
  );
}
