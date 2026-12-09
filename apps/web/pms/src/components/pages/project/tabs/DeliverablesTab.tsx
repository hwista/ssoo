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
  SsooWorkspaceDialogContent,
} from '@ssoo/web-shell';
import { useProjectRecordDelete } from '@/hooks/useProjectRecordDelete';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { deliverableKeys } from '@/hooks/queries/useProjects';
import { useId, useRef } from 'react';

import { DeliverableRecordEditor } from './CloseoutRecordEditors';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabValue } from '@/hooks/useTabValue';
import { useTabStore } from '@/stores';
import { projectReturnParams } from '@/lib/project-navigation';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { Badge, type BadgeProps } from '@ssoo/web-ui';

import { Fragment, useCallback, useEffect, useState } from 'react';
import { FileOutput, Plus, Settings2, Trash2, Wand2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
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
  useProjectDeliverables,
  useProjectEvents,
  useApplyDeliverableTemplate,
  useDeliverableTemplateGroups,
  useUpsertDeliverable,
  useUpdateDeliverableSubmission,
  useReplaceDeliverableApprovalRoute,
  useDecideDeliverableApprovalStep,
  useDeleteDeliverable,
} from '@/hooks/queries/useProjects';
import type { DeliverableItem } from '@/lib/api/endpoints/projects';
import { formatPmsDate } from '@/lib/pms-format';
import { toast } from '@/lib/toast';
import { EventRollupSummary } from './EventRollupSummary';
import { CloseoutApprovalRoutePanel, useCloseoutApprovalEditor } from './CloseoutApprovalRoutePanel';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

const SUBMISSION_STATUS_COLORS: Record<string, BadgeProps['variant']> = {
  not_submitted: 'muted',
  before_submit: 'muted',
  submitted: 'info',
  confirmed: 'success',
  approved: 'success',
  final: 'success',
  not_required: 'accent',
  rejected: 'danger',
};

const SUBMISSION_STATUS_LABELS: Record<string, string> = {
  not_submitted: '미제출',
  before_submit: '미제출',
  submitted: '제출',
  confirmed: '확정',
  approved: '승인',
  final: '최종',
  not_required: '면제',
  rejected: '반려',
};

const VISIBLE_SUBMISSION_STATUS_CODES = [
  'not_submitted',
  'submitted',
  'confirmed',
  'approved',
  'not_required',
  'rejected',
] as const;

const INITIAL_FORM = {
  deliverableCode: '',
  submissionStatusCode: 'not_submitted',
  eventId: 'none',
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

function DeliverableMetaField({
  label,
  children,
  className = '',
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <p className="text-caption-2xs font-medium text-muted-foreground">{label}</p>
      <div className="mt-1 text-sm text-foreground">{children}</div>
    </div>
  );
}

function DeliverableStatusSelect({
  value,
  disabled,
  onChange,
  className = 'w-full',
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
  className?: string;
}) {
  const normalizedValue = normalizeSubmissionStatusForSelect(value);

  return (
    <Select value={normalizedValue} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger size="gridAction" className={className}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {VISIBLE_SUBMISSION_STATUS_CODES.map((code) => (
          <SelectItem key={code} value={code}>
            <Badge variant={SUBMISSION_STATUS_COLORS[code] ?? 'muted'}>
              {SUBMISSION_STATUS_LABELS[code]}
            </Badge>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function normalizeSubmissionStatusForSelect(value: string) {
  if (value === 'before_submit') {
    return 'not_submitted';
  }
  if (value === 'final') {
    return 'confirmed';
  }
  return VISIBLE_SUBMISSION_STATUS_CODES.some((code) => code === value)
    ? value
    : 'not_submitted';
}

function DeliverableEventSelect({
  value,
  disabled,
  events,
  onChange,
  className = 'w-full',
}: {
  value: string;
  disabled: boolean;
  events: Array<{ eventId: number | string; eventName: string }>;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger size="gridAction" className={className}>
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
  );
}

export function DeliverablesTab({ projectId, statusCode, targetItemCode }: Props) {
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectMembersQuery = useProjectMemberRecords(projectId);
  const { data: membersResponse } = projectMembersQuery;
  const projectDeliverablesQuery = useProjectDeliverables(projectId, statusCode);
  const { data } = projectDeliverablesQuery;
  const focusRef = useProjectItemFocus(targetItemCode, data);
  const projectEventsQuery = useProjectEvents(projectId);
  const { data: eventResponse } = projectEventsQuery;
  const deliverableTemplateGroupsQuery = useDeliverableTemplateGroups(projectId);
  const { data: templateResponse } = deliverableTemplateGroupsQuery;
  const deliverables = data?.data ?? [];
  const events = eventResponse?.data ?? [];
  const templateGroups = templateResponse?.data ?? [];
  const members = membersResponse?.data ?? [];
  const availableDeliverables = [...new Map(templateGroups.flatMap(group => group.items).map(item => [item.deliverableCode, item])).values()];
  const eventLookup = new Map(events.map((event) => [String(event.eventId), event] as const));
  const canManageDeliverables = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageDeliverables ?? false);

  const currentUserId = useAuthStore(state => state.user?.userId ?? null);
  const templateReplaceId = useId();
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
  const [selectedTemplateCode, setSelectedTemplateCode] = useTabValue(`selectedTemplateCode.deliverables.${statusCode}`, TEMPLATE_DIALOG_DEFAULT);
  const [templateApplyMode, setTemplateApplyMode] = useState<TemplateApplyMode>('append');
  const [formData, setFormData] = useState(INITIAL_FORM);
  const openTab = useOpenTabWithConfirm();
  const sourceTab = useCurrentTab();
  const applyTemplate = useApplyDeliverableTemplate();
  const upsertDeliverable = useUpsertDeliverable();
  const updateSubmission = useUpdateDeliverableSubmission();
  const replaceApprovalRoute = useReplaceDeliverableApprovalRoute();
  const decideApprovalStep = useDecideDeliverableApprovalStep();
  const deleteDeliverable = useDeleteDeliverable();

  const deletion = useProjectRecordDelete({ projectId, scopeKey: `DeliverablesTab:${statusCode}`, capability: 'canManageDeliverables', disabled: !canManageDeliverables || deleteDeliverable.isPending || upsertDeliverable.isPending || updateSubmission.isPending || applyTemplate.isPending || replaceApprovalRoute.isPending || decideApprovalStep.isPending });
  const creating = useRef(false);
  const applying = useRef(false);
  const createDirty = showAddDialog && JSON.stringify(formData) !== JSON.stringify(INITIAL_FORM);
  useSsooUnsavedChanges(createDirty, upsertDeliverable.isPending || applyTemplate.isPending || replaceApprovalRoute.isPending || decideApprovalStep.isPending);
  const createExit = useSsooEditorExit({ scopeKey: showAddDialog ? `upsertDeliverable:${projectId}:${statusCode}` : null, dirty: createDirty, busy: upsertDeliverable.isPending });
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
    if (applying.current || applyTemplate.isPending || !canManageDeliverables) return;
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
      toast.success('산출물 템플릿을 적용했습니다.', {
        description: `신규 ${applied.createdCount}건, 복구 ${applied.restoredCount}건, 유지 ${applied.keptCount}건, 비활성 ${applied.deactivatedCount}건`,
      });
      setShowTemplateDialog(false);
    } catch (error) {
      const description = getErrorMessage(error, '잠시 후 다시 시도해주세요.');
      if (feedbackOwner && templateFeedbackOwner.current === feedbackOwner) {
        setTemplateFailure({ owner: feedbackOwner, error, description });
      } else {
        toast.error('산출물 템플릿을 적용하지 못했습니다.', { description });
      }
    } finally { applying.current = false; }
  };

  const handleOpenTemplateDraft = async () => {
    const existing = useTabStore.getState().tabs.find(tab => tab.menuCode === 'template-draft.deliverables.' + projectId + '.' + statusCode);
    if (existing) { useTabStore.getState().activateTab(existing.id); setShowTemplateDialog(false); return; }
    const opened = await openTab({
      menuCode: 'template-draft.deliverables.' + projectId + '.' + statusCode,
      menuId: 'template-draft.deliverables.' + projectId + '.' + statusCode,
      title: '산출물 템플릿 작성', path: '/admin/templates',
      params: { sourceProjectId: String(projectId), sourceStage: statusCode,
        templateDraft: JSON.stringify({ kind: 'deliverables', data: { groupCode: '', groupName: '', sortOrder: templateGroups.length + 1, items: deliverables.map((item, index) => ({
            deliverableCode: item.deliverableCode,
            deliverableName: item.deliverable?.deliverableName ?? item.deliverableName ?? item.deliverableCode,
            description: item.deliverable?.description ?? undefined,
            sortOrder: item.deliverable?.sortOrder ?? index + 1,
            memo: item.memo ?? undefined,
          })), } }),
        ...(sourceTab ? { returnTabId: sourceTab.id, returnMenuCode: sourceTab.menuCode, returnPath: sourceTab.path ?? '/project/detail', returnTitle: sourceTab.title, returnParams: JSON.stringify(projectReturnParams(sourceTab.params)) } : {}),
      },
    });
    if (opened) setShowTemplateDialog(false);
  };

  const handleCreate = async () => {
    if (creating.current || upsertDeliverable.isPending || !canManageDeliverables || !formData.deliverableCode.trim()) return;
    creating.current = true;
    try {
    await upsertDeliverable.mutateAsync({
      projectId,
      data: {
        statusCode,
        deliverableCode: formData.deliverableCode,
        submissionStatusCode: formData.submissionStatusCode,
        eventId: formData.eventId !== 'none' ? formData.eventId : undefined,
        memo: formData.memo || undefined,
      },
    });
    setShowAddDialog(false);
    setFormData(INITIAL_FORM);
    } catch { /* Keep the draft and show the mutation error beside the form. */ } finally { creating.current = false; }
  };

  const handleStatusChange = (item: DeliverableItem, newStatus: string) => {
    updateSubmission.mutate({
      projectId,
      statusCode: item.statusCode,
      deliverableCode: item.deliverableCode,
      data: { submissionStatusCode: newStatus },
    });
  };

  const handleDelete = (item: DeliverableItem) => deletion.requestDelete({
    title: '산출물 삭제', target: item.deliverable?.deliverableName ?? item.deliverableName ?? item.deliverableCode,
    resource: projectRecordResource([...deliverableKeys.all(projectId), statusCode], (row: DeliverableItem) => row.deliverableCode === item.deliverableCode && row.statusCode === item.statusCode && JSON.stringify(row) === JSON.stringify(item)),
    remove: () => deleteDeliverable.mutateAsync({ projectId, statusCode: item.statusCode, deliverableCode: item.deliverableCode }),
  });

  const handleEventChange = (item: DeliverableItem, eventId: string) => {
    upsertDeliverable.mutate({
      projectId,
      data: {
        statusCode: item.statusCode,
        deliverableCode: item.deliverableCode,
        submissionStatusCode: item.submissionStatusCode,
        eventId: eventId !== 'none' ? eventId : '',
        memo: item.memo ?? undefined,
      },
    });
  };

  const handleSaveApprovalRoute = async (item: DeliverableItem, approverUserIds: string[], onFailure?: CloseoutApprovalFailureHandler) => {
    try {
      await replaceApprovalRoute.mutateAsync({
        projectId,
        statusCode: item.statusCode,
        deliverableCode: item.deliverableCode,
        data: {
          steps: approverUserIds.map((approverUserId, index) => ({
            sequenceNo: index + 1,
            approverUserId,
          })),
        },
      });
      toast.success('산출물 승인선을 저장했습니다.');
      return true;
    } catch (error) {
      const failure = { title: '산출물 승인선을 저장하지 못했습니다.', description: getErrorMessage(error, '잠시 후 다시 시도해주세요.'), error };
      if (!onFailure?.(failure)) toast.error(failure.title, { description: failure.description });
      return false;
    }
  };

  const handleDecideApprovalStep = async (
    item: DeliverableItem,
    approvalStepId: string,
    approvalStatusCode: 'approved' | 'rejected' | 'skipped',
    memo?: string,
    onFailure?: CloseoutApprovalFailureHandler,
  ) => {
    try {
      await decideApprovalStep.mutateAsync({
        projectId,
        statusCode: item.statusCode,
        deliverableCode: item.deliverableCode,
        approvalStepId,
        data: { approvalStatusCode, memo },
      });
      toast.success(approvalStatusCode === 'approved' ? '산출물을 승인했습니다.' : '산출물을 반려했습니다.');
      return true;
    } catch (error) {
      const failure = { title: '산출물 승인 상태를 변경하지 못했습니다.', description: getErrorMessage(error, '지정 승인자만 처리할 수 있습니다.'), error };
      if (!onFailure?.(failure)) toast.error(failure.title, { description: failure.description });
      return false;
    }
  };


  const approvalEditor = useCloseoutApprovalEditor(deliverables.map(d => ({
    recordKey: `${projectId}:${d.statusCode}:${d.deliverableCode}`,
    title: '산출물 승인선', targetLabel: d.deliverable?.deliverableName ?? d.deliverableName ?? d.deliverableCode, steps: d.approvalSteps ?? [], members,
    disabled: !canManageDeliverables || projectDeliverablesQuery.isError || projectMembersQuery.isError,
    decisionDisabled: projectAccessQuery.isError || projectDeliverablesQuery.isError || projectMembersQuery.isError || !accessResponse?.data?.features.canViewProject,
    isSaving: replaceApprovalRoute.isPending, isDeciding: decideApprovalStep.isPending,
    onSave: (approverUserIds, onFailure) => handleSaveApprovalRoute(d, approverUserIds, onFailure),
    onDecide: (stepId, status, memo, onFailure) => handleDecideApprovalStep(d, stepId, status, memo, onFailure),
  })));

  return (
    <><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectAccessQuery, projectMembersQuery, projectDeliverablesQuery, projectEventsQuery, deliverableTemplateGroupsQuery]}>
    <>
      {upsertDeliverable.isError && !showAddDialog && <SsooErrorNotice error={upsertDeliverable.error} />}
      {updateSubmission.isError && <SsooErrorNotice error={updateSubmission.error} />}
      {deletion.notice}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            <FileOutput className="h-4 w-4" />
            산출물 ({deliverables.length})
          </h3>
          <p className="mt-1 text-xs text-muted-foreground">
            연결 이벤트를 선택하면 해당 이벤트의 진행 요약이 함께 표시됩니다.
          </p>
        </div>
        {canManageDeliverables && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
            <Button size="sm" className="col-span-2 w-full sm:w-auto" onClick={() => { upsertDeliverable.reset(); setShowAddDialog(true); }}>
              <Plus className="h-4 w-4" />
              산출물 추가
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

      {canManageDeliverables && <Button variant="outline" size="sm" onClick={handleOpenTemplateDraft} disabled={deliverables.length === 0}>현재 목록으로 템플릿 작성 열기</Button>}

      <SsooWorkspaceSection layout="scroll">{deliverables.length === 0 ? (
        <div className="text-sm text-muted-foreground py-8 text-center">
          아직 등록된 산출물이 없습니다.
        </div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {deliverables.map((d: DeliverableItem) => {
              const linkedEvent = d.eventId ? eventLookup.get(String(d.eventId)) : undefined;

              return (
                <div data-pms-item={d.deliverableCode} tabIndex={-1} key={`${d.statusCode}-${d.deliverableCode}`} className="space-y-3 rounded-md border bg-card p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-mono text-caption-2xs text-muted-foreground">{d.deliverableCode}</p>
                      <p className="mt-1 break-words text-sm font-semibold text-foreground">
                        {d.deliverable?.deliverableName ?? d.deliverableName ?? '-'}
                      </p>
                      {canManageDeliverables && <DeliverableRecordEditor projectId={projectId} item={d} />}
                    </div>
                    {canManageDeliverables ? (
                      <Button
                        variant="ghost"
                        size="gridAction"
                        className="shrink-0 text-muted-foreground hover:text-destructive"
                        disabled={deleteDeliverable.isPending || deletion.busy}
                        onClick={() => handleDelete(d)}
                      >
                        <Trash2 className="h-4 w-4" /> 삭제
                      </Button>
                    ) : null}
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <DeliverableMetaField label="제출상태" className="col-span-2">
                      <DeliverableStatusSelect
                        value={d.submissionStatusCode}
                        onChange={(value) => handleStatusChange(d, value)}
                        disabled={!canManageDeliverables}
                      />
                    </DeliverableMetaField>
                    <DeliverableMetaField label="제출일">
                      {formatPmsDate(d.submittedAt)}
                    </DeliverableMetaField>
                    <DeliverableMetaField label="파일명">
                      <span className="block truncate">{d.originalFileName ?? '-'}</span>
                    </DeliverableMetaField>
                    <DeliverableMetaField label="연결 이벤트" className="col-span-2">
                      <DeliverableEventSelect
                        value={d.eventId ? String(d.eventId) : 'none'}
                        onChange={(value) => handleEventChange(d, value)}
                        disabled={!canManageDeliverables || upsertDeliverable.isPending}
                        events={events}
                      />
                      <EventRollupSummary rollup={linkedEvent?.rollup} className="mt-2" />
                    </DeliverableMetaField>
                    {d.memo ? (
                      <DeliverableMetaField label="메모" className="col-span-2">
                        <span className="text-xs text-muted-foreground">{d.memo}</span>
                      </DeliverableMetaField>
                    ) : null}
                  </div>
                  <CloseoutApprovalRoutePanel recordKey={`${projectId}:${d.statusCode}:${d.deliverableCode}`} onEdit={approvalEditor.open} grid
                    title="산출물 승인선"
                    steps={d.approvalSteps ?? []}
                    members={members}
                    disabled={!canManageDeliverables}
                    isSaving={replaceApprovalRoute.isPending}
                    isDeciding={decideApprovalStep.isPending}
                    decisionDisabled={projectAccessQuery.isError || !accessResponse?.data?.features.canViewProject}
                    onSave={(approverUserIds) => handleSaveApprovalRoute(d, approverUserIds)}
                    targetLabel={d.deliverable?.deliverableName ?? d.deliverableName ?? d.deliverableCode}
                    onDecide={(approvalStepId, approvalStatusCode, memo) =>
                      handleDecideApprovalStep(d, approvalStepId, approvalStatusCode, memo)
                    }
                  />
                </div>
              );
            })}
          </div>
          <div className="hidden overflow-hidden rounded-lg border md:block">
            <Table density="comfortable">
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="text-left font-medium">코드</TableHead>
                  <TableHead className="text-left font-medium">산출물명</TableHead>
                  <TableHead className="text-left font-medium">연결 이벤트 / 요약</TableHead>
                  <TableHead className="text-center font-medium">제출상태</TableHead>
                  <TableHead className="text-left font-medium">제출일</TableHead>
                  <TableHead className="text-left font-medium">파일명</TableHead>
                  <TableHead className="text-left font-medium">메모</TableHead>
                  <TableHead className="min-w-28 text-left font-medium">작업</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y">
                {deliverables.map((d: DeliverableItem) => {
                  const linkedEvent = d.eventId ? eventLookup.get(String(d.eventId)) : undefined;

                  return (
                    <Fragment key={`${d.statusCode}-${d.deliverableCode}`}>
                      <TableRow data-pms-item={d.deliverableCode} tabIndex={-1} className="hover:bg-muted/30">
                        <TableCell className="font-mono text-xs">{d.deliverableCode}</TableCell>
                        <TableCell>{d.deliverable?.deliverableName ?? d.deliverableName ?? '-'}{canManageDeliverables && <div className="mt-2"><DeliverableRecordEditor projectId={projectId} item={d} /></div>}</TableCell>
                        <TableCell layout="control">
                          <DeliverableEventSelect
                            value={d.eventId ? String(d.eventId) : 'none'}
                            onChange={(value) => handleEventChange(d, value)}
                            disabled={!canManageDeliverables || upsertDeliverable.isPending}
                            events={events}
                            className="w-36"
                          />
                          <EventRollupSummary rollup={linkedEvent?.rollup} className="mt-1" />
                        </TableCell>
                        <TableCell layout="control" className="text-center">
                          <DeliverableStatusSelect
                            value={d.submissionStatusCode}
                            onChange={(value) => handleStatusChange(d, value)}
                            disabled={!canManageDeliverables}
                            className="mx-auto w-24"
                          />
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {formatPmsDate(d.submittedAt)}
                        </TableCell>
                        <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">
                          {d.originalFileName ?? '-'}
                        </TableCell>
                        <TableCell className="max-w-[160px] truncate text-xs text-muted-foreground">
                          {d.memo ?? '-'}
                        </TableCell>
                        <TableCell>
                          {canManageDeliverables ? (
                            <Button
                              variant="ghost"
                              size="gridAction"
                              className="text-muted-foreground hover:text-destructive"
                              disabled={deleteDeliverable.isPending || deletion.busy}
                              onClick={() => handleDelete(d)}
                            >
                              <Trash2 className="h-4 w-4" /> 삭제
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">-</span>
                          )}
                        </TableCell>
                      </TableRow>
                      <TableRow data-pms-item={d.deliverableCode} tabIndex={-1}>
                        <TableCell colSpan={8}>
                          <CloseoutApprovalRoutePanel recordKey={`${projectId}:${d.statusCode}:${d.deliverableCode}`} onEdit={approvalEditor.open} grid
                            title="산출물 승인선"
                            steps={d.approvalSteps ?? []}
                            members={members}
                            disabled={!canManageDeliverables}
                            isSaving={replaceApprovalRoute.isPending}
                            isDeciding={decideApprovalStep.isPending}
                    decisionDisabled={projectAccessQuery.isError || !accessResponse?.data?.features.canViewProject}
                            onSave={(approverUserIds) => handleSaveApprovalRoute(d, approverUserIds)}
                            targetLabel={d.deliverable?.deliverableName ?? d.deliverableName ?? d.deliverableCode}
                    onDecide={(approvalStepId, approvalStatusCode, memo) =>
                              handleDecideApprovalStep(d, approvalStepId, approvalStatusCode, memo)
                            }
                          />
                        </TableCell>
                      </TableRow>
                    </Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </>
      )}</SsooWorkspaceSection>

      <Dialog open={showAddDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
          <SsooWorkspaceDialogContent size="detail">
            <SsooWorkspaceDialogHeader>
              <DialogTitle>산출물 추가</DialogTitle>
              <DialogDescription>프로젝트에 새 산출물을 등록합니다.</DialogDescription>
            </SsooWorkspaceDialogHeader>
            <SsooWorkspaceDialogBody>
              <fieldset disabled={upsertDeliverable.isPending} className="min-w-0 py-2">
                <SsooFormGrid>
                  <PmsEntityPicker label="산출물" loading={deliverableTemplateGroupsQuery.isFetching} error={deliverableTemplateGroupsQuery.error} onRetry={() => { void deliverableTemplateGroupsQuery.refetch(); }} clearable={false} scopeKey={`project:${projectId}:${statusCode}:deliverable`} value={formData.deliverableCode}
                    options={availableDeliverables.map(item => ({ value: item.deliverableCode, label: item.deliverableName, caption: item.deliverableCode }))} disabled={upsertDeliverable.isPending}
                    onChange={deliverableCode => setFormData({ ...formData, deliverableCode })} />
                  <SsooField label="산출물 코드 (직접 입력)" required><Input
                    placeholder="예: DLV-001"
                    value={formData.deliverableCode}
                    onChange={(e) => setFormData({ ...formData, deliverableCode: e.target.value })}
                  /></SsooField>
                  <SsooField label="제출 상태">{controlProps => (<Select
                    value={formData.submissionStatusCode}
                    onValueChange={(value) => setFormData({ ...formData, submissionStatusCode: value })}
                  >
                    <SelectTrigger {...controlProps}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {VISIBLE_SUBMISSION_STATUS_CODES.map((code) => (
                        <SelectItem key={code} value={code}>
                          {SUBMISSION_STATUS_LABELS[code]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>)}</SsooField>
                  <PmsEntityPicker label="연결 이벤트" loading={projectEventsQuery.isFetching} error={projectEventsQuery.error} onRetry={() => { void projectEventsQuery.refetch(); }} scopeKey={`project:${projectId}:DeliverablesTab.tsx:event`} value={formData.eventId} clearValue="none"
                    options={events.map(row => ({ value: String(row.eventId), label: row.eventName }))} disabled={upsertDeliverable.isPending}
                    onChange={value => setFormData({ ...formData, eventId: value })} />
                  <SsooField span="full" label="메모 (선택)"><Textarea
                    placeholder="산출물에 대한 메모"
                    rows={3}
                    value={formData.memo}
                    onChange={(e) => setFormData({ ...formData, memo: e.target.value })}
                  /></SsooField>
                </SsooFormGrid>
              </fieldset>
            </SsooWorkspaceDialogBody>
            <SsooWorkspaceDialogFooter feedback={<>
              {upsertDeliverable.isError && <SsooErrorNotice error={upsertDeliverable.error} />}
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
                disabled={!formData.deliverableCode.trim() || upsertDeliverable.isPending || !canManageDeliverables}
              >
                {upsertDeliverable.isPending ? '등록 중...' : '등록'}
              </Button>
            </SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogContent>
      </Dialog>

      <Dialog open={showTemplateDialog} onOpenChange={open => { if (!applyTemplate.isPending) setShowTemplateDialog(open); }}>
          <SsooWorkspaceDialogContent size="detail">
            <SsooWorkspaceDialogHeader>
              <DialogTitle>산출물 템플릿</DialogTitle>
              <DialogDescription>현재 단계에 적용할 템플릿을 선택합니다. 현재 목록으로 새 템플릿을 작성할 수도 있습니다.</DialogDescription>
            </SsooWorkspaceDialogHeader>
            <SsooWorkspaceDialogBody>
              <div className="space-y-5 py-2">
                <div className="space-y-3 rounded-md border p-3">
                  <PmsEntityPicker label="적용 템플릿" loading={deliverableTemplateGroupsQuery.isFetching} error={deliverableTemplateGroupsQuery.error} onRetry={() => { void deliverableTemplateGroupsQuery.refetch(); }} scopeKey={`project:${projectId}:${statusCode}:DeliverablesTab.tsx:template`} value={selectedTemplateCode} clearable={false}
                    options={[{ value: TEMPLATE_DIALOG_DEFAULT, label: '상태 기본 템플릿' }, ...templateGroups.map(group => ({ value: group.groupCode, label: group.groupName, caption: `${group.items.length}개` }))]}
                    disabled={applyTemplate.isPending} onChange={setSelectedTemplateCode} />
                  <div className="flex items-center gap-2 rounded-md bg-muted/40 px-3 py-2">
                    <Checkbox
                      id={templateReplaceId}
                      checked={templateApplyMode === 'replace'}
                      onCheckedChange={(checked) => setTemplateApplyMode(checked === true ? 'replace' : 'append')}
                    />
                    <label htmlFor={templateReplaceId} className="text-sm font-medium">
                      기존 산출물 교체
                    </label>
                  </div>

                </div>


              </div>
            </SsooWorkspaceDialogBody>

            <SsooWorkspaceDialogFooter feedback={templateFailure && templateFailure.owner === templateFeedbackOwner.current ? <SsooErrorNotice error={templateFailure.error} message={<span>산출물 템플릿을 적용하지 못했습니다.</span>}><p>{templateFailure.description}</p></SsooErrorNotice> : null} leading={<Button variant="outline" onClick={handleOpenTemplateDraft} disabled={deliverables.length === 0}>현재 목록으로 템플릿 작성 열기</Button>}>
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
