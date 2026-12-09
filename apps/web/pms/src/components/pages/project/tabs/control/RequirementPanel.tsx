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
import { requirementKeys } from '@/hooks/queries/useProjects';
import { useRef } from 'react';

import { RequirementRecordEditor } from './RecordEditors';
import { NativeSelect } from '@ssoo/web-ui';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { useTabValue } from '@/hooks/useTabValue';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useState, useEffect } from 'react';
import { ListChecks, Trash2 } from 'lucide-react';
import { useProjectRequirements, useCreateRequirement, useUpdateRequirement, useDeleteRequirement } from '@/hooks/queries/useProjects';
import type { ProjectRequirementItem } from '@/lib/api/endpoints/projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { TargetItemNotice } from '../../TargetItemNotice';
import { INITIAL_REQUIREMENT_FORM, ControlMobileCard, ControlMetaField, PRIORITY_LABELS, REQUIREMENT_STATUS_LABELS, PanelFrame } from './shared';
export function RequirementPanel({ projectId, canManage }: { projectId: number; canManage: boolean }) {
  const tab = useCurrentTab();
  const [records, setRecords] = useTabValue<'current' | 'all'>('controlScope', 'current');
  const target = tab?.params?.targetItemCode;
  useEffect(() => { if (target) setRecords('all'); }, [target, setRecords]);
  const currentRecords = <T extends { statusCode: string }>(items: T[], terminal: string[]) => records === 'all' ? items : items.filter(item => !terminal.includes(item.statusCode));
  const projectRequirementsQuery = useProjectRequirements(projectId);
  const { data: requirementResponse, isLoading: isRequirementLoading } = projectRequirementsQuery;
  const requirements = requirementResponse?.data ?? [];
  const visibleItems = currentRecords(requirements, ["done", "closed"]);
  const createRequirement = useCreateRequirement();
  const updateRequirement = useUpdateRequirement();
  const deleteRequirement = useDeleteRequirement();
  const [showRequirementDialog, setShowRequirementDialog] = useState(false);
  const [requirementForm, setRequirementForm] = useState(INITIAL_REQUIREMENT_FORM);
  const mutationBusy = createRequirement.isPending || updateRequirement.isPending || deleteRequirement.isPending;
  const deletion = useProjectRecordDelete({ projectId, scopeKey: 'requirement', capability: 'canManageIssues', disabled: !canManage || mutationBusy });
  const handleDelete = (item: ProjectRequirementItem) => deletion.requestDelete({
    title: '요구사항 삭제', target: item.requirementTitle,
    resource: projectRecordResource(requirementKeys.all(projectId), (row: ProjectRequirementItem) => String(row.requirementId) === String(item.requirementId) && JSON.stringify(row) === JSON.stringify(item)),
    remove: () => deleteRequirement.mutateAsync({ projectId, requirementId: String(item.requirementId) }),
  });
  const creating = useRef(false);
  const dirtyCreate = showRequirementDialog && JSON.stringify(requirementForm) !== JSON.stringify(INITIAL_REQUIREMENT_FORM);
  useSsooUnsavedChanges(dirtyCreate, mutationBusy);
  const createExit = useSsooEditorExit({ scopeKey: showRequirementDialog ? `createRequirement:${projectId}` : null, dirty: dirtyCreate, busy: createRequirement.isPending });
  const closeCreate = () => { void createExit.requestExit(() => { setRequirementForm(INITIAL_REQUIREMENT_FORM); setShowRequirementDialog(false); }); };
  const handleCreateRequirement = async () => {
    if (creating.current || createRequirement.isPending || !canManage || !requirementForm.requirementCode.trim() || !requirementForm.requirementTitle.trim()) return;
    creating.current = true;
    try {

      await createRequirement.mutateAsync({
        projectId,
        data: {
          requirementCode: requirementForm.requirementCode,
          requirementTitle: requirementForm.requirementTitle,
          statusCode: requirementForm.statusCode,
          priorityCode: requirementForm.priorityCode,
          description: requirementForm.description || undefined,
        },
      });
      setRequirementForm(INITIAL_REQUIREMENT_FORM);
      setShowRequirementDialog(false);

    } catch { /* Mutation state keeps the form and retry action visible. */ } finally { creating.current = false; }
  };
  const renderRequirementTable = (items: ProjectRequirementItem[]) => {
    if (isRequirementLoading) {
      return <div className="text-sm text-muted-foreground">요구사항을 불러오는 중...</div>;
    }

    if (items.length === 0) {
      return <div className="text-sm text-muted-foreground">선택한 범위에 기록이 없습니다. 전체 기록에서 완료 내역을 확인할 수 있습니다.</div>;
    }

    return (
      <>
        <div className="space-y-3 md:hidden">
          {items.map((item) => (
            <ControlMobileCard
              itemId={String(item.requirementId)}
              key={String(item.requirementId)}
              code={item.requirementCode}
              title={item.requirementTitle}
              action={
                canManage ? (
                  <><RequirementRecordEditor projectId={projectId} item={item} /><Button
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
                      updateRequirement.mutate({
                        projectId,
                        requirementId: String(item.requirementId),
                        data: { statusCode },
                      })
                    }
                    disabled={!canManage || mutationBusy}
                  >
                    <SelectTrigger size="gridAction" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(REQUIREMENT_STATUS_LABELS).map(([code, label]) => (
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
                <TableRow key={String(item.requirementId)} data-pms-item={item.requirementCode} data-pms-item-id={String(item.requirementId)} tabIndex={-1} className="hover:bg-muted/20">
                  <TableCell className="font-mono text-xs">{item.requirementCode}</TableCell>
                  <TableCell>{item.requirementTitle}</TableCell>
                  <TableCell layout="control" className="text-center">
                    <Select
                      value={item.statusCode}
                      onValueChange={(statusCode) =>
                        updateRequirement.mutate({
                          projectId,
                          requirementId: String(item.requirementId),
                          data: { statusCode },
                        })
                      }
                      disabled={!canManage || mutationBusy}
                    >
                      <SelectTrigger size="gridAction" className="mx-auto w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(REQUIREMENT_STATUS_LABELS).map(([code, label]) => (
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
                      <><RequirementRecordEditor projectId={projectId} item={item} /><Button disabled={mutationBusy || deletion.busy}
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
  const focusRef = useProjectItemFocus(tab?.params?.targetItemCode, requirementResponse, records);
  return (<><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectRequirementsQuery]}><>{createRequirement.isError && !showRequirementDialog && <SsooErrorNotice error={createRequirement.error} />}{updateRequirement.isError && <SsooErrorNotice error={updateRequirement.error} />}{deletion.notice}<TargetItemNotice keys={requirements.flatMap(item => [item.requirementCode, String(item.requirementId)])} /><label className="flex flex-wrap items-center gap-2 text-sm"><span className="shrink-0 whitespace-nowrap">기록 범위</span>
    <NativeSelect className="min-w-0 flex-1 rounded border bg-background p-2 sm:flex-none sm:w-auto" value={records} onChange={event => setRecords(event.target.value as 'current' | 'all')}>
      <option value="current">현재 처리 대상 ({requirements.filter(item => !["done", "closed"].includes(item.statusCode)).length})</option><option value="all">전체·완료 기록 ({requirements.length})</option>
    </NativeSelect>
  </label>
      <PanelFrame
        title="요구사항"
        count={visibleItems.length}
        icon={ListChecks}
        canManage={canManage}
        createLabel="요구사항 등록"
        onCreateClick={() => { createRequirement.reset(); setShowRequirementDialog(true); }}
      >
        {renderRequirementTable(visibleItems)}
      </PanelFrame>
    <Dialog open={showRequirementDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>요구사항 등록</DialogTitle>
          <DialogDescription>프로젝트 요구사항을 등록합니다.</DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={createRequirement.isPending} className="min-w-0 py-2">
            <SsooFormGrid>
              <SsooField label="요구사항 코드" required><Input
                placeholder="예: REQ-001"
                value={requirementForm.requirementCode}
                onChange={(event) =>
                  setRequirementForm({ ...requirementForm, requirementCode: event.target.value })
                }
              /></SsooField>
              <SsooField label="요구사항 제목" required><Input
                placeholder="요구사항 제목"
                value={requirementForm.requirementTitle}
                onChange={(event) =>
                  setRequirementForm({ ...requirementForm, requirementTitle: event.target.value })
                }
              /></SsooField>
              <SsooField label="상태">{controlProps => (<Select
                value={requirementForm.statusCode}
                onValueChange={(value) => setRequirementForm({ ...requirementForm, statusCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(REQUIREMENT_STATUS_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="우선순위">{controlProps => (<Select
                value={requirementForm.priorityCode}
                onValueChange={(value) =>
                  setRequirementForm({ ...requirementForm, priorityCode: value })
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
                placeholder="요구사항 설명"
                rows={3}
                value={requirementForm.description}
                onChange={(event) =>
                  setRequirementForm({ ...requirementForm, description: event.target.value })
                }
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {createRequirement.isError && <SsooErrorNotice error={createRequirement.error} />}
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
            onClick={handleCreateRequirement}
            disabled={
              !requirementForm.requirementCode.trim()
              || !requirementForm.requirementTitle.trim()
              || createRequirement.isPending
            }
          >
            {createRequirement.isPending ? '등록 중...' : '등록'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{createExit.dialog}{deletion.dialog}</>);
}
