'use client';

import { useEffect, useRef, useState } from 'react';
import { useSsooUnsavedChanges } from '@ssoo/web-shell';
import type { TaskItem, UpdateTaskRequest } from '@/lib/api/endpoints/projects';

export type TaskNumberField = 'progressRate' | 'estimatedHours' | 'actualHours';
export type TaskNumberValues = Record<TaskNumberField, string>;
interface TaskNumberDraft { baseline: TaskNumberValues; value: TaskNumberValues; incoming: string; task: TaskItem }
const fields: TaskNumberField[] = ['progressRate', 'estimatedHours', 'actualHours'];
const read = (task: TaskItem): TaskNumberValues => ({
  progressRate: String(task.progressRate), estimatedHours: String(task.estimatedHours ?? ''), actualHours: String(task.actualHours ?? ''),
});
const isDirty = (draft: TaskNumberDraft) => fields.some(field => draft.value[field] !== draft.baseline[field]);

/** One business draft per task, shared by the table and mobile card. */
export function useTaskNumberDrafts(tasks: TaskItem[], busy: boolean) {
  const [drafts, setDrafts] = useState<Record<string, TaskNumberDraft>>({});
  const latest = useRef(drafts);
  latest.current = drafts;
  const update = (next: Record<string, TaskNumberDraft>) => { latest.current = next; setDrafts(next); };
  useEffect(() => {
    setDrafts(previous => {
      let next = previous;
      for (const task of tasks) {
        const id = String(task.id), draft = previous[id];
        if (draft && !isDirty(draft) && JSON.stringify(read(task)) !== draft.incoming) {
          if (next === previous) next = { ...previous };
          delete next[id];
        }
      }
      return next;
    });
  }, [tasks]);
  useSsooUnsavedChanges(Object.values(drafts).some(isDirty), busy);
  const discard = (task: TaskItem) => { const next = { ...latest.current }; delete next[String(task.id)]; update(next); };
  return {
    missing: Object.values(drafts).filter(draft => isDirty(draft) && !tasks.some(task => String(task.id) === String(draft.task.id))).map(draft => ({ task: draft.task, values: draft.value })),
    values: (task: TaskItem) => drafts[String(task.id)]?.value ?? read(task),
    dirty: (task: TaskItem) => Boolean(latest.current[String(task.id)] && isDirty(latest.current[String(task.id)])),
    changedRemotely: (task: TaskItem) => {
      const draft = drafts[String(task.id)];
      return Boolean(draft && isDirty(draft) && JSON.stringify(read(task)) !== draft.incoming);
    },
    change: (task: TaskItem, field: TaskNumberField, value: string) => {
      const id = String(task.id), baseline = read(task);
      const draft = latest.current[id] ?? { baseline, value: baseline, incoming: JSON.stringify(baseline), task };
      update({ ...latest.current, [id]: { ...draft, value: { ...draft.value, [field]: value } } });
    },
    discard,
    payload: (task: TaskItem, hasEffortLogs: boolean): UpdateTaskRequest | string => {
      const draft = latest.current[String(task.id)];
      if (!draft) return {};
      const payload: UpdateTaskRequest = {};
      for (const field of fields) {
        if (draft.value[field] === draft.baseline[field]) continue;
        if (field === 'actualHours' && hasEffortLogs) return '공수 기록이 생겼습니다. 직접 입력을 취소하고 공수 기록에서 변경해 주세요.';
        const value = draft.value[field].trim();
        if (field === 'progressRate') {
          const number = Number(value);
          if (!value || !Number.isFinite(number) || number < 0 || number > 100) return '진척률은 0부터 100까지 입력해 주세요.';
          payload.progressRate = number;
        } else {
          const number = Number(value);
          if (value && (!Number.isFinite(number) || number < 0)) return '공수는 0 이상으로 입력해 주세요.';
          payload[field] = value ? Math.round(number * 10) / 10 : null;
        }
      }
      return payload;
    },
    accept: (task: TaskItem, saved: TaskItem) => {
      const value = read(saved);
      update({ ...latest.current, [String(task.id)]: { baseline: value, value, incoming: JSON.stringify(read(task)), task: saved } });
    },
  };
}
