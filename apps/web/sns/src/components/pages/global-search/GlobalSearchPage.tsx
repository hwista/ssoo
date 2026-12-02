'use client';

import { useCommonGlobalSearchAdapter } from '@ssoo/web-auth';
import { SsooGlobalSearchPage } from '@ssoo/web-shell';
import { getSnsShellTabOptions } from '@/components/layout/shell-navigation';
import { useTabStore } from '@/stores';

export function SnsGlobalSearchPage({ path }: { path?: string }) {
  const openTab = useTabStore((state) => state.openTab);
  const globalSearch = useCommonGlobalSearchAdapter({
    currentApp: 'sns',
    currentPath: path,
    openCurrentAppResult: (result) => {
      const target = result.target.path;
      const destination = target.startsWith('/post/') && path
        ? `${target}${target.includes('?') ? '&' : '?'}from=${encodeURIComponent(path)}`
        : target;
      openTab(getSnsShellTabOptions(destination));
    },
  });

  return (
    <SsooGlobalSearchPage
      sidecarNarrowBehavior="auto-close"
      initialQuery={globalSearch.initialQuery}
      initialSourceApp={globalSearch.initialSourceApp}
      search={globalSearch.search}
      onOpenResult={globalSearch.openResult}
    />
  );
}
