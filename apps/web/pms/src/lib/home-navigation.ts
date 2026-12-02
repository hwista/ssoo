import type { PmsHomeAllowedAction } from '@ssoo/types/pms';
import type { OpenTabOptions } from '@/types/tab';
import { projectProgramEntry, projectProgramForParams } from './project-programs';

export interface ProjectHomeTarget {
  projectId: string;
  projectName: string;
  primaryAction?: Pick<PmsHomeAllowedAction, 'targetTab'>;
  kind?: string;
  targetItemCode?: string;
  targetStatusCode?: string;
}

/** Home links and card actions resolve through the same existing business owner. */
export function homeProjectEntry(target: ProjectHomeTarget): OpenTabOptions {
  const tab = target.primaryAction?.targetTab ?? 'overview';
  const params: Record<string, string> = {
    id: target.projectId,
    managementTab: tab === 'stage' ? 'overview' : tab,
    overviewSection: JSON.stringify(tab === 'stage' ? 'status' : 'information'),
    taskSection: JSON.stringify('tasks'),
    milestoneSection: JSON.stringify('milestones'),
    controlSection: JSON.stringify(target.kind === 'project-risk-open' ? 'risk' : target.kind === 'recent-change' ? 'change' : 'issue'),
    controlRecords: JSON.stringify('current'),
    controlScope: JSON.stringify('current'),
    reviewSection: JSON.stringify(target.kind === 'my-review-request' || target.kind === 'my-report-publication' ? 'reports' : 'feedback'),
    targetItemCode: target.targetItemCode ?? '',
    targetStatusCode: target.targetStatusCode ?? '',
  };
  const program = projectProgramForParams(params);
  if (program) {
    const entry = projectProgramEntry(program, target.projectId);
    return { ...entry, params: { ...entry.params, ...params, managementTab: program.work } };
  }
  return {
    menuCode: 'project.detail', menuId: `project.detail.${target.projectId}`,
    title: target.projectName, path: '/project/detail', params, replaceExisting: false,
  };
}
