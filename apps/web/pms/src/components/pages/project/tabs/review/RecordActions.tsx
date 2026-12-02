'use client';
import { IssueRecordEditor } from '../control/RecordEditors';
import { NativeSelect } from '@ssoo/web-ui';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { Button } from '@/components/ui/button';
import { useDeleteEvent, useDeleteProjectIssue, useUpdateEvent } from '@/hooks/queries/useProjects';
import { useConfirmStore } from '@/stores/confirm.store';
import type { ProjectEventItem, ProjectIssueItem } from '@/lib/api/endpoints/projects';

export function FeedbackRecordActions({ projectId, issue, canManage }: { projectId: number; issue: ProjectIssueItem; canManage: boolean }) {
  const remove = useDeleteProjectIssue();
  const confirm = useConfirmStore(state => state.confirm);
  return <div className="space-y-2">
    <IssueRecordEditor projectId={projectId} item={issue} feedback disabled={!canManage} />
    <Button size="sm" variant="ghost" disabled={!canManage || remove.isPending} onClick={async () => {
      if (!await confirm({ title: '피드백 삭제', description: `“${issue.issueTitle}” 기록을 삭제할까요?`, confirmText: '삭제', cancelText: '취소' })) return;
      try { await remove.mutateAsync({ projectId, projectIssueId: String(issue.projectIssueId) }); } catch { /* Keep the row and retry action. */ }
    }}>피드백 삭제</Button>
    {remove.isError && <SsooErrorNotice error={remove.error} />}
  </div>;
}

const EVENT_STATES = { planned: '예정', completed: '완료', cancelled: '취소' } as const;
export function EventRecordActions({ projectId, event, canManage, workflow = false, onEdit }: {
  projectId: number; event: ProjectEventItem; canManage: boolean; workflow?: boolean; onEdit?: () => void;
}) {
  const remove = useDeleteEvent();
  const update = useUpdateEvent();
  const confirm = useConfirmStore(state => state.confirm);
  return <div className="flex flex-wrap items-center gap-2">
    {!workflow && onEdit && <Button size="sm" variant="outline" disabled={!canManage} onClick={onEdit}>일정·결과 편집</Button>}
    {!workflow && <label className="flex items-center gap-2 text-sm">일정 상태
      <NativeSelect aria-label={`${event.eventName} 일정 상태`} value={event.statusCode} disabled={!canManage || update.isPending}
        onChange={async input => { try { await update.mutateAsync({ projectId, eventId: String(event.eventId), data: { statusCode: input.target.value as keyof typeof EVENT_STATES } }); } catch { /* Keep current state and show failure. */ } }}>
        {!Object.prototype.hasOwnProperty.call(EVENT_STATES, event.statusCode) && <option value={event.statusCode} disabled>{event.statusCode}</option>}
        {Object.entries(EVENT_STATES).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
      </NativeSelect>
    </label>}
    <Button size="sm" variant="ghost" disabled={!canManage || remove.isPending} onClick={async () => {
      if (!await confirm({ title: '이벤트 삭제', description: `“${event.eventName}” 기록을 삭제할까요?`, confirmText: '삭제', cancelText: '취소' })) return;
      try { await remove.mutateAsync({ projectId, eventId: String(event.eventId) }); } catch { /* Keep selected record for retry. */ }
    }}>기록 삭제</Button>
    {update.isError && <SsooErrorNotice error={update.error} />}
    {remove.isError && <SsooErrorNotice error={remove.error} />}
  </div>;
}
