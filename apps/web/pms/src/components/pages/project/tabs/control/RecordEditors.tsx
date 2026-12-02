'use client';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { projectIssueKeys, requirementKeys, riskKeys, changeRequestKeys, eventKeys } from '@/hooks/queries/useProjects';
import { ProjectRecordEditDialog, editDate, savedDate } from '../../RecordEditDialog';
import { useUpdateProjectIssue, useUpdateRequirement, useUpdateRisk, useUpdateChangeRequest, useUpdateEvent } from '@/hooks/queries/useProjects';
import type { ProjectIssueItem, ProjectRequirementItem, ProjectRiskItem, ProjectChangeRequestItem, ProjectEventItem } from '@/lib/api/endpoints/projects';
import { PROJECT_ISSUE_TYPE_LABELS, PRIORITY_LABELS, SCALE_LABELS } from './shared';

export function IssueRecordEditor({ projectId, item, disabled, feedback = false }: { projectId: number; item: ProjectIssueItem; disabled?: boolean; feedback?: boolean }) {
  const update = useUpdateProjectIssue();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`issue:${item.projectIssueId}`} resource={projectRecordResource(projectIssueKeys.all(projectId), (row: ProjectIssueItem) => String(row.projectIssueId) === String(item.projectIssueId))} capability="canManageIssues" title={feedback ? '피드백 편집' : '이슈 편집'} target={`${item.issueTitle} · ${item.issueCode}`} disabled={disabled} fields={[
    { key: 'title', label: '제목', value: item.issueTitle, required: true },
    { key: 'description', label: '내용', value: item.description, type: 'textarea' },
    { key: 'type', label: '유형', value: item.issueTypeCode, options: PROJECT_ISSUE_TYPE_LABELS },
    { key: 'priority', label: '우선순위', value: item.priorityCode, options: PRIORITY_LABELS },
    { key: 'owner', label: '담당자', value: item.ownerUserId, type: 'member' },
    { key: 'due', label: '처리 기한', value: editDate(item.dueAt), type: 'datetime-local' },
    { key: 'resolution', label: '해결 내용', value: item.resolution, type: 'textarea' },
  ]} onSave={values => update.mutateAsync({ projectId, projectIssueId: String(item.projectIssueId), data: {
    issueTitle: values.title.trim(), description: values.description, issueTypeCode: values.type, priorityCode: values.priority,
    ownerUserId: values.owner || null, dueAt: savedDate(values.due, item.dueAt), resolution: values.resolution,
  } })} />;
}

export function RequirementRecordEditor({ projectId, item, disabled }: { projectId: number; item: ProjectRequirementItem; disabled?: boolean }) {
  const update = useUpdateRequirement();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`requirement:${item.requirementId}`} resource={projectRecordResource(requirementKeys.all(projectId), (row: ProjectRequirementItem) => String(row.requirementId) === String(item.requirementId))} capability="canManageIssues" title="요구사항 편집" target={`${item.requirementTitle} · ${item.requirementCode}`} disabled={disabled} fields={[
    { key: 'title', label: '제목', value: item.requirementTitle, required: true }, { key: 'description', label: '내용', value: item.description, type: 'textarea' },
    { key: 'priority', label: '우선순위', value: item.priorityCode, options: PRIORITY_LABELS }, { key: 'owner', label: '담당자', value: item.ownerUserId, type: 'member' },
    { key: 'due', label: '완료 기한', value: editDate(item.dueAt), type: 'datetime-local' },
  ]} onSave={values => update.mutateAsync({ projectId, requirementId: String(item.requirementId), data: { requirementTitle: values.title.trim(), description: values.description, priorityCode: values.priority, ownerUserId: values.owner || null, dueAt: savedDate(values.due, item.dueAt) } })} />;
}

export function RiskRecordEditor({ projectId, item, disabled }: { projectId: number; item: ProjectRiskItem; disabled?: boolean }) {
  const update = useUpdateRisk();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`risk:${item.riskId}`} resource={projectRecordResource(riskKeys.all(projectId), (row: ProjectRiskItem) => String(row.riskId) === String(item.riskId))} capability="canManageIssues" title="리스크 편집" target={`${item.riskTitle} · ${item.riskCode}`} disabled={disabled} fields={[
    { key: 'title', label: '제목', value: item.riskTitle, required: true }, { key: 'description', label: '내용', value: item.description, type: 'textarea' },
    { key: 'impact', label: '영향', value: item.impactCode, options: SCALE_LABELS }, { key: 'likelihood', label: '발생 가능성', value: item.likelihoodCode, options: SCALE_LABELS },
    { key: 'response', label: '대응 계획', value: item.responsePlan, type: 'textarea' }, { key: 'owner', label: '담당자', value: item.ownerUserId, type: 'member' },
    { key: 'due', label: '대응 기한', value: editDate(item.dueAt), type: 'datetime-local' },
  ]} onSave={values => update.mutateAsync({ projectId, riskId: String(item.riskId), data: { riskTitle: values.title.trim(), description: values.description, impactCode: values.impact, likelihoodCode: values.likelihood, responsePlan: values.response, ownerUserId: values.owner || null, dueAt: savedDate(values.due, item.dueAt) } })} />;
}

export function ChangeRecordEditor({ projectId, item, disabled }: { projectId: number; item: ProjectChangeRequestItem; disabled?: boolean }) {
  const update = useUpdateChangeRequest();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`change:${item.changeRequestId}`} resource={projectRecordResource(changeRequestKeys.all(projectId), (row: ProjectChangeRequestItem) => String(row.changeRequestId) === String(item.changeRequestId))} capability="canManageIssues" title="변경요청 편집" target={`${item.changeTitle} · ${item.changeCode}`} disabled={disabled} fields={[
    { key: 'title', label: '제목', value: item.changeTitle, required: true }, { key: 'description', label: '변경 내용·영향', value: item.description, type: 'textarea' },
    { key: 'priority', label: '우선순위', value: item.priorityCode, options: PRIORITY_LABELS }, { key: 'owner', label: '담당자', value: item.ownerUserId, type: 'member' },
    { key: 'decided', label: '결정 일시', value: editDate(item.decidedAt), type: 'datetime-local' },
  ]} onSave={values => update.mutateAsync({ projectId, changeRequestId: String(item.changeRequestId), data: { changeTitle: values.title.trim(), description: values.description, priorityCode: values.priority, ownerUserId: values.owner || null, decidedAt: savedDate(values.decided, item.decidedAt) } })} />;
}

export function GeneralEventRecordEditor({ projectId, item, disabled }: { projectId: number; item: ProjectEventItem; disabled?: boolean }) {
  const update = useUpdateEvent();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`event:${item.eventId}`} resource={projectRecordResource(eventKeys.all(projectId), (row: ProjectEventItem) => String(row.eventId) === String(item.eventId))} capability="canManageIssues" title="이벤트 편집" target={`${item.eventName} · ${item.eventCode}`} disabled={disabled} fields={[
    { key: 'title', label: '이벤트명', value: item.eventName, required: true }, { key: 'description', label: '내용', value: item.description, type: 'textarea' },
    { key: 'scheduled', label: '예정 일시', value: editDate(item.scheduledAt), type: 'datetime-local' }, { key: 'occurred', label: '실제 일시', value: editDate(item.occurredAt), type: 'datetime-local' },
    { key: 'summary', label: '결과', value: item.summary, type: 'textarea' }, { key: 'owner', label: '담당자', value: item.ownerUserId, type: 'member' },
  ]} onSave={values => update.mutateAsync({ projectId, eventId: String(item.eventId), data: { eventName: values.title.trim(), description: values.description, scheduledAt: savedDate(values.scheduled, item.scheduledAt), occurredAt: savedDate(values.occurred, item.occurredAt), summary: values.summary, ownerUserId: values.owner || null } })} />;
}
