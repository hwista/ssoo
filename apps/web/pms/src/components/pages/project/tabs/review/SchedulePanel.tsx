'use client';
import {
  SsooFormGrid,
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter,
  SsooField,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooWorkspaceSection,
  SsooWorkspaceDialogContent,
  SsooErrorNotice,
  getSsooErrorMessage,
  ssooToast as toast,
} from '@ssoo/web-shell';

import { EventRecordActions } from './RecordActions';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { TargetItemNotice } from '../../TargetItemNotice';
import { WorkRecordPages, useWorkRecordPage } from '@/components/pages/project/WorkRecordPages';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useMemo, useRef, useState } from 'react';
import { MessageSquareText, Plus } from 'lucide-react';
import { useCreateEvent, useUpdateEvent, useProjectAccess, useProjectEvents } from '@/hooks/queries/useProjects';
import type { ProjectEventItem } from '@/lib/api/endpoints/projects';
import { formatPmsDateTime } from '@/lib/pms-format';
import { editDate, savedDate } from '@/lib/project-record-edit';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EventRollupSummary } from '../EventRollupSummary';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { INITIAL_REVIEW_EVENT_FORM, isReviewEvent, compareEventRecency, createCode, ReviewEventCard, labelOf, EVENT_TYPE_LABELS, isPmrPrrWorkflowEvent, labelPmrPrrWorkflowStatus, EVENT_STATUS_LABELS } from './shared';
export function SchedulePanel({ projectId }: { projectId: number }) {
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectEventsQuery = useProjectEvents(projectId);
  const { data: eventResponse, isLoading: isLoadingEvents } = projectEventsQuery;
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const [editingEvent, setEditingEvent] = useState<ProjectEventItem | null>(null);
  const [occurredAt, setOccurredAt] = useState('');
  const editEvent = (event: ProjectEventItem) => {
    setEditingEvent(event); setOccurredAt(editDate(event.occurredAt));
    eventBaseline.current = JSON.stringify({ form: { eventCode: event.eventCode, eventName: event.eventName, eventTypeCode: event.eventTypeCode, statusCode: event.statusCode, scheduledAt: editDate(event.scheduledAt), summary: event.summary ?? '' }, occurredAt: editDate(event.occurredAt) });
    setReviewEventForm({ eventCode: event.eventCode, eventName: event.eventName, eventTypeCode: event.eventTypeCode, statusCode: event.statusCode, scheduledAt: editDate(event.scheduledAt), summary: event.summary ?? '' });
    updateEvent.reset(); setShowReviewEventDialog(true);
  };
  const canManageFeedback = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageIssues ?? false);
  const [showReviewEventDialog, setShowReviewEventDialog] = useState(false);
  const [reviewEventForm, setReviewEventForm] = useState(INITIAL_REVIEW_EVENT_FORM);
  const eventBaseline = useRef(JSON.stringify({ form: INITIAL_REVIEW_EVENT_FORM, occurredAt: '' }));
  const eventSaving = useRef(false);
  const eventBusy = createEvent.isPending || updateEvent.isPending;
  const eventDirty = showReviewEventDialog && JSON.stringify({ form: reviewEventForm, occurredAt }) !== eventBaseline.current;
  useSsooUnsavedChanges(eventDirty, eventBusy);
  const eventExit = useSsooEditorExit({ scopeKey: showReviewEventDialog ? `review-event:${projectId}:${editingEvent?.eventId ?? 'new'}` : null, dirty: eventDirty, busy: eventBusy });
  const closeEvent = () => { void eventExit.requestExit(() => setShowReviewEventDialog(false)); };
  const events = useMemo(() => eventResponse?.data ?? [], [eventResponse?.data]);
  const reviewEvents = useMemo(() => events.filter(event => isReviewEvent(event) && !isPmrPrrWorkflowEvent(event)), [events]);
  const eventPage = useWorkRecordPage('reviewEvents', reviewEvents, event => !['completed', 'cancelled'].includes(event.statusCode), compareEventRecency, item => [String(item.eventId), item.eventCode]);
  const visibleReviewEvents = eventPage.items;
  const handleCreateReviewEvent = async () => {
    if (eventSaving.current || eventBusy || !canManageFeedback || !reviewEventForm.eventName.trim()) return;
    eventSaving.current = true;
    try {
      if (editingEvent) await updateEvent.mutateAsync({ projectId, eventId: String(editingEvent.eventId), data: {
        eventName: reviewEventForm.eventName.trim(), eventTypeCode: reviewEventForm.eventTypeCode,
        statusCode: reviewEventForm.statusCode, scheduledAt: savedDate(reviewEventForm.scheduledAt, editingEvent.scheduledAt),
        occurredAt: savedDate(occurredAt, editingEvent.occurredAt), summary: reviewEventForm.summary.trim() || null,
      } });
      else {
      const created = await createEvent.mutateAsync({
        projectId,
        data: {
          eventCode: reviewEventForm.eventCode.trim() || createCode('REV', projectId),
          eventName: reviewEventForm.eventName.trim(),
          eventTypeCode: reviewEventForm.eventTypeCode,
          statusCode: reviewEventForm.statusCode,
          scheduledAt: savedDate(reviewEventForm.scheduledAt) ?? undefined,
          summary: reviewEventForm.summary.trim() || undefined,
          memo: 'review-feedback',
        },
      });
      if (created.data) eventPage.reveal(String(created.data.eventId));
      }
      toast.success(editingEvent ? '리뷰 일정·결과를 저장했습니다.' : '리뷰 일정을 등록했습니다.');
      setEditingEvent(null); setOccurredAt('');
      setReviewEventForm(INITIAL_REVIEW_EVENT_FORM);
      setShowReviewEventDialog(false);
    } catch {
      // Creation and editing expose their own mutation error inside this form.
    } finally { eventSaving.current = false; }
  };
  const target = useCurrentTab()?.params?.targetItemCode;
  const focusRef = useProjectItemFocus(target, eventResponse, String(eventPage.page));
  return (<><QueryReadState layout="workspace" contentRef={focusRef} label="리뷰 일정" queries={[projectAccessQuery, projectEventsQuery]}><>{createEvent.isError && !showReviewEventDialog && <SsooErrorNotice error={createEvent.error} />}<TargetItemNotice keys={reviewEvents.flatMap(item => [String(item.eventId), item.eventCode])} /><div className="flex flex-wrap gap-2"><Button
    size="sm"
    className="w-full sm:w-auto"
    data-testid="pms-review-event-action"
    disabled={!canManageFeedback}
    onClick={() => { eventBaseline.current = JSON.stringify({ form: INITIAL_REVIEW_EVENT_FORM, occurredAt: '' }); setEditingEvent(null); setOccurredAt(''); setReviewEventForm(INITIAL_REVIEW_EVENT_FORM); createEvent.reset(); setShowReviewEventDialog(true); }}
  >
    <Plus className="h-4 w-4" />
    리뷰 일정 등록
  </Button></div><SsooWorkspaceSection layout="workspace" data-testid="pms-review-event-list">
      <WorkRecordPages label="리뷰 일정·결과" state={eventPage} />
      <div className="border-b px-4 py-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <MessageSquareText className="h-4 w-4" />
          보고/리뷰 이벤트
        </h3>
      </div>
      <SsooWorkspaceSection layout="scroll">{isLoadingEvents ? (
        <div className="px-4 py-8 text-center text-sm text-muted-foreground">
          이벤트를 불러오는 중...
        </div>
      ) : reviewEvents.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-muted-foreground">
          보고 또는 리뷰 이벤트가 아직 없습니다.
        </div>
      ) : (
        <>
          <div className="md:hidden">
            {visibleReviewEvents.map((event) => (<div key={String(event.eventId)} data-pms-item={event.eventCode} data-pms-item-id={String(event.eventId)} tabIndex={-1}><ReviewEventCard key={String(event.eventId)} event={event} /><EventRecordActions projectId={projectId} event={event} canManage={canManageFeedback} onEdit={() => editEvent(event)} /></div>))}
          </div>
          <div className="hidden overflow-hidden md:block">
            <Table density="comfortable">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="text-left font-medium">이벤트</TableHead>
                  <TableHead className="min-w-20 text-center font-medium">유형</TableHead>
                  <TableHead className="min-w-24 text-center font-medium">상태</TableHead>
                  <TableHead className="text-left font-medium">일시</TableHead>
                  <TableHead className="text-left font-medium">연결 요약</TableHead><TableHead>기록 관리</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y">
                {visibleReviewEvents.map((event) => (<TableRow data-pms-item={event.eventCode} data-pms-item-id={String(event.eventId)} tabIndex={-1} key={String(event.eventId)} className="hover:bg-muted/20">
                  <TableCell>
                    <div className="font-medium text-foreground">{event.eventName}</div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {event.summary || event.description || '-'}
                    </div>
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {labelOf(EVENT_TYPE_LABELS, event.eventTypeCode)}
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {isPmrPrrWorkflowEvent(event) ? labelPmrPrrWorkflowStatus(event.statusCode) : labelOf(EVENT_STATUS_LABELS, event.statusCode)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatPmsDateTime(event.occurredAt ?? event.scheduledAt)}
                  </TableCell>
                  <TableCell>
                    <EventRollupSummary rollup={event.rollup} showByStatus />
                  </TableCell>
                  <TableCell><EventRecordActions projectId={projectId} event={event} canManage={canManageFeedback} onEdit={() => editEvent(event)} /></TableCell></TableRow>))}
              </TableBody>
            </Table>
          </div>
        </>
      )}</SsooWorkspaceSection>
    </SsooWorkspaceSection>
    <Dialog open={showReviewEventDialog} onOpenChange={open => { if (!open) closeEvent(); }}>
      <SsooWorkspaceDialogContent size="detail"
        data-testid="pms-review-event-dialog"
      >
        <SsooWorkspaceDialogHeader>
          <DialogTitle>{editingEvent ? '리뷰 일정·결과 편집' : '리뷰 일정 등록'}</DialogTitle>
          <DialogDescription>
            리뷰 회의, 보고, 인수 확인 같은 피드백 세션을 프로젝트 이벤트로 남깁니다.
          </DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={eventBusy} className="min-w-0 py-2">
            <SsooFormGrid><SsooField label="일정 코드 (선택)"><Input disabled={Boolean(editingEvent)} value={reviewEventForm.eventCode} onChange={event => setReviewEventForm({ ...reviewEventForm, eventCode: event.target.value })} /></SsooField>
              <SsooField label="리뷰 일정명" required><Input
                placeholder="리뷰 이벤트 이름"
                data-testid="pms-review-event-name-input"
                value={reviewEventForm.eventName}
                onChange={(event) =>
                  setReviewEventForm({ ...reviewEventForm, eventName: event.target.value })
                }
              /></SsooField>
              <SsooField label="일정 유형">{controlProps => (<Select
                value={reviewEventForm.eventTypeCode}
                onValueChange={(value) =>
                  setReviewEventForm({ ...reviewEventForm, eventTypeCode: value })
                }
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(EVENT_TYPE_LABELS)
                    .filter(([code]) => ['meeting', 'report', 'review', 'handoff'].includes(code))
                    .map(([code, label]) => (
                      <SelectItem key={code} value={code}>
                        {label}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>)}</SsooField><SsooField label="일정 상태">{controlProps => (<Select
                value={reviewEventForm.statusCode}
                onValueChange={(value) =>
                  setReviewEventForm({ ...reviewEventForm, statusCode: value })
                }
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(EVENT_STATUS_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="예정 일시"><Input
                type="datetime-local"
                data-testid="pms-review-event-scheduled-at-input"
                value={reviewEventForm.scheduledAt}
                onChange={(event) =>
                  setReviewEventForm({ ...reviewEventForm, scheduledAt: event.target.value })
                }
              /></SsooField>
              <SsooField span="full" label="리뷰 내용·결과"><Textarea
                placeholder="리뷰 요약 또는 확인할 내용"
                data-testid="pms-review-event-summary-input"
                rows={4}
                value={reviewEventForm.summary}
                onChange={(event) =>
                  setReviewEventForm({ ...reviewEventForm, summary: event.target.value })
                }
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
          {editingEvent && <SsooField label="실제 진행 일시"><Input disabled={eventBusy} type="datetime-local" value={occurredAt} onChange={event => setOccurredAt(event.target.value)} /></SsooField>}
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {!editingEvent && createEvent.isError && <SsooErrorNotice error={createEvent.error} message={`리뷰 일정을 등록하지 못했습니다. ${getSsooErrorMessage(createEvent.error)}`} />}
          {editingEvent && updateEvent.isError && <SsooErrorNotice error={updateEvent.error} message={`일정·결과를 저장하지 못했습니다. ${getSsooErrorMessage(updateEvent.error)}`} />}
        </>}>
          <Button
            variant="outline"
            className="w-full sm:w-auto"
            onClick={closeEvent}
          >
            취소
          </Button>
          <Button
            className="w-full sm:w-auto"
            data-testid="pms-review-event-submit"
            onClick={handleCreateReviewEvent}
            disabled={!reviewEventForm.eventName.trim() || (createEvent.isPending || updateEvent.isPending)}
          >
            {createEvent.isPending || updateEvent.isPending ? '저장 중...' : editingEvent ? '저장' : '등록'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{eventExit.dialog}</>);
}
