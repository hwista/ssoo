'use client';
import { useCurrentTab } from './useCurrentTab';
import { useTabStore } from '@/stores';
import { PROJECT_WORK, projectWorkParams, type ProjectWork } from '@/lib/project-navigation';
import { findProjectProgram, getProjectProgram, projectProgramEntry } from '@/lib/project-programs';
import { openPmsTab } from './useOpenTabWithConfirm';

export function useProjectWorkNavigation() {
  const tab = useCurrentTab();
  return (work: ProjectWork, section?: string, item = '', stage = '') => {
    if (!tab) return;
    if (getProjectProgram(tab.path)) {
      const destination = findProjectProgram(work, section);
      if (destination) {
        const entry = projectProgramEntry(destination, tab.params?.id, section);
        void openPmsTab({ ...entry, params: { ...entry.params, targetItemCode: item, targetStatusCode: stage,
          returnTabId: tab.id, returnTitle: tab.title, returnPath: tab.path ?? '', returnMenuCode: tab.menuCode } });
        return;
      }
    }
    const keys = ['managementTab', 'targetItemCode', 'targetStatusCode', 'statusTab', ...PROJECT_WORK.map(entry => entry.sectionKey).filter(Boolean)];
    const previous = Object.fromEntries(keys.map(key => {
      const work = PROJECT_WORK.find(entry => entry.sectionKey === key);
      const fallback = work ? JSON.stringify(work.sections[0]) : key === 'managementTab' ? 'overview' : '';
      return [key, tab.params?.[key] || fallback];
    }));
    useTabStore.getState().updateTabParams(tab.id, {
      ...projectWorkParams(work, section, item, stage), workReturn: JSON.stringify(previous),
    });
  };
}
