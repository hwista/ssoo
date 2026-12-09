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
import { changeRequestKeys } from '@/hooks/queries/useProjects';
import { useRef } from 'react';

import { ChangeRecordEditor } from './RecordEditors';
import { NativeSelect } from '@ssoo/web-ui';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { useTabValue } from '@/hooks/useTabValue';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useState, useEffect } from 'react';
import { GitCompareArrows, Trash2 } from 'lucide-react';
import { useProjectChangeRequests, useCreateChangeRequest, useUpdateChangeRequest, useDeleteChangeRequest } from '@/hooks/queries/useProjects';
import type { ProjectChangeRequestItem } from '@/lib/api/endpoints/projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { TargetItemNotice } from '../../TargetItemNotice';
import { INITIAL_CHANGE_FORM, ControlMobileCard, ControlMetaField, PRIORITY_LABELS, CHANGE_STATUS_LABELS, PanelFrame } from './shared';
export function ChangePanel({ projectId, canManage }: { projectId: number; canManage: boolean }) {
  const tab = useCurrentTab();
  const [records, setRecords] = useTabValue<'current' | 'all'>('controlScope', 'current');
  const target = tab?.params?.targetItemCode;
  useEffect(() => { if (target) setRecords('all'); }, [target, setRecords]);
  const currentRecords = <T extends { statusCode: string }>(items: T[], terminal: string[]) => records === 'all' ? items : items.filter(item => !terminal.includes(item.statusCode));
  const projectChangeRequestsQuery = useProjectChangeRequests(projectId);
  const { data: changeResponse, isLoading: isChangeLoading } = projectChangeRequestsQuery;
  const changeRequests = changeResponse?.data ?? [];
  const visibleItems = currentRecords(changeRequests, ["rejected", "implemented"]);
  const createChangeRequest = useCreateChangeRequest();
  const updateChangeRequest = useUpdateChangeRequest();
  const deleteChangeRequest = useDeleteChangeRequest();
  const [showChangeDialog, setShowChangeDialog] = useState(false);
  const [changeForm, setChangeForm] = useState(INITIAL_CHANGE_FORM);
  const mutationBusy = createChangeRequest.isPending || updateChangeRequest.isPending || deleteChangeRequest.isPending;
  const deletion = useProjectRecordDelete({ projectId, scopeKey: 'change', capability: 'canManageIssues', disabled: !canManage || mutationBusy });
  const handleDelete = (item: ProjectChangeRequestItem) => deletion.requestDelete({
    title: '변경요청 삭제', target: item.changeTitle,
    resource: projectRecordResource(changeRequestKeys.all(projectId), (row: ProjectChangeRequestItem) => String(row.changeRequestId) === String(item.changeRequestId) && JSON.stringify(row) === JSON.stringify(item)),
    remove: () => deleteChangeRequest.mutateAsync({ projectId, changeRequestId: String(item.changeRequestId) }),
  });
  const creating = useRef(false);
  const dirtyCreate = showChangeDialog && JSON.stringify(changeForm) !== JSON.stringify(INITIAL_CHANGE_FORM);
  useSsooUnsavedChanges(dirtyCreate, mutationBusy);
  const createExit = useSsooEditorExit({ scopeKey: showChangeDialog ? `createChangeRequest:${projectId}` : null, dirty: dirtyCreate, busy: createChangeRequest.isPending });
  const closeCreate = () => { void createExit.requestExit(() => { setChangeForm(INITIAL_CHANGE_FORM); setShowChangeDialog(false); }); };
  const handleCreateChange = async () => {
    if (creating.current || createChangeRequest.isPending || !canManage || !changeForm.changeCode.trim() || !changeForm.changeTitle.trim()) return;
    creating.current = true;
    try {

      await createChangeRequest.mutateAsync({
        projectId,
        data: {
          changeCode: changeForm.changeCode,
          changeTitle: changeForm.changeTitle,
          statusCode: changeForm.statusCode,
          priorityCode: changeForm.priorityCode,
          description: changeForm.description || undefined,
        },
      });
      setChangeForm(INITIAL_CHANGE_FORM);
      setShowChangeDialog(false);

    } catch { /* Mutation state keeps the form and retry action visible. */ } finally { creating.current = false; }
  };
  const renderChangeTable = (items: ProjectChangeRequestItem[]) => {
    if (isChangeLoading) {
      return <div className="text-sm text-muted-foreground">변경요청을 불러오는 중...</div>;
    }

    if (items.length === 0) {
      return <div className="text-sm text-muted-foreground">선택한 범위에 기록이 없습니다. 전체 기록에서 완료 내역을 확인할 수 있습니다.</div>;
    }

    return (
      <>
        <div className="space-y-3 md:hidden">
          {items.map((item) => (
            <ControlMobileCard
              itemId={String(item.changeRequestId)}
              key={String(item.changeRequestId)}
              code={item.changeCode}
              title={item.changeTitle}
              action={
                canManage ? (
                  <><ChangeRecordEditor projectId={projectId} item={item} /><Button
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
                <ControlMetaField label="우선순위">
                  {PRIORITY_LABELS[item.priorityCode] || item.priorityCode}
                </ControlMetaField>
                <ControlMetaField label="상태">
                  <Select
                    value={item.statusCode}
                    onValueChange={(statusCode) =>
                      updateChangeRequest.mutate({
                        projectId,
                        changeRequestId: String(item.changeRequestId),
                        data: { statusCode },
                      })
                    }
                    disabled={!canManage || mutationBusy}
                  >
                    <SelectTrigger size="gridAction" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(CHANGE_STATUS_LABELS).map(([code, label]) => (
                        <SelectItem key={code} value={code}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </ControlMetaField>
              </div>
            </ControlMobileCard>
          ))}
        </div>
        <div className="hidden overflow-hidden rounded-md border md:block">
          <Table density="comfortable">
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="text-left font-medium">코드</TableHead>
                <TableHead className="text-left font-medium">제목</TableHead>
                <TableHead className="text-center font-medium">상태</TableHead>
                <TableHead className="text-center font-medium">우선순위</TableHead>
                <TableHead className="text-left font-medium min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {items.map((item) => (
                <TableRow key={String(item.changeRequestId)} data-pms-item={item.changeCode} data-pms-item-id={String(item.changeRequestId)} tabIndex={-1} className="hover:bg-muted/20">
                  <TableCell className="font-mono text-xs">{item.changeCode}</TableCell>
                  <TableCell>{item.changeTitle}</TableCell>
                  <TableCell layout="control" className="text-center">
                    <Select
                      value={item.statusCode}
                      onValueChange={(statusCode) =>
                        updateChangeRequest.mutate({
                          projectId,
                          changeRequestId: String(item.changeRequestId),
                          data: { statusCode },
                        })
                      }
                      disabled={!canManage || mutationBusy}
                    >
                      <SelectTrigger size="gridAction" className="mx-auto w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(CHANGE_STATUS_LABELS).map(([code, label]) => (
                          <SelectItem key={code} value={code}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {PRIORITY_LABELS[item.priorityCode] || item.priorityCode}
                  </TableCell>
                  <TableCell>
                    {canManage ? (
                      <><ChangeRecordEditor projectId={projectId} item={item} /><Button disabled={mutationBusy || deletion.busy}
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
              ))}
            </TableBody>
          </Table>
        </div>
      </>
    );
  };
  const focusRef = useProjectItemFocus(tab?.params?.targetItemCode, changeResponse, records);
  return (<><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectChangeRequestsQuery]}><>{createChangeRequest.isError && !showChangeDialog && <SsooErrorNotice error={createChangeRequest.error} />}{updateChangeRequest.isError && <SsooErrorNotice error={updateChangeRequest.error} />}{deletion.notice}<TargetItemNotice keys={changeRequests.flatMap(item => [item.changeCode, String(item.changeRequestId)])} /><label className="flex flex-wrap items-center gap-2 text-sm"><span className="shrink-0 whitespace-nowrap">기록 범위</span>
    <NativeSelect className="min-w-0 flex-1 rounded border bg-background p-2 sm:flex-none sm:w-auto" value={records} onChange={event => setRecords(event.target.value as 'current' | 'all')}>
      <option value="current">현재 처리 대상 ({changeRequests.filter(item => !["rejected", "implemented"].includes(item.statusCode)).length})</option><option value="all">전체·완료 기록 ({changeRequests.length})</option>
    </NativeSelect>
  </label>
      <PanelFrame
        title="변경요청"
        count={visibleItems.length}
        icon={GitCompareArrows}
        canManage={canManage}
        createLabel="변경요청 등록"
        onCreateClick={() => { createChangeRequest.reset(); setShowChangeDialog(true); }}
      >
        {renderChangeTable(visibleItems)}
      </PanelFrame>
    <Dialog open={showChangeDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>변경요청 등록</DialogTitle>
          <DialogDescription>프로젝트 변경요청을 등록합니다.</DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={createChangeRequest.isPending} className="min-w-0 py-2">
            <SsooFormGrid>
              <SsooField label="변경요청 코드" required><Input
                placeholder="예: CR-001"
                value={changeForm.changeCode}
                onChange={(event) => setChangeForm({ ...changeForm, changeCode: event.target.value })}
              /></SsooField>
              <SsooField label="변경요청 제목" required><Input
                placeholder="변경요청 제목"
                value={changeForm.changeTitle}
                onChange={(event) =>
                  setChangeForm({ ...changeForm, changeTitle: event.target.value })
                }
              /></SsooField>
              <SsooField label="상태">{controlProps => (<Select
                value={changeForm.statusCode}
                onValueChange={(value) => setChangeForm({ ...changeForm, statusCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(CHANGE_STATUS_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="우선순위">{controlProps => (<Select
                value={changeForm.priorityCode}
                onValueChange={(value) => setChangeForm({ ...changeForm, priorityCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PRIORITY_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField span="full" label="설명"><Textarea
                placeholder="변경요청 설명"
                rows={3}
                value={changeForm.description}
                onChange={(event) =>
                  setChangeForm({ ...changeForm, description: event.target.value })
                }
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {createChangeRequest.isError && <SsooErrorNotice error={createChangeRequest.error} />}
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
            onClick={handleCreateChange}
            disabled={
              !changeForm.changeCode.trim()
              || !changeForm.changeTitle.trim()
              || createChangeRequest.isPending
            }
          >
            {createChangeRequest.isPending ? '등록 중...' : '등록'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{createExit.dialog}{deletion.dialog}</>);
}
