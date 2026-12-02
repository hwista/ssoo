'use client';

import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { editCalendarDate, savedCalendarDate } from '@/lib/project-record-edit';
import { SsooErrorNotice } from '@ssoo/web-shell';

import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { input } from 'zod';
import { upsertTransitionDetailSchema } from '@/lib/validations/project';
import type { UpsertTransitionDetailInput } from '@/lib/validations/project';
import { useProjectAccess, useProjectMembers, useUpsertTransitionDetail } from '@/hooks/queries';
import { FormField } from '@/components/common';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Pencil, Save, X } from 'lucide-react';
import type { ProjectTransitionDetail } from '@/lib/api/endpoints/projects';
import { formatPmsDate } from '@/lib/pms-format';
import {
  formatProjectMemberOwnerLabel,
  ProjectMemberOwnerSelect,
} from './ProjectMemberOwnerSelect';

interface Props {
  projectId: number;
  detail: ProjectTransitionDetail | null;
  onSaved: () => void;
}

export function TransitionDetailTab({ projectId, detail, onSaved }: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const upsertMutation = useUpsertTransitionDetail();
  const accessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = accessQuery;
  const { data: membersResponse } = useProjectMembers(projectId);
  const canEditProject = !accessQuery.isError && (accessResponse?.data?.features.canEditProject ?? false);

  const form = useForm<input<typeof upsertTransitionDetailSchema>, unknown, UpsertTransitionDetailInput>({
    resolver: zodResolver(upsertTransitionDetailSchema),
    defaultValues: {
      operationOwnerUserId: detail?.operationOwnerUserId ? Number(detail.operationOwnerUserId) : undefined,
      operationReservedAt: editCalendarDate(detail?.operationReservedAt),
      operationStartAt: editCalendarDate(detail?.operationStartAt),
      transitionDueAt: editCalendarDate(detail?.transitionDueAt),
      transitionSummary: detail?.transitionSummary ?? '',
      memo: detail?.memo ?? '',
    },
  });
  const saving = useRef(false);
  const dirty = isEditing && form.formState.isDirty;
  useSsooUnsavedChanges(dirty, upsertMutation.isPending);
  const exit = useSsooEditorExit({ scopeKey: isEditing ? `TransitionDetailTab:${projectId}` : null, dirty, busy: upsertMutation.isPending });
  useEffect(() => { if (!isEditing) form.reset({
      operationOwnerUserId: detail?.operationOwnerUserId ? Number(detail.operationOwnerUserId) : undefined,
      operationReservedAt: editCalendarDate(detail?.operationReservedAt),
      operationStartAt: editCalendarDate(detail?.operationStartAt),
      transitionDueAt: editCalendarDate(detail?.transitionDueAt),
      transitionSummary: detail?.transitionSummary ?? '',
      memo: detail?.memo ?? '',
    }); }, [detail, form, isEditing]);
  const operationOwnerUserId = form.watch('operationOwnerUserId');
  const operationOwnerLabel = formatProjectMemberOwnerLabel(
    membersResponse?.data ?? [],
    detail?.operationOwnerUserId,
  );

  const handleSave = async (data: UpsertTransitionDetailInput) => {
    if (saving.current || !canEditProject) return;
    saving.current = true;
    try {
      await upsertMutation.mutateAsync({
        id: projectId,
        data: {
          ...data,
          memo: data.memo ?? '',
          transitionSummary: data.transitionSummary ?? '',
          transitionDueAt: savedCalendarDate(data.transitionDueAt, detail?.transitionDueAt),
          operationStartAt: savedCalendarDate(data.operationStartAt, detail?.operationStartAt),
          operationReservedAt: savedCalendarDate(data.operationReservedAt, detail?.operationReservedAt),
          operationOwnerUserId: data.operationOwnerUserId ? String(data.operationOwnerUserId) : '',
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
            <p className="text-muted-foreground mb-1">운영 담당자</p>
            <p>{operationOwnerLabel}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">운영 예정일</p>
            <p>{formatPmsDate(detail?.operationReservedAt)}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">운영 시작일</p>
            <p>{formatPmsDate(detail?.operationStartAt)}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">전환 마감일</p>
            <p>{formatPmsDate(detail?.transitionDueAt)}</p>
          </div>
          <div className="col-span-2 lg:col-span-3">
            <p className="text-muted-foreground mb-1">전환 요약</p>
            <p className="whitespace-pre-wrap">{detail?.transitionSummary || '-'}</p>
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
              ? '아직 등록된 전환 상세 정보가 없습니다. 편집 버튼을 눌러 입력하세요.'
              : '아직 등록된 전환 상세 정보가 없습니다.'}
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
        <FormField group label="운영 담당자">{controlProps => <>
          <ProjectMemberOwnerSelect controlProps={controlProps} ariaLabel="운영 담당자"
            projectId={projectId}
            value={operationOwnerUserId}
            disabled={!canEditProject}
            onChange={(userId) =>
              form.setValue(
                'operationOwnerUserId',
                userId ? Number(userId) : undefined,
                { shouldDirty: true, shouldTouch: true },
              )
            }
          />
        </>}</FormField>
        <FormField label="운영 예정일" error={form.formState.errors.operationReservedAt?.message}>
          <Input aria-label="운영 예정일" type="date" {...form.register('operationReservedAt')} />
        </FormField>
        <FormField label="운영 시작일" error={form.formState.errors.operationStartAt?.message}>
          <Input aria-label="운영 시작일" type="date" {...form.register('operationStartAt')} />
        </FormField>
        <FormField label="전환 마감일" error={form.formState.errors.transitionDueAt?.message}>
          <Input aria-label="전환 마감일" type="date" {...form.register('transitionDueAt')} />
        </FormField>
        <div className="col-span-2 lg:col-span-3">
          <FormField label="전환 요약" error={form.formState.errors.transitionSummary?.message}>
            <Textarea aria-label="전환 요약" {...form.register('transitionSummary')} rows={3} />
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
