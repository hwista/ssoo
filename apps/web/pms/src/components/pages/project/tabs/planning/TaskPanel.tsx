'use client';
import { SsooField } from '@ssoo/web-shell';
import { useConfirmStore } from '@/stores';
import styles from '../../ProjectRecords.module.css';
import { useTaskNumberDrafts } from '@/hooks/useTaskNumberDrafts';
import { useSsooEditorExit, useSsooUnsavedChanges, SsooWorkspaceSection } from '@ssoo/web-shell';

import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { useTabValue } from '@/hooks/useTabValue';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { TaskRecordEditor } from './RecordEditors';
import { TargetItemNotice } from '../../TargetItemNotice';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { SsooErrorNotice, getSsooErrorMessage } from '@ssoo/web-shell';
import { usePmsSettings } from '@/hooks/queries/usePmsSettings';
import { TaskAssigneeSelect } from '../TaskAssigneeSelect';
import { useRef, useState } from 'react';
import { ListTodo, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProjectAccess, useProjectWbs, useProjectTasks, useProjectTaskEffortLogs, useCreateTask, useUpdateTask, useDeleteTask } from '@/hooks/queries/useProjects';
import type { TaskItem, CreateTaskRequest, UpdateTaskRequest } from '@/lib/api/endpoints/projects';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { INITIAL_FORM, NO_WBS_VALUE, toTaskHours, TaskMetaField, TaskWbsSelect, TaskStatusSelect, TaskProgressControl, TaskEffortControl, formatTaskPeriod, TASK_TYPE_OPTIONS, STATUS_LABELS, STATUS_OPTIONS, PRIORITY_OPTIONS } from './task-fields';
export function TaskPanel({ projectId }: { projectId: number }) {
  const confirm = useConfirmStore(state => state.confirm);
  const openWork = useProjectWorkNavigation();
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectWbsQuery = useProjectWbs(projectId);
  const { data: wbsResponse } = projectWbsQuery;
  const projectTasksQuery = useProjectTasks(projectId);
  const { data } = projectTasksQuery;
  const projectTaskEffortLogsQuery = useProjectTaskEffortLogs(projectId);
  const { data: effortLogResponse } = projectTaskEffortLogsQuery;
  const tasks = data?.data ?? [];
  const target = useCurrentTab()?.params?.targetItemCode;
  const focusRef = useProjectItemFocus(target, data);
  const settings = usePmsSettings();
  const openTab = useOpenTabWithConfirm();
  const [showCompleted, setShowCompleted] = useTabValue<boolean | null>(`taskIncludeCompleted.${projectId}`, null);
  const includeCompleted = showCompleted ?? (settings.isError || settings.data?.showCompletedTasks !== false);
  const wbsItems = wbsResponse?.data ?? [];
  const effortLogs = effortLogResponse?.data ?? [];
  const canManageTasks = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageTasks ?? false);
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const effortTaskIds = new Set(effortLogs.map(log => String(log.taskId)));
  const handleOpenDialog = () => {
    if (createInFlight.current || createTask.isPending) return;
    createTask.reset();
    setFormData(INITIAL_FORM);
    setShowAddDialog(true);
  };
  const handleCreate = async () => {
    if (createInFlight.current || !canManageTasks || !formData.taskCode.trim() || !formData.taskName.trim()) return;

    const payload: CreateTaskRequest = {
      statusCode: formData.statusCode,
      progressRate: formData.progressRate,
      ...(formData.wbsId !== NO_WBS_VALUE ? { wbsId: formData.wbsId } : {}),
      taskCode: formData.taskCode,
      taskName: formData.taskName,
      ...(formData.assigneeUserId ? { assigneeUserId: formData.assigneeUserId } : {}),
      taskTypeCode: formData.taskTypeCode,
      priorityCode: formData.priorityCode,
      ...(formData.plannedStartAt ? { plannedStartAt: new Date(formData.plannedStartAt).toISOString() } : {}),
      ...(formData.plannedEndAt ? { plannedEndAt: new Date(formData.plannedEndAt).toISOString() } : {}),
      ...(toTaskHours(formData.estimatedHours) !== null ? { estimatedHours: toTaskHours(formData.estimatedHours) ?? undefined } : {}),
    };

    createInFlight.current = true;
    try { await createTask.mutateAsync({ projectId, data: payload }); } catch { return; } finally { createInFlight.current = false; }
    setShowAddDialog(false);
    setFormData(INITIAL_FORM);
  };
  const updateInFlight = useRef(false);
  const createInFlight = useRef(false);
  const [numberErrors, setNumberErrors] = useState<Record<string, string>>({});
  const numbers = useTaskNumberDrafts(tasks, updateTask.isPending || deleteTask.isPending);
  const visibleTasks = !includeCompleted ? tasks.filter(task => numbers.dirty(task) || !['completed', 'cancelled'].includes(task.statusCode) || [String(task.id), task.taskCode].includes(target ?? '')) : tasks;
  const hiddenCount = tasks.length - visibleTasks.length;
  const dirtyCreate = showAddDialog && JSON.stringify(formData) !== JSON.stringify(INITIAL_FORM);
  useSsooUnsavedChanges(dirtyCreate, createTask.isPending);
  const createExit = useSsooEditorExit({ scopeKey: showAddDialog ? `task-create:${projectId}` : null, dirty: dirtyCreate, busy: createTask.isPending });
  const closeCreate = () => { void createExit.requestExit(() => setShowAddDialog(false)); };
  const canChangeRow = canManageTasks && !updateTask.isPending && !deleteTask.isPending;
  const updateRow = async (task: TaskItem, data: UpdateTaskRequest) => {
    if (updateInFlight.current || !canChangeRow) return;
    updateInFlight.current = true;
    try { return await updateTask.mutateAsync({ projectId, taskId: String(task.id), data }); }
    finally { updateInFlight.current = false; }
  };
  const saveNumbers = async (task: TaskItem) => {
    if (updateInFlight.current || !canChangeRow || !numbers.dirty(task)) return;
    const payload = numbers.payload(task, effortTaskIds.has(String(task.id)));
    setNumberErrors(previous => ({ ...previous, [String(task.id)]: typeof payload === 'string' ? payload : '' }));
    if (typeof payload === 'string') return;
    try {
      const response = await updateRow(task, payload);
      if (response?.success && response.data) numbers.accept(task, response.data);
    } catch { /* Mutation notice and the unchanged draft remain available for retry. */ }
  };
  const changeRow = (task: TaskItem, data: UpdateTaskRequest) => { void updateRow(task, data).catch(() => {}); };
  const assigneeControl = (task: TaskItem) => (
    <TaskAssigneeSelect variant="gridCell" projectId={String(projectId)} value={task.assigneeUserId ? String(task.assigneeUserId) : null}
      label={task.assignee?.displayName || task.assignee?.userName} disabled={!canChangeRow}
      onChange={assigneeUserId => changeRow(task, { assigneeUserId })} />
  );
  const numberActions = (task: TaskItem) => <TaskNumberActions projectId={projectId} task={task} dirty={numbers.dirty(task)}
    busy={updateTask.isPending || deleteTask.isPending} disabled={!canManageTasks}
    error={numberErrors[String(task.id)]} remoteChanged={numbers.changedRemotely(task)}
    onSave={() => { void saveNumbers(task); }} onDiscard={() => {
      numbers.discard(task); setNumberErrors(previous => ({ ...previous, [String(task.id)]: '' }));
    }} />;
  const handleDelete = async (task: TaskItem) => {
    if (!canChangeRow || numbers.dirty(task)) return;
    const logs = effortLogs.filter(log => String(log.taskId) === String(task.id));
    const childCount = tasks.filter(item => String(item.parentTaskId) === String(task.id)).length;
    if (!await confirm({ title: '작업 삭제', description: `${task.taskName}을 삭제하면 연결된 공수 기록도 함께 삭제됩니다. 현재 공수 기록 ${logs.length}건, ${logs.reduce((total, log) => total + Number(log.actualHours), 0)}h입니다.${childCount ? ` 하위 작업 ${childCount}건은 유지되고 상위 연결이 해제됩니다.` : ''} 삭제할까요?`, confirmText: '작업 삭제', cancelText: '취소' })) return;
    if (!updateInFlight.current && !deleteTask.isPending && !numbers.dirty(task)) deleteTask.mutate({ projectId, taskId: String(task.id) });
  };
  const renderMutationNotice = (task: TaskItem) => <>
    {deleteTask.isError && deleteTask.variables?.taskId === String(task.id) && <SsooErrorNotice compact error={deleteTask.error} />}
    {updateTask.isError && updateTask.variables?.taskId === String(task.id) && <SsooErrorNotice compact error={updateTask.error} />}
  </>;
  return (<><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectAccessQuery, projectWbsQuery, projectTasksQuery, projectTaskEffortLogsQuery]}><><TargetItemNotice keys={tasks.flatMap(task => [String(task.id), task.taskCode])} />
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h3 className="text-sm font-semibold flex items-center gap-2">
        <ListTodo className="h-4 w-4" />
        작업 ({tasks.length})
      </h3>
      {canManageTasks && (
        <Button size="sm" onClick={handleOpenDialog} className="w-full sm:w-auto">
          <Plus className="h-4 w-4" />
          작업 추가
        </Button>
      )}
    </div>

    {settings.isError && <SsooErrorNotice as="p" compact>표시 설정을 확인하지 못해 모든 작업을 표시합니다. <Button variant="outline" size="sm" onClick={() => settings.refetch()}>다시 확인</Button></SsooErrorNotice>}
    {numbers.missing.map(({ task, values }) => <SsooErrorNotice key={String(task.id)} error={`${task.taskName}: 현재 목록에서 작업을 찾을 수 없습니다. 입력은 보존했으며 저장할 수 없습니다.`}>
      <p>진척률 {values.progressRate || '미입력'}% · 예상 공수 {values.estimatedHours || '미입력'}h · 실제 공수 {values.actualHours || '미입력'}h</p>
      <Button variant="outline" size="sm" onClick={() => void projectTasksQuery.refetch()}>작업 다시 조회</Button>
      <Button variant="outline" size="sm" disabled={updateTask.isPending || deleteTask.isPending} onClick={async () => {
        if (await confirm({ title: '숫자 변경 취소', description: `${task.taskName}의 보존된 숫자 입력을 버릴까요?`, confirmText: '변경 버리기', cancelText: '계속 보관' }) && !updateInFlight.current) numbers.discard(task);
      }}>입력 버리기</Button>
    </SsooErrorNotice>)}
    {hiddenCount > 0 && <div className="flex flex-wrap items-center gap-2 text-sm" role="status">완료·취소 작업 {hiddenCount}개 숨김
      <Button variant="outline" size="sm" onClick={() => setShowCompleted(true)}>완료·취소 작업 표시</Button>
    </div>}
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" size="sm" aria-pressed={includeCompleted} onClick={() => setShowCompleted(!includeCompleted)}>{includeCompleted ? '진행 작업만 보기' : '완료·취소 포함 보기'}</Button>
      <Button variant="ghost" size="sm" onClick={() => openTab({ menuCode: 'project.settings', menuId: 'project-settings', title: '프로젝트 사용 설정', path: '/project-settings' })}>계정 기본 표시 설정 열기</Button>
    </div>
    <SsooWorkspaceSection layout="scroll">{tasks.length === 0 ? (
      <div className="text-sm text-muted-foreground py-8 text-center">
        아직 등록된 작업이 없습니다.
      </div>
    ) : (
      <div className={styles.records}>
        <div className={`${styles.cards} space-y-3`}>
          {visibleTasks.map((task: TaskItem) => (
            <div key={String(task.id)} data-pms-item={task.taskCode} data-pms-item-id={String(task.id)} tabIndex={-1} className="rounded-lg border bg-card p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="text-xs font-mono text-muted-foreground">{task.taskCode}</div>
                  <div className="break-words text-sm font-semibold">{task.taskName}</div><p className="break-words text-xs text-muted-foreground">{task.assignee?.displayName || task.assignee?.userName || '담당자 미지정'} · {STATUS_LABELS[task.statusCode] ?? task.statusCode} · {formatTaskPeriod(task)}</p>{canManageTasks && <TaskRecordEditor projectId={projectId} item={task} wbsItems={wbsItems} disabled={!canChangeRow || numbers.dirty(task)} />}
                </div>
                {canManageTasks && (
                  <Button
                    variant="ghost"
                    size="gridAction"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    disabled={!canChangeRow || numbers.dirty(task)}
                    onClick={() => handleDelete(task)}
                  >
                    <Trash2 className="h-4 w-4" /> 삭제
                  </Button>
                )}
              </div>

              {numberActions(task)}{renderMutationNotice(task)}
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <TaskMetaField label="계획 구조">
                  <TaskWbsSelect
                    task={task}
                    wbsItems={wbsItems}
                    canManageTasks={canChangeRow}
                    onChange={(task, value) => changeRow(task, { wbsId: value === NO_WBS_VALUE ? null : value })}
                  />
                </TaskMetaField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TaskMetaField label="상태">
                    <TaskStatusSelect task={task} canManageTasks={canChangeRow} onChange={(task, statusCode) => changeRow(task, { statusCode })} />
                  </TaskMetaField>
                  <TaskMetaField label="진척률">
                    <TaskProgressControl value={numbers.values(task).progressRate} task={task} canManageTasks={canChangeRow} onChange={(task, value) => numbers.change(task, 'progressRate', value)} onSave={task => { void saveNumbers(task); }} />
                  </TaskMetaField>
                </div>
                <TaskMetaField label="예상/실제 공수">
                  <TaskEffortControl hasEffortLogs={effortTaskIds.has(String(task.id))} task={task} values={numbers.values(task)} canManageTasks={canChangeRow} onChange={numbers.change} onSave={task => { void saveNumbers(task); }} /><Button size="sm" variant="outline" onClick={() => openWork('tasks', 'effort', String(task.id))}>공수 기록 열기</Button>
                </TaskMetaField>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TaskMetaField label="담당자">
                    {assigneeControl(task)}
                  </TaskMetaField>
                  <TaskMetaField label="기간">
                    <span className="text-muted-foreground">{formatTaskPeriod(task)}</span>
                  </TaskMetaField>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className={`${styles.table} overflow-hidden rounded-lg border`}>
          <Table density="comfortable">
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="min-w-60 text-left font-medium">계획 구조</TableHead>
                <TableHead className="min-w-32 text-left font-medium">작업 코드</TableHead>
                <TableHead className="min-w-56 text-left font-medium">작업명</TableHead>
                <TableHead className="min-w-32 text-center font-medium">상태</TableHead>
                <TableHead className="min-w-44 text-center font-medium">진척률</TableHead>
                <TableHead className="min-w-56 text-center font-medium">공수</TableHead>
                <TableHead className="min-w-40 text-left font-medium">담당자</TableHead>
                <TableHead className="min-w-36 text-left font-medium">기간</TableHead>
                <TableHead className="text-left font-medium min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {visibleTasks.map((t: TaskItem) => (
                <TableRow key={String(t.id)} data-pms-item={t.taskCode} data-pms-item-id={String(t.id)} tabIndex={-1} className="hover:bg-muted/30 group">
                  <TableCell>
                    <TaskWbsSelect
                      task={t}
                      wbsItems={wbsItems}
                      canManageTasks={canChangeRow}
                      onChange={(task, value) => changeRow(task, { wbsId: value === NO_WBS_VALUE ? null : value })}
                    />
                  </TableCell>
                  <TableCell className="font-mono text-xs" style={{ paddingLeft: `${(t.depth * 16) + 12}px` }}>
                    {t.taskCode}
                  </TableCell>
                  <TableCell>{t.taskName}{canManageTasks && <TaskRecordEditor projectId={projectId} item={t} wbsItems={wbsItems} disabled={!canChangeRow || numbers.dirty(t)} />}</TableCell>
                  <TableCell layout="control" className="text-center">
                    <TaskStatusSelect task={t} canManageTasks={canChangeRow} onChange={(task, statusCode) => changeRow(task, { statusCode })} />
                  </TableCell>
                  <TableCell layout="control" className="text-center">
                    <div className="flex justify-center">
                      <TaskProgressControl value={numbers.values(t).progressRate} task={t} canManageTasks={canChangeRow} onChange={(task, value) => numbers.change(task, 'progressRate', value)} onSave={task => { void saveNumbers(task); }} />
                    </div>
                  </TableCell>
                  <TableCell layout="control">
                    <TaskEffortControl hasEffortLogs={effortTaskIds.has(String(t.id))} task={t} values={numbers.values(t)} canManageTasks={canChangeRow} onChange={numbers.change} onSave={task => { void saveNumbers(task); }} /><Button size="sm" variant="outline" onClick={() => openWork('tasks', 'effort', String(t.id))}>공수 기록 열기</Button>
                  </TableCell>
                  <TableCell layout="control" className="text-muted-foreground">{assigneeControl(t)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatTaskPeriod(t)}
                  </TableCell>
                  <TableCell>
                    {canManageTasks && (
                      <Button
                        variant="ghost"
                        size="gridAction"
                        className="text-muted-foreground hover:text-destructive"
                        disabled={!canChangeRow || numbers.dirty(t)}
                        onClick={() => handleDelete(t)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> 삭제
                      </Button>
                    )}
                    {numberActions(t)}{renderMutationNotice(t)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>
    )}</SsooWorkspaceSection>

  </>
    <Dialog open={showAddDialog} onOpenChange={next => { if (!next) closeCreate(); }}>
      <SsooWorkspaceDialogContent size="form">
        <DialogHeader>
          <DialogTitle>작업 추가</DialogTitle>
          <DialogDescription>프로젝트에 새 작업을 추가합니다.</DialogDescription>
        </DialogHeader>

        <fieldset disabled={createTask.isPending} className="space-y-4 py-2">
          <div className="grid gap-4 sm:grid-cols-3">
            <SsooField label="WBS 연결" group>{controlProps => (<Select value={formData.wbsId} onValueChange={(value) => setFormData({ ...formData, wbsId: value })}>
                <SelectTrigger {...controlProps}><SelectValue placeholder="미지정" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_WBS_VALUE}>미지정</SelectItem>
                  {wbsItems.map((wbs) => (
                    <SelectItem key={String(wbs.id)} value={String(wbs.id)}>
                      {wbs.wbsCode} · {wbs.wbsName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
            <SsooField label="작업 코드" required htmlFor={`pms-task-code-${projectId}`}><Input
                id={`pms-task-code-${projectId}`}
                placeholder="예: TASK-001"
                value={formData.taskCode}
                onChange={(e) => setFormData({ ...formData, taskCode: e.target.value })}
              /></SsooField>
            <SsooField label="작업명" required htmlFor={`pms-task-name-${projectId}`}><Input
                id={`pms-task-name-${projectId}`}
                placeholder="작업명 입력"
                value={formData.taskName}
                onChange={(e) => setFormData({ ...formData, taskName: e.target.value })}
              /></SsooField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <SsooField label="유형" group>{controlProps => (<Select value={formData.taskTypeCode} onValueChange={(v) => setFormData({ ...formData, taskTypeCode: v })}>
                <SelectTrigger {...controlProps}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_TYPE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
            <SsooField label="상태" group>{controlProps => (<Select value={formData.statusCode} onValueChange={(v) => setFormData({ ...formData, statusCode: v })}>
                <SelectTrigger {...controlProps}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
            <SsooField label="우선순위" group>{controlProps => (<Select value={formData.priorityCode} onValueChange={(v) => setFormData({ ...formData, priorityCode: v })}>
                <SelectTrigger {...controlProps}><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PRIORITY_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <SsooField label="진척률"><Input
                type="number"
                min={0}
                max={100}
                value={formData.progressRate}
                onChange={(e) => setFormData({ ...formData, progressRate: Math.min(100, Math.max(0, Number(e.target.value))) })}
              /></SsooField>
            <SsooField label="시작일"><Input
                type="date"
                value={formData.plannedStartAt}
                onChange={(e) => setFormData({ ...formData, plannedStartAt: e.target.value })}
              /></SsooField>
            <SsooField label="종료일"><Input
                type="date"
                value={formData.plannedEndAt}
                onChange={(e) => setFormData({ ...formData, plannedEndAt: e.target.value })}
              /></SsooField>
            <SsooField label="예상 공수"><Input
                type="number"
                min={0}
                step={0.5}
                value={formData.estimatedHours}
                onChange={(e) => setFormData({ ...formData, estimatedHours: e.target.value })}
              /></SsooField>
          </div>
        </fieldset>

        <div className="space-y-2"><span className="text-sm font-medium">담당자</span>
          <TaskAssigneeSelect disabled={createTask.isPending} projectId={String(projectId)} value={formData.assigneeUserId} onChange={(assigneeUserId) => setFormData({ ...formData, assigneeUserId })} />
        </div>
        {createTask.isError && <SsooErrorNotice as="p" compact error={createTask.error} message={`작업을 등록하지 못했습니다. ${getSsooErrorMessage(createTask.error)}`} />}
        <DialogFooter>
          <Button variant="outline" onClick={closeCreate} className="w-full sm:w-auto">취소</Button>
          <Button
            onClick={handleCreate}
            disabled={!formData.taskCode.trim() || !formData.taskName.trim() || createTask.isPending || !canManageTasks}
            className="w-full sm:w-auto"
          >
            {createTask.isPending ? '저장 중...' : '저장'}
          </Button>
        </DialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></QueryReadState>{createExit.dialog}</>);
}


function TaskNumberActions({ projectId, task, dirty, busy, disabled, error, remoteChanged, onSave, onDiscard }: {
  projectId: number; task: TaskItem; dirty: boolean; busy: boolean; disabled: boolean;
  error?: string; remoteChanged: boolean; onSave: () => void; onDiscard: () => void;
}) {
  const exit = useSsooEditorExit({ scopeKey: `${projectId}:task-numbers:${task.id}`, dirty, busy });
  return <>
    {dirty && <div className="flex flex-wrap gap-2" role="group" aria-label={`${task.taskName} 숫자 변경`}>
      <Button size="sm" disabled={disabled || busy} onClick={onSave}>{busy ? '저장 중…' : '변경 저장'}</Button>
      <Button size="sm" variant="outline" onClick={() => { void exit.requestExit(onDiscard, {
        title: '숫자 변경 취소', description: `${task.taskName}의 진행률·공수 입력을 버릴까요?`,
        confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true,
      }); }}>취소</Button>
    </div>}
    {remoteChanged && dirty && <p role="status" className="text-sm text-muted-foreground">서버 값이 변경되었습니다. 현재 입력은 유지됩니다. 저장하면 수정한 숫자만 반영합니다.</p>}
    {error && <SsooErrorNotice compact>{error}</SsooErrorNotice>}
    {exit.dialog}
  </>;
}
