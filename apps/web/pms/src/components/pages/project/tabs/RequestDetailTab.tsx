'use client';

import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { editCalendarDate, savedCalendarDate } from '@/lib/project-record-edit';
import { SsooErrorNotice } from '@ssoo/web-shell';

import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { input } from 'zod';
import { upsertRequestDetailSchema } from '@/lib/validations/project';
import type { UpsertRequestDetailInput } from '@/lib/validations/project';
import { useProjectAccess, useProjectMembers, useUpsertRequestDetail } from '@/hooks/queries';
import { FormField } from '@/components/common';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Pencil, Save, X } from 'lucide-react';
import type { ProjectRequestDetail } from '@/lib/api/endpoints/projects';
import { formatPmsDate } from '@/lib/pms-format';
import {
  formatProjectMemberOwnerLabel,
  ProjectMemberOwnerSelect,
} from './ProjectMemberOwnerSelect';

interface Props {
  projectId: number;
  detail: ProjectRequestDetail | null;
  onSaved: () => void;
}

export function RequestDetailTab({ projectId, detail, onSaved }: Props) {
  const [isEditing, setIsEditing] = useState(false);
  const upsertMutation = useUpsertRequestDetail();
  const accessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = accessQuery;
  const { data: membersResponse } = useProjectMembers(projectId);
  const canEditProject = !accessQuery.isError && (accessResponse?.data?.features.canEditProject ?? false);

  const form = useForm<input<typeof upsertRequestDetailSchema>, unknown, UpsertRequestDetailInput>({
    resolver: zodResolver(upsertRequestDetailSchema),
    defaultValues: {
      requestSourceCode: detail?.requestSourceCode ?? '',
      requestChannelCode: detail?.requestChannelCode ?? '',
      requestSummary: detail?.requestSummary ?? '',
      requestReceivedAt: editCalendarDate(detail?.requestReceivedAt),
      requestPriorityCode: detail?.requestPriorityCode ?? '',
      requestOwnerUserId: detail?.requestOwnerUserId ? Number(detail.requestOwnerUserId) : undefined,
      memo: detail?.memo ?? '',
    },
  });
  const saving = useRef(false);
  const dirty = isEditing && form.formState.isDirty;
  useSsooUnsavedChanges(dirty, upsertMutation.isPending);
  const exit = useSsooEditorExit({ scopeKey: isEditing ? `RequestDetailTab:${projectId}` : null, dirty, busy: upsertMutation.isPending });
  useEffect(() => { if (!isEditing) form.reset({
      requestSourceCode: detail?.requestSourceCode ?? '',
      requestChannelCode: detail?.requestChannelCode ?? '',
      requestSummary: detail?.requestSummary ?? '',
      requestReceivedAt: editCalendarDate(detail?.requestReceivedAt),
      requestPriorityCode: detail?.requestPriorityCode ?? '',
      requestOwnerUserId: detail?.requestOwnerUserId ? Number(detail.requestOwnerUserId) : undefined,
      memo: detail?.memo ?? '',
    }); }, [detail, form, isEditing]);
  const requestOwnerUserId = form.watch('requestOwnerUserId');
  const requestOwnerLabel = formatProjectMemberOwnerLabel(
    membersResponse?.data ?? [],
    detail?.requestOwnerUserId,
  );

  const handleSave = async (data: UpsertRequestDetailInput) => {
    if (saving.current || !canEditProject) return;
    saving.current = true;
    try {
      await upsertMutation.mutateAsync({
        id: projectId,
        data: {
          ...data,
          memo: data.memo ?? '',
          requestSummary: data.requestSummary ?? '',
          requestPriorityCode: data.requestPriorityCode ?? '',
          requestReceivedAt: savedCalendarDate(data.requestReceivedAt, detail?.requestReceivedAt),
          requestChannelCode: data.requestChannelCode ?? '',
          requestSourceCode: data.requestSourceCode ?? '',
          requestOwnerUserId: data.requestOwnerUserId ? String(data.requestOwnerUserId) : '',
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
            <p className="text-muted-foreground mb-1">요청 출처</p>
            <p>{detail?.requestSourceCode || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">접수 채널</p>
            <p>{detail?.requestChannelCode || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">접수일</p>
            <p>{formatPmsDate(detail?.requestReceivedAt)}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">우선순위</p>
            <p>{detail?.requestPriorityCode || '-'}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">담당자</p>
            <p>{requestOwnerLabel}</p>
          </div>
          <div className="col-span-2 lg:col-span-3">
            <p className="text-muted-foreground mb-1">요청 요약</p>
            <p className="whitespace-pre-wrap">{detail?.requestSummary || '-'}</p>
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
              ? '아직 등록된 요청 상세 정보가 없습니다. 편집 버튼을 눌러 입력하세요.'
              : '아직 등록된 요청 상세 정보가 없습니다.'}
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
        <FormField label="요청 출처" error={form.formState.errors.requestSourceCode?.message}>
          <Input aria-label="요청 출처" {...form.register('requestSourceCode')} placeholder="예: RFP, 고객문의" />
        </FormField>
        <FormField label="접수 채널" error={form.formState.errors.requestChannelCode?.message}>
          <Input aria-label="접수 채널" {...form.register('requestChannelCode')} placeholder="예: email, phone" />
        </FormField>
        <FormField label="접수일" error={form.formState.errors.requestReceivedAt?.message}>
          <Input aria-label="접수일" type="date" {...form.register('requestReceivedAt')} />
        </FormField>
        <FormField label="우선순위" error={form.formState.errors.requestPriorityCode?.message}>
          <Input aria-label="우선순위" {...form.register('requestPriorityCode')} placeholder="예: high, normal, low" />
        </FormField>
        <FormField group label="담당자">{controlProps => <>
          <ProjectMemberOwnerSelect controlProps={controlProps}
            projectId={projectId}
            value={requestOwnerUserId}
            disabled={!canEditProject}
            onChange={(userId) =>
              form.setValue(
                'requestOwnerUserId',
                userId ? Number(userId) : undefined,
                { shouldDirty: true, shouldTouch: true },
              )
            }
          />
        </>}</FormField>
        <div className="col-span-2 lg:col-span-3">
          <FormField label="요청 요약" error={form.formState.errors.requestSummary?.message}>
            <Textarea aria-label="요청 요약" {...form.register('requestSummary')} rows={3} placeholder="요청 내용을 요약하세요" />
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
