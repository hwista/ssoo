'use client';
import { SsooField } from '@ssoo/web-shell';
import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { useRef } from 'react';
import { useConfirmStore } from '@/stores';
import { SsooErrorNotice, SsooWorkspaceSection } from '@ssoo/web-shell';

import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { WbsRecordEditor } from './RecordEditors';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';
import { TargetItemNotice } from '../../TargetItemNotice';
import { useProjectTasks } from '@/hooks/queries/useProjects';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { type ReactNode, useMemo, useState } from 'react';
import { GitBranch, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useCreateWbs,
  useDeleteWbs,
  useProjectObjectives,
  useProjectWbs,
  useUpdateWbs,
} from '@/hooks/queries/useProjects';
import type { WbsItem } from '@/lib/api/endpoints/projects';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

const NO_OBJECTIVE = '__none__';
const NO_PARENT_WBS = '__none__';

const STATUS_LABELS: Record<string, string> = {
  not_started: '미착수',
  in_progress: '진행중',
  completed: '완료',
  on_hold: '보류',
  cancelled: '취소',
};

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }));

interface WbsFormState {
  objectiveId: string;
  parentWbsId: string;
  wbsCode: string;
  wbsName: string;
  statusCode: string;
  description: string;
}

const INITIAL_FORM: WbsFormState = {
  objectiveId: NO_OBJECTIVE,
  parentWbsId: NO_PARENT_WBS,
  wbsCode: '',
  wbsName: '',
  statusCode: 'not_started',
  description: '',
};

interface WbsMetaFieldProps {
  label: string;
  children: ReactNode;
}

function WbsMetaField({ label, children }: WbsMetaFieldProps) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm">{children}</div>
    </div>
  );
}

interface WbsStatusSelectProps {
  wbs: WbsItem;
  canManageWbs: boolean;
  onChange: (wbsId: string, statusCode: string) => void;
}

function WbsStatusSelect({ wbs, canManageWbs, onChange }: WbsStatusSelectProps) {
  return (
    <Select
      value={wbs.statusCode}
      onValueChange={(value) => onChange(String(wbs.id), value)}
      disabled={!canManageWbs}
    >
      <SelectTrigger size="gridAction" className="w-full md:mx-auto md:w-24">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {STATUS_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface Props {
  projectId: number;
  canManageWbs: boolean;
}

export function WbsPanel({ projectId, canManageWbs }: Props) {
  const confirm = useConfirmStore(state => state.confirm);
  const relatedQuery = useProjectTasks(projectId);
  const openWork = useProjectWorkNavigation();
  const relatedLinks = (id: string) => <div className="mt-2 flex flex-wrap gap-2"><QueryReadState label="연결 업무" queries={[relatedQuery]}>{(relatedQuery.data?.data ?? []).filter(item => String(item.wbsId) === id).map(item => <Button key={String(item.id)} variant="outline" size="sm" onClick={() => openWork('tasks', 'tasks', String(item.id))}>{item.taskName} · 작업 열기</Button>)}</QueryReadState></div>;
  const projectObjectivesQuery = useProjectObjectives(projectId);
  const { data: objectiveResponse } = projectObjectivesQuery;
  const projectWbsQuery = useProjectWbs(projectId);
  const { data: wbsResponse, isLoading } = projectWbsQuery;

  const objectiveData = objectiveResponse?.data;
  const objectives = objectiveData ?? [];
  const wbsData = wbsResponse?.data;
  const wbsItems = wbsData ?? [];
const target = useCurrentTab()?.params?.targetItemCode;
const focusRef = useProjectItemFocus(target, wbsResponse);

  const createWbs = useCreateWbs();
  const updateWbs = useUpdateWbs();
  const deleteWbs = useDeleteWbs();

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [formData, setFormData] = useState<WbsFormState>(INITIAL_FORM);

  const objectiveMap = useMemo(
    () => new Map((objectiveData ?? []).map((objective) => [String(objective.id), objective])),
    [objectiveData],
  );
  const wbsMap = useMemo(
    () => new Map((wbsData ?? []).map((wbs) => [String(wbs.id), wbs])),
    [wbsData],
  );

  const creating = useRef(false);
  const createDirty = showCreateDialog && JSON.stringify(formData) !== JSON.stringify(INITIAL_FORM);
  useSsooUnsavedChanges(createDirty, createWbs.isPending);
  const createExit = useSsooEditorExit({ scopeKey: showCreateDialog ? `createWbs:${projectId}` : null, dirty: createDirty, busy: createWbs.isPending });
  const closeCreate = () => { void createExit.requestExit(() => setShowCreateDialog(false)); };

  const handleOpenDialog = () => {
    createWbs.reset();
    setFormData(INITIAL_FORM);
    setShowCreateDialog(true);
  };

  const handleCreate = async () => {
    if (creating.current || createWbs.isPending || !canManageWbs) return;
    if (!formData.wbsCode.trim() || !formData.wbsName.trim()) {
      return;
    }

    creating.current = true;
    try { await createWbs.mutateAsync({
      projectId,
      data: {
        wbsCode: formData.wbsCode,
        wbsName: formData.wbsName,
        statusCode: formData.statusCode,
        ...(formData.objectiveId !== NO_OBJECTIVE ? { objectiveId: formData.objectiveId } : {}),
        ...(formData.parentWbsId !== NO_PARENT_WBS ? { parentWbsId: formData.parentWbsId } : {}),
        ...(formData.description.trim() ? { description: formData.description } : {}),
      },
    }); } catch { return; } finally { creating.current = false; }

    setShowCreateDialog(false);
    setFormData(INITIAL_FORM);
  };

  const handleStatusChange = (wbsId: string, statusCode: string) => {
    updateWbs.mutate({
      projectId,
      wbsId,
      data: { statusCode },
    });
  };

  const handleDelete = async (wbsId: string) => {
    const item = wbsItems.find(wbs => String(wbs.id) === wbsId);
    const taskCount = (relatedQuery.data?.data ?? []).filter(task => String(task.wbsId) === wbsId).length;
    const childCount = wbsItems.filter(wbs => String(wbs.parentWbsId) === wbsId).length;
    if (!await confirm({ title: 'WBS 삭제', description: `${item?.wbsName ?? 'WBS'}을 삭제하면 연결 작업 ${taskCount}건과 하위 WBS ${childCount}건은 유지되고 이 WBS와의 연결이 해제됩니다. 삭제할까요?`, confirmText: 'WBS 삭제', cancelText: '취소' })) return;
    deleteWbs.mutate({ projectId, wbsId });
  };

  const renderMutationNotice = (wbs: WbsItem) => <>
    {deleteWbs.isError && deleteWbs.variables?.wbsId === String(wbs.id) && <SsooErrorNotice compact error={deleteWbs.error} />}
    {updateWbs.isError && updateWbs.variables?.wbsId === String(wbs.id) && <SsooErrorNotice compact error={updateWbs.error} />}
  </>;
  return (
    <QueryReadState layout="workspace" contentRef={focusRef} queries={[projectObjectivesQuery, projectWbsQuery]}><><TargetItemNotice keys={wbsItems.flatMap(item => [String(item.id), item.wbsCode])} />
    <SsooWorkspaceSection layout="workspace">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          <GitBranch className="h-4 w-4" />
          WBS ({wbsItems.length})
        </h4>
        {canManageWbs && (
          <Button size="sm" variant="outline" onClick={handleOpenDialog} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            WBS 추가
          </Button>
        )}
      </div>

      <SsooWorkspaceSection layout="scroll">{isLoading ? (
        <div className="text-sm text-muted-foreground">WBS를 불러오는 중...</div>
      ) : wbsItems.length === 0 ? (
        <div className="text-sm text-muted-foreground">아직 등록된 WBS가 없습니다.</div>
      ) : (
        <>
        <div className="space-y-3 md:hidden">
          {wbsItems.map((wbs) => {
            const objective = wbs.objectiveId ? objectiveMap.get(String(wbs.objectiveId)) : null;
            const parentWbs = wbs.parentWbsId ? wbsMap.get(String(wbs.parentWbsId)) : null;

            return (
              <div key={String(wbs.id)} data-pms-item={wbs.wbsCode} data-pms-item-id={String(wbs.id)} tabIndex={-1} className="rounded-lg border bg-card p-3 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-mono text-xs text-muted-foreground">{wbs.wbsCode}</div>
                    <div className="break-words text-sm font-semibold">{wbs.wbsName}</div>{canManageWbs && <WbsRecordEditor projectId={projectId} item={wbs} items={wbsItems} objectives={objectives} />}{relatedLinks(String(wbs.id))}
                  </div>
                  {canManageWbs && (
                    <Button
                      variant="ghost"
                      size="gridAction"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      disabled={deleteWbs.isPending || relatedQuery.isPending || relatedQuery.isError}
                      onClick={() => handleDelete(String(wbs.id))}
                    >
                      <Trash2 className="h-4 w-4" /> 삭제
                    </Button>
                  )}
                </div>

                {renderMutationNotice(wbs)}
                <div className="mt-3 grid gap-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <WbsMetaField label="목표">
                      <span className="text-muted-foreground">
                        {objective ? `${objective.objectiveCode} · ${objective.objectiveName}` : '-'}
                      </span>
                    </WbsMetaField>
                    <WbsMetaField label="상위WBS">
                      <span className="text-muted-foreground">
                        {parentWbs ? `${parentWbs.wbsCode} · ${parentWbs.wbsName}` : '-'}
                      </span>
                    </WbsMetaField>
                  </div>
                  <WbsMetaField label="상태">
                    <WbsStatusSelect wbs={wbs} canManageWbs={canManageWbs} onChange={handleStatusChange} />
                  </WbsMetaField>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden overflow-hidden rounded-md border bg-card md:block">
          <Table density="comfortable">
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="text-left font-medium">코드</TableHead>
                <TableHead className="text-left font-medium">WBS명</TableHead>
                <TableHead className="text-left font-medium">목표</TableHead>
                <TableHead className="text-left font-medium">상위WBS</TableHead>
                <TableHead className="text-center font-medium">상태</TableHead>
                <TableHead className="min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {wbsItems.map((wbs) => {
                const objective = wbs.objectiveId ? objectiveMap.get(String(wbs.objectiveId)) : null;
                const parentWbs = wbs.parentWbsId ? wbsMap.get(String(wbs.parentWbsId)) : null;

                return (
                  <TableRow key={String(wbs.id)} data-pms-item={wbs.wbsCode} data-pms-item-id={String(wbs.id)} tabIndex={-1} className="group hover:bg-muted/20">
                    <TableCell className="font-mono text-xs" style={{ paddingLeft: `${(wbs.depth * 16) + 12}px` }}>
                      {wbs.wbsCode}
                    </TableCell>
                    <TableCell>{wbs.wbsName}{canManageWbs && <WbsRecordEditor projectId={projectId} item={wbs} items={wbsItems} objectives={objectives} />}{relatedLinks(String(wbs.id))}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {objective ? `${objective.objectiveCode} · ${objective.objectiveName}` : '-'}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {parentWbs ? `${parentWbs.wbsCode} · ${parentWbs.wbsName}` : '-'}
                    </TableCell>
                    <TableCell layout="control" className="text-center">
                      <WbsStatusSelect wbs={wbs} canManageWbs={canManageWbs} onChange={handleStatusChange} />
                    </TableCell>
                    <TableCell>
                      {canManageWbs && (
                        <Button
                          variant="ghost"
                          size="gridAction"
                          className="text-muted-foreground hover:text-destructive"
                          disabled={deleteWbs.isPending || relatedQuery.isPending || relatedQuery.isError}
                      onClick={() => handleDelete(String(wbs.id))}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> 삭제
                        </Button>
                      )}
                      {renderMutationNotice(wbs)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
        </>
      )}</SsooWorkspaceSection>

      <Dialog open={showCreateDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
        <SsooWorkspaceDialogContent size="detail">
          <DialogHeader>
            <DialogTitle>WBS 추가</DialogTitle>
            <DialogDescription>작업을 묶어 관리할 WBS를 등록합니다.</DialogDescription>
          </DialogHeader>

          <fieldset disabled={createWbs.isPending} className="space-y-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <SsooField label="코드" required htmlFor={`pms-wbs-code-${projectId}`}><Input
                  id={`pms-wbs-code-${projectId}`}
                  placeholder="예: WBS-001"
                  value={formData.wbsCode}
                  onChange={(event) => setFormData({ ...formData, wbsCode: event.target.value })}
                /></SsooField>
              <SsooField label="WBS명" required htmlFor={`pms-wbs-name-${projectId}`}><Input
                  id={`pms-wbs-name-${projectId}`}
                  placeholder="WBS명 입력"
                  value={formData.wbsName}
                  onChange={(event) => setFormData({ ...formData, wbsName: event.target.value })}
                /></SsooField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <SsooField label="목표" group>{controlProps => (<Select
                  value={formData.objectiveId}
                  onValueChange={(value) => setFormData({ ...formData, objectiveId: value })}
                >
                  <SelectTrigger {...controlProps}>
                    <SelectValue placeholder="없음" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_OBJECTIVE}>없음</SelectItem>
                    {objectives.map((objective) => (
                      <SelectItem key={String(objective.id)} value={String(objective.id)}>
                        {objective.objectiveCode} · {objective.objectiveName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
              <SsooField label="상위WBS" group>{controlProps => (<Select
                  value={formData.parentWbsId}
                  onValueChange={(value) => setFormData({ ...formData, parentWbsId: value })}
                >
                  <SelectTrigger {...controlProps}>
                    <SelectValue placeholder="없음" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_PARENT_WBS}>없음</SelectItem>
                    {wbsItems.map((wbs) => (
                      <SelectItem key={String(wbs.id)} value={String(wbs.id)}>
                        {wbs.wbsCode} · {wbs.wbsName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
              <SsooField label="상태" group>{controlProps => (<Select
                  value={formData.statusCode}
                  onValueChange={(value) => setFormData({ ...formData, statusCode: value })}
                >
                  <SelectTrigger {...controlProps}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
            </div>

            <SsooField label="설명" htmlFor={`pms-wbs-description-${projectId}`}><Textarea
                id={`pms-wbs-description-${projectId}`}
                rows={3}
                placeholder="WBS 설명 (선택)"
                value={formData.description}
                onChange={(event) => setFormData({ ...formData, description: event.target.value })}
              /></SsooField>
          </fieldset>

          {createWbs.isError && <SsooErrorNotice compact error={createWbs.error} />}
          <DialogFooter>
            <Button variant="outline" onClick={closeCreate} className="w-full sm:w-auto">
              취소
            </Button>
            <Button
              onClick={handleCreate}
              disabled={!canManageWbs || !formData.wbsCode.trim() || !formData.wbsName.trim() || createWbs.isPending}
              className="w-full sm:w-auto"
            >
              {createWbs.isPending ? '저장 중...' : '저장'}
            </Button>
          </DialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
      {createExit.dialog}
    </SsooWorkspaceSection>
    </></QueryReadState>
  );
}
