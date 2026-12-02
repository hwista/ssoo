import type { ProjectEventItem, ProjectIssueItem } from '@/lib/api/endpoints/projects';

export function isLaunchFeedbackIssue(item: Pick<ProjectIssueItem, 'memo'>) {
  return item.memo === 'review-feedback';
}

export function isPmrPrrWorkflowEvent(item: Pick<ProjectEventItem, 'memo'>) {
  return item.memo === 'pmr-prr-ledger' || item.memo === 'pmr-prr-workflow';
}

export function isReviewEvent(item: Pick<ProjectEventItem, 'eventTypeCode'>) {
  return ['report', 'review', 'meeting', 'handoff'].includes(item.eventTypeCode);
}

export function reviewEventSection(item: Pick<ProjectEventItem, 'memo' | 'eventTypeCode'>): 'reports' | 'events' | undefined {
  return isPmrPrrWorkflowEvent(item) ? 'reports' : isReviewEvent(item) ? 'events' : undefined;
}
