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
import { projectIssueKeys } from '@/hooks/queries/useProjects';
import { useRef } from 'react';

import { IssueRecordEditor } from './RecordEditors';
import { OwnedRecordLink } from '../../OwnedRecordLink';
import { isLaunchFeedbackIssue } from '@/lib/project-review';
import { NativeSelect } from '@ssoo/web-ui';
import { useProjectWorkNavigation } from '@/hooks/useProjectWorkNavigation';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { useTabValue } from '@/hooks/useTabValue';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useState, useEffect } from 'react';
import { AlertCircle, Trash2 } from 'lucide-react';
import { useProjectControlIssues, useCreateProjectIssue, useUpdateProjectIssue, useDeleteProjectIssue } from '@/hooks/queries/useProjects';
import type { ProjectIssueItem } from '@/lib/api/endpoints/projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { TargetItemNotice } from '../../TargetItemNotice';
import { INITIAL_PROJECT_ISSUE_FORM, ControlMobileCard, ControlMetaField, PROJECT_ISSUE_TYPE_LABELS, PRIORITY_LABELS, PROJECT_ISSUE_STATUS_LABELS, PanelFrame } from './shared';
export function IssuePanel({ projectId, canManage }: { projectId: number; canManage: boolean }) {
  const tab = useCurrentTab();
  const openWork = useProjectWorkNavigation();
  const [records, setRecords] = useTabValue<'current' | 'all'>('controlScope', 'current');
  const target = tab?.params?.targetItemCode;
  useEffect(() => { if (target) setRecords('all'); }, [target, setRecords]);
  const currentRecords = <T extends { statusCode: string }>(items: T[], terminal: string[]) => records === 'all' ? items : items.filter(item => !terminal.includes(item.statusCode));
  const projectControlIssuesQuery = useProjectControlIssues(projectId);
  const { data: projectIssueResponse, isLoading: isProjectIssueLoading } = projectControlIssuesQuery;
  const allIssues = projectIssueResponse?.data ?? [];
  const projectIssues = allIssues.filter(item => !isLaunchFeedbackIssue(item));
  const feedback = allIssues.filter(isLaunchFeedbackIssue);
  const feedbackTarget = feedback.find(item => [item.issueCode, String(item.projectIssueId)].includes(target ?? ''));
  const visibleItems = currentRecords(projectIssues, ["resolved", "closed"]);
  const createProjectIssue = useCreateProjectIssue();
  const updateProjectIssue = useUpdateProjectIssue();
  const deleteProjectIssue = useDeleteProjectIssue();
  const [showProjectIssueDialog, setShowProjectIssueDialog] = useState(false);
  const [projectIssueForm, setProjectIssueForm] = useState(INITIAL_PROJECT_ISSUE_FORM);
  const mutationBusy = createProjectIssue.isPending || updateProjectIssue.isPending || deleteProjectIssue.isPending;
  const deletion = useProjectRecordDelete({ projectId, scopeKey: 'issue', capability: 'canManageIssues', disabled: !canManage || mutationBusy });
  const handleDelete = (item: ProjectIssueItem) => deletion.requestDelete({
    title: '이슈 삭제', target: item.issueTitle,
    resource: projectRecordResource(projectIssueKeys.all(projectId), (row: ProjectIssueItem) => String(row.projectIssueId) === String(item.projectIssueId) && JSON.stringify(row) === JSON.stringify(item)),
    remove: () => deleteProjectIssue.mutateAsync({ projectId, projectIssueId: String(item.projectIssueId) }),
  });
  const creating = useRef(false);
  const dirtyCreate = showProjectIssueDialog && JSON.stringify(projectIssueForm) !== JSON.stringify(INITIAL_PROJECT_ISSUE_FORM);
  useSsooUnsavedChanges(dirtyCreate, mutationBusy);
  const createExit = useSsooEditorExit({ scopeKey: showProjectIssueDialog ? `createProjectIssue:${projectId}` : null, dirty: dirtyCreate, busy: createProjectIssue.isPending });
  const closeCreate = () => { void createExit.requestExit(() => { setProjectIssueForm(INITIAL_PROJECT_ISSUE_FORM); setShowProjectIssueDialog(false); }); };
  const handleCreateProjectIssue = async () => {
    if (creating.current || createProjectIssue.isPending || !canManage || !projectIssueForm.issueCode.trim() || !projectIssueForm.issueTitle.trim()) return;
    creating.current = true;
    try {

      await createProjectIssue.mutateAsync({
        projectId,
        data: {
          issueCode: projectIssueForm.issueCode,
          issueTitle: projectIssueForm.issueTitle,
          issueTypeCode: projectIssueForm.issueTypeCode,
          statusCode: projectIssueForm.statusCode,
          priorityCode: projectIssueForm.priorityCode,
          description: projectIssueForm.description || undefined,
        },
      });
      setProjectIssueForm(INITIAL_PROJECT_ISSUE_FORM);
      setShowProjectIssueDialog(false);

    } catch { /* Mutation state keeps the form and retry action visible. */ } finally { creating.current = false; }
  };
  const renderProjectIssueTable = (items: ProjectIssueItem[]) => {
    if (isProjectIssueLoading) {
      return <div className="text-sm text-muted-foreground">정식 이슈를 불러오는 중...</div>;
    }

    if (items.length === 0) {
      return <div className="text-sm text-muted-foreground">선택한 범위에 기록이 없습니다. 전체 기록에서 완료 내역을 확인할 수 있습니다.</div>;
    }

    return (
      <>
        <div className="space-y-3 md:hidden">
          {items.map((item) => (
            <ControlMobileCard
              itemId={String(item.projectIssueId)}
              key={String(item.projectIssueId)}
              code={item.issueCode}
              title={item.issueTitle}
              action={
                canManage ? (
                  <><IssueRecordEditor projectId={projectId} item={item} /><Button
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
                  {PROJECT_ISSUE_TYPE_LABELS[item.issueTypeCode] || item.issueTypeCode}
                </ControlMetaField>
                <ControlMetaField label="우선순위">
                  {PRIORITY_LABELS[item.priorityCode] || item.priorityCode}
                </ControlMetaField>
                <ControlMetaField label="상태" className="col-span-2">
                  <Select
                    value={item.statusCode}
                    onValueChange={(statusCode) =>
                      updateProjectIssue.mutate({
                        projectId,
                        projectIssueId: String(item.projectIssueId),
                        data: { statusCode },
                      })
                    }
                    disabled={!canManage || mutationBusy}
                  >
                    <SelectTrigger size="gridAction" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PROJECT_ISSUE_STATUS_LABELS).map(([code, label]) => (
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
                <TableHead className="text-center font-medium">유형</TableHead>
                <TableHead className="text-center font-medium">상태</TableHead>
                <TableHead className="text-center font-medium">우선순위</TableHead>
                <TableHead className="text-left font-medium min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {items.map((item) => (
                <TableRow key={String(item.projectIssueId)} data-pms-item={item.issueCode} data-pms-item-id={String(item.projectIssueId)} tabIndex={-1} className="hover:bg-muted/20">
                  <TableCell className="font-mono text-xs">{item.issueCode}</TableCell>
                  <TableCell>{item.issueTitle}</TableCell>
                  <TableCell className="text-center text-xs">
                    {PROJECT_ISSUE_TYPE_LABELS[item.issueTypeCode] || item.issueTypeCode}
                  </TableCell>
                  <TableCell layout="control" className="text-center">
                    <Select
                      value={item.statusCode}
                      onValueChange={(statusCode) =>
                        updateProjectIssue.mutate({
                          projectId,
                          projectIssueId: String(item.projectIssueId),
                          data: { statusCode },
                        })
                      }
                      disabled={!canManage || mutationBusy}
                    >
                      <SelectTrigger size="gridAction" className="mx-auto w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(PROJECT_ISSUE_STATUS_LABELS).map(([code, label]) => (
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
                      <><IssueRecordEditor projectId={projectId} item={item} /><Button disabled={mutationBusy || deletion.busy}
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
  const focusRef = useProjectItemFocus(tab?.params?.targetItemCode, projectIssueResponse, records);
  return (<><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectControlIssuesQuery]}><>{createProjectIssue.isError && !showProjectIssueDialog && <SsooErrorNotice error={createProjectIssue.error} />}{updateProjectIssue.isError && <SsooErrorNotice error={updateProjectIssue.error} />}{deletion.notice}<TargetItemNotice keys={allIssues.flatMap(item => [item.issueCode, String(item.projectIssueId)])} /><label className="flex flex-wrap items-center gap-2 text-sm"><span className="shrink-0 whitespace-nowrap">기록 범위</span>
    <NativeSelect className="min-w-0 flex-1 rounded border bg-background p-2 sm:flex-none sm:w-auto" value={records} onChange={event => setRecords(event.target.value as 'current' | 'all')}>
      <option value="current">현재 처리 대상 ({projectIssues.filter(item => !["resolved", "closed"].includes(item.statusCode)).length})</option><option value="all">전체·완료 기록 ({projectIssues.length})</option>
    </NativeSelect>
  </label>
      <PanelFrame
        title="이슈"
        secondaryActions={<Button variant="ghost" size="sm" onClick={() => openWork('review', 'feedback', feedbackTarget ? String(feedbackTarget.projectIssueId) : '')}>피드백 관리 열기 ({currentRecords(feedback, ['resolved', 'closed']).length}건)</Button>}
        count={visibleItems.length}
        icon={AlertCircle}
        canManage={canManage}
        createLabel="이슈 등록"
        onCreateClick={() => { createProjectIssue.reset(); setShowProjectIssueDialog(true); }}
      >
        {feedbackTarget && <OwnedRecordLink title={feedbackTarget.issueTitle} status={PROJECT_ISSUE_STATUS_LABELS[feedbackTarget.statusCode] ?? feedbackTarget.statusCode} section="feedback" item={String(feedbackTarget.projectIssueId)} />}
        {renderProjectIssueTable(visibleItems)}
      </PanelFrame>
    <Dialog open={showProjectIssueDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>이슈 등록</DialogTitle>
          <DialogDescription>
            버그 · 장애 · 문의 · 개선은 이 정식 이슈 패널에서 등록합니다.
          </DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={createProjectIssue.isPending} className="min-w-0 py-2">
            <SsooFormGrid>
              <SsooField label="이슈 코드" required><Input
                placeholder="예: PI-001"
                value={projectIssueForm.issueCode}
                onChange={(event) =>
                  setProjectIssueForm({ ...projectIssueForm, issueCode: event.target.value })
                }
              /></SsooField>
              <SsooField label="이슈 제목" required><Input
                placeholder="이슈 제목"
                value={projectIssueForm.issueTitle}
                onChange={(event) =>
                  setProjectIssueForm({ ...projectIssueForm, issueTitle: event.target.value })
                }
              /></SsooField>
              <SsooField label="이슈 유형">{controlProps => (<Select
                value={projectIssueForm.issueTypeCode}
                onValueChange={(value) =>
                  setProjectIssueForm({ ...projectIssueForm, issueTypeCode: value })
                }
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PROJECT_ISSUE_TYPE_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="상태">{controlProps => (<Select
                value={projectIssueForm.statusCode}
                onValueChange={(value) =>
                  setProjectIssueForm({ ...projectIssueForm, statusCode: value })
                }
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(PROJECT_ISSUE_STATUS_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="우선순위">{controlProps => (<Select
                value={projectIssueForm.priorityCode}
                onValueChange={(value) =>
                  setProjectIssueForm({ ...projectIssueForm, priorityCode: value })
                }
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
                placeholder="이슈 설명"
                rows={3}
                value={projectIssueForm.description}
                onChange={(event) =>
                  setProjectIssueForm({ ...projectIssueForm, description: event.target.value })
                }
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {createProjectIssue.isError && <SsooErrorNotice error={createProjectIssue.error} />}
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
            onClick={handleCreateProjectIssue}
            disabled={
              !projectIssueForm.issueCode.trim()
              || !projectIssueForm.issueTitle.trim()
              || createProjectIssue.isPending
            }
          >
            {createProjectIssue.isPending ? '등록 중...' : '등록'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{createExit.dialog}{deletion.dialog}</>);
}
