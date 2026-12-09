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
import { riskKeys } from '@/hooks/queries/useProjects';
import { useRef } from 'react';

import { RiskRecordEditor } from './RecordEditors';
import { NativeSelect } from '@ssoo/web-ui';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { useTabValue } from '@/hooks/useTabValue';
import { QueryReadState } from '@/components/pages/project/QueryReadState';
import { useState, useEffect } from 'react';
import { FileWarning, Trash2 } from 'lucide-react';
import { useProjectRisks, useCreateRisk, useUpdateRisk, useDeleteRisk } from '@/hooks/queries/useProjects';
import type { ProjectRiskItem } from '@/lib/api/endpoints/projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';
import { TargetItemNotice } from '../../TargetItemNotice';
import { INITIAL_RISK_FORM, ControlMobileCard, ControlMetaField, SCALE_LABELS, RISK_STATUS_LABELS, PanelFrame } from './shared';
export function RiskPanel({ projectId, canManage }: { projectId: number; canManage: boolean }) {
  const tab = useCurrentTab();
  const [records, setRecords] = useTabValue<'current' | 'all'>('controlScope', 'current');
  const target = tab?.params?.targetItemCode;
  useEffect(() => { if (target) setRecords('all'); }, [target, setRecords]);
  const currentRecords = <T extends { statusCode: string }>(items: T[], terminal: string[]) => records === 'all' ? items : items.filter(item => !terminal.includes(item.statusCode));
  const projectRisksQuery = useProjectRisks(projectId);
  const { data: riskResponse, isLoading: isRiskLoading } = projectRisksQuery;
  const risks = riskResponse?.data ?? [];
  const visibleItems = currentRecords(risks, ["mitigated", "closed"]);
  const createRisk = useCreateRisk();
  const updateRisk = useUpdateRisk();
  const deleteRisk = useDeleteRisk();
  const [showRiskDialog, setShowRiskDialog] = useState(false);
  const [riskForm, setRiskForm] = useState(INITIAL_RISK_FORM);
  const mutationBusy = createRisk.isPending || updateRisk.isPending || deleteRisk.isPending;
  const deletion = useProjectRecordDelete({ projectId, scopeKey: 'risk', capability: 'canManageIssues', disabled: !canManage || mutationBusy });
  const handleDelete = (item: ProjectRiskItem) => deletion.requestDelete({
    title: '리스크 삭제', target: item.riskTitle,
    resource: projectRecordResource(riskKeys.all(projectId), (row: ProjectRiskItem) => String(row.riskId) === String(item.riskId) && JSON.stringify(row) === JSON.stringify(item)),
    remove: () => deleteRisk.mutateAsync({ projectId, riskId: String(item.riskId) }),
  });
  const creating = useRef(false);
  const dirtyCreate = showRiskDialog && JSON.stringify(riskForm) !== JSON.stringify(INITIAL_RISK_FORM);
  useSsooUnsavedChanges(dirtyCreate, mutationBusy);
  const createExit = useSsooEditorExit({ scopeKey: showRiskDialog ? `createRisk:${projectId}` : null, dirty: dirtyCreate, busy: createRisk.isPending });
  const closeCreate = () => { void createExit.requestExit(() => { setRiskForm(INITIAL_RISK_FORM); setShowRiskDialog(false); }); };
  const handleCreateRisk = async () => {
    if (creating.current || createRisk.isPending || !canManage || !riskForm.riskCode.trim() || !riskForm.riskTitle.trim()) return;
    creating.current = true;
    try {

      await createRisk.mutateAsync({
        projectId,
        data: {
          riskCode: riskForm.riskCode,
          riskTitle: riskForm.riskTitle,
          statusCode: riskForm.statusCode,
          impactCode: riskForm.impactCode,
          likelihoodCode: riskForm.likelihoodCode,
          description: riskForm.description || undefined,
          responsePlan: riskForm.responsePlan || undefined,
        },
      });
      setRiskForm(INITIAL_RISK_FORM);
      setShowRiskDialog(false);

    } catch { /* Mutation state keeps the form and retry action visible. */ } finally { creating.current = false; }
  };
  const renderRiskTable = (items: ProjectRiskItem[]) => {
    if (isRiskLoading) {
      return <div className="text-sm text-muted-foreground">리스크를 불러오는 중...</div>;
    }

    if (items.length === 0) {
      return <div className="text-sm text-muted-foreground">선택한 범위에 기록이 없습니다. 전체 기록에서 완료 내역을 확인할 수 있습니다.</div>;
    }

    return (
      <>
        <div className="space-y-3 md:hidden">
          {items.map((item) => (
            <ControlMobileCard
              itemId={String(item.riskId)}
              key={String(item.riskId)}
              code={item.riskCode}
              title={item.riskTitle}
              action={
                canManage ? (
                  <><RiskRecordEditor projectId={projectId} item={item} /><Button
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
                <ControlMetaField label="영향">
                  {SCALE_LABELS[item.impactCode] || item.impactCode}
                </ControlMetaField>
                <ControlMetaField label="가능성">
                  {SCALE_LABELS[item.likelihoodCode] || item.likelihoodCode}
                </ControlMetaField>
                <ControlMetaField label="상태" className="col-span-2">
                  <Select
                    value={item.statusCode}
                    onValueChange={(statusCode) =>
                      updateRisk.mutate({
                        projectId,
                        riskId: String(item.riskId),
                        data: { statusCode },
                      })
                    }
                    disabled={!canManage || mutationBusy}
                  >
                    <SelectTrigger size="gridAction" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(RISK_STATUS_LABELS).map(([code, label]) => (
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
                <TableHead className="text-center font-medium">영향/가능성</TableHead>
                <TableHead className="text-left font-medium min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {items.map((item) => (
                <TableRow key={String(item.riskId)} data-pms-item={item.riskCode} data-pms-item-id={String(item.riskId)} tabIndex={-1} className="hover:bg-muted/20">
                  <TableCell className="font-mono text-xs">{item.riskCode}</TableCell>
                  <TableCell>{item.riskTitle}</TableCell>
                  <TableCell layout="control" className="text-center">
                    <Select
                      value={item.statusCode}
                      onValueChange={(statusCode) =>
                        updateRisk.mutate({
                          projectId,
                          riskId: String(item.riskId),
                          data: { statusCode },
                        })
                      }
                      disabled={!canManage || mutationBusy}
                    >
                      <SelectTrigger size="gridAction" className="mx-auto w-28">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {Object.entries(RISK_STATUS_LABELS).map(([code, label]) => (
                          <SelectItem key={code} value={code}>
                            {label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </TableCell>
                  <TableCell className="text-center text-xs">
                    {`${SCALE_LABELS[item.impactCode] || item.impactCode} / ${SCALE_LABELS[item.likelihoodCode] || item.likelihoodCode}`}
                  </TableCell>
                  <TableCell>
                    {canManage ? (
                      <><RiskRecordEditor projectId={projectId} item={item} /><Button disabled={mutationBusy || deletion.busy}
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
  const focusRef = useProjectItemFocus(tab?.params?.targetItemCode, riskResponse, records);
  return (<><QueryReadState layout="workspace" contentRef={focusRef} queries={[projectRisksQuery]}><>{createRisk.isError && !showRiskDialog && <SsooErrorNotice error={createRisk.error} />}{updateRisk.isError && <SsooErrorNotice error={updateRisk.error} />}{deletion.notice}<TargetItemNotice keys={risks.flatMap(item => [item.riskCode, String(item.riskId)])} /><label className="flex flex-wrap items-center gap-2 text-sm"><span className="shrink-0 whitespace-nowrap">기록 범위</span>
    <NativeSelect className="min-w-0 flex-1 rounded border bg-background p-2 sm:flex-none sm:w-auto" value={records} onChange={event => setRecords(event.target.value as 'current' | 'all')}>
      <option value="current">현재 처리 대상 ({risks.filter(item => !["mitigated", "closed"].includes(item.statusCode)).length})</option><option value="all">전체·완료 기록 ({risks.length})</option>
    </NativeSelect>
  </label>
      <PanelFrame
        title="리스크"
        count={visibleItems.length}
        icon={FileWarning}
        canManage={canManage}
        createLabel="리스크 등록"
        onCreateClick={() => { createRisk.reset(); setShowRiskDialog(true); }}
      >
        {renderRiskTable(visibleItems)}
      </PanelFrame>
    <Dialog open={showRiskDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
      <SsooWorkspaceDialogContent size="detail">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>리스크 등록</DialogTitle>
          <DialogDescription>프로젝트 리스크를 등록합니다.</DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <fieldset disabled={createRisk.isPending} className="min-w-0 py-2">
            <SsooFormGrid>
              <SsooField label="리스크 코드" required><Input
                placeholder="예: RSK-001"
                value={riskForm.riskCode}
                onChange={(event) => setRiskForm({ ...riskForm, riskCode: event.target.value })}
              /></SsooField>
              <SsooField label="리스크 제목" required><Input
                placeholder="리스크 제목"
                value={riskForm.riskTitle}
                onChange={(event) => setRiskForm({ ...riskForm, riskTitle: event.target.value })}
              /></SsooField>
              <SsooField label="상태">{controlProps => (<Select
                value={riskForm.statusCode}
                onValueChange={(value) => setRiskForm({ ...riskForm, statusCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(RISK_STATUS_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="영향도">{controlProps => (<Select
                value={riskForm.impactCode}
                onValueChange={(value) => setRiskForm({ ...riskForm, impactCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SCALE_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField label="발생 가능성">{controlProps => (<Select
                value={riskForm.likelihoodCode}
                onValueChange={(value) => setRiskForm({ ...riskForm, likelihoodCode: value })}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SCALE_LABELS).map(([code, label]) => (
                    <SelectItem key={code} value={code}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>)}</SsooField>
              <SsooField span="full" label="설명"><Textarea
                placeholder="리스크 설명"
                rows={3}
                value={riskForm.description}
                onChange={(event) => setRiskForm({ ...riskForm, description: event.target.value })}
              /></SsooField>
              <SsooField span="full" label="대응 계획"><Textarea
                placeholder="대응 계획"
                rows={3}
                value={riskForm.responsePlan}
                onChange={(event) => setRiskForm({ ...riskForm, responsePlan: event.target.value })}
              /></SsooField>
            </SsooFormGrid>
          </fieldset>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={<>
          {createRisk.isError && <SsooErrorNotice error={createRisk.error} />}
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
            onClick={handleCreateRisk}
            disabled={!riskForm.riskCode.trim() || !riskForm.riskTitle.trim() || createRisk.isPending}
          >
            {createRisk.isPending ? '등록 중...' : '등록'}
          </Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog></></QueryReadState>{createExit.dialog}{deletion.dialog}</>);
}
