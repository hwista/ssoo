'use client';
import { SsooField } from '@ssoo/web-shell';
import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { useRef } from 'react';
import { SsooWorkspaceSection } from '@ssoo/web-shell';


import { SsooWorkspaceDialogContent, SsooErrorNotice } from '@ssoo/web-shell';
import { WorkRecordPages, useWorkRecordPage } from '../WorkRecordPages';
import { useConfirmStore } from '@/stores/confirm.store';
import { MilestoneRecordEditor } from './planning/RecordEditors';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useProjectItemFocus } from '@/hooks/useProjectItemFocus';
import { WorkSectionTabs } from '@/components/pages/project/WorkSectionTabs';
import { useTabValue } from '@/hooks/useTabValue';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { type ReactNode, useState } from 'react';
import { Flag, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  useProjectObjectives,
  useProjectAccess,
  useProjectMilestones,
  useCreateMilestone,
  useUpdateMilestone,
  useDeleteMilestone,
} from '@/hooks/queries/useProjects';
import type { MilestoneItem, CreateMilestoneRequest, ObjectiveItem } from '@/lib/api/endpoints/projects';
import { formatPmsDate } from '@/lib/pms-format';
import { ObjectivesPanel } from './planning/ObjectivesPanel';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ssoo/web-ui';

const NO_OBJECTIVE_VALUE = '__none__';

const STATUS_LABELS: Record<string, string> = {
  not_started: '미착수',
  in_progress: '진행중',
  achieved: '달성',
  missed: '미달성',
  cancelled: '취소',
};

const STATUS_OPTIONS = Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }));

interface MilestoneFormState {
  objectiveId: string;
  milestoneCode: string;
  milestoneName: string;
  statusCode: string;
  dueAt: string;
  description: string;
}

const INITIAL_FORM: MilestoneFormState = {
  objectiveId: NO_OBJECTIVE_VALUE,
  milestoneCode: '',
  milestoneName: '',
  statusCode: 'not_started',
  dueAt: '',
  description: '',
};

interface MilestoneMetaFieldProps {
  label: string;
  children: ReactNode;
}

function formatMilestoneDate(value?: string | null) {
  return formatPmsDate(value);
}

function MilestoneMetaField({ label, children }: MilestoneMetaFieldProps) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium text-muted-foreground">{label}</div>
      <div className="text-sm">{children}</div>
    </div>
  );
}

interface MilestoneObjectiveSelectProps {
  milestone: MilestoneItem;
  objectives: ObjectiveItem[];
  canManageMilestones: boolean;
  onChange: (milestone: MilestoneItem, objectiveId: string) => void;
}

function MilestoneObjectiveSelect({
  milestone,
  objectives,
  canManageMilestones,
  onChange,
}: MilestoneObjectiveSelectProps) {
  return (
    <Select
      value={milestone.objectiveId ? String(milestone.objectiveId) : NO_OBJECTIVE_VALUE}
      onValueChange={(value) => onChange(milestone, value)}
      disabled={!canManageMilestones}
    >
      <SelectTrigger aria-label={`${milestone.milestoneName} 목표`} size="gridAction" className="min-w-0 md:min-w-44">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={NO_OBJECTIVE_VALUE}>미지정</SelectItem>
        {objectives.map((objective) => (
          <SelectItem key={String(objective.id)} value={String(objective.id)}>
            {objective.objectiveCode} · {objective.objectiveName}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

interface MilestoneStatusSelectProps {
  milestone: MilestoneItem;
  canManageMilestones: boolean;
  onChange: (milestone: MilestoneItem, statusCode: string) => void;
}

function MilestoneStatusSelect({ milestone, canManageMilestones, onChange }: MilestoneStatusSelectProps) {
  return (
    <Select
      value={milestone.statusCode}
      onValueChange={(value) => onChange(milestone, value)}
      disabled={!canManageMilestones}
    >
      <SelectTrigger aria-label={`${milestone.milestoneName} 상태`} size="gridAction" className="w-full md:mx-auto md:w-24">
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

interface Props {
  projectId: number;
}

export function MilestonesTab({ projectId }: Props) {
  const [section, setSection] = useTabValue<'milestones' | 'objectives'>('milestoneSection', 'milestones');
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectObjectivesQuery = useProjectObjectives(projectId);
  const { data: objectiveResponse } = projectObjectivesQuery;
  const projectMilestonesQuery = useProjectMilestones(projectId);
  const { data } = projectMilestonesQuery;
  const milestones = data?.data ?? [];
const target = useCurrentTab()?.params?.targetItemCode;
const focusRef = useProjectItemFocus(target, data);
  const objectives = objectiveResponse?.data ?? [];
  const canManageMilestones = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageMilestones ?? false);

  const createMilestone = useCreateMilestone();
  const updateMilestone = useUpdateMilestone();
  const deleteMilestone = useDeleteMilestone();
  const confirm = useConfirmStore(state => state.confirm);
  const records = useWorkRecordPage('milestones', milestones, item => !['achieved', 'cancelled'].includes(item.statusCode), (a, b) => a.sortOrder - b.sortOrder || (a.dueAt ?? '').localeCompare(b.dueAt ?? ''), item => [String(item.id), item.milestoneCode]);

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);

  const creating = useRef(false);
  const createDirty = showAddDialog && JSON.stringify(formData) !== JSON.stringify(INITIAL_FORM);
  useSsooUnsavedChanges(createDirty, createMilestone.isPending);
  const createExit = useSsooEditorExit({ scopeKey: showAddDialog ? `createMilestone:${projectId}` : null, dirty: createDirty, busy: createMilestone.isPending });
  const closeCreate = () => { void createExit.requestExit(() => setShowAddDialog(false)); };

  const handleOpenDialog = () => {
    createMilestone.reset();
    setFormData(INITIAL_FORM);
    setShowAddDialog(true);
  };

  const handleCreate = async () => {
    if (creating.current || createMilestone.isPending || !canManageMilestones) return;
    if (!canManageMilestones || createMilestone.isPending) return;
    creating.current = true;
    try {
    if (!formData.milestoneCode.trim() || !formData.milestoneName.trim()) return;

    const payload: CreateMilestoneRequest = {
      statusCode: formData.statusCode,
      milestoneCode: formData.milestoneCode,
      milestoneName: formData.milestoneName,
      ...(formData.objectiveId !== NO_OBJECTIVE_VALUE ? { objectiveId: formData.objectiveId } : {}),
      ...(formData.description ? { description: formData.description } : {}),
      ...(formData.dueAt ? { dueAt: new Date(formData.dueAt).toISOString() } : {}),
    };

    const response = await createMilestone.mutateAsync({ projectId, data: payload });
    setShowAddDialog(false);
    setFormData(INITIAL_FORM);
    if (response.data) records.reveal(String(response.data.id));
    } catch { /* Retain input and show the mutation error below. */ } finally { creating.current = false; }
  };

  const handleStatusChange = (milestone: MilestoneItem, statusCode: string) => {
    updateMilestone.mutate({
      projectId,
      milestoneId: String(milestone.id),
      data: { statusCode },
    });
  };

  const handleObjectiveChange = (milestone: MilestoneItem, objectiveId: string) => {
    updateMilestone.mutate({
      projectId,
      milestoneId: String(milestone.id),
      data: { objectiveId: objectiveId === NO_OBJECTIVE_VALUE ? null : objectiveId },
    });
  };

  const handleDelete = async (milestone: MilestoneItem) => {
    if (!canManageMilestones || deleteMilestone.isPending) return;
    if (!await confirm({ title: '마일스톤 삭제', description: `“${milestone.milestoneName}” 일정 기록을 삭제할까요?`, confirmText: '삭제', cancelText: '취소' })) return;
    deleteMilestone.mutate({ projectId, milestoneId: String(milestone.id) });
  };


  return (
    <QueryReadState layout="workspace" contentRef={focusRef} queries={section === 'objectives' ? [projectAccessQuery] : [projectAccessQuery, projectObjectivesQuery, projectMilestonesQuery]}>
    <>
      <WorkSectionTabs label="목표·일정 업무 선택" value={section} onChange={setSection} options={[
        { value: 'milestones', label: `마일스톤 (${milestones.length})` }, { value: 'objectives', label: '목표 관리' },
      ]} />
      <SsooWorkspaceSection layout="workspace" hidden={section !== 'objectives'}><ObjectivesPanel projectId={projectId} canManageObjectives={canManageMilestones} /></SsooWorkspaceSection>
      <SsooWorkspaceSection layout="workspace" hidden={section !== 'milestones'}>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Flag className="h-4 w-4" />
          마일스톤 ({milestones.length})
        </h3>
        {canManageMilestones && (
          <Button size="sm" onClick={handleOpenDialog} className="w-full sm:w-auto">
            <Plus className="h-4 w-4" />
            마일스톤 추가
          </Button>
        )}
      </div>

      <WorkRecordPages label="마일스톤" state={records} />
      {updateMilestone.isError && <SsooErrorNotice error={updateMilestone.error} />}
      {deleteMilestone.isError && <SsooErrorNotice error={deleteMilestone.error} />}
      <SsooWorkspaceSection layout="scroll">{milestones.length === 0 ? (
        <div className="text-sm text-muted-foreground py-8 text-center">
          아직 등록된 마일스톤이 없습니다.
        </div>
      ) : (
        <>
        <div className="space-y-3 md:hidden">
          {records.items.map((milestone: MilestoneItem) => (
            <div key={String(milestone.id)} data-pms-item={milestone.milestoneCode} data-pms-item-id={String(milestone.id)} tabIndex={-1} className="rounded-lg border bg-card p-3 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 space-y-1">
                  <div className="font-mono text-xs text-muted-foreground">{milestone.milestoneCode}</div>
                  <div className="break-words text-sm font-semibold">{milestone.milestoneName}</div>{canManageMilestones && <MilestoneRecordEditor projectId={projectId} item={milestone} objectives={objectives} />}
                </div>
                {canManageMilestones && (
                  <Button
                    variant="ghost"
                    size="gridAction"
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => handleDelete(milestone)}
                  >
                    <Trash2 className="h-4 w-4" /> 삭제
                  </Button>
                )}
              </div>

              <div className="mt-3 grid gap-3">
                <MilestoneMetaField label="목표">
                  <MilestoneObjectiveSelect
                    milestone={milestone}
                    objectives={objectives}
                    canManageMilestones={canManageMilestones}
                    onChange={handleObjectiveChange}
                  />
                </MilestoneMetaField>
                <div className="grid gap-3 sm:grid-cols-3">
                  <MilestoneMetaField label="상태">
                    <MilestoneStatusSelect
                      milestone={milestone}
                      canManageMilestones={canManageMilestones}
                      onChange={handleStatusChange}
                    />
                  </MilestoneMetaField>
                  <MilestoneMetaField label="기한">
                    <span className="text-muted-foreground">{formatMilestoneDate(milestone.dueAt)}</span>
                  </MilestoneMetaField>
                  <MilestoneMetaField label="달성일">
                    <span className="text-muted-foreground">{formatMilestoneDate(milestone.achievedAt)}</span>
                  </MilestoneMetaField>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="hidden overflow-hidden rounded-lg border md:block">
          <Table density="comfortable">
            <TableHeader className="bg-muted/50">
              <TableRow>
                <TableHead className="text-left font-medium">코드</TableHead>
                <TableHead className="text-left font-medium">마일스톤명</TableHead>
                <TableHead className="text-left font-medium">목표</TableHead>
                <TableHead className="text-center font-medium">상태</TableHead>
                <TableHead className="text-left font-medium">기한</TableHead>
                <TableHead className="text-left font-medium">달성일</TableHead>
                <TableHead className="text-left font-medium min-w-28">작업</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {records.items.map((m: MilestoneItem) => (
                <TableRow key={String(m.id)} data-pms-item={m.milestoneCode} data-pms-item-id={String(m.id)} tabIndex={-1} className="hover:bg-muted/30 group">
                  <TableCell className="font-mono text-xs">{m.milestoneCode}</TableCell>
                  <TableCell>{m.milestoneName}{canManageMilestones && <MilestoneRecordEditor projectId={projectId} item={m} objectives={objectives} />}</TableCell>
                  <TableCell layout="control">
                    <MilestoneObjectiveSelect
                      milestone={m}
                      objectives={objectives}
                      canManageMilestones={canManageMilestones}
                      onChange={handleObjectiveChange}
                    />
                  </TableCell>
                  <TableCell layout="control" className="text-center">
                    <MilestoneStatusSelect
                      milestone={m}
                      canManageMilestones={canManageMilestones}
                      onChange={handleStatusChange}
                    />
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMilestoneDate(m.dueAt)}
                  </TableCell>
                  <TableCell className="text-muted-foreground">
                    {formatMilestoneDate(m.achievedAt)}
                  </TableCell>
                  <TableCell>
                    {canManageMilestones && (
                      <Button
                        variant="ghost"
                        size="gridAction"
                        className="text-muted-foreground hover:text-destructive"
                        onClick={() => handleDelete(m)}
                      >
                        <Trash2 className="h-3.5 w-3.5" /> 삭제
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        </>
      )}</SsooWorkspaceSection>

      </SsooWorkspaceSection>
      <Dialog open={showAddDialog} onOpenChange={open => { if (!open) closeCreate(); }}>
        <SsooWorkspaceDialogContent size="detail">
          <DialogHeader>
            <DialogTitle>마일스톤 추가</DialogTitle>
            <DialogDescription>프로젝트에 새 마일스톤을 추가합니다.</DialogDescription>
          </DialogHeader>

          <fieldset disabled={createMilestone.isPending} className="space-y-4 py-2">
            <div className="grid gap-4 sm:grid-cols-2">
              <SsooField label="코드" required><Input
                  placeholder="예: MS-001"
                  value={formData.milestoneCode}
                  onChange={(e) => setFormData({ ...formData, milestoneCode: e.target.value })}
                /></SsooField>
              <SsooField label="마일스톤명" required><Input
                  placeholder="마일스톤명 입력"
                  value={formData.milestoneName}
                  onChange={(e) => setFormData({ ...formData, milestoneName: e.target.value })}
                /></SsooField>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <SsooField label="목표" group>{controlProps => (<Select
                  value={formData.objectiveId}
                  onValueChange={(value) => setFormData({ ...formData, objectiveId: value })}
                >
                  <SelectTrigger {...controlProps} aria-label="목표"><SelectValue placeholder="미지정" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_OBJECTIVE_VALUE}>미지정</SelectItem>
                    {objectives.map((objective) => (
                      <SelectItem key={String(objective.id)} value={String(objective.id)}>
                        {objective.objectiveCode} · {objective.objectiveName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
              <SsooField label="상태" group>{controlProps => (<Select value={formData.statusCode} onValueChange={(v) => setFormData({ ...formData, statusCode: v })}>
                  <SelectTrigger {...controlProps} aria-label="상태"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>)}</SsooField>
              <SsooField label="기한"><Input
                  aria-label="기한" type="date"
                  value={formData.dueAt}
                  onChange={(e) => setFormData({ ...formData, dueAt: e.target.value })}
                /></SsooField>
            </div>

            <SsooField label="설명"><Textarea
                placeholder="마일스톤 설명 (선택)"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                rows={3}
              /></SsooField>
          </fieldset>

          {createMilestone.isError && <SsooErrorNotice error={createMilestone.error} />}
          <DialogFooter>
            <Button variant="outline" onClick={closeCreate} className="w-full sm:w-auto">취소</Button>
            <Button
              onClick={handleCreate}
              disabled={!formData.milestoneCode.trim() || !formData.milestoneName.trim() || createMilestone.isPending || !canManageMilestones}
              className="w-full sm:w-auto"
            >
              {createMilestone.isPending ? '저장 중...' : '저장'}
            </Button>
          </DialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
      {createExit.dialog}
    </>
    </QueryReadState>
  );
}
