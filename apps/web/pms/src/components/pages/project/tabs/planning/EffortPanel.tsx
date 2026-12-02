'use client';
import { SsooField } from '@ssoo/web-shell';
import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { SsooWorkspaceSection } from '@ssoo/web-shell';

import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useConfirmStore, useTabStore } from '@/stores';
import { TargetItemNotice } from '../../TargetItemNotice';

import { Checkbox } from '@/components/ui/checkbox';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { useRef, useState } from 'react';
import { CalendarClock, Clock3, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useProjectAccess, useProjectTasks, useProjectTaskEffortLogs, useCreateTaskEffortLog, useDeleteTaskEffortLog, useUpdateTaskEffortLog } from '@/hooks/queries/useProjects';
import type { CreateTaskEffortLogRequest, TaskEffortLogItem } from '@/lib/api/endpoints/projects';
import { formatPmsNumber } from '@/lib/pms-format';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { EffortLogFormState, createInitialEffortLogForm, sumTaskHours, toTaskHours, NO_TASK_VALUE, formatTaskHours, formatTaskHoursVariance, formatTaskDate, getEffortLogTaskLabel, getWorkTypeLabel, getEffortLogUserLabel, WORK_TYPE_OPTIONS } from './task-fields';
export function EffortPanel({ projectId }: { projectId: number }) {
  const confirm = useConfirmStore(state => state.confirm);
  const [requestedEffortPage, setEffortPage] = useState(1);
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectTasksQuery = useProjectTasks(projectId);
  const { data } = projectTasksQuery;
  const projectTaskEffortLogsQuery = useProjectTaskEffortLogs(projectId);
  const { data: effortLogResponse, isLoading: isEffortLogsLoading } = projectTaskEffortLogsQuery;
  const tasks = data?.data ?? [];
  const tab = useCurrentTab();
  const target = tab?.params?.targetItemCode;
  const targetTask = tasks.find(task => String(task.id) === target || task.taskCode === target);
  const scopeTasks = target ? tasks.filter(task => task === targetTask) : tasks;
  const allEffortLogs = effortLogResponse?.data ?? [];
  const effortLogs = target ? allEffortLogs.filter(log => String(log.taskId) === String(targetTask?.id)) : allEffortLogs;
  const effortPage = Math.min(requestedEffortPage, Math.max(1, Math.ceil(effortLogs.length / 10)));
  const canManageTasks = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageTasks ?? false);
  const createTaskEffortLog = useCreateTaskEffortLog();
  const updateTaskEffortLog = useUpdateTaskEffortLog();
  const [editingEffortLog, setEditingEffortLog] = useState<TaskEffortLogItem | null>(null);
  const deleteTaskEffortLog = useDeleteTaskEffortLog();
  const [preserveManual, setPreserveManual] = useState(false);
  const [showEffortDialog, setShowEffortDialog] = useState(false);
  const [effortFormData, setEffortFormData] = useState<EffortLogFormState>(() => (
    createInitialEffortLogForm()
  ));
  const effortBaseline = useRef(effortFormData);
  const savingEffort = useRef(false);
  const effortBusy = createTaskEffortLog.isPending || updateTaskEffortLog.isPending;
  const effortDirty = showEffortDialog && (JSON.stringify(effortFormData) !== JSON.stringify(effortBaseline.current) || preserveManual);
  useSsooUnsavedChanges(effortDirty, effortBusy);
  const effortExit = useSsooEditorExit({ scopeKey: showEffortDialog ? `effort:${projectId}:${editingEffortLog?.effortLogId ?? 'new'}` : null, dirty: effortDirty, busy: effortBusy });
  const closeEffort = () => { void effortExit.requestExit(() => setShowEffortDialog(false)); };
  const effortTaskIds = new Set(allEffortLogs.map(log => String(log.taskId)));
  const selectedEffortTask = tasks.find(task => String(task.id) === effortFormData.taskId);
  const manualHoursToPreserve = selectedEffortTask && !effortTaskIds.has(String(selectedEffortTask.id)) ? Number(selectedEffortTask.actualHours ?? 0) : 0;
  const estimatedHours = sumTaskHours(scopeTasks, 'estimatedHours');
  const actualHours = sumTaskHours(scopeTasks, 'actualHours');
  const effortVariance = Math.round((actualHours - estimatedHours) * 10) / 10;
  const effortCompletionRate = estimatedHours > 0 ? Math.round((actualHours / estimatedHours) * 100) : 0;
  const missingActualHoursCount = scopeTasks.filter((task) => (
    task.statusCode !== 'cancelled' && toTaskHours(task.actualHours) === null
  )).length;
  const loggedActualHours = Math.round(effortLogs.reduce((total, log) => (
    total + (toTaskHours(log.actualHours) ?? 0)
  ), 0) * 10) / 10;
  const latestEffortWorkDate = effortLogs[0]?.workDate ?? null;
  const handleOpenEffortDialog = () => {
    if (savingEffort.current || effortBusy) return;
    createTaskEffortLog.reset();
    updateTaskEffortLog.reset();
    const defaultTask = targetTask ?? (target ? undefined : tasks.find((task) => task.statusCode !== 'cancelled') ?? tasks[0]);
    effortBaseline.current = createInitialEffortLogForm(defaultTask);
    setEffortFormData(effortBaseline.current);
    setEditingEffortLog(null);
    setPreserveManual(false);
    setShowEffortDialog(true);
  };
  const handleCreateEffortLog = async () => {
    if (savingEffort.current || effortBusy || !canManageTasks) return;
    const actualHoursValue = toTaskHours(effortFormData.actualHours);
    if (effortFormData.taskId === NO_TASK_VALUE || !actualHoursValue || actualHoursValue <= 0) return;

    const selectedTask = tasks.find((task) => String(task.id) === effortFormData.taskId);
    if (!selectedTask) return;
    const payload: CreateTaskEffortLogRequest = {
      taskId: effortFormData.taskId,
      ...(preserveManual ? { carryForwardManualHours: manualHoursToPreserve } : {}),
      ...(selectedTask?.assigneeUserId ? { userId: String(selectedTask.assigneeUserId) } : {}),
      workDate: effortFormData.workDate,
      actualHours: actualHoursValue,
      workTypeCode: effortFormData.workTypeCode,
      summary: effortFormData.summary.trim() || null,
    };

    savingEffort.current = true;
    try {
      if (editingEffortLog) await updateTaskEffortLog.mutateAsync({
        projectId, effortLogId: String(editingEffortLog.effortLogId), data: {
          workDate: payload.workDate, actualHours: payload.actualHours, summary: payload.summary,
          workTypeCode: payload.workTypeCode,
        }
      });
      else await createTaskEffortLog.mutateAsync({ projectId, data: payload });
    } catch { return; } finally { savingEffort.current = false; }
    setShowEffortDialog(false);
    setEffortFormData(createInitialEffortLogForm(selectedTask));
  };
  const handleEditEffortLog = (log: TaskEffortLogItem) => {
    if (savingEffort.current || effortBusy) return;
    createTaskEffortLog.reset();
    updateTaskEffortLog.reset();
    setEditingEffortLog(log);
    effortBaseline.current = { taskId: String(log.taskId), workDate: log.workDate.slice(0, 10), actualHours: String(log.actualHours), workTypeCode: log.workTypeCode, summary: log.summary ?? '' };
    setEffortFormData(effortBaseline.current);
    setPreserveManual(false);
    setShowEffortDialog(true);
  };
  const handleDeleteEffortLog = async (log: TaskEffortLogItem) => {
    if (!await confirm({ title: '공수 기록 삭제', description: `${getEffortLogTaskLabel(log)}의 ${formatTaskDate(log.workDate)} 기록을 삭제하면 실제 공수에서 ${formatTaskHours(log.actualHours, '0h')}가 빠집니다. 삭제할까요?`, confirmText: '공수 기록 삭제', cancelText: '취소' })) return;
    deleteTaskEffortLog.mutate({
      projectId,
      effortLogId: String(log.effortLogId),
    });
  };
  const renderDeleteNotice = (log: TaskEffortLogItem) => deleteTaskEffortLog.isError && deleteTaskEffortLog.variables?.effortLogId === String(log.effortLogId)
    ? <SsooErrorNotice compact error={deleteTaskEffortLog.error} /> : null;
  return (<><QueryReadState layout="workspace" queries={[projectAccessQuery, projectTasksQuery, projectTaskEffortLogsQuery]}><>
    <TargetItemNotice keys={tasks.flatMap(task => [String(task.id), task.taskCode])} />
    {target && <div className="flex flex-wrap items-center gap-2 text-sm"><span>작업: {targetTask?.taskName ?? '조회할 수 없음'}</span><Button variant="outline" size="sm" onClick={() => tab && useTabStore.getState().updateTabParams(tab.id, { targetItemCode: '' })}>모든 작업 기록</Button></div>}

    <SsooWorkspaceSection layout="workspace" data-testid="pms-task-effort-log-panel">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-ssoo-info" />
          <h3 className="text-sm font-semibold">일일 공수 기록</h3>
        </div>
        {canManageTasks && (
          <Button
            size="sm"
            onClick={handleOpenEffortDialog}
            disabled={tasks.length === 0 || Boolean(target && !targetTask)}
            className="w-full sm:w-auto"
          >
            <Plus className="h-4 w-4" />
            공수 기록 추가
          </Button>
        )}
      </div>
      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="rounded-md border bg-muted/30 px-3 py-2">
          <div className="text-caption-2xs font-medium text-muted-foreground">기록 공수</div>
          <div className="mt-1 text-base font-semibold">{formatTaskHours(loggedActualHours, '0h')}</div>
        </div>
        <div className="rounded-md border bg-muted/30 px-3 py-2">
          <div className="text-caption-2xs font-medium text-muted-foreground">기록 건수</div>
          <div className="mt-1 text-base font-semibold">{formatPmsNumber(effortLogs.length)}건</div>
        </div>
        <div className="rounded-md border bg-muted/30 px-3 py-2">
          <div className="text-caption-2xs font-medium text-muted-foreground">최근 작업일</div>
          <div className="mt-1 text-base font-semibold">{formatTaskDate(latestEffortWorkDate) || '-'}</div>
        </div>
      </div>
      <SsooWorkspaceSection layout="scroll">{isEffortLogsLoading ? (
        <div className="py-4 text-sm text-muted-foreground">로딩 중...</div>
      ) : effortLogs.length === 0 ? (
        <div className="py-4 text-center text-sm text-muted-foreground">등록된 공수 기록이 없습니다.</div>
      ) : (
        <>
          <div className="space-y-3 md:hidden">
            {effortLogs.slice((effortPage - 1) * 10, effortPage * 10).map((log) => (
              <div key={String(log.effortLogId)} className="rounded-lg border bg-card p-3 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="text-xs text-muted-foreground">{formatTaskDate(log.workDate)}</div>
                    <div className="break-words text-sm font-semibold">{getEffortLogTaskLabel(log)}</div>
                    <div className="text-xs text-muted-foreground">
                      {getWorkTypeLabel(log.workTypeCode)} · {getEffortLogUserLabel(log)}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="text-sm font-semibold">{formatTaskHours(log.actualHours, '0h')}</div>
                    {canManageTasks && <Button variant="outline" size="sm" onClick={() => handleEditEffortLog(log)}>수정</Button>}
                    {canManageTasks && (
                      <Button
                        variant="ghost"
                        size="gridAction"
                        className="mt-1 text-muted-foreground hover:text-destructive"
                        onClick={() => handleDeleteEffortLog(log)}
                        disabled={deleteTaskEffortLog.isPending}
                      >
                        <Trash2 className="h-4 w-4" /> 삭제
                      </Button>
                    )}
                  </div>
                </div>
                {renderDeleteNotice(log)}
                {log.summary && <div className="mt-2 text-xs text-muted-foreground">{log.summary}</div>}
              </div>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-lg border md:block">
            <Table density="comfortable" data-testid="pms-task-effort-log-table">
              <TableHeader className="bg-muted/50">
                <TableRow>
                  <TableHead className="text-left font-medium">작업일</TableHead>
                  <TableHead className="text-left font-medium">작업</TableHead>
                  <TableHead className="text-left font-medium">유형</TableHead>
                  <TableHead className="text-left font-medium">담당</TableHead>
                  <TableHead className="text-right font-medium">공수</TableHead>
                  <TableHead className="text-left font-medium">요약</TableHead>
                  <TableHead className="min-w-28 text-left font-medium">작업</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y">
                {effortLogs.slice((effortPage - 1) * 10, effortPage * 10).map((log) => (
                  <TableRow key={String(log.effortLogId)} className="group hover:bg-muted/30">
                    <TableCell className="text-xs text-muted-foreground">{formatTaskDate(log.workDate)}</TableCell>
                    <TableCell>{getEffortLogTaskLabel(log)}</TableCell>
                    <TableCell className="text-muted-foreground">{getWorkTypeLabel(log.workTypeCode)}</TableCell>
                    <TableCell className="text-muted-foreground">{getEffortLogUserLabel(log)}</TableCell>
                    <TableCell className="text-right font-medium">{formatTaskHours(log.actualHours, '0h')}</TableCell>
                    <TableCell className="max-w-64 truncate text-muted-foreground">{log.summary || '-'}</TableCell>
                    <TableCell>
                      {canManageTasks && <Button variant="outline" size="sm" onClick={() => handleEditEffortLog(log)}>수정</Button>}
                      {canManageTasks && (
                        <Button
                          variant="ghost"
                          size="gridAction"
                          className="text-muted-foreground hover:text-destructive"
                          onClick={() => handleDeleteEffortLog(log)}
                          disabled={deleteTaskEffortLog.isPending}
                        >
                          <Trash2 className="h-3.5 w-3.5" /> 삭제
                        </Button>
                      )}
                      {renderDeleteNotice(log)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}</SsooWorkspaceSection>
    </SsooWorkspaceSection>

    <div className="flex items-center gap-3 text-sm"><span>전체 {effortLogs.length}건 · {effortPage}페이지</span>
      <Button variant="outline" size="sm" disabled={effortPage <= 1} onClick={() => setEffortPage(page => page - 1)}>이전 공수</Button>
      <Button variant="outline" size="sm" disabled={effortPage * 10 >= effortLogs.length} onClick={() => setEffortPage(page => page + 1)}>다음 공수</Button>
    </div></>
    <section className="rounded-lg border bg-card p-4 shadow-sm" data-testid="pms-task-effort-summary">
      <div className="mb-3 flex items-center gap-2">
        <Clock3 className="h-4 w-4 text-ssoo-info" />
        <h3 className="text-sm font-semibold">공수 요약</h3>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-md border bg-muted/30 px-3 py-2">
          <div className="text-caption-2xs font-medium text-muted-foreground">예상 공수</div>
          <div className="mt-1 text-base font-semibold">{formatTaskHours(estimatedHours, '0h')}</div>
        </div>
        <div className="rounded-md border bg-muted/30 px-3 py-2">
          <div className="text-caption-2xs font-medium text-muted-foreground">실제 공수</div>
          <div className="mt-1 text-base font-semibold">{formatTaskHours(actualHours, '0h')}</div>
        </div>
        <div className="rounded-md border bg-muted/30 px-3 py-2">
          <div className="text-caption-2xs font-medium text-muted-foreground">소진율</div>
          <div className="mt-1 text-base font-semibold">{formatPmsNumber(effortCompletionRate)}%</div>
        </div>
        <div className="rounded-md border bg-muted/30 px-3 py-2">
          <div className="text-caption-2xs font-medium text-muted-foreground">차이/미기입</div>
          <div className="mt-1 text-base font-semibold">
            {formatTaskHoursVariance(effortVariance)} · {formatPmsNumber(missingActualHoursCount)}건
          </div>
        </div>
      </div>
    </section>

    <Dialog open={showEffortDialog} onOpenChange={open => { if (!open) closeEffort(); }}>
      <SsooWorkspaceDialogContent size="form"
        data-testid="pms-task-effort-log-dialog"
      >
        <DialogHeader>
          <DialogTitle>{editingEffortLog ? '공수 기록 수정' : '공수 기록 추가'}</DialogTitle>
          <DialogDescription>작업별 일일 공수를 기록합니다.</DialogDescription>
        </DialogHeader>

        <fieldset disabled={effortBusy} className="space-y-4 py-2">
          <SsooField label="작업" required group>{controlProps => (<Select required
              disabled={!!editingEffortLog} value={effortFormData.taskId}
              onValueChange={(value) => setEffortFormData({ ...effortFormData, taskId: value })}
            >
              <SelectTrigger {...controlProps}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tasks.length === 0 ? (
                  <SelectItem value={NO_TASK_VALUE}>작업 없음</SelectItem>
                ) : (
                  tasks.map((task) => (
                    <SelectItem key={String(task.id)} value={String(task.id)}>
                      {task.taskCode} · {task.taskName}
                    </SelectItem>
                  ))
                )}
              </SelectContent>
            </Select>)}</SsooField>

          <div className="grid gap-4 sm:grid-cols-3">
            <SsooField label="작업일" required htmlFor={`pms-effort-date-${projectId}`}><Input
                id={`pms-effort-date-${projectId}`}
                type="date"
                value={effortFormData.workDate}
                onChange={(event) => setEffortFormData({ ...effortFormData, workDate: event.target.value })}
              /></SsooField>
            <SsooField label="공수" required htmlFor={`pms-effort-hours-${projectId}`}><Input
                id={`pms-effort-hours-${projectId}`}
                type="number"
                min={0.5}
                max={editingEffortLog?.workTypeCode === 'opening_balance' ? undefined : 24}
                step={0.5}
                value={effortFormData.actualHours}
                onChange={(event) => setEffortFormData({ ...effortFormData, actualHours: event.target.value })}
              /></SsooField>
            <SsooField label="유형" group>{controlProps => (<Select
                disabled={editingEffortLog?.workTypeCode === 'opening_balance'} value={effortFormData.workTypeCode}
                onValueChange={(value) => setEffortFormData({ ...effortFormData, workTypeCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {editingEffortLog?.workTypeCode === 'opening_balance' && <SelectItem value="opening_balance">이전 직접 입력</SelectItem>}
                  {WORK_TYPE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
          </div>

          <SsooField label="요약" htmlFor={`pms-effort-summary-${projectId}`}><Input
              id={`pms-effort-summary-${projectId}`}
              value={effortFormData.summary}
              onChange={(event) => setEffortFormData({ ...effortFormData, summary: event.target.value })}
              placeholder="수행 내용"
            /></SsooField>
        </fieldset>

        {manualHoursToPreserve > 0 && <label className="flex items-start gap-2 rounded border p-3 text-sm">
          <Checkbox disabled={effortBusy} checked={preserveManual} onCheckedChange={checked => setPreserveManual(checked === true)} />
          기존 직접 입력 {manualHoursToPreserve}h를 이전 누적 공수로 보존합니다. 이후 실제 공수는 기록 합계로 계산됩니다.
        </label>}
        {editingEffortLog && updateTaskEffortLog.isError && <SsooErrorNotice>공수 변경을 저장하지 못했습니다. 입력은 유지됩니다. {updateTaskEffortLog.error.message}</SsooErrorNotice>}
        {!editingEffortLog && createTaskEffortLog.isError && <SsooErrorNotice>공수를 저장하지 못했습니다. 입력은 유지됩니다. {createTaskEffortLog.error.message}</SsooErrorNotice>}
        <DialogFooter>
          <Button
            variant="outline"
            onClick={closeEffort}
            className="w-full sm:w-auto"
          >
            취소
          </Button>
          <Button
            onClick={handleCreateEffortLog}
            disabled={
              !canManageTasks
              || effortFormData.taskId === NO_TASK_VALUE
              || !effortFormData.workDate
              || !toTaskHours(effortFormData.actualHours)
              || (manualHoursToPreserve > 0 && !preserveManual)
              || createTaskEffortLog.isPending || updateTaskEffortLog.isPending
            }
            className="w-full sm:w-auto"
          >
            {createTaskEffortLog.isPending ? '저장 중...' : '저장'}
          </Button>
        </DialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></QueryReadState>{effortExit.dialog}</>);
}
