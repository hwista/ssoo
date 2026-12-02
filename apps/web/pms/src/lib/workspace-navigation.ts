import type { TabItem } from '@/types/tab';
import { PROJECT_WORK } from './project-navigation';

const publicPaths = new Set(['/', '/request', '/proposal', '/execution', '/transition', '/work', '/project-settings', '/settings', '/admin/master', '/admin/templates', '/admin/code', '/admin/menu', '/admin/role', '/ssoo/search']);

/** A reload address carries the target, never draft contents or recursive return history. */
export function workspaceHref(tab: Pick<TabItem, 'menuCode' | 'path' | 'params'>): string {
  const [path, query = ''] = (tab.path ?? '/').split('?');
  const search = new URLSearchParams(query);
  search.set('workspace', tab.menuCode);
  if (!publicPaths.has(path)) search.set('entry', path);
  const projectId = tab.params?.id ?? tab.params?.sourceProjectId;
  if (projectId && /^\d+$/.test(projectId)) search.set('projectId', projectId);
  const work = projectId && /^[1-9]\d*$/.test(projectId) ? PROJECT_WORK.find(work => work.value === tab.params?.managementTab) : undefined;
  if (work) {
    search.set('work', work.value);
    if (work.sectionKey && tab.params?.[work.sectionKey]) {
      try { const section = JSON.parse(tab.params[work.sectionKey]); if (typeof section === 'string') search.set('section', section); } catch { /* legacy tab */ }
    }
    if (tab.params?.targetItemCode) search.set('itemId', tab.params.targetItemCode);
    if (tab.params?.targetStatusCode) search.set('stage', tab.params.targetStatusCode);
  }
  if (tab.params?.sourceStage) search.set('stage', tab.params.sourceStage);
  return `${publicPaths.has(path) ? path : '/'}?${search}`;
}

/** Browser-session drafts stay with their existing owner tab instead of being reopened as a catalogue. */
export function findWorkspaceTab(tabs: TabItem[], search: URLSearchParams): TabItem | undefined {
  const code = search.get('workspace');
  if (!code) return undefined;
  const projectId = search.get('projectId');
  return tabs.find(tab => {
    if (tab.menuCode !== code || (projectId && (tab.params?.id ?? tab.params?.sourceProjectId) !== projectId)) return false;
    const expected = new URLSearchParams(workspaceHref(tab).split('?')[1]);
    if (tab.path?.split('?')[0] === '/ssoo/search') {
      return ['q', 'sourceApp'].every(key => (search.get(key) ?? '') === (expected.get(key) ?? ''));
    }
    const workspaceParameters = new Set(['workspace', 'entry', 'projectId', 'work', 'section', 'stage', 'itemId']);
    for (const [key, value] of search) {
      if (!workspaceParameters.has(key) && expected.get(key) !== value) return false;
    }
    if (!search.has('work')) return ['section', 'stage', 'itemId'].every(key => !search.has(key) || search.get(key) === expected.get(key));
    return ['work', 'section', 'stage', 'itemId'].every(key => (search.get(key) ?? '') === (expected.get(key) ?? ''));
  });
}
