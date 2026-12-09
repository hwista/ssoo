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
import { useRef } from 'react';

import { FeedbackRecordActions } from './RecordActions';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { TargetItemNotice } from '../../TargetItemNotice';
import { WorkRecordPages, useWorkRecordPage } from '@/components/pages/project/WorkRecordPages';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useMemo, useState } from 'react';
import { CheckCircle2, Plus } from 'lucide-react';
import { useCreateProjectIssue, useProjectAccess, useProjectControlIssues, useUpdateProjectIssue } from '@/hooks/queries/useProjects';
import type { ProjectIssueItem } from '@/lib/api/endpoints/projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { INITIAL_FEEDBACK_FORM, isLaunchFeedbackIssue, isOpenIssue, compareIssueRecency, createCode, getErrorMessage, isFeedbackIssueTerminal, LaunchFeedbackIssueCard, labelOf, QUICK_ISSUE_TYPE_LABELS, ISSUE_STATUS_LABELS, QUICK_PRIORITY_LABELS } from './shared';
export function FeedbackPanel({ projectId }: { projectId: number }) {
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectControlIssuesQuery = useProjectControlIssues(projectId);
  const { data: issueResponse } = projectControlIssuesQuery;
  const createProjectIssue = useCreateProjectIssue();
  const updateProjectIssue = useUpdateProjectIssue();
  const canManageFeedback = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageIssues ?? false);
  const [showFeedbackDialog, setShowFeedbackDialog] = useState(false);
  const [feedbackForm, setFeedbackForm] = useState(INITIAL_FEEDBACK_FORM);
  const issues = useMemo(() => issueResponse?.data ?? [], [issueResponse?.data]);
  const launchFeedbackIssues = useMemo(() => issues.filter(isLaunchFeedbackIssue), [issues]);
  const feedbackPage = useWorkRecordPage('reviewFeedback', launchFeedbackIssues, isOpenIssue, compareIssueRecency, item => [String(item.projectIssueId), item.issueCode]);
  const visibleLaunchFeedbackIssues = feedbackPage.items;
  const openLaunchFeedbackIssues = useMemo(
    () => launchFeedbackIssues.filter(isOpenIssue),
    [launchFeedbackIssues],
  );
  const creating = useRef(false);
  const dirtyCreate = showFeedbackDialog && JSON.stringify(feedbackForm) !== JSON.stringify(INITIAL_FEEDBACK_FORM);
  useSsooUnsavedChanges(dirtyCreate, createProjectIssue.isPending || updateProjectIssue.isPending);
  const createExit = useSsooEditorExit({ scopeKey: showFeedbackDialog ? `feedback-create:${projectId}` : null, dirty: dirtyCreate, busy: createProjectIssue.isPending });
  const closeCreate = () => { void createExit.requestExit(() => { setFeedbackForm(INITIAL_FEEDBACK_FORM); setShowFeedbackDialog(false); }); };
  const handleCreateFeedbackIssue = async () => {
    if (creating.current || createProjectIssue.isPending || !canManageFeedback || !feedbackForm.issueTitle.trim()) return;
    creating.current = true;
    try {
      const created = await createProjectIssue.mutateAsync({
        projectId,
        data: {
          issueCode: createCode('FB', projectId),
          issueTitle: feedbackForm.issueTitle.trim(),
          description: feedbackForm.description.trim() || undefined,
          issueTypeCode: feedbackForm.issueTypeCode,
          statusCode: 'open',
          priorityCode: feedbackForm.priorityCode,
          memo: 'review-feedback',
        },
      });
      if (created.data) feedbackPage.reveal(String(created.data.projectIssueId));
      toast.success('피드백 이슈를 등록했습니다.');
      setFeedbackForm(INITIAL_FEEDBACK_FORM);
      setShowFeedbackDialog(false);
    } catch {
      // Keep the failure beside the draft; a duplicate toast obscures the form.
    } finally { creating.current = false; }
  };
  const handleUpdateLaunchFeedbackStatus = async (
    issue: ProjectIssueItem,
    statusCode: string,
  ) => {
    const isTerminal = isFeedbackIssueTerminal(statusCode);

    try {
      await updateProjectIssue.mutateAsync({
        projectId,
        projectIssueId: String(issue.projectIssueId),
        data: {
          statusCode,
          resolvedAt: isTerminal ? new Date().toISOString() : null,
          resolution: isTerminal
            ? issue.resolution || '리뷰 탭에서 런칭 피드백 처리 완료'
            : null,
        },
      });
      toast.success(isTerminal ? '피드백을 해결 처리했습니다.' : '피드백 상태를 갱신했습니다.');
    } catch (error) {
      toast.error('피드백 상태를 갱신하지 못했습니다.', {
        description: getErrorMessage(error, '권한 또는 이슈 상태를 확인해주세요.'),
      });
    }
  };
  const target = useCurrentTab()?.params?.targetItemCode;
  const focusRef = useProjectItemFocus(target, issueResponse, String(feedbackPage.page));
  return (<><QueryReadState layout="workspace" contentRef={focusRef} label="피드백" queries={[projectAccessQuery, projectControlIssuesQuery]}><>{createProjectIssue.isError && !showFeedbackDialog && <SsooErrorNotice error={createProjectIssue.error} />}{updateProjectIssue.isError && <SsooErrorNotice error={updateProjectIssue.error} />}<TargetItemNotice keys={launchFeedbackIssues.flatMap(item => [String(item.projectIssueId), item.issueCode])} /><div className="flex flex-wrap gap-2"><Button
    size="sm"
    variant="outline"
    className="w-full sm:w-auto"
    data-testid="pms-review-feedback-issue-action"
    disabled={!canManageFeedback}
    onClick={() => { createProjectIssue.reset(); setShowFeedbackDialog(true); }}
  >
    <Plus className="h-4 w-4" />
    피드백 등록
  </Button></div><SsooWorkspaceSection layout="workspace" data-testid="pms-review-launch-feedback-list">
      <WorkRecordPages label="피드백" state={feedbackPage} />
      <div className="flex flex-col gap-2 border-b px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <CheckCircle2 className="h-4 w-4" />
            피드백 목록
          </h3>

        </div>
        <span className="rounded-full bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">
          열림 {openLaunchFeedbackIssues.length} / 현재 표시 {visibleLaunchFeedbackIssues.length} / 전체 {launchFeedbackIssues.length}
        </span>
      </div>
      <SsooWorkspaceSection layout="scroll">{launchFeedbackIssues.length === 0 ? (
        <div className="px-4 py-8 text-center text-sm text-muted-foreground">
          아직 피드백 목록 이슈가 없습니다.
        </div>
      ) : (
        <>
          <div className="md:hidden">
            {visibleLaunchFeedbackIssues.map((issue) => (<div key={String(issue.projectIssueId)} data-pms-item={issue.issueCode} data-pms-item-id={String(issue.projectIssueId)} tabIndex={-1}><LaunchFeedbackIssueCard
              key={String(issue.projectIssueId)}
              issue={issue}
              canManage={canManageFeedback}
              isUpdating={updateProjectIssue.isPending}
              onStatusChange={handleUpdateLaunchFeedbackStatus}
            /><FeedbackRecordActions projectId={projectId} issue={issue} canManage={canManageFeedback} /></div>))}
          </div>
          <div className="hidden overflow-hidden md:block">
            <Table density="comfortable">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead className="text-left font-medium">피드백</TableHead>
                  <TableHead className="text-center font-medium">유형</TableHead>
                  <TableHead className="text-center font-medium">상태</TableHead>
                  <TableHead className="text-center font-medium">우선순위</TableHead>
                  <TableHead className="text-left font-medium">처리</TableHead><TableHead>기록 관리</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody className="divide-y">
                {visibleLaunchFeedbackIssues.map((issue) => (<TableRow
                  key={String(issue.projectIssueId)}
                  className="hover:bg-muted/20"
                  data-testid="pms-review-launch-feedback-item"
                  data-pms-item={issue.issueCode} data-pms-item-id={String(issue.projectIssueId)} tabIndex={-1}
                >
                  <TableCell>
                    <div className="font-medium text-foreground">{issue.issueTitle}</div>
                    <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                      {issue.description || '상세 내용 없음'}
                    </div>
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {labelOf(QUICK_ISSUE_TYPE_LABELS, issue.issueTypeCode)}
                  </TableCell>
                  <TableCell layout="control" className="text-center">
                    <Select
                      value={issue.statusCode}
                      onValueChange={(statusCode) =>
                        handleUpdateLaunchFeedbackStatus(issue, statusCode)
                      }
                      disabled={!canManageFeedback || updateProjectIssue.isPending}
                    >
                      <SelectTrigger size="gridAction"
                        className="mx-auto w-28"
                        data-testid="pms-review-feedback-status-select"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(ISSUE_STATUS_LABELS).map(([code, label]) => (
                          <SelectItem key={code} value={code}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {labelOf(QUICK_PRIORITY_LABELS, issue.priorityCode)}
                  </TableCell>
                  <TableCell>
                    <Button
                      size="gridAction"
                      variant="outline"
                      data-testid="pms-review-feedback-resolve-action"
                      disabled={
                        !canManageFeedback
                        || updateProjectIssue.isPending
                        || isFeedbackIssueTerminal(issue.statusCode)
                      }
                      onClick={() => handleUpdateLaunchFeedbackStatus(issue, 'resolved')}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      해결
                    </Button>
                  </TableCell>
                  <TableCell><FeedbackRecordActions projectId={projectId} issue={issue} canManage={canManageFeedback} /></TableCell></TableRow>))}
              </TableBody>
            </Table>
          </div>
        </>
      )}</SsooWorkspaceSection>
    </SsooWorkspaceSection>
    <Dialog open={showFeedbackDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
      <SsooWorkspaceDialogContent size="detail"
        data-testid="pms-review-feedback-dialog"
      >
        <SsooWorkspaceDialogHeader>
          <DialogTitle>피드백 이슈 등록</DialogTitle>
          <DialogDescription>
            사용자 확인·개선 요청·장애 제보를 프로젝트 정식 이슈로 남깁니다.
          </DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={createProjectIssue.isPending} className="min-w-0 py-2">
            <SsooFormGrid>
              <SsooField label="피드백 제목" required><Input
                placeholder="피드백 제목"
                data-testid="pms-review-feedback-title-input"
                value={feedbackForm.issueTitle}
                onChange={(event) =>
                  setFeedbackForm({ ...feedbackForm, issueTitle: event.target.value })
                }
              /></SsooField>
              <SsooField label="이슈 유형">{controlProps => (<Select
                value={feedbackForm.issueTypeCode}
                onValueChange={(value) =>
                  setFeedbackForm({ ...feedbackForm, issueTypeCode: value })
                }
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(QUICK_ISSUE_TYPE_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="우선순위">{controlProps => (<Select
                value={feedbackForm.priorityCode}
                onValueChange={(value) =>
                  setFeedbackForm({ ...feedbackForm, priorityCode: value })
                }
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(QUICK_PRIORITY_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField span="full" label="설명"><Textarea
                placeholder="상세 피드백"
                data-testid="pms-review-feedback-description-input"
                rows={4}
                value={feedbackForm.description}
                onChange={(event) =>
                  setFeedbackForm({ ...feedbackForm, description: event.target.value })
                }
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {createProjectIssue.isError && <SsooErrorNotice error={createProjectIssue.error} message={`피드백 이슈를 등록하지 못했습니다. ${getSsooErrorMessage(createProjectIssue.error)}`} />}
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
            data-testid="pms-review-feedback-submit"
            onClick={handleCreateFeedbackIssue}
            disabled={!feedbackForm.issueTitle.trim() || createProjectIssue.isPending}
          >
            {createProjectIssue.isPending ? '등록 중...' : '등록'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{createExit.dialog}</>);
}
