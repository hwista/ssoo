'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';
import { useAuthStore } from '@/stores/auth.store';
import type { CloseoutApprovalFailureHandler } from './CloseoutApprovalRoutePanel';
import {
  SsooFormGrid,
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter,
  SsooField,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooWorkspaceSection,
  SsooErrorNotice,
  getSsooErrorMessage,
  SsooWorkspaceDialogContent,
} from '@ssoo/web-shell';
import { useProjectRecordDelete } from '@/hooks/useProjectRecordDelete';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { closeConditionKeys } from '@/hooks/queries/useProjects';
import { useId, useRef } from 'react';

import { CloseConditionRecordEditor } from './CloseoutRecordEditors';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabValue } from '@/hooks/useTabValue';
import { useTabStore } from '@/stores';
import { projectReturnParams } from '@/lib/project-navigation';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { useCallback, useEffect, useState } from 'react';
import { ClipboardCheck, Plus, Trash2, CheckCircle2, Circle, FileOutput, Settings2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Dialog, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  useProjectAccess,
  useProjectMemberRecords,
  useProjectCloseConditions,
  useProjectEvents,
  useApplyCloseConditionTemplate,
  useCloseConditionTemplateGroups,
  useUpsertCloseCondition,
  useToggleCloseCondition,
  useReplaceCloseConditionApprovalRoute,
  useDecideCloseConditionApprovalStep,
  useDeleteCloseCondition,
} from '@/hooks/queries/useProjects';
import type { CloseConditionItem } from '@/lib/api/endpoints/projects';
import { formatPmsDate } from '@/lib/pms-format';
import { toast } from '@/lib/toast';
import { EventRollupSummary } from './EventRollupSummary';
import { CloseoutApprovalRoutePanel, useCloseoutApprovalEditor } from './CloseoutApprovalRoutePanel';

const INITIAL_FORM = {
  conditionCode: '',
  requiresDeliverable: false,
  eventId: 'none',
  sortOrder: 0,
  memo: '',
};

const TEMPLATE_DIALOG_DEFAULT = '__default__';
type TemplateApplyMode = 'append' | 'replace';
type TemplateFeedbackOwner = { projectId: number; statusCode: string; userId: string | null };


interface Props {
  projectId: number;
  statusCode: string;
  targetItemCode?: string;
}

export function CloseConditionsTab({ projectId, statusCode, targetItemCode }: Props) {
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectMembersQuery = useProjectMemberRecords(projectId);
  const { data: membersResponse } = projectMembersQuery;
  const projectCloseConditionsQuery = useProjectCloseConditions(projectId, statusCode);
  const { data } = projectCloseConditionsQuery;
  const focusRef = useProjectItemFocus(targetItemCode, data);
  const projectEventsQuery = useProjectEvents(projectId);
  const { data: eventResponse } = projectEventsQuery;
  const closeConditionTemplateGroupsQuery = useCloseConditionTemplateGroups(projectId);
  const { data: templateResponse } = closeConditionTemplateGroupsQuery;
  const conditions = data?.data ?? [];
  const events = eventResponse?.data ?? [];
  const templateGroups = templateResponse?.data ?? [];
  const members = membersResponse?.data ?? [];
  const eventLookup = new Map(events.map((event) => [String(event.eventId), event] as const));
  const canManageCloseConditions = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageCloseConditions ?? false);

  const currentUserId = useAuthStore(state => state.user?.userId ?? null);
  const templateReplaceId = useId();
  const requiresDeliverableId = useId();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showTemplateDialog, setShowTemplateDialogState] = useState(false);
  const templateFeedbackOwner = useRef<TemplateFeedbackOwner | null>(null);
  const [templateFailure, setTemplateFailure] = useState<{ owner: TemplateFeedbackOwner; error: unknown; description: string } | null>(null);
  const setShowTemplateDialog = useCallback((open: boolean) => {
    templateFeedbackOwner.current = open ? { projectId, statusCode, userId: currentUserId } : null;
    setTemplateFailure(null);
    setShowTemplateDialogState(open);
  }, [projectId, statusCode, currentUserId]);
  if (showTemplateDialog && (!templateFeedbackOwner.current || templateFeedbackOwner.current.projectId !== projectId
    || templateFeedbackOwner.current.statusCode !== statusCode || templateFeedbackOwner.current.userId !== currentUserId)) {
    templateFeedbackOwner.current = { projectId, statusCode, userId: currentUserId };
  }
  useEffect(() => () => { templateFeedbackOwner.current = null; }, []);
  const [selectedTemplateCode, setSelectedTemplateCode] = useTabValue(`selectedTemplateCode.close-conditions.${statusCode}`, TEMPLATE_DIALOG_DEFAULT);
  const [templateApplyMode, setTemplateApplyMode] = useState<TemplateApplyMode>('append');
  const [formData, setFormData] = useState(INITIAL_FORM);
  const openTab = useOpenTabWithConfirm();
  const sourceTab = useCurrentTab();
  const applyTemplate = useApplyCloseConditionTemplate();
  const upsertCondition = useUpsertCloseCondition();
  const toggleCondition = useToggleCloseCondition();
  const replaceApprovalRoute = useReplaceCloseConditionApprovalRoute();
  const decideApprovalStep = useDecideCloseConditionApprovalStep();
  const deleteCondition = useDeleteCloseCondition();

  const deletion = useProjectRecordDelete({ projectId, scopeKey: `CloseConditionsTab:${statusCode}`, capability: 'canManageCloseConditions', disabled: !canManageCloseConditions || deleteCondition.isPending || upsertCondition.isPending || toggleCondition.isPending || applyTemplate.isPending || replaceApprovalRoute.isPending || decideApprovalStep.isPending });
  const creating = useRef(false);
  const applying = useRef(false);
  const createDirty = showAddDialog && JSON.stringify(formData) !== JSON.stringify(INITIAL_FORM);
  useSsooUnsavedChanges(createDirty, upsertCondition.isPending || applyTemplate.isPending || replaceApprovalRoute.isPending || decideApprovalStep.isPending);
  const createExit = useSsooEditorExit({ scopeKey: showAddDialog ? `upsertCondition:${projectId}:${statusCode}` : null, dirty: createDirty, busy: upsertCondition.isPending });
  const closeCreate = () => {
    void createExit.requestExit(() => {
      setFormData(INITIAL_FORM);
      setShowAddDialog(false);
    });
  };
  const getErrorMessage = (error: unknown, fallback: string) => (
    error instanceof Error && error.message ? error.message : fallback
  );

  const handleApplyTemplate = async (groupCode?: string, applyMode: TemplateApplyMode = 'append', feedbackOwner: TemplateFeedbackOwner | null = null) => {
    if (applying.current || applyTemplate.isPending || !canManageCloseConditions) return;
    if (feedbackOwner && templateFeedbackOwner.current === feedbackOwner) setTemplateFailure(null);
    applying.current = true;
    try {
      const result = await applyTemplate.mutateAsync({
        projectId,
        data: {
          statusCode,
          applyMode,
          ...(groupCode ? { groupCode } : {}),
        },
      });
      const applied = result.data;
      if (!applied) {
        throw new Error('응답 데이터가 비어 있습니다.');
      }
      toast.success('종료조건 템플릿을 적용했습니다.', {
        description: `신규 ${applied.createdCount}건, 복구 ${applied.restoredCount}건, 유지 ${applied.keptCount}건, 비활성 ${applied.deactivatedCount}건`,
      });
      setShowTemplateDialog(false);
    } catch (error) {
      const description = getErrorMessage(error, '잠시 후 다시 시도해주세요.');
      if (feedbackOwner && templateFeedbackOwner.current === feedbackOwner) {
        setTemplateFailure({ owner: feedbackOwner, error, description });
      } else {
        toast.error('종료조건 템플릿을 적용하지 못했습니다.', { description });
      }
    } finally { applying.current = false; }
  };

  const handleOpenTemplateDraft = async () => {
    const existing = useTabStore.getState().tabs.find(tab => tab.menuCode === 'template-draft.close-conditions.' + projectId + '.' + statusCode);
    if (existing) { useTabStore.getState().activateTab(existing.id); setShowTemplateDialog(false); return; }
    const opened = await openTab({
      menuCode: 'template-draft.close-conditions.' + projectId + '.' + statusCode,
      menuId: 'template-draft.close-conditions.' + projectId + '.' + statusCode,
      title: '종료조건 템플릿 작성', path: '/admin/templates',
      params: { sourceProjectId: String(projectId), sourceStage: statusCode,
        templateDraft: JSON.stringify({ kind: 'close-conditions', data: { groupCode: '', groupName: '', sortOrder: templateGroups.length + 1, items: conditions.map((item, index) => ({
            conditionCode: item.conditionCode,
            requiresDeliverable: item.requiresDeliverable,
            sortOrder: item.sortOrder || index + 1,
            memo: item.memo ?? undefined,
          })), } }),
        ...(sourceTab ? { returnTabId: sourceTab.id, returnMenuCode: sourceTab.menuCode, returnPath: sourceTab.path ?? '/project/detail', returnTitle: sourceTab.title, returnParams: JSON.stringify(projectReturnParams(sourceTab.params)) } : {}),
      },
    });
    if (opened) setShowTemplateDialog(false);
  };

  const handleCreate = async () => {
    if (creating.current || upsertCondition.isPending || !canManageCloseConditions || !formData.conditionCode.trim()) return;
    creating.current = true;
    try {
      await upsertCondition.mutateAsync({
        projectId,
        data: {
          statusCode,
          conditionCode: formData.conditionCode,
          requiresDeliverable: formData.requiresDeliverable,
          eventId: formData.eventId !== 'none' ? formData.eventId : undefined,
          sortOrder: formData.sortOrder || undefined,
          memo: formData.memo || undefined,
        },
      });
      setShowAddDialog(false);
      setFormData(INITIAL_FORM);
    } catch {
      // Keep the failure and retry with the open registration form.
    } finally { creating.current = false; }
  };

  const handleToggle = async (item: CloseConditionItem) => {
    try {
      await toggleCondition.mutateAsync({
        projectId,
        statusCode: item.statusCode,
        conditionCode: item.conditionCode,
        data: { isChecked: !item.isChecked },
      });
    } catch (error) {
      toast.error('종료조건 상태를 변경하지 못했습니다.', {
        description: getErrorMessage(error, '잠시 후 다시 시도해주세요.'),
      });
    }
  };

  const handleDelete = (item: CloseConditionItem) => deletion.requestDelete({
    title: '종료조건 삭제', target: item.memo || item.conditionCode,
    resource: projectRecordResource([...closeConditionKeys.all(projectId), statusCode], (row: CloseConditionItem) => row.conditionCode === item.conditionCode && row.statusCode === item.statusCode && JSON.stringify(row) === JSON.stringify(item)),
    remove: () => deleteCondition.mutateAsync({ projectId, statusCode: item.statusCode, conditionCode: item.conditionCode }),
  });

  const handleEventChange = async (item: CloseConditionItem, eventId: string) => {
    try {
      await upsertCondition.mutateAsync({
        projectId,
        data: {
          statusCode: item.statusCode,
          conditionCode: item.conditionCode,
          requiresDeliverable: item.requiresDeliverable,
          eventId: eventId !== 'none' ? eventId : '',
          sortOrder: item.sortOrder,
          memo: item.memo ?? undefined,
        },
      });
    } catch (error) {
      toast.error('연결 이벤트를 변경하지 못했습니다.', {
        description: getErrorMessage(error, '잠시 후 다시 시도해주세요.'),
      });
    }
  };

  const handleSaveApprovalRoute = async (item: CloseConditionItem, approverUserIds: string[], onFailure?: CloseoutApprovalFailureHandler) => {
    try {
      await replaceApprovalRoute.mutateAsync({
        projectId,
        statusCode: item.statusCode,
        conditionCode: item.conditionCode,
        data: {
          steps: approverUserIds.map((approverUserId, index) => ({
            sequenceNo: index + 1,
            approverUserId,
          })),
        },
      });
      toast.success('종료조건 승인선을 저장했습니다.');
      return true;
    } catch (error) {
      const failure = { title: '종료조건 승인선을 저장하지 못했습니다.', description: getErrorMessage(error, '잠시 후 다시 시도해주세요.'), error };
      if (!onFailure?.(failure)) toast.error(failure.title, { description: failure.description });
      return false;
    }
  };

  const handleDecideApprovalStep = async (
    item: CloseConditionItem,
    approvalStepId: string,
    approvalStatusCode: 'approved' | 'rejected' | 'skipped',
    memo?: string,
    onFailure?: CloseoutApprovalFailureHandler,
  ) => {
    try {
      await decideApprovalStep.mutateAsync({
        projectId,
        statusCode: item.statusCode,
        conditionCode: item.conditionCode,
        approvalStepId,
        data: { approvalStatusCode, memo },
      });
      toast.success(approvalStatusCode === 'approved' ? '종료조건을 승인했습니다.' : '종료조건을 반려했습니다.');
      return true;
    } catch (error) {
      const failure = { title: '종료조건 승인 상태를 변경하지 못했습니다.', description: getErrorMessage(error, '지정 승인자만 처리할 수 있습니다.'), error };
      if (!onFailure?.(failure)) toast.error(failure.title, { description: failure.description });
      return false;
    }
  };

  const checkedCount = conditions.filter((c: CloseConditionItem) => c.isChecked).length;


  const approvalEditor = useCloseoutApprovalEditor(conditions.map(c => ({
    recordKey: `${projectId}:${c.statusCode}:${c.conditionCode}`,
    title: '종료조건 승인선', targetLabel: c.memo || c.conditionCode, steps: c.approvalSteps ?? [], members,
    disabled: !canManageCloseConditions || projectCloseConditionsQuery.isError || projectMembersQuery.isError,
    decisionDisabled: projectAccessQuery.isError || projectCloseConditionsQuery.isError || projectMembersQuery.isError || !accessResponse?.data?.features.canViewProject,
    isSaving: replaceApprovalRoute.isPending, isDeciding: decideApprovalStep.isPending,
    onSave: (approverUserIds, onFailure) => handleSaveApprovalRoute(c, approverUserIds, onFailure),
    onDecide: (stepId, status, memo, onFailure) => handleDecideApprovalStep(c, stepId, status, memo, onFailure),
  })));

  return (
    <><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectAccessQuery, projectMembersQuery, projectCloseConditionsQuery, projectEventsQuery, closeConditionTemplateGroupsQuery]}>
    <>
      {upsertCondition.isError && !showAddDialog && <SsooErrorNotice error={upsertCondition.error} />}
      {toggleCondition.isError && <SsooErrorNotice error={toggleCondition.error} />}
      {deletion.notice}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <ClipboardCheck className="h-4 w-4" />
            종료조건 ({checkedCount}/{conditions.length})
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            연결 이벤트를 선택하면 해당 이벤트의 진행 요약이 함께 표시됩니다.
          </p>
        </div>
        {canManageCloseConditions && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button size="sm" className="col-span-2 w-full sm:w-auto" onClick={() => { upsertCondition.reset(); setShowAddDialog(true); }}>
              <Plus className="h-4 w-4" />
              종료조건 추가
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => handleApplyTemplate()}
              disabled={applyTemplate.isPending}
            >
              <Wand2 className="h-4 w-4" />
              기본 템플릿
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto"
              onClick={() => setShowTemplateDialog(true)}
            >
              <Settings2 className="h-4 w-4" />
              템플릿 선택
            </Button>

          </div>
        )}
      </div>

      {canManageCloseConditions && <Button variant="outline" size="sm" onClick={handleOpenTemplateDraft} disabled={conditions.length === 0}>현재 목록으로 템플릿 작성 열기</Button>}

      <SsooWorkspaceSection layout="scroll">{conditions.length === 0 ? (
        <div className="text-sm text-muted-foreground py-8 text-center">
          아직 등록된 종료조건이 없습니다.
        </div>
      ) : (
        <div className="space-y-2">
          {conditions.map((c: CloseConditionItem) => (
            <div
              key={`${c.statusCode}-${c.conditionCode}`} data-pms-item={c.conditionCode} tabIndex={-1}
              className={`rounded-lg border transition-colors ${
                c.isChecked ? 'bg-ssoo-success-bg border-ssoo-success-border' : 'bg-card hover:bg-muted/30'
              }`}
            >
              <div className="p-3">
                <SsooWorkspaceSection title={<span className={c.isChecked ? 'line-through text-muted-foreground' : ''}>{c.memo || c.conditionCode}</span>}
                  description={c.conditionCode}
                  actions={<>
                    <Button variant="outline" size="sm"
                  onClick={() => handleToggle(c)}
                  disabled={toggleCondition.isPending || !canManageCloseConditions || (!c.isChecked && c.approvalSteps.some(step => !['approved', 'skipped'].includes(step.approvalStatusCode)))}
                >
                  {c.isChecked ? (
                    <CheckCircle2 className="h-5 w-5 text-ssoo-success" />
                  ) : (
                    <Circle className="h-5 w-5 text-muted-foreground" />
                  )}
                  {c.isChecked ? '확인 취소' : '조건 확인'}
                </Button>
                    {canManageCloseConditions && <CloseConditionRecordEditor projectId={projectId} item={c} />}
                    {canManageCloseConditions ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={deleteCondition.isPending || deletion.busy}
                    onClick={() => handleDelete(c)}
                  >
                    <Trash2 className="h-4 w-4" /> 조건 삭제
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">-</span>
                )}
                  </>}>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.event && (
                      <span className="inline-flex items-center rounded-full bg-ssoo-accent-bg px-2 py-0.5 text-caption-xs font-medium text-ssoo-accent">
                        {c.event.eventName}
                      </span>
                    )}
                    {c.requiresDeliverable && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-ssoo-info-bg px-2 py-0.5 text-caption-xs font-medium text-ssoo-info">
                        <FileOutput className="h-3 w-3" />
                        산출물 필요
                      </span>
                    )}

                  </div>
                  {c.checkedAt && (
                    <p className="text-caption-xs text-muted-foreground mt-1">
                      완료: {formatPmsDate(c.checkedAt)}
                    </p>
                  )}
                  <div className="mt-2">
                    <Select
                      value={c.eventId ? String(c.eventId) : 'none'}
                      onValueChange={(value) => void handleEventChange(c, value)}
                      disabled={!canManageCloseConditions || upsertCondition.isPending}
                    >
                      <SelectTrigger aria-label={`${c.memo || c.conditionCode} 연결 이벤트`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="none">미연결</SelectItem>
                        {events.map((event) => (
                          <SelectItem key={String(event.eventId)} value={String(event.eventId)}>
                            {event.eventName}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <EventRollupSummary
                      rollup={c.eventId ? eventLookup.get(String(c.eventId))?.rollup : undefined}
                      className="mt-1"
                    />
                  </div>
                </SsooWorkspaceSection>
              </div>
              <div className="px-3 pb-3">
                <CloseoutApprovalRoutePanel recordKey={`${projectId}:${c.statusCode}:${c.conditionCode}`} onEdit={approvalEditor.open}
                  title="종료조건 승인선"
                  steps={c.approvalSteps ?? []}
                  members={members}
                  disabled={!canManageCloseConditions}
                  isSaving={replaceApprovalRoute.isPending}
                  isDeciding={decideApprovalStep.isPending}
                    decisionDisabled={projectAccessQuery.isError || !accessResponse?.data?.features.canViewProject}
                  onSave={(approverUserIds) => handleSaveApprovalRoute(c, approverUserIds)}
                  targetLabel={c.memo || c.conditionCode}
                    onDecide={(approvalStepId, approvalStatusCode, memo) =>
                    handleDecideApprovalStep(c, approvalStepId, approvalStatusCode, memo)
                  }
                />
              </div>
            </div>
          ))}
        </div>
      )}</SsooWorkspaceSection>

      <Dialog open={showAddDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
          <SsooWorkspaceDialogContent size="detail">
            <SsooWorkspaceDialogHeader>
              <DialogTitle>종료조건 추가</DialogTitle>
              <DialogDescription>프로젝트에 새 종료조건을 등록합니다.</DialogDescription>
            </SsooWorkspaceDialogHeader>
            <SsooWorkspaceDialogBody>
              <fieldset disabled={upsertCondition.isPending} className="min-w-0 py-2">
                <SsooFormGrid>
                  <SsooField label="조건 코드" required><Input
                    placeholder="예: CC-001"
                    value={formData.conditionCode}
                    onChange={(e) => setFormData({ ...formData, conditionCode: e.target.value })}
                  /></SsooField>
                  <SsooField label="산출물 제출" group><div className="flex min-h-control-h items-center gap-2">
                    <Checkbox
                      id={requiresDeliverableId}
                      checked={formData.requiresDeliverable}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, requiresDeliverable: checked === true })
                      }
                    />
                    <label htmlFor={requiresDeliverableId} className="text-sm font-medium cursor-pointer">
                      산출물 제출 필요
                    </label>
                  </div></SsooField>
                  <PmsEntityPicker label="연결 이벤트" loading={projectEventsQuery.isFetching} error={projectEventsQuery.error} onRetry={() => { void projectEventsQuery.refetch(); }} scopeKey={`project:${projectId}:CloseConditionsTab.tsx:event`} value={formData.eventId} clearValue="none"
                    options={events.map(row => ({ value: String(row.eventId), label: row.eventName }))} disabled={upsertCondition.isPending}
                    onChange={value => setFormData({ ...formData, eventId: value })} />
                  <SsooField label="정렬 순서"><Input
                    type="number"
                    min={0}
                    placeholder="0"
                    value={formData.sortOrder}
                    onChange={(e) => setFormData({ ...formData, sortOrder: Number(e.target.value) })}
                  /></SsooField>
                  <SsooField span="full" label="메모 (선택)"><Textarea
                    placeholder="종료조건에 대한 메모"
                    rows={3}
                    value={formData.memo}
                    onChange={(e) => setFormData({ ...formData, memo: e.target.value })}
                  /></SsooField>
                </SsooFormGrid>
              </fieldset>
            </SsooWorkspaceDialogBody>
            <SsooWorkspaceDialogFooter feedback={<>
              {upsertCondition.isError && <SsooErrorNotice error={upsertCondition.error} message={`종료조건을 등록하지 못했습니다. ${getSsooErrorMessage(upsertCondition.error)}`} />}
            </>}>
              <Button
                variant="outline"
                className="w-full sm:w-auto"
                onClick={closeCreate}
              >
                취소
              </Button>
              <Button
                className="w-full sm:w-auto"
                onClick={handleCreate}
                disabled={!formData.conditionCode.trim() || upsertCondition.isPending || !canManageCloseConditions}
              >
                {upsertCondition.isPending ? '등록 중...' : '등록'}
              </Button>
            </SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogContent>
      </Dialog>

      <Dialog open={showTemplateDialog} onOpenChange={open => { if (!applyTemplate.isPending) setShowTemplateDialog(open); }}>
          <SsooWorkspaceDialogContent size="detail">
            <SsooWorkspaceDialogHeader>
              <DialogTitle>종료조건 템플릿</DialogTitle>
              <DialogDescription>현재 단계에 적용할 템플릿을 선택합니다. 현재 목록으로 새 템플릿을 작성할 수도 있습니다.</DialogDescription>
            </SsooWorkspaceDialogHeader>
            <SsooWorkspaceDialogBody>
              <div className="space-y-5 py-2">
                <div className="space-y-3 rounded-md border p-3">
                  <PmsEntityPicker label="적용 템플릿" loading={closeConditionTemplateGroupsQuery.isFetching} error={closeConditionTemplateGroupsQuery.error} onRetry={() => { void closeConditionTemplateGroupsQuery.refetch(); }} scopeKey={`project:${projectId}:${statusCode}:CloseConditionsTab.tsx:template`} value={selectedTemplateCode} clearable={false}
                    options={[{ value: TEMPLATE_DIALOG_DEFAULT, label: '상태 기본 템플릿' }, ...templateGroups.map(group => ({ value: group.groupCode, label: group.groupName, caption: `${group.items.length}개` }))]}
                    disabled={applyTemplate.isPending} onChange={setSelectedTemplateCode} />
                  <div className="flex items-center gap-2 rounded-md bg-muted/40 px-3 py-2">
                    <Checkbox
                      id={templateReplaceId}
                      checked={templateApplyMode === 'replace'}
                      onCheckedChange={(checked) => setTemplateApplyMode(checked === true ? 'replace' : 'append')}
                    />
                    <label htmlFor={templateReplaceId} className="text-sm font-medium">
                      기존 종료조건 교체
                    </label>
                  </div>

                </div>


              </div>
            </SsooWorkspaceDialogBody>

            <SsooWorkspaceDialogFooter feedback={templateFailure && templateFailure.owner === templateFeedbackOwner.current ? <SsooErrorNotice error={templateFailure.error} message={<span>종료조건 템플릿을 적용하지 못했습니다.</span>}><p>{templateFailure.description}</p></SsooErrorNotice> : null} leading={<Button variant="outline" onClick={handleOpenTemplateDraft} disabled={conditions.length === 0}>현재 목록으로 템플릿 작성 열기</Button>}>
              <Button
                className="w-full sm:w-auto"
                onClick={() =>
                  handleApplyTemplate(
                    selectedTemplateCode === TEMPLATE_DIALOG_DEFAULT ? undefined : selectedTemplateCode,
                    templateApplyMode,
                    templateFeedbackOwner.current,
                  )
                }
                disabled={applyTemplate.isPending}
              >
                <Wand2 className="h-4 w-4" />
                {applyTemplate.isPending ? '적용 중...' : '선택 템플릿 적용'}
              </Button>
            </SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogContent>
      </Dialog>
    </>
    </QueryReadState>
    {createExit.dialog}{approvalEditor.dialog}{deletion.dialog}</>
  );
}
