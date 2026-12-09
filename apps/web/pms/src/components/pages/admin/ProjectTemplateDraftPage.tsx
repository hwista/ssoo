'use client';

import { useRef, useState } from 'react';
import { Button, Input, Textarea } from '@ssoo/web-ui';
import {
  SsooFormGrid, useSsooUnsavedChanges, SsooField, SsooErrorNotice, SsooErrorPanel, SsooWorkspacePage, SsooWorkspaceSection } from '@ssoo/web-shell';
import { DataGrid } from '@/components/common/datagrid';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabValue } from '@/hooks/useTabValue';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { useProjectAccess, useProjectDetail, useSaveDeliverableTemplateGroup, useSaveCloseConditionTemplateGroup } from '@/hooks/queries/useProjects';
import { useTabStore } from '@/stores';
import type { UpsertDeliverableTemplateGroupRequest, UpsertCloseConditionTemplateGroupRequest } from '@/lib/api/endpoints/projects';

type Draft = { kind: 'deliverables'; data: UpsertDeliverableTemplateGroupRequest } | { kind: 'close-conditions'; data: UpsertCloseConditionTemplateGroupRequest };

/** The template program owns publishing a project snapshot; project feature permissions still apply. */
export function ProjectTemplateDraftPage() {
  const tab = useCurrentTab();
  const projectId = Number(tab?.params?.sourceProjectId);
  const project = useProjectDetail(projectId);
  const access = useProjectAccess(projectId);
  const openTab = useOpenTabWithConfirm();
  const [metadata, setMetadata] = useTabValue('templateDraftMetadata', { groupCode: '', groupName: '', description: '' });
  const [baseline, setBaseline] = useTabValue('templateDraftBaseline', { groupCode: '', groupName: '', description: '' });
  const saving = useRef(false);
  const [savedCode, setSavedCode] = useTabValue('templateDraftSavedCode', '');
  const [error, setError] = useState<string | null>(null);
  const saveDeliverables = useSaveDeliverableTemplateGroup();
  const saveConditions = useSaveCloseConditionTemplateGroup();
  const pending = saveDeliverables.isPending || saveConditions.isPending;
  useSsooUnsavedChanges(JSON.stringify(metadata) !== JSON.stringify(baseline), pending);
  let draft: Draft | null = null;
  try {
    const value = JSON.parse(tab?.params?.templateDraft ?? 'null') as Draft | null;
    if (value && ['deliverables', 'close-conditions'].includes(value.kind) && Array.isArray(value.data?.items) && value.data.items.length) draft = value;
  } catch { /* Invalid saved tabs retain a named exit. */ }
  const back = () => {
    if (pending || saving.current) return;
    let params: Record<string, string> = {};
    try { params = JSON.parse(tab?.params?.returnParams ?? '{}'); } catch { /* legacy return */ }
    const source = useTabStore.getState().tabs.find(item => item.id === tab?.params?.returnTabId);
    const next = { ...params, ...(savedCode ? { [`selectedTemplateCode.${draft?.kind}.${tab?.params?.sourceStage}`]: JSON.stringify(savedCode) } : {}) };
    if (source && source.params?.id === String(projectId)) {
      useTabStore.getState().updateTabParams(source.id, next);
      useTabStore.getState().activateTab(source.id);
    } else void openTab({ menuCode: tab?.params?.returnMenuCode ?? 'project.detail', menuId: tab?.params?.returnMenuCode ?? `project.detail.${projectId}`,
      path: tab?.params?.returnPath ?? '/project/detail', title: tab?.params?.returnTitle ?? '프로젝트', params: { id: String(projectId), ...next } });
  };
  if (!draft || !Number.isSafeInteger(projectId) || projectId <= 0) return <SsooErrorPanel title="템플릿 원본을 확인할 수 없습니다" description="프로젝트의 현재 목록에서 다시 시작해 주세요." actions={[{ label: '프로젝트로 돌아가기', intent: 'exit', onClick: back }]} />;
  const label = draft.kind === 'deliverables' ? '산출물' : '종료조건';
  const canSave = !access.isError && (draft.kind === 'deliverables' ? access.data?.data?.features.canManageDeliverables : access.data?.data?.features.canManageCloseConditions);
  const save = async () => {
    if (saving.current || pending || !canSave || !metadata.groupCode.trim() || !metadata.groupName.trim()) return;
    saving.current = true;
    setError(null);
    const common = { groupCode: metadata.groupCode.trim(), groupName: metadata.groupName.trim(), description: metadata.description.trim() || undefined };
    try {
      const response = draft.kind === 'deliverables'
        ? await saveDeliverables.mutateAsync({ projectId, data: { ...draft.data, ...common } })
        : await saveConditions.mutateAsync({ projectId, data: { ...draft.data, ...common } });
      if (!response.success || !response.data) throw new Error(response.message || '템플릿을 저장하지 못했습니다.');
      setSavedCode(response.data.groupCode);
      setBaseline(metadata);
    } catch (cause) { setError(cause instanceof Error ? cause.message : '템플릿을 저장하지 못했습니다. 입력을 유지했으니 다시 시도해 주세요.'); } finally { saving.current = false; }
  };
  return <SsooWorkspacePage title={`${label} 템플릿 작성`} description={`${project.data?.data?.projectName ?? `PRJ-${projectId}`} · ${({ request: '요청', proposal: '제안 참조', execution: '수행', transition: '전환' } as Record<string, string>)[tab?.params?.sourceStage ?? ''] ?? ''} 단계 현재 목록`}
    headerActions={{ extraActions: [{ label: '프로젝트로 돌아가기', variant: 'ghost', onClick: back }] }} scrollBody>
    <SsooWorkspaceSection title="템플릿 정보" surface="panel">
      <fieldset disabled={pending} className="min-w-0">
        <SsooFormGrid>
          <SsooField label="그룹 코드" required><Input value={metadata.groupCode} onChange={e => { setMetadata({ ...metadata, groupCode: e.target.value }); setSavedCode(''); }} /></SsooField>
          <SsooField label="그룹명" required><Input value={metadata.groupName} onChange={e => { setMetadata({ ...metadata, groupName: e.target.value }); setSavedCode(''); }} /></SsooField>
          <SsooField span="full" label="설명"><Textarea value={metadata.description} onChange={e => { setMetadata({ ...metadata, description: e.target.value }); setSavedCode(''); }} /></SsooField>
        </SsooFormGrid>
      </fieldset>
      <p className="text-sm text-muted-foreground">다른 프로젝트에서도 사용할 공통 템플릿으로 저장합니다. 같은 그룹 코드는 기존 그룹을 갱신합니다.</p>
      {access.isError ? <SsooErrorNotice error={access.error} actions={[{ label: '권한 다시 확인', intent: 'retry', onClick: () => access.refetch() }]} /> : !canSave && <p role="status">{access.isLoading ? '저장 권한을 확인하고 있습니다.' : '원본 프로젝트의 템플릿 저장 권한이 필요합니다.'}</p>}
      {error && <SsooErrorNotice error={error} />}
      {savedCode && <p role="status">{savedCode} 템플릿을 저장했습니다. 프로젝트로 돌아가 적용할 수 있습니다.</p>}
      <Button disabled={!canSave || pending || !metadata.groupCode.trim() || !metadata.groupName.trim()} onClick={save}>{pending ? '저장 중…' : '템플릿 저장'}</Button>
    </SsooWorkspaceSection>
    <SsooWorkspaceSection title="현재 목록에서 가져온 항목" aria-label="저장할 템플릿 항목">
      <DataGrid gridId={`pms.template-draft.${draft.kind}`} heightMode="content" data={draft.data.items as Array<UpsertDeliverableTemplateGroupRequest['items'][number] | UpsertCloseConditionTemplateGroupRequest['items'][number]>}
        getRowId={item => 'deliverableCode' in item ? item.deliverableCode : item.conditionCode}
        enableSorting={false} enableColumnFilters={false} mobileSummaryColumns={['code', 'name', 'description', 'memo', 'order']} mobileRowAction={false}
        emptyState="가져온 항목이 없습니다." columns={[
          { id: 'code', header: '코드', accessorFn: item => 'deliverableCode' in item ? item.deliverableCode : item.conditionCode, minSize: 140 },
          { id: 'name', header: draft.kind === 'deliverables' ? '산출물' : '종료조건', accessorFn: item => 'deliverableCode' in item ? item.deliverableName : item.memo || item.conditionCode, minSize: 200, flex: 1, wrapText: true },
          { id: 'description', header: draft.kind === 'deliverables' ? '설명' : '산출물 필요', accessorFn: item => 'deliverableCode' in item ? item.description ?? '' : item.requiresDeliverable ? '필수' : '필요 없음', minSize: 200, flex: 1, wrapText: true },
          { id: 'memo', header: '메모', accessorFn: item => item.memo ?? '', minSize: 180, flex: 1, wrapText: true },
          { id: 'order', header: '순서', accessorFn: item => item.sortOrder == null ? '' : String(item.sortOrder), minSize: 90 },
        ]} />
    </SsooWorkspaceSection>
  </SsooWorkspacePage>;
}
