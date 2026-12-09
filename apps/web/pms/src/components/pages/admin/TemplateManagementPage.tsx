'use client';
import { useAuthStore } from '@/stores/auth.store';
import {
  SsooFormGrid, SsooFormRegion,
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooField,
  SsooWorkspaceSection,
  SsooWorkspaceResults,
  SsooViewTabs,
  SsooErrorNotice,
  SsooWorkspaceDialogContent,
  SsooWorkspacePage,
  SsooGridLink,
  SsooGridText,
  SsooSearchInput,
} from '@ssoo/web-shell';
import { useTabValue } from '@/hooks/useTabValue';

import { useCurrentTab } from '@/hooks/useCurrentTab';
import { ProjectTemplateDraftPage } from './ProjectTemplateDraftPage';


import { DataGrid } from '@/components/common/datagrid';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState, LoadingState } from '@/components/common/StateDisplay';
import {
  useDeactivatePmsCloseConditionTemplateGroup,
  useDeactivatePmsDeliverableTemplateGroup,
  usePmsCloseConditionTemplateGroupHistory,
  usePmsCloseConditionTemplateGroups,
  usePmsDeliverableTemplateGroupHistory,
  usePmsDeliverableTemplateGroups,
  useRestorePmsCloseConditionTemplateGroup,
  useRestorePmsDeliverableTemplateGroup,
  useSavePmsCloseConditionTemplateGroup,
  useSavePmsDeliverableTemplateGroup,
  useUpdatePmsCloseConditionTemplateGroupApproval,
  useUpdatePmsDeliverableTemplateGroupApproval,
} from '@/hooks/queries/usePmsTemplates';
import type {
  CloseConditionTemplateGroup,
  DeliverableTemplateGroup,
  TemplateGroupApprovalStatusCode,
  TemplateGroupHistory,
  UpsertCloseConditionTemplateGroupRequest,
  UpsertDeliverableTemplateGroupRequest,
} from '@/lib/api/endpoints/templates';
import { formatPmsShortDateTime } from '@/lib/pms-format';
import { toast } from '@/lib/toast';
import { NativeSelect, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

type TemplateMode = 'deliverables' | 'close-conditions';
type TemplateGroup = DeliverableTemplateGroup | CloseConditionTemplateGroup;
type DeliverableTemplateItemInput = UpsertDeliverableTemplateGroupRequest['items'][number];
type CloseConditionTemplateItemInput = UpsertCloseConditionTemplateGroupRequest['items'][number];

interface TemplateFormState {
  groupCode: string;
  groupName: string;
  description: string;
  sortOrder: string;
  itemText: string;
}

type ConfirmAction =
  | { kind: 'archive'; title: string; description: string }
  | { kind: 'restore'; title: string; description: string; historySeq: string };

const EMPTY_FORM: TemplateFormState = {
  groupCode: '',
  groupName: '',
  description: '',
  sortOrder: '0',
  itemText: '',
};

const STATUS_LABELS: Record<TemplateGroupApprovalStatusCode, string> = {
  draft: '초안',
  approved: '승인',
  archived: '보관',
};

const MODE_LABELS: Record<TemplateMode, string> = {
  deliverables: '산출물',
  'close-conditions': '종료조건',
};

function isDeliverableGroup(group: TemplateGroup): group is DeliverableTemplateGroup {
  return group.items.some((item) => 'deliverableCode' in item);
}

function buildFormFromGroup(group: TemplateGroup, mode: TemplateMode): TemplateFormState {
  const itemText = mode === 'deliverables'
    ? (group as DeliverableTemplateGroup).items
        .filter((item) => item.isActive)
        .map((item) => [
          item.deliverableCode,
          item.deliverableName,
          item.description ?? '',
          item.memo ?? '',
          String(item.sortOrder),
        ].join(' | '))
        .join('\n')
    : (group as CloseConditionTemplateGroup).items
        .filter((item) => item.isActive)
        .map((item) => [
          item.conditionCode,
          item.requiresDeliverable ? 'true' : 'false',
          item.memo ?? '',
          String(item.sortOrder),
        ].join(' | '))
        .join('\n');

  return {
    groupCode: group.groupCode,
    groupName: group.groupName,
    description: group.description ?? '',
    sortOrder: String(group.sortOrder ?? 0),
    itemText,
  };
}

function parseDeliverableItems(itemText: string): UpsertDeliverableTemplateGroupRequest['items'] {
  const items: DeliverableTemplateItemInput[] = [];

  itemText.split('\n').forEach((line, index) => {
    const [code = '', name = '', description = '', memo = '', order = ''] = line.split('|').map((part) => part.trim());
    if (line.split('|').length > 5) throw new Error(`${index + 1}번째 산출물 항목: 구분자 |는 입력값에 사용할 수 없습니다.`);
    if (order && (!Number.isInteger(Number(order)) || Number(order) < 0)) throw new Error(`${index + 1}번째 항목 순서는 0 이상의 정수로 입력해 주세요.`);
    if (!code && (name || description || memo)) throw new Error(`${index + 1}번째 산출물 코드를 입력해 주세요.`);
    if (code && items.some(item => item.deliverableCode === code)) throw new Error(`${code}: 산출물 코드가 중복되었습니다.`);
    if (!code) return;

    items.push({
      deliverableCode: code,
      deliverableName: name || code,
      description: description || null,
      sortOrder: order ? Number(order) : index + 1,
      memo: memo || null,
    });
  });

  return items;
}

function parseCloseConditionItems(itemText: string): UpsertCloseConditionTemplateGroupRequest['items'] {
  const items: CloseConditionTemplateItemInput[] = [];

  itemText.split('\n').forEach((line, index) => {
    const [code = '', requiresDeliverableValue = 'true', memo = '', order = ''] = line.split('|').map((part) => part.trim());
    if (line.split('|').length > 4) throw new Error(`${index + 1}번째 종료조건: 구분자 |는 입력값에 사용할 수 없습니다.`);
    if (order && (!Number.isInteger(Number(order)) || Number(order) < 0)) throw new Error(`${index + 1}번째 항목 순서는 0 이상의 정수로 입력해 주세요.`);
    if (!code && memo) throw new Error(`${index + 1}번째 종료조건 코드를 입력해 주세요.`);
    if (code && items.some(item => item.conditionCode === code)) throw new Error(`${code}: 종료조건 코드가 중복되었습니다.`);
    if (!code) return;

    items.push({
      conditionCode: code,
      requiresDeliverable: !['false', 'n', 'no', '0', '아니오'].includes(requiresDeliverableValue.toLowerCase()),
      sortOrder: order ? Number(order) : index + 1,
      memo: memo || null,
    });
  });

  return items;
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return '요청 처리 중 오류가 발생했습니다.';
}

function getGroupItemCount(group: TemplateGroup): number {
  return group.items.filter((item) => item.isActive).length;
}

function getStatusTone(status: TemplateGroupApprovalStatusCode) {
  if (status === 'approved') return 'success';
  if (status === 'archived') return 'muted';
  return 'warning';
}

export function TemplateManagementPage() {
  const tab = useCurrentTab();
  return tab?.params?.templateDraft ? <ProjectTemplateDraftPage key={tab.id} /> : <TemplateCatalogPage />;
}

function TemplateCatalogPage() {
  const [mobileDetail, setMobileDetail] = useTabValue('templateMobileDetail', false);
  const [detailView, setDetailView] = useTabValue<'edit' | 'history'>('templateDetailView', 'edit');
  const [mode, setMode] = useTabValue<TemplateMode>('templateMode', 'deliverables');
  const [groupScope, setGroupScope] = useTabValue<'current' | 'all'>('templateScope', 'current');
  const [groupSearch, setGroupSearch] = useTabValue('templateSearch', '');
  const [selectedCode, setSelectedCode] = useTabValue<string | null>('templateSelectedCode', null);
  const [isCreating, setIsCreating] = useTabValue('templateCreating', false);
  const [form, setForm] = useTabValue<TemplateFormState>('templateForm', EMPTY_FORM);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedSnapshot, setSavedSnapshot] = useTabValue<TemplateFormState>('templateSavedForm', EMPTY_FORM);
  const savedForm = useRef(savedSnapshot);
  const rememberForm = useCallback((value: TemplateFormState) => {
    savedForm.current = value;
    setSavedSnapshot(value);
  }, [setSavedSnapshot]);
  const hasDraft = JSON.stringify(form) !== JSON.stringify(savedForm.current);
  const inFlight = useRef(false);
  const acceptedVersion = useRef<{ mode: TemplateMode; code: string; version: number } | null>(null);
  const currentUserId = useAuthStore(state => state.user?.userId ?? null);
  const [confirmAction, setConfirmActionState] = useState<ConfirmAction | null>(null);
  const confirmActionRef = useRef<ConfirmAction | null>(null);
  const [confirmFailure, setConfirmFailure] = useState<{ action: ConfirmAction; scope: { mode: TemplateMode; groupCode: string | undefined; userId: string | null }; error: unknown; description: string } | null>(null);
  const setConfirmAction = useCallback((action: ConfirmAction | null) => {
    confirmActionRef.current = action;
    setConfirmFailure(null);
    setConfirmActionState(action);
  }, []);
  const confirmMounted = useRef(true);
  useEffect(() => {
    confirmMounted.current = true;
    return () => { confirmMounted.current = false; };
  }, []);

  const deliverableGroupsQuery = usePmsDeliverableTemplateGroups();
  const closeConditionGroupsQuery = usePmsCloseConditionTemplateGroups();
  const saveDeliverableGroup = useSavePmsDeliverableTemplateGroup();
  const saveCloseConditionGroup = useSavePmsCloseConditionTemplateGroup();
  const updateDeliverableApproval = useUpdatePmsDeliverableTemplateGroupApproval();
  const updateCloseConditionApproval = useUpdatePmsCloseConditionTemplateGroupApproval();
  const deactivateDeliverableGroup = useDeactivatePmsDeliverableTemplateGroup();
  const deactivateCloseConditionGroup = useDeactivatePmsCloseConditionTemplateGroup();
  const restoreDeliverableGroup = useRestorePmsDeliverableTemplateGroup();
  const restoreCloseConditionGroup = useRestorePmsCloseConditionTemplateGroup();

  const groups = useMemo<TemplateGroup[]>(() => {
    if (mode === 'deliverables') {
      return deliverableGroupsQuery.data?.data ?? [];
    }
    return closeConditionGroupsQuery.data?.data ?? [];
  }, [closeConditionGroupsQuery.data?.data, deliverableGroupsQuery.data?.data, mode]);

  const visibleGroups = useMemo(() => groups.filter(group => (
    (groupScope === 'all' || (group.isActive && group.approvalStatusCode !== 'archived'))
    && `${group.groupName} ${group.groupCode}`.toLowerCase().includes(groupSearch.trim().toLowerCase())
  )), [groups, groupScope, groupSearch]);

  const selectedGroup = useMemo(
    () => groups.find((group) => group.groupCode === selectedCode) ?? null,
    [groups, selectedCode],
  );

  const deliverableHistoryQuery = usePmsDeliverableTemplateGroupHistory(
    selectedCode ?? undefined,
    mode === 'deliverables' && Boolean(selectedCode),
  );
  const closeConditionHistoryQuery = usePmsCloseConditionTemplateGroupHistory(
    selectedCode ?? undefined,
    mode === 'close-conditions' && Boolean(selectedCode),
  );
  const historyQuery = mode === 'deliverables' ? deliverableHistoryQuery : closeConditionHistoryQuery;

  const isLoading = mode === 'deliverables' ? deliverableGroupsQuery.isLoading : closeConditionGroupsQuery.isLoading;
  const isError = mode === 'deliverables' ? deliverableGroupsQuery.isError : closeConditionGroupsQuery.isError;
  const refetch = mode === 'deliverables' ? deliverableGroupsQuery.refetch : closeConditionGroupsQuery.refetch;
  const isMutating = saveDeliverableGroup.isPending
    || saveCloseConditionGroup.isPending
    || updateDeliverableApproval.isPending
    || updateCloseConditionApproval.isPending
    || deactivateDeliverableGroup.isPending
    || deactivateCloseConditionGroup.isPending
    || restoreDeliverableGroup.isPending
    || restoreCloseConditionGroup.isPending;

  useSsooUnsavedChanges(hasDraft, isMutating);
  const editorExit = useSsooEditorExit({ scopeKey: `template:${mode}:${isCreating ? 'new' : selectedCode ?? 'none'}`, dirty: hasDraft, busy: isMutating });
  const navigate = (action: () => void) => {
    if (inFlight.current) return;
    void editorExit.requestExit(() => { setSaveError(null); action(); }, {
      title: '저장하지 않은 변경', description: '이동하면 현재 그룹의 입력이 사라집니다.',
      confirmLabel: '변경 버리고 이동', cancelLabel: '계속 편집', destructive: true,
    });
  };

  useEffect(() => {
    if (isCreating || hasDraft || isMutating) return;
    if (selectedGroup) {
      const accepted = acceptedVersion.current;
      if (accepted?.mode === mode && accepted.code === selectedGroup.groupCode && selectedGroup.versionNo < accepted.version) return;
      rememberForm(buildFormFromGroup(selectedGroup, mode));
      setForm(savedForm.current);
      return;
    }

    if (!selectedCode && visibleGroups.length > 0) {
      setSelectedCode(visibleGroups[0].groupCode);
      return;
    }

    // A just-saved group may not be in the refetched list yet. Keep its
    // selection so approval/archive cannot fall back to another group.
  }, [visibleGroups, mode, selectedCode, selectedGroup, isCreating, hasDraft, isMutating, rememberForm, setForm, setSelectedCode]);

  const handleModeChange = (nextMode: TemplateMode) => navigate(() => {
    rememberForm(EMPTY_FORM);
    setMobileDetail(false);
    setDetailView('edit');
    setIsCreating(false);
    setMode(nextMode);
    setSelectedCode(null);
    setForm(EMPTY_FORM);
  });

  const handleNew = () => navigate(() => {
    rememberForm(EMPTY_FORM);
    setMobileDetail(true);
    setDetailView('edit');
    setIsCreating(true);
    setSelectedCode(null);
    setForm(EMPTY_FORM);
  });

  const handleSelect = (group: TemplateGroup) => {
    if (selectedCode === group.groupCode) { setMobileDetail(true); setDetailView('edit'); return; }
    navigate(() => {
    rememberForm(buildFormFromGroup(group, mode));
    setMobileDetail(true);
    setIsCreating(false);
    setSelectedCode(group.groupCode);
    setDetailView('edit');
    setForm(savedForm.current);
    });
  };

  const handleSave = async () => {
    if (inFlight.current || isMutating || isError) return;
    if (!isCreating && !selectedGroup) { setSaveError('선택한 템플릿을 찾을 수 없습니다. 입력을 유지한 채 목록을 다시 조회해 주세요.'); return; }
    setSaveError(null);
    const groupCode = form.groupCode.trim();
    const groupName = form.groupName.trim();
    if (!groupCode || !groupName) {
      setSaveError('그룹 코드와 그룹명을 입력해 주세요.');
      toast.warning('그룹 코드와 그룹명은 필수입니다.');
      return;
    }

    inFlight.current = true;
    try {
      if (mode === 'deliverables') {
        const items = parseDeliverableItems(form.itemText);
        if (items.length === 0) {
          setSaveError('산출물 항목을 1건 이상 추가해 주세요.');
          toast.warning('산출물 항목은 1건 이상 필요합니다.');
          return;
        }
        const response = await saveDeliverableGroup.mutateAsync({
          groupCode,
          groupName,
          description: form.description.trim() || null,
          sortOrder: Number(form.sortOrder) || 0,
          items,
        });
        if (!response.success || !response.data) throw new Error(response.message);
        acceptedVersion.current = { mode, code: response.data.groupCode, version: response.data.versionNo };
        rememberForm(buildFormFromGroup(response.data, mode));
        setForm(savedForm.current);
        setSelectedCode(response.data.groupCode);
        setDetailView('edit');
        setIsCreating(false);
        return;
      }

      const items = parseCloseConditionItems(form.itemText);
      if (items.length === 0) {
        setSaveError('종료조건 항목을 1건 이상 추가해 주세요.');
        toast.warning('종료조건 항목은 1건 이상 필요합니다.');
        return;
      }
      const response = await saveCloseConditionGroup.mutateAsync({
        groupCode,
        groupName,
        description: form.description.trim() || null,
        sortOrder: Number(form.sortOrder) || 0,
        items,
      });
      if (!response.success || !response.data) throw new Error(response.message);
      acceptedVersion.current = { mode, code: response.data.groupCode, version: response.data.versionNo };
        rememberForm(buildFormFromGroup(response.data, mode));
      setForm(savedForm.current);
      setSelectedCode(response.data.groupCode);
      setIsCreating(false);
    } catch (error) {
      setSaveError(getErrorMessage(error));
      toast.error('템플릿을 저장하지 못했습니다.', {
        description: getErrorMessage(error),
      });
    } finally { inFlight.current = false; }
  };

  const handleApproval = async (approvalStatusCode: TemplateGroupApprovalStatusCode) => {
    if (!selectedGroup || inFlight.current || isMutating || isError) return;

    return editorExit.requestExit(async () => {
    if (inFlight.current || isError) return false;
    setForm(savedForm.current);
    inFlight.current = true;
    try {
      const payload = { groupCode: selectedGroup.groupCode, approvalStatusCode };
      const response = mode === 'deliverables'
        ? await updateDeliverableApproval.mutateAsync(payload)
        : await updateCloseConditionApproval.mutateAsync(payload);
      if (!response.success) throw new Error(response.message);
    } catch (error) {
      toast.error('승인 상태를 변경하지 못했습니다.', {
        description: getErrorMessage(error),
      });
    } finally { inFlight.current = false; }
    });
  };

  const confirmScope = useRef({ mode, groupCode: selectedGroup?.groupCode, userId: currentUserId });
  if (confirmScope.current.mode !== mode || confirmScope.current.groupCode !== selectedGroup?.groupCode || confirmScope.current.userId !== currentUserId) {
    confirmScope.current = { mode, groupCode: selectedGroup?.groupCode, userId: currentUserId };
  }
  const handleArchive = () => {
    if (!selectedGroup || inFlight.current || isMutating || isError) return;
    navigate(() => { setForm(savedForm.current); setConfirmAction({
      kind: 'archive',
      title: `${selectedGroup.groupName} 보관`,
      description: `${MODE_LABELS[mode]} 템플릿을 보관 상태로 전환합니다.`,
    }); });
  };

  const handleRestore = (history: TemplateGroupHistory) => {
    if (!selectedGroup || inFlight.current || isMutating || isError) return;
    navigate(() => { setForm(savedForm.current); setConfirmAction({
      kind: 'restore',
      title: `${selectedGroup.groupName} 복구`,
      description: `${formatPmsShortDateTime(history.eventAt)} 이력으로 복구합니다.`,
      historySeq: history.historySeq,
    }); });
  };

  const executeConfirmedAction = async () => {
    if (!selectedGroup || !confirmAction || inFlight.current || isMutating || isError) return;

    const feedbackOwner = { action: confirmAction, scope: confirmScope.current };
    setConfirmFailure(null);
    inFlight.current = true;
    try {
      if (confirmAction.kind === 'archive') {
        const response = mode === 'deliverables'
          ? await deactivateDeliverableGroup.mutateAsync(selectedGroup.groupCode)
          : await deactivateCloseConditionGroup.mutateAsync(selectedGroup.groupCode);
        if (!response.success) throw new Error(response.message);
      } else {
        const payload = { groupCode: selectedGroup.groupCode, historySeq: confirmAction.historySeq };
        const response = mode === 'deliverables'
          ? await restoreDeliverableGroup.mutateAsync(payload)
          : await restoreCloseConditionGroup.mutateAsync(payload);
        if (!response.success || !response.data) throw new Error(response.message);
        acceptedVersion.current = { mode, code: response.data.groupCode, version: response.data.versionNo };
        rememberForm(buildFormFromGroup(response.data, mode));
        setForm(savedForm.current);
        setSelectedCode(response.data.groupCode);
        setDetailView('edit');
      }
      setConfirmAction(null);
    } catch (error) {
      const description = getErrorMessage(error);
      if (confirmMounted.current && confirmActionRef.current === feedbackOwner.action && confirmScope.current === feedbackOwner.scope) {
        setConfirmFailure({ ...feedbackOwner, error, description });
      } else {
        toast.error('템플릿 작업을 완료하지 못했습니다.', { description });
      }
    } finally { inFlight.current = false; }
  };

  if (isLoading) {
    return <LoadingState message="템플릿을 불러오는 중..." fullHeight />;
  }

  if (isError && !hasDraft && !isCreating && !isMutating) {
    return <ErrorState defaultMessage="템플릿을 불러오지 못했습니다." onRetry={() => void refetch()} />;
  }

  return (
    <SsooWorkspacePage title="템플릿 관리" scrollBody headerActions={{ viewerRightSlot:
        <div className="flex flex-wrap items-center gap-2">
          <SsooViewTabs ariaLabel="템플릿 종류" activeItemId={mode}
            items={(['deliverables', 'close-conditions'] as const).map(id => ({ id, label: MODE_LABELS[id] }))}
            onItemSelect={item => handleModeChange(item.id as TemplateMode)} />
          <Button type="button" variant="outline" onClick={() => void refetch()}>
            <RefreshCw className="icon-body" />
            새로고침
          </Button>
          {!mobileDetail && hasDraft && <Button type="button" variant="outline" className="xl:hidden" onClick={() => setMobileDetail(true)}>편집 계속하기</Button>}
          <Button type="button" onClick={handleNew}>
            <Plus className="icon-body" />
            새 템플릿
          </Button>
        </div>
      }}>

      {isError && <SsooErrorNotice error="템플릿을 불러오지 못했습니다." actions={[{ label: '다시 조회', intent: 'retry', onClick: () => void refetch() }]} />}
      <section className="grid min-h-fit flex-1 gap-4 xl:grid-cols-[minmax(280px,340px)_minmax(0,1fr)]">
        <div className={`${mobileDetail ? 'hidden xl:flex' : 'flex'} min-h-fit flex-col overflow-hidden rounded-md border bg-background`}>
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h2 className="text-base font-semibold tracking-normal">{MODE_LABELS[mode]} 그룹</h2>
            <span className="text-sm text-muted-foreground">{visibleGroups.length}/{groups.length}건</span>
          </div>
          <div className="grid gap-2 border-b p-3">
            <NativeSelect aria-label="템플릿 조회 범위" className="h-9 rounded-md border bg-background px-2 text-sm" value={groupScope} onChange={event => setGroupScope(event.target.value as 'current' | 'all')}>
              <option value="current">현재 운영 · 초안·승인</option>
              <option value="all">전체 · 보관·비활성 포함</option>
            </NativeSelect>
            <SsooSearchInput id="pms-template-group-search" name="pms-template-group-query" ariaLabel="템플릿 그룹 검색" intent="data-filter" placeholder="그룹명 또는 코드 검색" value={groupSearch} onChange={event => setGroupSearch(event.target.value)} />
          </div>
          <SsooWorkspaceResults>
            <DataGrid<(typeof groups)[number],unknown>
              gridId="pms.templates.groups"
              density="comfortable"
              mobileRowAction={false}
              enableColumnFilters
              enableSorting
              data={visibleGroups}
              getRowId={(group) => group.groupCode}
              selectionScopeKey={mode}
              heightMode="fill"
              className="h-full"
              mobileSummaryColumns={["name","status"]}
              onRowClick={handleSelect} selectedRowId={selectedCode}
              columns={[
                {
                  id: 'name',
                  header: "그룹",
                  accessorFn: (group) => group.groupName,
                  enableHiding: false,
                  size: 180,
                  dataType: "text",
                  minSize: 160,
                  flex: 1,
                  wrapText: true,
                  cell: ({ row: { original: group } }) => (
                    <SsooGridLink onClick={(event) => { event.stopPropagation(); handleSelect(group); }}>
                      <SsooGridText
                        primary={group.groupName}
                        secondary={<>{group.groupCode} · {getGroupItemCount(group)}개{!group.isActive && ' · 비활성'}</>}
                      />
                    </SsooGridLink>
                  )
                },
                {
                  id: 'version',
                  header: "버전",
                  accessorFn: (group) => group.versionNo,
                  size: 64,
                  dataType: "number",
                  minSize: 60,
                  maxSize: 88,
                },
                {
                  id: 'status',
                  header: "상태",
                  accessorFn: (group) => STATUS_LABELS[group.approvalStatusCode],
                  enableHiding: false,
                  size: 96,
                  dataType: "text",
                  minSize: 88,
                  filterValues: Object.values(STATUS_LABELS).map((label) => ({ label, value: label })),
                  cell: ({ row: { original: group } }) => (<><Badge variant={getStatusTone(group.approvalStatusCode)}>
                    {STATUS_LABELS[group.approvalStatusCode]}
                  </Badge></>)
                }
              ]}
            />
          </SsooWorkspaceResults>
        </div>

        <div className={`${mobileDetail ? 'flex' : 'hidden xl:flex'} min-h-fit min-w-0 flex-col gap-4`}>
          <Button variant="outline" className="self-start xl:hidden" onClick={() => setMobileDetail(false)}>그룹 목록으로</Button>
          <SsooViewTabs ariaLabel="템플릿 상세 보기" activeItemId={detailView}
            items={[{ id: 'edit', label: '템플릿 편집' }, { id: 'history', label: '변경 이력', meta: historyQuery.isSuccess && historyQuery.data?.data ? String(historyQuery.data.data.length) : undefined }]}
            onItemSelect={item => setDetailView(item.id as 'edit' | 'history')} />
          <SsooWorkspaceSection layout="scroll" hidden={detailView !== 'edit'} title={<>{isCreating ? '새 템플릿' : selectedGroup?.groupName ?? '템플릿 선택'} 편집</>} description={selectedGroup ? <>{STATUS_LABELS[selectedGroup.approvalStatusCode]} · 버전 {selectedGroup.versionNo}</> : undefined} actions={<><Button type="button" variant="outline" onClick={() => void handleApproval('draft')} disabled={!selectedGroup || isMutating || isError}>
                  초안
                </Button><Button type="button" variant="outline" onClick={() => void handleApproval('approved')} disabled={!selectedGroup || isMutating || isError}>
                  <CheckCircle2 className="icon-body" />
                  승인
                </Button><Button type="button" variant="outline" onClick={handleArchive} disabled={!selectedGroup || isMutating || isError}>
                  <Trash2 className="icon-body" />
                  보관
                </Button><Button type="button" onClick={() => void handleSave()} disabled={isMutating || isError || (!isCreating && !selectedGroup)}>
                  <Save className="icon-body" />
                  저장
                </Button></>}>


            <fieldset disabled={isMutating} className="min-w-0">
              <SsooFormGrid>
                {saveError && <SsooFormRegion>{<SsooErrorNotice>{saveError}</SsooErrorNotice>}</SsooFormRegion>}
                <SsooField label="그룹 코드" required>
                  <Input
                    value={form.groupCode}
                    onChange={(event) => setForm((current) => ({ ...current, groupCode: event.target.value }))}
                    placeholder="execution-default"
                  />
                </SsooField>
                <SsooField label="그룹명" required>
                  <Input
                    value={form.groupName}
                    onChange={(event) => setForm((current) => ({ ...current, groupName: event.target.value }))}
                    placeholder="수행 기본"
                  />
                </SsooField>
                <SsooField label="정렬">
                  <Input
                    type="number"
                    value={form.sortOrder}
                    onChange={(event) => setForm((current) => ({ ...current, sortOrder: event.target.value }))}
                  />
                </SsooField>
                <SsooField label="설명">
                  <Input
                    value={form.description}
                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                    placeholder="적용 단계와 용도"
                  />
                </SsooField>
                <SsooFormRegion><TemplateItemEditor key={mode} mode={mode} value={form.itemText} onChange={itemText => setForm(current => ({ ...current, itemText }))} /></SsooFormRegion>
                <SsooFormRegion><label className="grid gap-1 text-sm font-medium">
                  {mode === 'deliverables' ? '산출물 항목' : '종료조건 항목'}
                  <span className="text-xs font-normal text-muted-foreground">일괄 텍스트 입력 · 위 항목 편집과 함께 반영됩니다.</span>
                  <Textarea
                    className="min-h-64 font-mono text-sm"
                    value={form.itemText}
                    onChange={(event) => setForm((current) => ({ ...current, itemText: event.target.value }))}
                    placeholder={mode === 'deliverables'
                      ? '코드 | 이름 | 설명 | 메모 | 순서(선택)'
                      : '코드 | true 또는 false | 조건 설명 | 순서(선택)'}
                  />
                </label></SsooFormRegion>
                {selectedGroup && <SsooFormRegion>{(
                  <TemplateItemsPreview group={selectedGroup} />
                )}</SsooFormRegion>}
              </SsooFormGrid>
            </fieldset>
          </SsooWorkspaceSection>

          <SsooWorkspaceSection layout="scroll" hidden={detailView !== 'history'} title={selectedGroup ? `${selectedGroup.groupName} 변경 이력` : '변경 이력'}>

            <div className="grid gap-2">
              {!selectedGroup && (
                <p className="py-8 text-center text-sm text-muted-foreground">선택된 그룹이 없습니다.</p>
              )}
              {selectedGroup && historyQuery.isError && <SsooErrorNotice error={historyQuery.error}><Button variant="outline" size="sm" onClick={() => historyQuery.refetch()}>이력 다시 조회</Button></SsooErrorNotice>}
              {selectedGroup && historyQuery.isLoading && (
                <LoadingState message="이력을 불러오는 중..." size="sm" />
              )}
              {selectedGroup && !historyQuery.isLoading && (historyQuery.data?.data ?? []).map((history) => (
                <div key={history.historySeq} className="rounded-md border p-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium">{formatPmsShortDateTime(history.eventAt)}</div>
                      <div className="mt-1 text-xs text-muted-foreground">
                        {({ C: '등록', U: '변경', D: '삭제' } as Record<string, string>)[history.eventType] ?? history.eventType} · 버전 {history.versionNo ?? '-'} · {history.isActive ? '활성' : '비활성'}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handleRestore(history)}
                      disabled={isMutating || historyQuery.isError}
                    >
                      <RotateCcw className="icon-body" />
                      복구
                    </Button>
                  </div>
                </div>
              ))}
              {selectedGroup && !historyQuery.isError && !historyQuery.isLoading && (historyQuery.data?.data ?? []).length === 0 && (
                <p className="py-8 text-center text-sm text-muted-foreground">이력이 없습니다.</p>
              )}
            </div>
          </SsooWorkspaceSection>
        </div>
      </section>

      {editorExit.dialog}
      <Dialog open={Boolean(confirmAction)} onOpenChange={(open) => { if (!open && !isMutating) setConfirmAction(null); }}>
        <SsooWorkspaceDialogContent size="form">
          <SsooWorkspaceDialogHeader><DialogTitle>{confirmAction?.title ?? ''}</DialogTitle></SsooWorkspaceDialogHeader>
          <SsooWorkspaceDialogBody>
            <DialogDescription>{confirmAction?.description ?? ''}</DialogDescription>
          </SsooWorkspaceDialogBody>
          <SsooWorkspaceDialogFooter feedback={confirmFailure && confirmFailure.action === confirmAction
            && confirmFailure.scope === confirmScope.current
            ? <SsooErrorNotice error={confirmFailure.error} message={<span>템플릿 작업을 완료하지 못했습니다.</span>}><p>{confirmFailure.description}</p></SsooErrorNotice> : null}>
            <Button type="button" variant="outline" onClick={() => setConfirmAction(null)} disabled={isMutating}>
              취소
            </Button>
            <Button type="button" onClick={() => void executeConfirmedAction()} disabled={isMutating}>
              {confirmAction?.kind === 'archive' ? '보관' : '복구'}
            </Button>
          </SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
    </SsooWorkspacePage>
  );
}

function TemplateItemsPreview({ group }: { group: TemplateGroup }) {
  if (isDeliverableGroup(group)) {
    return (
      <div className="overflow-hidden rounded-md border">
        <Table density="comfortable">
          <TableHeader>
            <TableRow className="border-b bg-muted">
              <TableHead className="min-w-32 text-left font-medium text-muted-foreground">코드</TableHead>
              <TableHead className="min-w-56 text-left font-medium text-muted-foreground">산출물</TableHead>
              <TableHead className="min-w-20 text-center font-medium text-muted-foreground">상태</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {group.items.map((item) => (
              <TableRow key={item.deliverableCode} className="border-b">
                <TableCell className="font-mono text-xs">{item.deliverableCode}</TableCell>
                <TableCell>
                  <SsooGridText primary={item.deliverableName} secondary={item.description ?? item.memo ?? '-'} />
                </TableCell>
                <TableCell className="text-center text-xs text-muted-foreground">
                  {item.isActive ? '활성' : '비활성'}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border">
      <Table density="comfortable">
        <TableHeader>
          <TableRow className="border-b bg-muted">
            <TableHead className="min-w-48 text-left font-medium text-muted-foreground">종료조건</TableHead>
            <TableHead className="min-w-28 text-center font-medium text-muted-foreground">산출물 필요</TableHead>
            <TableHead className="min-w-20 text-center font-medium text-muted-foreground">상태</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {group.items.map((item) => (
            <TableRow key={item.conditionCode} className="border-b">
              <TableCell>
                <SsooGridText primary={<span className="font-mono text-xs">{item.conditionCode}</span>} secondary={item.memo ?? '-'} />
              </TableCell>
              <TableCell className="text-center">{item.requiresDeliverable ? '필요' : '불필요'}</TableCell>
              <TableCell className="text-center text-xs text-muted-foreground">
                {item.isActive ? '활성' : '비활성'}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** Both field editing and bulk text feed the same existing template mutation. */
function TemplateItemEditor({ mode, value, onChange }: { mode: TemplateMode; value: string; onChange: (value: string) => void }) {
  const readRows = (text: string) => text ? text.split('\n').map(line => line.split('|').map(part => part.trim())) : [];
  const [rows, setRows] = useState<string[][]>(() => readRows(value));
  const published = useRef(value);
  useEffect(() => {
    if (value !== published.current) {
      published.current = value;
      setRows(value ? value.split('\n').map(line => line.split('|').map(part => part.trim())) : []);
    }
  }, [value]);
  const changeRows = (next: string[][]) => {
    setRows(next);
    published.current = next.map(row => row.join(' | ')).join('\n');
    onChange(published.current);
  };
  const orderColumn = mode === 'deliverables' ? 4 : 3;
  const changeField = (index: number, field: number, text: string) => changeRows(rows.map((row, rowIndex) => rowIndex === index ? Array.from({ length: orderColumn + 1 }, (_, column) => column === field ? text : row[column] ?? '') : row));
  const move = (index: number, offset: number) => {
    const next = rows.map(row => [...row]);
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    changeRows(next.map((row, position) => { row[orderColumn] = String(position + 1); return row; }));
  };
  return <section aria-label={`${MODE_LABELS[mode]} 항목 편집`} className="space-y-3">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-sm font-semibold">{MODE_LABELS[mode]} 항목 편집</h3>
      <Button type="button" size="sm" variant="outline" onClick={() => changeRows([...rows, mode === 'deliverables' ? ['', '', '', '', String(rows.length + 1)] : ['', 'false', '', String(rows.length + 1)]])}>항목 추가</Button>
    </div>
    {rows.length === 0 && <p className="text-sm text-muted-foreground">등록할 항목을 추가해 주세요.</p>}
    {rows.map((row, index) => <fieldset key={index} className="min-w-0 rounded-md border p-3">
      <legend className="px-1 text-sm font-medium">{index + 1}번 항목</legend>
      <SsooFormGrid>
        <SsooField label={<>{mode === 'deliverables' ? '산출물 코드' : '조건 코드'}</>}><Input aria-label={`${index + 1}번 ${mode === 'deliverables' ? '산출물 코드' : '조건 코드'}`} value={row[0] ?? ''} onChange={event => changeField(index, 0, event.target.value)} /></SsooField>
        {mode === 'deliverables' ? <>
          <SsooField label="산출물명"><Input aria-label={`${index + 1}번 산출물명`} value={row[1] ?? ''} onChange={event => changeField(index, 1, event.target.value)} /></SsooField>
          <SsooField label="설명"><Input aria-label={`${index + 1}번 설명`} value={row[2] ?? ''} onChange={event => changeField(index, 2, event.target.value)} /></SsooField>
          <SsooField label="메모"><Input aria-label={`${index + 1}번 메모`} value={row[3] ?? ''} onChange={event => changeField(index, 3, event.target.value)} /></SsooField>
        </> : <>
          <SsooField label="산출물 필요"><NativeSelect aria-label={`${index + 1}번 산출물 필요`} value={['false', 'n', 'no', '0', '아니오'].includes((row[1] ?? '').toLowerCase()) ? 'false' : 'true'} onChange={event => changeField(index, 1, event.target.value)}><option value="false">필요 없음</option><option value="true">필요</option></NativeSelect></SsooField>
          <SsooField label="조건 설명" span="full"><Input aria-label={`${index + 1}번 조건 설명`} value={row[2] ?? ''} onChange={event => changeField(index, 2, event.target.value)} /></SsooField>
        </>}
        <SsooField label="순서"><Input type="number" min={0} aria-label={`${index + 1}번 순서`} value={row[orderColumn] ?? index + 1} onChange={event => changeField(index, orderColumn, event.target.value)} /></SsooField>
      </SsooFormGrid>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="outline" size="sm" disabled={index === 0} onClick={() => move(index, -1)}>위로 이동</Button>
        <Button type="button" variant="outline" size="sm" disabled={index === rows.length - 1} onClick={() => move(index, 1)}>아래로 이동</Button>
        <Button type="button" variant="ghost" size="sm" onClick={() => changeRows(rows.filter((_, rowIndex) => rowIndex !== index))}>항목 제거</Button>
      </div>
    </fieldset>)}
  </section>;
}
