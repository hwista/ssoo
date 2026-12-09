'use client';
import {
  SsooFormGrid,
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter,
  SsooField,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooWorkspaceDialogContent,
  SsooErrorNotice,
} from '@ssoo/web-shell';
import { useProjectRecordDelete } from '@/hooks/useProjectRecordDelete';
import { projectRecordResource } from '@/lib/record-edit-resource';
import { eventKeys } from '@/hooks/queries/useProjects';
import { useRef } from 'react';

import { GeneralEventRecordEditor } from './RecordEditors';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';
import { OwnedRecordLink } from '../../OwnedRecordLink';
import { reviewEventSection } from '@/lib/project-review';
import { NativeSelect } from '@ssoo/web-ui';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { useTabValue } from '@/hooks/useTabValue';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useState, useEffect } from 'react';
import type { ProjectEventStatusCode } from '@ssoo/types/pms';
import { CalendarDays, Trash2 } from 'lucide-react';
import { useProjectEvents, useCreateEvent, useUpdateEvent, useDeleteEvent } from '@/hooks/queries/useProjects';
import type { ProjectEventItem } from '@/lib/api/endpoints/projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { EventRollupSummary } from '../EventRollupSummary';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { TargetItemNotice } from '../../TargetItemNotice';
import { INITIAL_EVENT_FORM, ControlMobileCard, ControlMetaField, EVENT_TYPE_LABELS, EVENT_STATUS_LABELS, EVENT_CURRENT_STATUS_LABELS, PanelFrame } from './shared';
export function EventPanel({ projectId, canManage }: { projectId: number; canManage: boolean }) {
  const tab = useCurrentTab();
  const openWork = useProjectWorkNavigation();
  const [records, setRecords] = useTabValue<'current' | 'all'>('controlScope', 'current');
  const target = tab?.params?.targetItemCode;
  useEffect(() => { if (target) setRecords('all'); }, [target, setRecords]);
  const currentRecords = <T extends { statusCode: string }>(items: T[], terminal: string[]) => records === 'all' ? items : items.filter(item => !terminal.includes(item.statusCode));
  const projectEventsQuery = useProjectEvents(projectId);
  const { data: eventResponse, isLoading: isEventLoading } = projectEventsQuery;
  const events = [...(eventResponse?.data ?? [])].sort((left, right) => Number(Boolean(reviewEventSection(left))) - Number(Boolean(reviewEventSection(right))));
  const visibleItems = currentRecords(events, ["completed", "cancelled"]);
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  const [showEventDialog, setShowEventDialog] = useState(false);
  const [eventForm, setEventForm] = useState(INITIAL_EVENT_FORM);
  const mutationBusy = createEvent.isPending || updateEvent.isPending || deleteEvent.isPending;
  const deletion = useProjectRecordDelete({ projectId, scopeKey: 'event', capability: 'canManageIssues', disabled: !canManage || mutationBusy });
  const handleDelete = (item: ProjectEventItem) => deletion.requestDelete({
    title: '이벤트 삭제', target: item.eventName,
    resource: projectRecordResource(eventKeys.all(projectId), (row: ProjectEventItem) => String(row.eventId) === String(item.eventId) && JSON.stringify(row) === JSON.stringify(item)),
    remove: () => deleteEvent.mutateAsync({ projectId, eventId: String(item.eventId) }),
  });
  const creating = useRef(false);
  const dirtyCreate = showEventDialog && JSON.stringify(eventForm) !== JSON.stringify(INITIAL_EVENT_FORM);
  useSsooUnsavedChanges(dirtyCreate, mutationBusy);
  const createExit = useSsooEditorExit({ scopeKey: showEventDialog ? `createEvent:${projectId}` : null, dirty: dirtyCreate, busy: createEvent.isPending });
  const closeCreate = () => { void createExit.requestExit(() => { setEventForm(INITIAL_EVENT_FORM); setShowEventDialog(false); }); };
  const handleCreateEvent = async () => {
    if (creating.current || createEvent.isPending || !canManage || !eventForm.eventCode.trim() || !eventForm.eventName.trim()) return;
    creating.current = true;
    try {

      await createEvent.mutateAsync({
        projectId,
        data: {
          eventCode: eventForm.eventCode,
          eventName: eventForm.eventName,
          eventTypeCode: eventForm.eventTypeCode,
          statusCode: eventForm.statusCode,
          scheduledAt: eventForm.scheduledAt || undefined,
          summary: eventForm.summary || undefined,
        },
      });
      setEventForm(INITIAL_EVENT_FORM);
      setShowEventDialog(false);

    } catch { /* Mutation state keeps the form and retry action visible. */ } finally { creating.current = false; }
  };
  const renderEventTable = (items: ProjectEventItem[]) => {
    if (isEventLoading) {
      return <div className="text-sm text-muted-foreground">이벤트를 불러오는 중...</div>;
    }

    if (items.length === 0) {
      return <div className="text-sm text-muted-foreground">선택한 범위에 기록이 없습니다. 전체 기록에서 완료 내역을 확인할 수 있습니다.</div>;
    }

    return (
      <>
        <div className="space-y-3 md:hidden">
          {items.map((item) => (reviewEventSection(item) ? <div key={String(item.eventId)}><OwnedRecordLink title={item.eventName} status={EVENT_CURRENT_STATUS_LABELS[item.statusCode as ProjectEventStatusCode] ?? item.statusCode} section={reviewEventSection(item)!} item={String(item.eventId)} /></div> : (
            <ControlMobileCard
              itemId={String(item.eventId)}
              key={String(item.eventId)}
              code={item.eventCode}
              title={item.eventName}
              action={
                canManage ? (
                  <><GeneralEventRecordEditor projectId={projectId} item={item} /><Button
                    variant="ghost"
                    size="gridAction"
                    className="text-muted-foreground hover:text-destructive"
                    disabled={mutationBusy || deletion.busy}
                    onClick={() => void handleDelete(item)}
                  >
                    <Trash2 className="h-4 w-4" /> 삭제
                  </Button></>
                ) : undefined
              }
            >
              <div className="grid grid-cols-2 gap-3">
                <ControlMetaField label="유형">
                  {EVENT_TYPE_LABELS[item.eventTypeCode] || item.eventTypeCode}
                </ControlMetaField>
                <ControlMetaField label="상태">
                  <Select
                    value={item.statusCode}
                    onValueChange={(statusCode) =>
                      updateEvent.mutate({
                        projectId,
                        eventId: String(item.eventId),
                        data: { statusCode },
                      })
                    }
                    disabled={!canManage || mutationBusy}
                  >
                    <SelectTrigger size="gridAction" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {!EVENT_STATUS_LABELS[item.statusCode] && (
                        <SelectItem value={item.statusCode} disabled>
                          {EVENT_CURRENT_STATUS_LABELS[item.statusCode as ProjectEventStatusCode] ?? item.statusCode}
                        </SelectItem>
                      )}
                      {Object.entries(EVENT_STATUS_LABELS).map(([code, label]) => (
                        <SelectItem key={code} value={code}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </ControlMetaField>
              </div>
              {item.summary && (
                <p className="text-xs text-muted-foreground">{item.summary}</p>
              )}
              <EventRollupSummary rollup={item.rollup} showByStatus />
            </ControlMobileCard>
          )))}
        </div>
        <div className="hidden overflow-hidden rounded-md border md:block">
          <Table density="comfortable">
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="text-left font-medium">코드</TableHead>
                <TableHead className="text-left font-medium">이벤트</TableHead>
                <TableHead className="text-center font-medium">유형</TableHead>
                <TableHead className="text-center font-medium">상태</TableHead>
                <TableHead className="text-left font-medium min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {items.map((item) => (reviewEventSection(item) ? <TableRow key={String(item.eventId)}><TableCell colSpan={6}><OwnedRecordLink title={item.eventName} status={EVENT_CURRENT_STATUS_LABELS[item.statusCode as ProjectEventStatusCode] ?? item.statusCode} section={reviewEventSection(item)!} item={String(item.eventId)} /></TableCell></TableRow> : (
                <TableRow key={String(item.eventId)} data-pms-item={item.eventCode} data-pms-item-id={String(item.eventId)} tabIndex={-1} className="hover:bg-muted/20">
                  <TableCell className="font-mono text-xs">{item.eventCode}</TableCell>
                  <TableCell>
                    <div>{item.eventName}</div>
                    {item.summary && (
                      <div className="mt-1 text-xs text-muted-foreground">{item.summary}</div>
                    )}
                    <EventRollupSummary
                      rollup={item.rollup}
                      className="mt-2"
                      showByStatus
                    />
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {EVENT_TYPE_LABELS[item.eventTypeCode] || item.eventTypeCode}
                  </TableCell>
                  <TableCell layout="control" className="text-center">
                    <Select
                      value={item.statusCode}
                      onValueChange={(statusCode) =>
                        updateEvent.mutate({
                          projectId,
                          eventId: String(item.eventId),
                          data: { statusCode },
                        })
                      }
                      disabled={!canManage || mutationBusy}
                    >
                      <SelectTrigger size="gridAction" className="mx-auto w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {!EVENT_STATUS_LABELS[item.statusCode] && (
                          <SelectItem value={item.statusCode} disabled>
                            {EVENT_CURRENT_STATUS_LABELS[item.statusCode as ProjectEventStatusCode] ?? item.statusCode}
                          </SelectItem>
                        )}
                        {Object.entries(EVENT_STATUS_LABELS).map(([code, label]) => (
                          <SelectItem key={code} value={code}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell>
                    {canManage ? (
                      <><GeneralEventRecordEditor projectId={projectId} item={item} /><Button disabled={mutationBusy || deletion.busy}
                        variant="ghost"
                        size="gridAction"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => void handleDelete(item)}
                      >
                        <Trash2 className="h-4 w-4" /> 삭제
                      </Button></>
                    ) : (
                      <span className="text-xs text-muted-foreground">-</span>
                    )}
                  </TableCell>
                </TableRow>
              )))}
            </TableBody>
          </Table>
        </div>
      </>
    );
  };
  const focusRef = useProjectItemFocus(tab?.params?.targetItemCode, eventResponse, records);
  return (<><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectEventsQuery]}><>{createEvent.isError && !showEventDialog && <SsooErrorNotice error={createEvent.error} />}{updateEvent.isError && <SsooErrorNotice error={updateEvent.error} />}{deletion.notice}<TargetItemNotice keys={events.flatMap(item => [item.eventCode, String(item.eventId)])} /><label className="flex flex-wrap items-center gap-2 text-sm"><span className="shrink-0 whitespace-nowrap">기록 범위</span>
    <NativeSelect className="min-w-0 flex-1 rounded border bg-background p-2 sm:flex-none sm:w-auto" value={records} onChange={event => setRecords(event.target.value as 'current' | 'all')}>
      <option value="current">현재 처리 대상 ({events.filter(item => !["completed", "cancelled"].includes(item.statusCode)).length})</option><option value="all">전체·완료 기록 ({events.length})</option>
    </NativeSelect>
  </label>
      <PanelFrame
        title="이벤트"
        description={`전체 일반 이벤트 ${events.filter(item => !reviewEventSection(item)).length}건 · 보고·리뷰 ${events.filter(item => reviewEventSection(item)).length}건`}
        count={visibleItems.length}
        icon={CalendarDays}
        canManage={canManage}
        createLabel="이벤트 등록"
        onCreateClick={() => { createEvent.reset(); setShowEventDialog(true); }}
        secondaryActions={<Button variant="outline" size="sm" onClick={() => openWork('review', 'events')}>리뷰 일정·결과에서 등록</Button>}
      >
        {renderEventTable(visibleItems)}
      </PanelFrame>
    <Dialog open={showEventDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>이벤트 등록</DialogTitle>
          <DialogDescription>프로젝트 이벤트/보고/미팅을 등록합니다.</DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={createEvent.isPending} className="min-w-0 py-2">
            <SsooFormGrid>
              <SsooField label="이벤트 코드" required><Input
                placeholder="예: EVT-001"
                value={eventForm.eventCode}
                onChange={(event) => setEventForm({ ...eventForm, eventCode: event.target.value })}
              /></SsooField>
              <SsooField label="이벤트명" required><Input
                placeholder="이벤트 이름"
                value={eventForm.eventName}
                onChange={(event) => setEventForm({ ...eventForm, eventName: event.target.value })}
              /></SsooField>
              <SsooField label="이벤트 유형">{controlProps => (<Select
                value={eventForm.eventTypeCode}
                onValueChange={(value) => setEventForm({ ...eventForm, eventTypeCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(EVENT_TYPE_LABELS).filter(([code]) => code === 'general').map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="상태">{controlProps => (<Select
                value={eventForm.statusCode}
                onValueChange={(value) => setEventForm({ ...eventForm, statusCode: value })}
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
                value={eventForm.scheduledAt}
                onChange={(event) =>
                  setEventForm({ ...eventForm, scheduledAt: event.target.value })
                }
              /></SsooField>
              <SsooField span="full" label="요약"><Textarea
                placeholder="이벤트 요약"
                rows={3}
                value={eventForm.summary}
                onChange={(event) => setEventForm({ ...eventForm, summary: event.target.value })}
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {createEvent.isError && <SsooErrorNotice error={createEvent.error} />}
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
            onClick={handleCreateEvent}
            disabled={!eventForm.eventCode.trim() || !eventForm.eventName.trim() || createEvent.isPending}
          >
            {createEvent.isPending ? '등록 중...' : '등록'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{createExit.dialog}{deletion.dialog}</>);
}
