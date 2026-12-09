'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';

import {
  SsooFormGrid, SsooWorkspaceSection, useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { DeleteProjectAction } from './DeleteProjectAction';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { useCustomerOptions } from '@/hooks/queries/useCustomers';
import { usePlantSiteOptions, useSystemInstanceOptions } from '@/hooks/queries/usePmsMaster';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/lib/validations/zod';
import { useProjectAccess, useUpdateProject } from '@/hooks/queries';
import { FormField } from '@/components/common';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Pencil, Save, X } from 'lucide-react';
import type { Project, ProjectStageCode, ProjectStatusCode } from '@/lib/api/endpoints/projects';
import {
  formatCustomerLookupCaption,
  formatCustomerOrganizationAnchorLabel,
  formatProjectCustomerName,
  formatProjectCustomerOrganizationLabel,
  formatProjectPlantSiteLabel,
  formatProjectSystemInstanceLabel,
} from '@/lib/project-display';
import { formatPmsDate } from '@/lib/pms-format';

const statusLabels: Record<ProjectStatusCode, string> = {
  request: '요청',
  proposal: '제안',
  execution: '수행',
  transition: '전환',
};

const stageLabels: Record<ProjectStageCode, string> = {
  waiting: '대기',
  in_progress: '진행',
  done: '완료',
};


const basicInfoSchema = z.object({
  projectName: z.string().min(1, '프로젝트명을 입력하세요').max(200, '최대 200자까지 입력 가능합니다.'),
  customerId: z.string().optional(),
  plantId: z.string().optional(),
  systemInstanceId: z.string().optional(),
  description: z.string().max(2000, '최대 2000자까지 입력 가능합니다.').optional(),
});

type BasicInfoFormData = z.infer<typeof basicInfoSchema>;

interface BasicInfoSectionProps {
  project: Project;
  onUpdated: () => void;
}

export function BasicInfoSection({ project, onUpdated }: BasicInfoSectionProps) {
  const [isEditing, setIsEditing] = useState(false);
  const updateProject = useUpdateProject();
  const accessQuery = useProjectAccess(project.id);
  const { data: accessResponse } = accessQuery;
  const canEditProject = !accessQuery.isError && (accessResponse?.data?.features.canEditProject ?? false);

  const form = useForm<BasicInfoFormData>({
    resolver: zodResolver(basicInfoSchema),
    defaultValues: {
      projectName: project.projectName,
      customerId: toSelectValue(project.customerId),
      plantId: toSelectValue(project.plantId),
      systemInstanceId: toSelectValue(project.systemInstanceId),
      description: project.memo ?? '',
    },
  });
  const saving = useRef(false);
  const dirty = isEditing && form.formState.isDirty;
  useSsooUnsavedChanges(dirty, updateProject.isPending);
  const exit = useSsooEditorExit({ scopeKey: isEditing ? `basic:${project.id}` : null, dirty, busy: updateProject.isPending });
  useEffect(() => { if (!isEditing) form.reset({
      projectName: project.projectName,
      customerId: toSelectValue(project.customerId),
      plantId: toSelectValue(project.plantId),
      systemInstanceId: toSelectValue(project.systemInstanceId),
      description: project.memo ?? '',
    }); }, [project, form, isEditing]);
  const selectedCustomerId = form.watch('customerId');
  const selectedPlantId = form.watch('plantId');
  const customerQuery = useCustomerOptions();
  const { data: customersData } = customerQuery;
  const siteFilters = useMemo(() => ({
    page: 1,
    pageSize: 100,
    ...(selectedCustomerId && { customerId: selectedCustomerId }),
  }), [selectedCustomerId]);
  const instanceFilters = useMemo(() => ({
    page: 1,
    pageSize: 100,
    ...(selectedCustomerId && { customerId: selectedCustomerId }),
    ...(selectedPlantId && { siteId: selectedPlantId }),
  }), [selectedCustomerId, selectedPlantId]);
  const siteQuery = usePlantSiteOptions(siteFilters);
  const instanceQuery = useSystemInstanceOptions(instanceFilters);
  const customers = customersData?.data?.items ?? [];
  const sites = useMemo(() => siteQuery.data?.data?.items ?? [], [siteQuery.data]);
  const instances = useMemo(() => instanceQuery.data?.data?.items ?? [], [instanceQuery.data]);
  const projectCustomerId = toSelectValue(project.customerId);
  const lookupCustomer = customers.find((customer) => customer.id === projectCustomerId);
  const lookupCustomerLabel = findLabel(
    customers.map((customer) => ({
      value: customer.id,
      label: customer.customerName,
      caption: formatCustomerLookupCaption(customer),
    })),
    projectCustomerId,
  );
  const projectCustomerLabel = formatProjectCustomerName(project);
  const customerLabel = projectCustomerLabel === projectCustomerId || projectCustomerLabel === '-'
    ? lookupCustomerLabel
    : projectCustomerLabel;
  const hasProjectCustomerOrganization = Boolean(
    project.customerOrganizationId
      || project.customerOrganizationCode
      || project.customerOrganizationName,
  );
  const lookupCustomerOrganizationLabel = lookupCustomer
    ? formatCustomerOrganizationAnchorLabel(lookupCustomer)
    : '공용 조직 미연결';
  const customerOrganizationLabel = hasProjectCustomerOrganization
    ? formatProjectCustomerOrganizationLabel(project)
    : lookupCustomerOrganizationLabel;
  const projectPlantId = toSelectValue(project.plantId);
  const lookupSiteLabel = findLabel(
    sites.map((site) => ({
      value: site.siteId,
      label: site.siteName,
      caption: site.siteCode,
    })),
    projectPlantId,
  );
  const projectPlantSiteLabel = formatProjectPlantSiteLabel(project);
  const siteLabel = projectPlantSiteLabel === projectPlantId || projectPlantSiteLabel === '-'
    ? lookupSiteLabel
    : projectPlantSiteLabel;
  const projectSystemInstanceId = toSelectValue(project.systemInstanceId);
  const lookupInstanceLabel = findLabel(
    instances.map((instance) => ({
      value: instance.systemInstanceId,
      label: instance.instanceName,
      caption: instance.instanceCode,
    })),
    projectSystemInstanceId,
  );
  const projectSystemInstanceLabel = formatProjectSystemInstanceLabel(project);
  const instanceLabel = projectSystemInstanceLabel === projectSystemInstanceId || projectSystemInstanceLabel === '-'
    ? lookupInstanceLabel
    : projectSystemInstanceLabel;


  const handleSave = async (data: BasicInfoFormData) => {
    if (saving.current || !canEditProject) return;
    saving.current = true;
    try {
      await updateProject.mutateAsync({
        id: project.id,
        data: {
          projectName: data.projectName,
          customerId: data.customerId || null,
          plantId: data.plantId || null,
          systemInstanceId: data.systemInstanceId || null,
          description: data.description,
        },
      });
      form.reset(data);
      setIsEditing(false);
      onUpdated();
    } catch {
      // error handled by mutation; retain the editor and its values.
    } finally { saving.current = false; }
  };

  if (!isEditing) {
    return (
      <SsooWorkspaceSection surface="panel" title="기본 정보" actions={canEditProject && (
            <div className="flex flex-wrap gap-2">
            <Button variant="ghost" size="sm" onClick={() => { if (saving.current || updateProject.isPending) return; updateProject.reset(); setIsEditing(true); }}>
              <Pencil className="h-3.5 w-3.5 mr-1" />
              기본정보 편집
            </Button>
            <DeleteProjectAction projectId={Number(project.id)} projectName={project.projectName} />
            </div>
          )}>{exit.dialog}{accessQuery.isError && <SsooErrorNotice>편집 권한을 확인하지 못했습니다. 입력은 유지됩니다. <Button size="sm" variant="outline" onClick={() => accessQuery.refetch()}>권한 다시 확인</Button></SsooErrorNotice>}<div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
          <div>
            <p className="text-muted-foreground mb-1">프로젝트명</p>
            <p className="font-medium">{project.projectName}</p>
            <p className="text-xs text-muted-foreground">프로젝트 번호 · PRJ-{String(project.id).padStart(6, '0')}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">상태</p>
            <span className="px-2 py-1 rounded text-xs font-medium bg-ssoo-info-bg text-ssoo-info">
              {statusLabels[project.statusCode]}
            </span>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">단계</p>
            <span className="px-2 py-1 rounded text-xs font-medium bg-ssoo-success-bg text-ssoo-success">
              {stageLabels[project.stageCode]}
            </span>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">등록일</p>
            <p>{formatPmsDate(project.createdAt)}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">고객사</p>
            <p>{customerLabel}</p>
            {customerLabel !== '-' && (
              <p className="mt-1 text-xs text-muted-foreground">{customerOrganizationLabel}</p>
            )}
          </div>
          <div>
            <p className="text-muted-foreground mb-1">플랜트/사이트</p>
            <p>{siteLabel}</p>
          </div>
          <div>
            <p className="text-muted-foreground mb-1">시스템 인스턴스</p>
            <p>{instanceLabel}</p>
          </div>
          {project.memo && (
            <div className="col-span-2 lg:col-span-4">
              <p className="text-muted-foreground mb-1">메모</p>
              <p className="whitespace-pre-wrap">{project.memo}</p>
            </div>
          )}
        </div></SsooWorkspaceSection>
    );
  }

  return (
    <SsooWorkspaceSection surface="panel" title="기본 정보 편집" actions={<div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={() => { void exit.requestExit(() => setIsEditing(false)); }}>
            <X className="h-3.5 w-3.5 mr-1" />
            취소
          </Button>
          <Button
            size="sm"
            onClick={form.handleSubmit(handleSave)}
            disabled={updateProject.isPending || !canEditProject}
          >
            <Save className="h-3.5 w-3.5 mr-1" />
            저장
          </Button>
        </div>}>{exit.dialog}{accessQuery.isError && <SsooErrorNotice>편집 권한을 확인하지 못했습니다. 입력은 유지됩니다. <Button size="sm" variant="outline" onClick={() => accessQuery.refetch()}>권한 다시 확인</Button></SsooErrorNotice>}{[customerQuery, siteQuery, instanceQuery].some(query => query.isError) && <SsooErrorNotice>고객·실행 자산 선택 목록을 확인하지 못했습니다. 기존 입력은 유지됩니다.
        <Button variant="outline" size="sm" onClick={() => Promise.all([customerQuery.refetch(), siteQuery.refetch(), instanceQuery.refetch()])}>선택 목록 다시 조회</Button>
      </SsooErrorNotice>}{updateProject.isError && <SsooErrorNotice>{updateProject.error.message}</SsooErrorNotice>}<fieldset disabled={updateProject.isPending} className="min-w-0"><SsooFormGrid>
        <FormField span="full"
          label="프로젝트명"
          required
          error={form.formState.errors.projectName?.message}
        >
          <Input {...form.register('projectName')} />
        </FormField>
        <Controller name="customerId" control={form.control} render={({ field }) => (
          <PmsEntityPicker changeOnly label="고객사" scopeKey={`basic:${project.id}:customer`} value={field.value} triggerRef={field.ref}
            options={customers.map(customer => ({ value: String(customer.id), label: customer.customerName, caption: formatCustomerLookupCaption(customer) }))}
            disabled={updateProject.isPending || !canEditProject} loading={customerQuery.isFetching} error={customerQuery.isError ? customerQuery.error : undefined}
            onRetry={() => { void customerQuery.refetch(); }} fieldError={form.formState.errors.customerId?.message}
            selectedLabel={customerLabel}
            onChange={value => { field.onChange(value); form.setValue('plantId', ''); form.setValue('systemInstanceId', ''); }} />
        )} />
        <Controller name="plantId" control={form.control} render={({ field }) => (
          <PmsEntityPicker changeOnly label="플랜트/사이트" scopeKey={`basic:${project.id}:${selectedCustomerId ?? ""}:site`} value={field.value} triggerRef={field.ref}
            options={sites.map(site => ({ value: String(site.siteId), label: site.siteName, caption: site.siteCode }))}
            disabled={updateProject.isPending || !canEditProject} loading={siteQuery.isFetching} error={siteQuery.isError ? siteQuery.error : undefined}
            onRetry={() => { void siteQuery.refetch(); }} fieldError={form.formState.errors.plantId?.message}
            selectedLabel={siteLabel}
            onChange={value => { field.onChange(value); form.setValue('systemInstanceId', ''); }} />
        )} />
        <Controller name="systemInstanceId" control={form.control} render={({ field }) => (
          <PmsEntityPicker changeOnly label="시스템 인스턴스" scopeKey={`basic:${project.id}:${selectedCustomerId ?? ""}:${selectedPlantId ?? ""}:instance`} value={field.value} triggerRef={field.ref}
            options={instances.map(instance => ({ value: String(instance.systemInstanceId), label: instance.instanceName, caption: instance.instanceCode }))}
            disabled={updateProject.isPending || !canEditProject} loading={instanceQuery.isFetching} error={instanceQuery.isError ? instanceQuery.error : undefined}
            onRetry={() => { void instanceQuery.refetch(); }} fieldError={form.formState.errors.systemInstanceId?.message}
            selectedLabel={instanceLabel}
            onChange={value => { field.onChange(value); }} />
        )} />
        <FormField span="full" label="메모" error={form.formState.errors.description?.message}>
          <Textarea {...form.register('description')} rows={3} />
        </FormField>
      </SsooFormGrid>
      </fieldset></SsooWorkspaceSection>
  );
}

function toSelectValue(value: number | string | null | undefined) {
  return value === null || value === undefined ? '' : String(value);
}

function findLabel(
  options: Array<{ value: string; label: string; caption?: string | null }>,
  value: string,
) {
  if (!value) return '-';
  const option = options.find((item) => item.value === value);
  if (!option) return value;
  return option.caption ? `${option.label} · ${option.caption}` : option.label;
}
