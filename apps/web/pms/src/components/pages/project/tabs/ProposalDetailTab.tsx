'use client';

import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { editCalendarDate, savedCalendarDate } from '@/lib/project-record-edit';
import { SsooErrorNotice } from '@ssoo/web-shell';

import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { input } from 'zod';
import { upsertProposalDetailSchema } from '@/lib/validations/project';
import type { UpsertProposalDetailInput } from '@/lib/validations/project';
import { useProjectAccess, useProjectMembers, useUpsertProposalDetail } from '@/hooks/queries';
import { FormField } from '@/components/common';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Pencil, Save, X } from 'lucide-react';
import type { ProjectProposalDetail } from '@/lib/api/endpoints/projects';
import { formatPmsAmount, formatPmsDate } from '@/lib/pms-format';
import {
  formatProjectMemberOwnerLabel,
  ProjectMemberOwnerSelect,
} from './ProjectMemberOwnerSelect';

interface Props {
  projectId: number;
  detail: ProjectProposalDetail | null;
  onSaved: () => void;
}

export function ProposalDetailTab({ projectId, detail, onSaved }: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const upsertMutation = useUpsertProposalDetail();
  const accessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = accessQuery;
  const { data: membersResponse } = useProjectMembers(projectId);
  const canEditProject = !accessQuery.isError && (accessResponse?.data?.features.canEditProject ?? false);

  const form = useForm<input<typeof upsertProposalDetailSchema>, unknown, UpsertProposalDetailInput>({
    resolver: zodResolver(upsertProposalDetailSchema),
    defaultValues: {
      proposalOwnerUserId: detail?.proposalOwnerUserId ? Number(detail.proposalOwnerUserId) : undefined,
      proposalDueAt: editCalendarDate(detail?.proposalDueAt),
      proposalSubmittedAt: editCalendarDate(detail?.proposalSubmittedAt),
      proposalVersion: detail?.proposalVersion ?? undefined,
      estimateAmount: detail?.estimateAmount ? String(detail.estimateAmount) : '',
      estimateUnitCode: detail?.estimateUnitCode ?? '',
      proposalScopeSummary: detail?.proposalScopeSummary ?? '',
      decisionDeadlineAt: editCalendarDate(detail?.decisionDeadlineAt),
      memo: detail?.memo ?? '',
    },
  });
  const saving = useRef(false);
  const dirty = isEditing && form.formState.isDirty;
  useSsooUnsavedChanges(dirty, upsertMutation.isPending);
  const exit = useSsooEditorExit({ scopeKey: isEditing ? `ProposalDetailTab:${projectId}` : null, dirty, busy: upsertMutation.isPending });
  useEffect(() => { if (!isEditing) form.reset({
      proposalOwnerUserId: detail?.proposalOwnerUserId ? Number(detail.proposalOwnerUserId) : undefined,
      proposalDueAt: editCalendarDate(detail?.proposalDueAt),
      proposalSubmittedAt: editCalendarDate(detail?.proposalSubmittedAt),
      proposalVersion: detail?.proposalVersion ?? undefined,
      estimateAmount: detail?.estimateAmount ? String(detail.estimateAmount) : '',
      estimateUnitCode: detail?.estimateUnitCode ?? '',
      proposalScopeSummary: detail?.proposalScopeSummary ?? '',
      decisionDeadlineAt: editCalendarDate(detail?.decisionDeadlineAt),
      memo: detail?.memo ?? '',
    }); }, [detail, form, isEditing]);
  const proposalOwnerUserId = form.watch('proposalOwnerUserId');
  const proposalOwnerLabel = formatProjectMemberOwnerLabel(
    membersResponse?.data ?? [],
    detail?.proposalOwnerUserId,
  );

  const handleSave = async (data: UpsertProposalDetailInput) => {
    if (saving.current || !canEditProject) return;
    saving.current = true;
    try {
      await upsertMutation.mutateAsync({
        id: projectId,
        data: {
          ...data,
          proposalVersion: data.proposalVersion ?? null,
          memo: data.memo ?? '',
          proposalScopeSummary: data.proposalScopeSummary ?? '',
          decisionDeadlineAt: savedCalendarDate(data.decisionDeadlineAt, detail?.decisionDeadlineAt),
          estimateUnitCode: data.estimateUnitCode ?? '',
          estimateAmount: data.estimateAmount ?? '',
          proposalSubmittedAt: savedCalendarDate(data.proposalSubmittedAt, detail?.proposalSubmittedAt),
          proposalDueAt: savedCalendarDate(data.proposalDueAt, detail?.proposalDueAt),
          proposalOwnerUserId: data.proposalOwnerUserId ? String(data.proposalOwnerUserId) : '',
        },
      });
      form.reset(data);
      setIsEditing(false);
      onSaved();
    } catch {
      // handled by mutation
    } finally { saving.current = false; }
  };

  if (!isEditing) {
    return (
        <div>
          {exit.dialog}
          <p className="mb-3 text-sm text-muted-foreground">PMS 실행 검토 참고값입니다. 제안·견적·계약의 확정과 변경은 BMS에서 처리합니다.</p>
          {accessQuery.isError && <SsooErrorNotice>편집 권한을 확인하지 못했습니다. 입력은 유지됩니다. <Button variant="outline" size="sm" onClick={() => accessQuery.refetch()}>권한 다시 확인</Button></SsooErrorNotice>}
      <div className="flex justify-end mb-3">
            {canEditProject && (
              <Button variant="ghost" size="sm" onClick={() => { if (saving.current || upsertMutation.isPending) return; upsertMutation.reset(); setIsEditing(true); }}>
                <Pencil className="h-3.5 w-3.5 mr-1" />
                편집
              </Button>
            )}
          </div>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground mb-1">실행 검토 담당자</p>
            <p>{proposalOwnerLabel}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">검토 마감일</p>
            <p>{formatPmsDate(detail?.proposalDueAt)}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">검토 제출일</p>
            <p>{formatPmsDate(detail?.proposalSubmittedAt)}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">실행 검토 참고 버전</p>
            <p>{detail?.proposalVersion ?? '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">실행 검토 참고 금액</p>
            <p>{formatPmsAmount(detail?.estimateAmount, detail?.estimateUnitCode ?? '')}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">의사결정 마감일</p>
            <p>{formatPmsDate(detail?.decisionDeadlineAt)}</p>
          </div>
          <div className="col-span-2 lg:col-span-3">
            <p className="text-muted-foreground mb-1">실행 검토 범위</p>
            <p className="whitespace-pre-wrap">{detail?.proposalScopeSummary || '-'}</p>
          </div>
          {detail?.memo && (
            <div className="col-span-2 lg:col-span-3">
              <p className="text-muted-foreground mb-1">메모</p>
              <p className="whitespace-pre-wrap">{detail.memo}</p>
            </div>
          )}
        </div>
        {!detail && (
          <p className="text-center text-muted-foreground text-sm py-4">
            {canEditProject
              ? '아직 등록된 제안 상세 정보가 없습니다. 편집 버튼을 눌러 입력하세요.'
              : '아직 등록된 제안 상세 정보가 없습니다.'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      {exit.dialog}
      {accessQuery.isError && <SsooErrorNotice>편집 권한을 확인하지 못했습니다. 입력은 유지됩니다. <Button variant="outline" size="sm" onClick={() => accessQuery.refetch()}>권한 다시 확인</Button></SsooErrorNotice>}
      {upsertMutation.isError && <SsooErrorNotice error={upsertMutation.error} />}
      <div className="flex justify-end gap-2 mb-3">
        <Button variant="ghost" size="sm" onClick={() => { void exit.requestExit(() => setIsEditing(false)); }}>
          <X className="h-3.5 w-3.5 mr-1" />
          취소
        </Button>
        <Button size="sm" onClick={form.handleSubmit(handleSave)} disabled={upsertMutation.isPending || !canEditProject}>
          <Save className="h-3.5 w-3.5 mr-1" />
          저장
        </Button>
      </div>
      <fieldset disabled={upsertMutation.isPending} className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <FormField group label="실행 검토 담당자">{controlProps => <>
          <ProjectMemberOwnerSelect controlProps={controlProps} ariaLabel="실행 검토 담당자"
            projectId={projectId}
            value={proposalOwnerUserId}
            disabled={!canEditProject}
            onChange={(userId) =>
              form.setValue(
                'proposalOwnerUserId',
                userId ? Number(userId) : undefined,
                { shouldDirty: true, shouldTouch: true },
              )
            }
          />
        </>}</FormField>
        <FormField label="검토 마감일" error={form.formState.errors.proposalDueAt?.message}>
          <Input aria-label="검토 마감일" type="date" {...form.register('proposalDueAt')} />
        </FormField>
        <FormField label="검토 제출일" error={form.formState.errors.proposalSubmittedAt?.message}>
          <Input aria-label="검토 제출일" type="date" {...form.register('proposalSubmittedAt')} />
        </FormField>
        <FormField label="실행 검토 참고 버전" error={form.formState.errors.proposalVersion?.message}>
          <Input aria-label="실행 검토 참고 버전" type="number" min={1} {...form.register('proposalVersion', {
            setValueAs: (value: string | number | undefined) => value === '' || value === undefined ? undefined : Number(value),
          })} />
        </FormField>
        <FormField label="실행 검토 참고 금액" error={form.formState.errors.estimateAmount?.message}><p className="text-xs text-muted-foreground">이전 입력값을 유지합니다. BMS 견적·계약 금액에는 반영되지 않습니다.</p>
          <Input aria-label="실행 검토 참고 금액" {...form.register('estimateAmount')} placeholder="금액" />
        </FormField>
        <FormField label="참고 금액 단위" error={form.formState.errors.estimateUnitCode?.message}>
          <Input aria-label="참고 금액 단위" {...form.register('estimateUnitCode')} placeholder="예: KRW, USD" />
        </FormField>
        <FormField label="의사결정 마감일" error={form.formState.errors.decisionDeadlineAt?.message}>
          <Input aria-label="의사결정 마감일" type="date" {...form.register('decisionDeadlineAt')} />
        </FormField>
        <div className="col-span-2 lg:col-span-3">
          <FormField label="실행 검토 범위" error={form.formState.errors.proposalScopeSummary?.message}>
            <Textarea aria-label="실행 검토 범위" {...form.register('proposalScopeSummary')} rows={3} />
          </FormField>
        </div>
        <div className="col-span-2 lg:col-span-3">
          <FormField label="메모" error={form.formState.errors.memo?.message}>
            <Textarea aria-label="메모" {...form.register('memo')} rows={2} />
          </FormField>
        </div>
      </fieldset>
    </div>
  );
}
