import type { ProjectFilters, ProjectStageCode } from './api/endpoints/projects';

export const PROJECT_LIST_STAGE_OPTIONS = [
  { label: '현재 운영 · 대기·진행', value: 'active' },
  { label: '대기', value: 'waiting' },
  { label: '진행', value: 'in_progress' },
  { label: '완료 기록', value: 'done' },
  { label: '전체 기록', value: 'all' },
];

/** Old saved tabs retain an explicit stage; an unspecified range opens current work. */
export function projectListStageValue(filters: ProjectFilters): string {
  return filters.stageCode || (filters.recordStatus === 'all' ? 'all' : filters.recordStatus === 'completed' ? 'done' : 'active');
}

export function projectListRecordFilter(value?: string): Pick<ProjectFilters, 'recordStatus' | 'stageCode'> {
  if (['waiting', 'in_progress', 'done'].includes(value ?? '')) return { recordStatus: 'all', stageCode: value as ProjectStageCode };
  return { recordStatus: value === 'all' ? 'all' : 'active', stageCode: undefined };
}
