import type { OpenTabOptions, TabItem } from '@/types/tab';

export const PROJECT_WORK = [
  { value: 'overview', label: '개요·단계', sectionKey: 'overviewSection', sections: ['status', 'information', 'history'] },
  { value: 'members', label: '멤버', sectionKey: '', sections: [] },
  { value: 'tasks', label: '작업·공수', sectionKey: 'taskSection', sections: ['tasks', 'wbs', 'effort'] },
  { value: 'milestones', label: '목표·일정', sectionKey: 'milestoneSection', sections: ['milestones', 'objectives'] },
  { value: 'controls', label: '통제', sectionKey: 'controlSection', sections: ['issue', 'requirement', 'risk', 'change', 'event'] },
  { value: 'deliverables', label: '산출물', sectionKey: '', sections: [] },
  { value: 'closeConditions', label: '종료조건', sectionKey: '', sections: [] },
  { value: 'handoffs', label: '인수인계', sectionKey: '', sections: [] },
  { value: 'review', label: '리뷰', sectionKey: 'reviewSection', sections: ['feedback', 'reports', 'events'] },
] as const;

export type ProjectWork = typeof PROJECT_WORK[number]['value'];
export const PROJECT_STAGES = ['request', 'proposal', 'execution', 'transition'] as const;

export function isProjectWork(value: string | undefined): value is ProjectWork {
  return PROJECT_WORK.some(work => work.value === value);
}

/** A URL opens the same MDI work view; it never bypasses project access checks. */
export function parseProjectEntry(search: URLSearchParams): OpenTabOptions | string | null {
  if (!search.has('work')) return null;
  const projectId = search.get('projectId') ?? '';
  const work = search.get('work') ?? '';
  const section = search.get('section');
  const stage = search.get('stage');
  const item = search.get('itemId');
  if (!/^[1-9]\d*$/.test(projectId) || !Number.isSafeInteger(Number(projectId)) || !isProjectWork(work)) return '프로젝트 또는 업무 주소가 올바르지 않습니다.';
  const config = PROJECT_WORK.find(entry => entry.value === work)!;
  if (section && !(config.sections as readonly string[]).includes(section)) return '선택한 세부 업무가 없습니다.';
  if (stage && !(PROJECT_STAGES as readonly string[]).includes(stage)) return '선택한 프로젝트 단계가 없습니다.';
  if (item && (item.length > 200 || /[\x00-\x1f]/.test(item))) return '선택한 항목 주소가 올바르지 않습니다.';
  return {
    menuCode: 'project.detail', menuId: `project.detail.${projectId}`, path: '/project/detail',
    title: `PRJ-${projectId} 프로젝트`,
    params: {
      id: projectId, managementTab: work,
      ...(config.sectionKey ? { [config.sectionKey]: JSON.stringify(section ?? config.sections[0]) } : {}),
      targetStatusCode: stage ?? '', targetItemCode: item ?? '', workReturn: '',
    },
  };
}

/** Keep the destination's filters and selection, without nesting its navigation history. */
export function projectReturnParams(params: Record<string, string> = {}): Record<string, string> {
  return Object.fromEntries(Object.entries(params).filter(([key]) => !key.startsWith('return')));
}

export function normalizeProjectReturn(params?: Record<string, string>): Record<string, string> | undefined {
  if (!params?.returnParams) return params;
  try {
    const saved: unknown = JSON.parse(params.returnParams);
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      const strings = Object.fromEntries(Object.entries(saved).filter((entry): entry is [string, string] => typeof entry[1] === 'string'));
      return { ...params, returnParams: JSON.stringify(projectReturnParams(strings)) };
    }
  } catch { /* An invalid saved return still has a named destination fallback. */ }
  return { ...params, returnParams: '{}' };
}

export function withProjectReturn(options: OpenTabOptions, source?: TabItem): OpenTabOptions {
  if ((options.menuCode !== 'project.detail' && !options.menuCode.startsWith('work.')) || !source || source.menuCode === options.menuCode) return options;
  return {
    ...options, params: {
      returnTabId: source.id, returnMenuCode: source.menuCode, returnPath: source.path ?? '/',
      returnTitle: source.title, returnParams: JSON.stringify(projectReturnParams(source.params)), ...options.params,
    }
  };
}

export function projectWorkParams(work: ProjectWork, section?: string, item = '', stage = ''): Record<string, string> {
  const config = PROJECT_WORK.find(entry => entry.value === work)!;
  return {
    managementTab: work, targetItemCode: item, targetStatusCode: stage,
    ...(config.sectionKey && section ? { [config.sectionKey]: JSON.stringify(section) } : {}),
  };
}
