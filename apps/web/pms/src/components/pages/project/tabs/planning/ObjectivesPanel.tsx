'use client';
import { SsooField } from '@ssoo/web-shell';
import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { useRef } from 'react';
import { SsooWorkspaceSection } from '@ssoo/web-shell';

import { SsooWorkspaceDialogContent, SsooErrorNotice } from '@ssoo/web-shell';
import { WorkRecordPages, useWorkRecordPage } from '../../WorkRecordPages';
import { useConfirmStore } from '@/stores/confirm.store';
import { ObjectiveRecordEditor } from './RecordEditors';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';
import { TargetItemNotice } from '../../TargetItemNotice';
import { useProjectMilestones } from '@/hooks/queries/useProjects';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { type ReactNode, useMemo, useState } from 'react';
import { Plus, Target, Trash2 } from 'lucide-react';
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
  useCreateObjective,
  useDeleteObjective,
  useProjectObjectives,
  useUpdateObjective,
} from '@/hooks/queries/useProjects';
import type { ObjectiveItem } from '@/lib/api/endpoints/projects';
import { formatPmsDate } from '@/lib/pms-format';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

const NO_PARENT_OBJECTIVE = '__none__';

const STATUS_LABELS: Record<string, string> = {
  not_started: '미착수',
  in_progress: '진행중',
  achieved: '달성',
  missed: '미달성',
  cancelled: '취소',
};

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }));

interface ObjectiveFormState {
  objectiveCode: string;
  objectiveName: string;
  parentObjectiveId: string;
  statusCode: string;
  dueAt: string;
  description: string;
}

const INITIAL_FORM: ObjectiveFormState = {
  objectiveCode: '',
  objectiveName: '',
  parentObjectiveId: NO_PARENT_OBJECTIVE,
  statusCode: 'not_started',
  dueAt: '',
  description: '',
};

interface ObjectiveMetaFieldProps {
  label: string;
  children: ReactNode;
}

function formatObjectiveDate(value?: string | null) {
  return formatPmsDate(value);
}

function ObjectiveMetaField({ label, children }: ObjectiveMetaFieldProps) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm">{children}</div>
    </div>
  );
}

interface ObjectiveStatusSelectProps {
  objective: ObjectiveItem;
  canManageObjectives: boolean;
  onChange: (objectiveId: string, statusCode: string) => void;
}

function ObjectiveStatusSelect({ objective, canManageObjectives, onChange }: ObjectiveStatusSelectProps) {
  return (
    <Select
      value={objective.statusCode}
      onValueChange={(value) => onChange(String(objective.id), value)}
      disabled={!canManageObjectives}
    >
      <SelectTrigger aria-label={`${objective.objectiveName} 상태`} size="gridAction" className="w-full md:mx-auto md:w-24">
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
  canManageObjectives: boolean;
}

export function ObjectivesPanel({ projectId, canManageObjectives }: Props) {
  const relatedQuery = useProjectMilestones(projectId);
  const openWork = useProjectWorkNavigation();
  const relatedLinks = (id: string) => <div className="mt-2 flex flex-wrap gap-2"><QueryReadState label="연결 업무" queries={[relatedQuery]}>{(relatedQuery.data?.data ?? []).filter(item => String(item.objectiveId) === id).map(item => <Button key={String(item.id)} variant="outline" size="sm" onClick={() => openWork('milestones', 'milestones', String(item.id))}>{item.milestoneName} · 일정 열기</Button>)}</QueryReadState></div>;
  const projectObjectivesQuery = useProjectObjectives(projectId);
  const { data, isLoading } = projectObjectivesQuery;
  const objectiveData = data?.data;
  const objectives = objectiveData ?? [];
const target = useCurrentTab()?.params?.targetItemCode;
const focusRef = useProjectItemFocus(target, data);

  const createObjective = useCreateObjective();
  const updateObjective = useUpdateObjective();
  const deleteObjective = useDeleteObjective();
  const confirm = useConfirmStore(state => state.confirm);
  const records = useWorkRecordPage('objectives', objectives, item => !['achieved', 'cancelled'].includes(item.statusCode), (a, b) => a.depth - b.depth || a.sortOrder - b.sortOrder || a.objectiveCode.localeCompare(b.objectiveCode), item => [String(item.id), item.objectiveCode]);

  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [formData, setFormData] = useState<ObjectiveFormState>(INITIAL_FORM);

  const objectiveMap = useMemo(
    () => new Map((objectiveData ?? []).map((objective) => [String(objective.id), objective])),
    [objectiveData],
  );

  const creating = useRef(false);
  const createDirty = showCreateDialog && JSON.stringify(formData) !== JSON.stringify(INITIAL_FORM);
  useSsooUnsavedChanges(createDirty, createObjective.isPending);
  const createExit = useSsooEditorExit({ scopeKey: showCreateDialog ? `createObjective:${projectId}` : null, dirty: createDirty, busy: createObjective.isPending });
  const closeCreate = () => { void createExit.requestExit(() => setShowCreateDialog(false)); };

  const handleOpenDialog = () => {
    createObjective.reset();
    setFormData(INITIAL_FORM);
    setShowCreateDialog(true);
  };

  const handleCreate = async () => {
    if (creating.current || createObjective.isPending || !canManageObjectives) return;
    if (!canManageObjectives || createObjective.isPending) return;
    creating.current = true;
    try {
    if (!formData.objectiveCode.trim() || !formData.objectiveName.trim()) {
      return;
    }

    const response = await createObjective.mutateAsync({
      projectId,
      data: {
        objectiveCode: formData.objectiveCode,
        objectiveName: formData.objectiveName,
        statusCode: formData.statusCode,
        ...(formData.parentObjectiveId !== NO_PARENT_OBJECTIVE
          ? { parentObjectiveId: formData.parentObjectiveId }
          : {}),
        ...(formData.dueAt ? { dueAt: new Date(formData.dueAt).toISOString() } : {}),
        ...(formData.description.trim() ? { description: formData.description } : {}),
      },
    });

    setShowCreateDialog(false);
    setFormData(INITIAL_FORM);
    if (response.data) records.reveal(String(response.data.id));
    } catch { /* Retain input and show the mutation error below. */ } finally { creating.current = false; }
  };

  const handleStatusChange = (objectiveId: string, statusCode: string) => {
    updateObjective.mutate({
      projectId,
      objectiveId,
      data: { statusCode },
    });
  };

  const handleDelete = async (objectiveId: string) => {
    const item = objectives.find(row => String(row.id) === objectiveId);
    if (!canManageObjectives || deleteObjective.isPending || !item) return;
    if (!await confirm({ title: '목표 삭제', description: `“${item.objectiveName}”을 삭제하면 하위 목표·WBS·마일스톤의 목표 연결이 해제됩니다.`, confirmText: '삭제', cancelText: '취소' })) return;
    deleteObjective.mutate({ projectId, objectiveId });
  };

  return (
    <QueryReadState layout="workspace" contentRef={focusRef} queries={[projectObjectivesQuery]}><><TargetItemNotice keys={objectives.flatMap(item => [String(item.id), item.objectiveCode])} />
    <SsooWorkspaceSection layout="workspace">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h4 className="flex items-center gap-2 text-sm font-semibold">
          <Target className="h-4 w-4" />
          목표 ({objectives.length})
        </h4>
        {canManageObjectives && (
          <Button size="sm" variant="outline" onClick={handleOpenDialog} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            목표 추가
          </Button>
        )}
      </div>

      <WorkRecordPages label="목표" state={records} />
      {updateObjective.isError && <SsooErrorNotice error={updateObjective.error} />}
      {deleteObjective.isError && <SsooErrorNotice error={deleteObjective.error} />}
      <SsooWorkspaceSection layout="scroll">{isLoading ? (
        <div className="text-sm text-muted-foreground">목표를 불러오는 중...</div>
      ) : objectives.length === 0 ? (
        <div className="text-sm text-muted-foreground">아직 등록된 목표가 없습니다.</div>
      ) : (
        <>
        <div className="space-y-3 md:hidden">
          {records.items.map((objective) => {
            const parentObjective = objective.parentObjectiveId
              ? objectiveMap.get(String(objective.parentObjectiveId))
              : null;

            return (
              <div key={String(objective.id)} data-pms-item={objective.objectiveCode} data-pms-item-id={String(objective.id)} tabIndex={-1} className="rounded-lg border bg-card p-3 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="font-mono text-xs text-muted-foreground">{objective.objectiveCode}</div>
                    <div className="break-words text-sm font-semibold">{objective.objectiveName}</div>{canManageObjectives && <ObjectiveRecordEditor projectId={projectId} item={objective} items={objectives} />}{relatedLinks(String(objective.id))}
                  </div>
                  {canManageObjectives && (
                    <Button
                      variant="ghost"
                      size="gridAction"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                      onClick={() => handleDelete(String(objective.id))}
                    >
                      <Trash2 className="h-4 w-4" /> 삭제
                    </Button>
                  )}
                </div>

                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <ObjectiveMetaField label="상위목표">
                    <span className="text-muted-foreground">
                      {parentObjective ? `${parentObjective.objectiveCode} · ${parentObjective.objectiveName}` : '-'}
                    </span>
                  </ObjectiveMetaField>
                  <ObjectiveMetaField label="상태">
                    <ObjectiveStatusSelect
                      objective={objective}
                      canManageObjectives={canManageObjectives}
                      onChange={handleStatusChange}
                    />
                  </ObjectiveMetaField>
                  <ObjectiveMetaField label="기한">
                    <span className="text-muted-foreground">{formatObjectiveDate(objective.dueAt)}</span>
                  </ObjectiveMetaField>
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
                <TableHead className="text-left font-medium">목표명</TableHead>
                <TableHead className="text-left font-medium">상위목표</TableHead>
                <TableHead className="text-center font-medium">상태</TableHead>
                <TableHead className="text-left font-medium">기한</TableHead>
                <TableHead className="min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {records.items.map((objective) => {
                const parentObjective = objective.parentObjectiveId
                  ? objectiveMap.get(String(objective.parentObjectiveId))
                  : null;

                return (
                  <TableRow key={String(objective.id)} data-pms-item={objective.objectiveCode} data-pms-item-id={String(objective.id)} tabIndex={-1} className="group hover:bg-muted/20">
                    <TableCell className="font-mono text-xs" style={{ paddingLeft: `${(objective.depth * 16) + 12}px` }}>
                      {objective.objectiveCode}
                    </TableCell>
                    <TableCell>{objective.objectiveName}{canManageObjectives && <ObjectiveRecordEditor projectId={projectId} item={objective} items={objectives} />}{relatedLinks(String(objective.id))}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {parentObjective ? `${parentObjective.objectiveCode} · ${parentObjective.objectiveName}` : '-'}
                    </TableCell>
                    <TableCell layout="control" className="text-center">
                      <ObjectiveStatusSelect
                        objective={objective}
                        canManageObjectives={canManageObjectives}
                        onChange={handleStatusChange}
                      />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {formatObjectiveDate(objective.dueAt)}
                    </TableCell>
                    <TableCell>
                      {canManageObjectives && (
                        <Button
                          variant="ghost"
                          size="gridAction"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDelete(String(objective.id))}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> 삭제
                        </Button>
                      )}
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
            <DialogTitle>목표 추가</DialogTitle>
            <DialogDescription>마일스톤과 WBS를 연결할 planning 목표를 등록합니다.</DialogDescription>
          </DialogHeader>

          <fieldset disabled={createObjective.isPending} className="space-y-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <SsooField label="코드" required><Input
                  placeholder="예: OBJ-001"
                  value={formData.objectiveCode}
                  onChange={(event) => setFormData({ ...formData, objectiveCode: event.target.value })}
                /></SsooField>
              <SsooField label="목표명" required><Input
                  placeholder="목표명 입력"
                  value={formData.objectiveName}
                  onChange={(event) => setFormData({ ...formData, objectiveName: event.target.value })}
                /></SsooField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <SsooField label="상위목표" group>{controlProps => (<Select
                  value={formData.parentObjectiveId}
                  onValueChange={(value) => setFormData({ ...formData, parentObjectiveId: value })}
                >
                  <SelectTrigger {...controlProps} aria-label="상위 목표">
                    <SelectValue placeholder="없음" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_PARENT_OBJECTIVE}>없음</SelectItem>
                    {objectives.map((objective) => (
                      <SelectItem key={String(objective.id)} value={String(objective.id)}>
                        {objective.objectiveCode} · {objective.objectiveName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
              <SsooField label="상태" group>{controlProps => (<Select
                  value={formData.statusCode}
                  onValueChange={(value) => setFormData({ ...formData, statusCode: value })}
                >
                  <SelectTrigger {...controlProps} aria-label="상태">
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
              <SsooField label="기한"><Input
                  aria-label="기한" type="date"
                  value={formData.dueAt}
                  onChange={(event) => setFormData({ ...formData, dueAt: event.target.value })}
                /></SsooField>
            </div>

            <SsooField label="설명"><Textarea
                rows={3}
                placeholder="목표 설명 (선택)"
                value={formData.description}
                onChange={(event) => setFormData({ ...formData, description: event.target.value })}
              /></SsooField>
          </fieldset>

          {createObjective.isError && <SsooErrorNotice error={createObjective.error} />}
          <DialogFooter>
            <Button variant="outline" onClick={closeCreate} className="w-full sm:w-auto">
              취소
            </Button>
            <Button
              onClick={handleCreate}
              disabled={
                !canManageObjectives
                || !formData.objectiveCode.trim()
                || !formData.objectiveName.trim()
                || createObjective.isPending
              }
              className="w-full sm:w-auto"
            >
              {createObjective.isPending ? '저장 중...' : '저장'}
            </Button>
          </DialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
      {createExit.dialog}
    </SsooWorkspaceSection>
    </></QueryReadState>
  );
}
