'use client';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { deliverableKeys, closeConditionKeys } from '@/hooks/queries/useProjects';

import { ProjectRecordEditDialog } from '../RecordEditDialog';
import { useUpdateCloseConditionDetails, useUpdateDeliverableMemo } from '@/hooks/queries/useProjects';
import type { CloseConditionItem, DeliverableItem } from '@/lib/api/endpoints/projects';

export function DeliverableRecordEditor({ projectId, item }: { projectId: number; item: DeliverableItem }) {
  const update = useUpdateDeliverableMemo();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`deliverable:${item.statusCode}:${item.deliverableCode}`} resource={projectRecordResource([...deliverableKeys.all(projectId), item.statusCode], (row: DeliverableItem) => row.statusCode === item.statusCode && row.deliverableCode === item.deliverableCode)} capability="canManageDeliverables" title="산출물 메모 편집" target={`${item.deliverable?.deliverableName ?? item.deliverableName ?? item.deliverableCode} · ${item.statusCode}`} fields={[
    { key: 'memo', label: '프로젝트 산출물 메모', value: item.memo, type: 'textarea' },
  ]} onSave={values => update.mutateAsync({ projectId, statusCode: item.statusCode, code: item.deliverableCode, data: {
    memo: values.memo,
  } })} />;
}

export function CloseConditionRecordEditor({ projectId, item }: { projectId: number; item: CloseConditionItem }) {
  const update = useUpdateCloseConditionDetails();
  return <ProjectRecordEditDialog projectId={projectId} recordKey={`condition:${item.statusCode}:${item.conditionCode}`} resource={projectRecordResource([...closeConditionKeys.all(projectId), item.statusCode], (row: CloseConditionItem) => row.statusCode === item.statusCode && row.conditionCode === item.conditionCode)} capability="canManageCloseConditions" title="종료조건 편집" target={item.memo || item.conditionCode} fields={[
    { key: 'memo', label: '조건 설명', value: item.memo, type: 'textarea' },
    { key: 'required', label: '산출물 필요', value: String(item.requiresDeliverable), options: { true: '필요', false: '필요 없음' } },
    { key: 'order', label: '표시 순서', value: item.sortOrder, type: 'number', min: 0, required: true },
  ]} onSave={values => update.mutateAsync({ projectId, statusCode: item.statusCode, code: item.conditionCode, data: {
    memo: values.memo,
    requiresDeliverable: values.required === 'true', sortOrder: Number(values.order),
  } })} />;
}
