import { PROJECT_WORK, parseProjectEntry, projectWorkParams, type ProjectWork } from './project-navigation';
import type { OpenTabOptions } from '@/types/tab';

/** Named entries into existing owners; these entries do not own business mutations. */
export const PROJECT_PROGRAMS = [
  { key: 'information', label: '프로젝트 기본정보·연결', work: 'overview', section: 'information', icon: 'FileText' },
  { key: 'stage', label: '단계 진행·이력', work: 'overview', section: 'status', views: ['status', 'history'], icon: 'ArrowRightLeft' },
  { key: 'members', label: '프로젝트 멤버', work: 'members', section: undefined, icon: 'Users' },
  { key: 'tasks', label: '작업 관리', work: 'tasks', section: 'tasks', icon: 'ListTodo' },
  { key: 'wbs', label: 'WBS 계획', work: 'tasks', section: 'wbs', icon: 'FolderTree' },
  { key: 'effort', label: '공수 기록', work: 'tasks', section: 'effort', icon: 'Clock' },
  { key: 'objectives', label: '목표 관리', work: 'milestones', section: 'objectives', icon: 'Flag' },
  { key: 'milestones', label: '마일스톤 관리', work: 'milestones', section: 'milestones', icon: 'Calendar' },
  { key: 'issues', label: '이슈 관리', work: 'controls', section: 'issue', icon: 'AlertCircle' },
  { key: 'requirements', label: '요구사항 관리', work: 'controls', section: 'requirement', icon: 'ClipboardList' },
  { key: 'risks', label: '리스크 관리', work: 'controls', section: 'risk', icon: 'Shield' },
  { key: 'changes', label: '변경요청 관리', work: 'controls', section: 'change', icon: 'GitBranch' },
  { key: 'events', label: '이벤트 관리', work: 'controls', section: 'event', icon: 'Calendar' },
  { key: 'deliverables', label: '산출물 관리', work: 'deliverables', section: undefined, icon: 'FileOutput' },
  { key: 'conditions', label: '종료조건 관리', work: 'closeConditions', section: undefined, icon: 'ClipboardCheck' },
  { key: 'handoffs', label: '인수인계', work: 'handoffs', section: undefined, icon: 'Handshake' },
  { key: 'feedback', label: '피드백 관리', work: 'review', section: 'feedback', icon: 'MessageSquareText' },
  { key: 'reports', label: '보고 발행·승인', work: 'review', section: 'reports', icon: 'FileText' },
  { key: 'reviews', label: '리뷰 일정·결과', work: 'review', section: 'events', icon: 'Calendar' },
] as const;
export type ProjectProgram = typeof PROJECT_PROGRAMS[number];

export function getProjectProgram(path = ''): ProjectProgram | undefined {
  if (path.split('?')[0] !== '/work') return undefined;
  const key = new URLSearchParams(path.split('?')[1]).get('program');
  return PROJECT_PROGRAMS.find(program => program.key === key);
}

export function projectProgramSections(program: ProjectProgram): readonly string[] {
  return 'views' in program ? program.views : program.section ? [program.section] : [];
}

export function findProjectProgram(work: ProjectWork, section?: string): ProjectProgram | undefined {
  return PROJECT_PROGRAMS.find(program => program.work === work && (!section || projectProgramSections(program).includes(section)));
}

export function projectProgramForParams(params: Record<string, string>): ProjectProgram | undefined {
  const work = PROJECT_WORK.find(item => item.value === (params.managementTab === 'stage' ? 'overview' : params.managementTab));
  if (!work) return undefined;
  let section: string | undefined = work.sections[0];
  if (work.sectionKey && params[work.sectionKey]) {
    try { const value: unknown = JSON.parse(params[work.sectionKey]); if (typeof value === 'string') section = value; } catch { /* Use the work's initial section for old tabs. */ }
  }
  return findProjectProgram(work.value, section);
}

export function projectProgramEntry(program: ProjectProgram, projectId?: string, section = program.section as string | undefined): OpenTabOptions {
  return { menuCode: `work.${program.key}`, menuId: `work.${program.key}${projectId ? `.${projectId}` : ''}`,
    title: program.label, path: `/work?program=${program.key}${section && section !== program.section ? `&section=${encodeURIComponent(section)}` : ''}`, icon: program.icon,
    params: { ...projectWorkParams(program.work, section), ...(projectId ? { id: projectId } : {}) }, closable: true, activate: true };
}

/** Named links infer their owner while retaining the explicitly selected record and stage. */
export function parseProjectProgramEntry(program: ProjectProgram, search: URLSearchParams): OpenTabOptions | string {
  if (!search.has('projectId') && !['work', 'section', 'stage', 'itemId'].some(key => search.has(key))) return projectProgramEntry(program);
  if ((search.has('work') && search.get('work') !== program.work)
    || (search.has('section') && !projectProgramSections(program).includes(search.get('section') ?? ''))) return '프로그램과 세부 업무 주소가 일치하지 않습니다.';
  const normalized = new URLSearchParams(search);
  normalized.set('work', program.work);
  const section = search.get('section') ?? program.section;
  if (section) normalized.set('section', section);
  const entry = parseProjectEntry(normalized);
  if (!entry || typeof entry === 'string') return entry ?? '프로젝트 업무 주소가 올바르지 않습니다.';
  return { ...projectProgramEntry(program, entry.params!.id, section), params: entry.params };
}

/** Previously delivered notifications remain usable after the named programs were introduced. */
export function legacyNotificationEntry(path = ''): OpenTabOptions | undefined {
  if (path.split('?')[0] !== '/') return undefined;
  const search = new URLSearchParams(path.split('?')[1]);
  const projectId = search.get('projectId') ?? '';
  if (!/^[1-9]\d*$/.test(projectId) || !Number.isSafeInteger(Number(projectId))) return undefined;
  const tab = search.get('tab');
  const program = tab === 'review' ? findProjectProgram('review', 'reports')
    : search.get('workNotification') === 'true' && tab === 'tasks' ? findProjectProgram('tasks', 'tasks')
      : search.get('workNotification') === 'true' && tab === 'controls' ? findProjectProgram('controls', 'issue') : undefined;
  if (!program) return undefined;
  const entry = projectProgramEntry(program, projectId);
  return { ...entry, params: { ...entry.params, targetItemCode: search.get('itemId') ?? '' } };
}
