'use client';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { taskKeys, wbsKeys, objectiveKeys, milestoneKeys } from '@/hooks/queries/useProjects';
import { ProjectRecordEditDialog, editDate, savedDate } from '../../RecordEditDialog';
import { useUpdateTask, useUpdateWbs, useUpdateObjective, useUpdateMilestone } from '@/hooks/queries/useProjects';
import type { TaskItem, WbsItem, ObjectiveItem, MilestoneItem } from '@/lib/api/endpoints/projects';
import { PRIORITY_OPTIONS, TASK_TYPE_OPTIONS } from './task-fields';

function parentChoices<T extends { id: string | number }>(items: T[], itemId: string, getParent: (item: T) => string, getName: (item: T) => string) {
  const descendants = new Set([itemId]);
  let changed = true;
  while (changed) { changed = false; for (const item of items) if (!descendants.has(String(item.id)) && descendants.has(getParent(item))) { descendants.add(String(item.id)); changed = true; } }
  return Object.fromEntries([['', '연결 없음'], ...items.filter(item => !descendants.has(String(item.id))).map(item => [String(item.id), getName(item)])]);
}

export function TaskRecordEditor({ projectId, item, wbsItems, disabled }: { projectId: number; item: TaskItem; wbsItems: WbsItem[]; disabled?: boolean }) {
  const update = useUpdateTask();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`task:${item.id}`} resource={projectRecordResource(taskKeys.all(projectId), (row: TaskItem) => String(row.id) === String(item.id))} capability="canManageTasks" title="작업 편집" target={`${item.taskName} · ${item.taskCode}`} disabled={disabled} fields={[
    { key: 'title', label: '작업명', value: item.taskName, required: true }, { key: 'description', label: '작업 내용', value: item.description, type: 'textarea' },
    { key: 'type', label: '작업 유형', value: item.taskTypeCode, options: Object.fromEntries(TASK_TYPE_OPTIONS.map(option => [option.value, option.label])) },
    { key: 'priority', label: '우선순위', value: item.priorityCode, options: Object.fromEntries(PRIORITY_OPTIONS.map(option => [option.value, option.label])) },
    { key: 'wbs', label: 'WBS', value: item.wbsId, type: 'entity', options: Object.fromEntries([['', '연결 없음'], ...wbsItems.map(row => [String(row.id), row.wbsName])]) },
    { key: 'owner', label: '담당자', value: item.assigneeUserId, type: 'member' },
    { key: 'start', label: '예정 시작', value: editDate(item.plannedStartAt), type: 'datetime-local' }, { key: 'end', label: '예정 종료', value: editDate(item.plannedEndAt), type: 'datetime-local' },
    { key: 'hours', label: '예상 공수', value: item.estimatedHours, type: 'number', min: 0 },
  ]} onSave={values => update.mutateAsync({ projectId, taskId: String(item.id), data: { taskName: values.title.trim(), description: values.description, taskTypeCode: values.type, priorityCode: values.priority, wbsId: values.wbs || null, assigneeUserId: values.owner || null, plannedStartAt: savedDate(values.start, item.plannedStartAt), plannedEndAt: savedDate(values.end, item.plannedEndAt), estimatedHours: values.hours === '' ? null : Number(values.hours) } })} />;
}

export function WbsRecordEditor({ projectId, item, items, objectives, disabled }: { projectId: number; item: WbsItem; items: WbsItem[]; objectives: ObjectiveItem[]; disabled?: boolean }) {
  const update = useUpdateWbs();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`wbs:${item.id}`} resource={projectRecordResource(wbsKeys.all(projectId), (row: WbsItem) => String(row.id) === String(item.id))} capability="canManageTasks" title="WBS 편집" target={`${item.wbsName} · ${item.wbsCode}`} disabled={disabled} fields={[
    { key: 'title', label: 'WBS명', value: item.wbsName, required: true }, { key: 'description', label: '내용', value: item.description, type: 'textarea' },
    { key: 'parent', label: '상위 WBS', value: item.parentWbsId, type: 'entity', options: parentChoices(items, String(item.id), row => String(row.parentWbsId ?? ''), row => row.wbsName) },
    { key: 'objective', label: '목표', value: item.objectiveId, type: 'entity', options: Object.fromEntries([['', '연결 없음'], ...objectives.map(row => [String(row.id), row.objectiveName])]) },
  ]} onSave={values => update.mutateAsync({ projectId, wbsId: String(item.id), data: { wbsName: values.title.trim(), description: values.description, parentWbsId: values.parent || null, objectiveId: values.objective || null } })} />;
}

export function ObjectiveRecordEditor({ projectId, item, items, disabled }: { projectId: number; item: ObjectiveItem; items: ObjectiveItem[]; disabled?: boolean }) {
  const update = useUpdateObjective();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`objective:${item.id}`} resource={projectRecordResource(objectiveKeys.all(projectId), (row: ObjectiveItem) => String(row.id) === String(item.id))} capability="canManageMilestones" title="목표 편집" target={`${item.objectiveName} · ${item.objectiveCode}`} disabled={disabled} fields={[
    { key: 'title', label: '목표명', value: item.objectiveName, required: true }, { key: 'description', label: '목표 내용', value: item.description, type: 'textarea' },
    { key: 'parent', label: '상위 목표', value: item.parentObjectiveId, type: 'entity', options: parentChoices(items, String(item.id), row => String(row.parentObjectiveId ?? ''), row => row.objectiveName) },
    { key: 'due', label: '목표 기한', value: item.dueAt?.slice(0, 10), type: 'date' }, { key: 'achieved', label: '달성일', value: item.achievedAt?.slice(0, 10), type: 'date' },
  ]} onSave={values => update.mutateAsync({ projectId, objectiveId: String(item.id), data: { objectiveName: values.title.trim(), description: values.description, parentObjectiveId: values.parent || null, dueAt: values.due || null, achievedAt: values.achieved || null } })} />;
}

export function MilestoneRecordEditor({ projectId, item, objectives, disabled }: { projectId: number; item: MilestoneItem; objectives: ObjectiveItem[]; disabled?: boolean }) {
  const update = useUpdateMilestone();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`milestone:${item.id}`} resource={projectRecordResource(milestoneKeys.all(projectId), (row: MilestoneItem) => String(row.id) === String(item.id))} capability="canManageMilestones" title="마일스톤 편집" target={`${item.milestoneName} · ${item.milestoneCode}`} disabled={disabled} fields={[
    { key: 'title', label: '마일스톤명', value: item.milestoneName, required: true }, { key: 'description', label: '내용', value: item.description, type: 'textarea' },
    { key: 'objective', label: '목표', value: item.objectiveId, type: 'entity', options: Object.fromEntries([['', '연결 없음'], ...objectives.map(row => [String(row.id), row.objectiveName])]) },
    { key: 'due', label: '기한', value: item.dueAt?.slice(0, 10), type: 'date' }, { key: 'achieved', label: '달성일', value: item.achievedAt?.slice(0, 10), type: 'date' },
  ]} onSave={values => update.mutateAsync({ projectId, milestoneId: String(item.id), data: { milestoneName: values.title.trim(), description: values.description, objectiveId: values.objective || null, dueAt: values.due || null, achievedAt: values.achieved || null } })} />;
}
