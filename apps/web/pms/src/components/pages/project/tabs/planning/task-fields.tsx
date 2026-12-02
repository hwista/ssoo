import type { TaskNumberValues } from '@/hooks/useTaskNumberDrafts';
import { type ReactNode } from 'react';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { TaskEffortLogItem, TaskItem, WbsItem } from '@/lib/api/endpoints/projects';
import { formatPmsDate, formatPmsNumber } from '@/lib/pms-format';
export const NO_WBS_VALUE = '__none__';

export const NO_TASK_VALUE = '__none_task__';

export const STATUS_LABELS: Record<string, string> = {
  not_started: '미착수',
  in_progress: '진행중',
  completed: '완료',
  on_hold: '보류',
  cancelled: '취소',
};

export const TASK_TYPE_OPTIONS = [
  { value: 'analysis', label: '분석' },
  { value: 'design', label: '설계' },
  { value: 'development', label: '개발' },
  { value: 'test', label: '테스트' },
  { value: 'deployment', label: '배포' },
  { value: 'review', label: '리뷰' },
  { value: 'management', label: '관리' },
  { value: 'meeting', label: '회의' },
  { value: 'documentation', label: '문서화' },
];

export const WORK_TYPE_OPTIONS = [
  { value: 'execution', label: '실행' },
  { value: 'meeting', label: '회의' },
  { value: 'review', label: '검토' },
  { value: 'support', label: '지원' },
  { value: 'rework', label: '재작업' },
  { value: 'management', label: '관리' },
];

export const PRIORITY_OPTIONS = [
  { value: 'critical', label: '긴급' },
  { value: 'high', label: '높음' },
  { value: 'normal', label: '보통' },
  { value: 'low', label: '낮음' },
];

export const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }));

export interface TaskFormState {
  assigneeUserId: string | null;
  wbsId: string;
  taskCode: string;
  taskName: string;
  taskTypeCode: string;
  statusCode: string;
  priorityCode: string;
  progressRate: number;
  estimatedHours: string;
  plannedStartAt: string;
  plannedEndAt: string;
}

export interface EffortLogFormState {
  taskId: string;
  workDate: string;
  actualHours: string;
  workTypeCode: string;
  summary: string;
}

export const INITIAL_FORM: TaskFormState = {
  assigneeUserId: null,
  wbsId: NO_WBS_VALUE,
  taskCode: '',
  taskName: '',
  taskTypeCode: 'development',
  statusCode: 'not_started',
  priorityCode: 'normal',
  progressRate: 0,
  estimatedHours: '',
  plannedStartAt: '',
  plannedEndAt: '',
};

export function getTodayInputDate() {
  return new Date().toISOString().slice(0, 10);
}

export function createInitialEffortLogForm(task?: TaskItem): EffortLogFormState {
  return {
    taskId: task ? String(task.id) : NO_TASK_VALUE,
    workDate: getTodayInputDate(),
    actualHours: '',
    workTypeCode: 'execution',
    summary: '',
  };
}

export interface TaskMetaFieldProps {
  label: string;
  children: ReactNode;
}

export function formatTaskDate(value?: string | null) {
  return formatPmsDate(value, '');
}

export function formatTaskPeriod(task: TaskItem) {
  const startDate = formatTaskDate(task.plannedStartAt);
  const endDate = formatTaskDate(task.plannedEndAt);
  if (startDate && endDate) return `${startDate} ~ ${endDate}`;
  return startDate || endDate || '-';
}

export function toTaskHours(value: number | string | null | undefined): number | null {
  if (value === null || value === undefined || value === '') return null;
  const numberValue = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numberValue)) return null;
  return Math.round(Math.max(0, numberValue) * 10) / 10;
}

export function formatTaskHours(value: number | string | null | undefined, fallback = '-') {
  const hours = toTaskHours(value);
  return hours === null ? fallback : `${formatPmsNumber(hours)}h`;
}

export function formatTaskHoursVariance(value: number) {
  const sign = value > 0 ? '+' : '';
  return `${sign}${formatPmsNumber(value)}h`;
}

export function getWorkTypeLabel(value: string) {
  if (value === 'opening_balance') return '이전 직접 입력';
  return WORK_TYPE_OPTIONS.find((option) => option.value === value)?.label ?? value;
}

export function getEffortLogTaskLabel(log: TaskEffortLogItem) {
  if (log.task) {
    return `${log.task.taskCode} · ${log.task.taskName}`;
  }

  return `작업 ${String(log.taskId)}`;
}

export function getEffortLogUserLabel(log: TaskEffortLogItem) {
  return log.user?.displayName || log.user?.userName || '-';
}

export function sumTaskHours(tasks: TaskItem[], field: 'estimatedHours' | 'actualHours') {
  const sum = tasks.reduce((total, task) => total + (toTaskHours(task[field]) ?? 0), 0);
  return Math.round(sum * 10) / 10;
}

export function TaskMetaField({ label, children }: TaskMetaFieldProps) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm">{children}</div>
    </div>
  );
}

export interface TaskWbsSelectProps {
  task: TaskItem;
  wbsItems: WbsItem[];
  canManageTasks: boolean;
  onChange: (task: TaskItem, wbsId: string) => void;
}

export function TaskWbsSelect({ task, wbsItems, canManageTasks, onChange }: TaskWbsSelectProps) {
  return (
    <Select
      value={task.wbsId ? String(task.wbsId) : NO_WBS_VALUE}
      onValueChange={(value) => onChange(task, value)}
      disabled={!canManageTasks}
    >
      <SelectTrigger size="gridAction" className="min-w-0 md:min-w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_WBS_VALUE}>미지정</SelectItem>
        {wbsItems.map((wbs) => (
          <SelectItem key={String(wbs.id)} value={String(wbs.id)}>
            {wbs.wbsCode} · {wbs.wbsName}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export interface TaskStatusSelectProps {
  task: TaskItem;
  canManageTasks: boolean;
  onChange: (task: TaskItem, statusCode: string) => void;
}

export function TaskStatusSelect({ task, canManageTasks, onChange }: TaskStatusSelectProps) {
  return (
    <Select
      value={task.statusCode}
      onValueChange={(value) => onChange(task, value)}
      disabled={!canManageTasks}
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

export interface TaskProgressControlProps {
  task: TaskItem;
  canManageTasks: boolean;
  value: string;
  onChange: (task: TaskItem, progressRate: string) => void;
  onSave: (task: TaskItem) => void;
}

export function TaskProgressControl({ task, value, canManageTasks, onChange, onSave }: TaskProgressControlProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-full min-w-16 overflow-hidden rounded-full bg-muted md:w-16">
        <div className="h-full rounded-full bg-ssoo-info" style={{ width: `${task.progressRate}%` }} />
      </div>
      <Input
        variant="gridCell"
        type="number"
        min={0}
        max={100}
        aria-label={`${task.taskName} 진척률`}
        value={value}
        disabled={!canManageTasks}
        onChange={(event) => onChange(task, event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); onSave(task); } }}
        className="w-16 text-center md:w-14"
      />
      <span className="text-xs text-muted-foreground">%</span>
    </div>
  );
}

export interface TaskEffortControlProps {
  hasEffortLogs: boolean;
  task: TaskItem;
  canManageTasks: boolean;
  values: TaskNumberValues;
  onChange: (task: TaskItem, field: 'estimatedHours' | 'actualHours', value: string) => void;
  onSave: (task: TaskItem) => void;
}

export function TaskEffortControl({ task, values, canManageTasks, hasEffortLogs, onChange, onSave }: TaskEffortControlProps) {
  return (
    <div className="grid min-w-48 grid-cols-2 gap-2">
      <div className="space-y-1">
        <div className="text-caption-2xs font-medium text-muted-foreground">예상</div>
        <div className="flex items-center gap-1">
          <Input
            variant="gridCell"
            type="number"
            min={0}
            step={0.5}
            aria-label={`${task.taskName} 예상 공수`}
            value={values.estimatedHours}
            disabled={!canManageTasks}
            onChange={(event) => onChange(task, 'estimatedHours', event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); onSave(task); } }}
            className="min-w-0 text-right"
          />
          <span className="text-xs text-muted-foreground">h</span>
        </div>
      </div>
      <div className="space-y-1">
        <div className="text-caption-2xs font-medium text-muted-foreground">{hasEffortLogs ? '실제 (기록 합계)' : '실제 (직접 입력)'}</div>
        <div className="flex items-center gap-1">
          <Input
            variant="gridCell"
            type="number"
            min={0}
            step={0.5}
            aria-label={`${task.taskName} 실제 공수`}
            value={hasEffortLogs ? (task.actualHours ?? '') : values.actualHours}
            disabled={!canManageTasks || hasEffortLogs}
            onChange={(event) => onChange(task, 'actualHours', event.target.value)}
            onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); onSave(task); } }}
            className="min-w-0 text-right"
          />
          <span className="text-xs text-muted-foreground">h</span>
        </div>
      </div>
    </div>
  );
}
