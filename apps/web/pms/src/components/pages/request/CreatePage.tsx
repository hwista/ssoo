'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';

import {
  SsooFormGrid, SsooFormRegion, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { Button } from '@/components/ui/button';
import { useCustomerOptions } from '@/hooks/queries/useCustomers';
import { usePlantSiteOptions, useSystemInstanceOptions } from '@/hooks/queries/usePmsMaster';

import { SsooErrorNotice, ssooToast } from '@ssoo/web-shell';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from '@/lib/validations/zod';
import { FormPageTemplate } from '@/components/templates';
import { FormField } from '@/components/common';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select';
import { useTabStore } from '@/stores';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { useCreateProject, useUpdateProject, useUpsertRequestDetail } from '@/hooks/queries/useProjects';
import { useBusinessOrganizations } from '@/hooks/queries/useBusinessOrganizations';
import { formatCustomerLookupCaption } from '@/lib/project-display';

const REQUEST_SOURCE_OPTIONS = [
  { value: 'RFP', label: 'RFP' },
  { value: 'RFI', label: 'RFI' },
  { value: 'RFQ', label: 'RFQ' },
  { value: 'verbal', label: '구두 요청' },
  { value: 'internal', label: '내부 발굴' },
] as const;

const REQUEST_CHANNEL_OPTIONS = [
  { value: 'email', label: '이메일' },
  { value: 'phone', label: '전화' },
  { value: 'meeting', label: '미팅' },
  { value: 'portal', label: '포털' },
  { value: 'other', label: '기타' },
] as const;

const REQUEST_PRIORITY_OPTIONS = [
  { value: 'urgent', label: '긴급' },
  { value: 'high', label: '높음' },
  { value: 'normal', label: '보통' },
  { value: 'low', label: '낮음' },
] as const;

const createRequestSchema = z.object({
  projectName: z
    .string()
    .min(2, '프로젝트명은 2자 이상이어야 합니다')
    .max(100, '프로젝트명은 100자 이하여야 합니다'),
  ownerOrganizationId: z.string().min(1, '업무 조직을 선택해 주세요'),
  customerId: z.string().optional(),
  plantId: z.string().optional(),
  systemInstanceId: z.string().optional(),
  requestSourceCode: z.string().optional(),
  requestChannelCode: z.string().optional(),
  requestPriorityCode: z.string().optional(),
  requestSummary: z.string().optional(),
  description: z.string().optional(),
});

type FormData = z.infer<typeof createRequestSchema>;

const EMPTY_SELECT_VALUE = '__none__';

export function RequestCreatePage() {
  const openTab = useOpenTabWithConfirm();
  const currentTab = useCurrentTab();
  const tabPrompt = useTabStore(state => state.tabPrompt);
  const createProject = useCreateProject();
  const updateProject = useUpdateProject();
  const createdProjectId = useRef<number | null>(null);
  const submitting = useRef(false);
  const [registrationComplete, setRegistrationComplete] = useState(false);
  const completionHandled = useRef(false);
  const upsertRequestDetail = useUpsertRequestDetail();
  const customerQuery = useCustomerOptions();
  const { data: customersData } = customerQuery;
  const customers = customersData?.data?.items ?? [];
  const [submitError, setSubmitError] = useState<string | null>(null);

  const form = useForm<FormData>({
    resolver: zodResolver(createRequestSchema),
    defaultValues: {
      projectName: '',
      ownerOrganizationId: '',
      customerId: '',
      plantId: '',
      systemInstanceId: '',
      requestSourceCode: '',
      requestChannelCode: '',
      requestPriorityCode: 'normal',
      requestSummary: '',
      description: '',
    },
    mode: 'onChange',
  });
  useSsooUnsavedChanges(form.formState.isDirty, createProject.isPending || updateProject.isPending || upsertRequestDetail.isPending);

  const organizationQuery = useBusinessOrganizations();
  const organizations = useMemo(() => organizationQuery.data?.data ?? [], [organizationQuery.data]);
  useEffect(() => {
    if (!form.getValues('ownerOrganizationId') && organizations.length === 1) {
      form.setValue('ownerOrganizationId', organizations[0].id, { shouldValidate: true });
    }
  }, [form, organizations]);

  const selectedCustomerId = form.watch('customerId');
  const selectedPlantId = form.watch('plantId');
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
  const sites = useMemo(() => siteQuery.data?.data?.items ?? [], [siteQuery.data]);
  const instances = useMemo(() => instanceQuery.data?.data?.items ?? [], [instanceQuery.data]);


  const loading = createProject.isPending || updateProject.isPending || upsertRequestDetail.isPending;

  const navigateToList = useCallback(() => {
    return openTab({
      menuCode: 'request.list',
      menuId: 'request.list',
      title: '요청 목록',
      path: '/request',
    });
  }, [openTab]);

  useEffect(() => {
    if (!registrationComplete || loading || form.formState.isDirty || tabPrompt || completionHandled.current) return;
    const store = useTabStore.getState();
    if (currentTab && (store.isTabBusy(currentTab.id) || store.isTabModified(currentTab.id))) return;
    completionHandled.current = true;
    if (currentTab && !store.closeTab(currentTab.id)) {
      completionHandled.current = false;
      return;
    }
    void navigateToList();
  }, [registrationComplete, loading, form.formState.isDirty, tabPrompt, currentTab, navigateToList]);

  const onSubmit = async (data: FormData) => {
    if (submitting.current || registrationComplete) return;
    submitting.current = true;
    setSubmitError(null);

    try {
      const projectData = {
        projectName: data.projectName,
        ownerOrganizationId: data.ownerOrganizationId,
        statusCode: 'request' as const,
        stageCode: 'waiting' as const,
        customerId: data.customerId || undefined,
        plantId: data.plantId || undefined,
        systemInstanceId: data.systemInstanceId || undefined,
        description: data.description || undefined,
      };
      const projectResult = createdProjectId.current === null
        ? await createProject.mutateAsync(projectData)
        : await updateProject.mutateAsync({ id: createdProjectId.current, data: projectData });

      if (!projectResult.success || !projectResult.data) {
        setSubmitError(projectResult.message || '프로젝트 등록에 실패했습니다');
        return;
      }

      const projectId = projectResult.data.id;
      createdProjectId.current = projectId;

      const hasRequestDetail =
        data.requestSourceCode ||
        data.requestChannelCode ||
        data.requestPriorityCode ||
        data.requestSummary;

      if (hasRequestDetail) {
        await upsertRequestDetail.mutateAsync({
          id: projectId,
          data: {
            requestSourceCode: data.requestSourceCode || undefined,
            requestChannelCode: data.requestChannelCode || undefined,
            requestPriorityCode: data.requestPriorityCode || undefined,
            requestSummary: data.requestSummary || undefined,
          },
        });
      }

      // Accept the saved baseline first. The effect closes the pane only after
      // the shared dirty/busy readers observe that completion.
      form.reset(data);
      setRegistrationComplete(true);
      ssooToast.success(`${data.projectName} 프로젝트를 등록했습니다.`);
    } catch {
      setSubmitError(createdProjectId.current === null
        ? '서버 오류가 발생했습니다'
        : '프로젝트는 등록되었지만 요청 정보 저장을 완료하지 못했습니다. 다시 등록하면 같은 프로젝트의 정보를 저장합니다.');
    } finally {
      submitting.current = false;
    }
  };

  return (
    <FormPageTemplate
      header={{
        title: '요청 등록',
        description: '고객사로부터 접수된 새로운 요청을 등록합니다',
        breadcrumb: ['요청', '요청 목록', '등록'],
      }}
      sections={[
        {
          key: 'basic',
          title: '기본 정보',
          description: '프로젝트의 기본 정보를 입력합니다',
          children: (
            <fieldset disabled={loading || registrationComplete} className="min-w-0">
              <SsooFormGrid>
                {[customerQuery, siteQuery, instanceQuery].some(query => query.isError) && <SsooFormRegion>{<SsooErrorNotice>고객·실행 자산 선택 목록을 확인하지 못했습니다. 기존 입력은 유지됩니다.
                  <Button variant="outline" size="sm" onClick={() => Promise.all([customerQuery.refetch(), siteQuery.refetch(), instanceQuery.refetch()])}>선택 목록 다시 조회</Button>
                </SsooErrorNotice>}</SsooFormRegion>}
                <Controller name="ownerOrganizationId" control={form.control} render={({ field }) => (
                  <PmsEntityPicker changeOnly label="업무 조직" scopeKey={`request-create:${currentTab?.id ?? 'new'}:owner-organization`}
                    required allowClearWhenRequired value={field.value} triggerRef={field.ref}
                    options={organizations.map(organization => ({ value: organization.id, label: organization.name }))}
                    disabled={loading || registrationComplete} loading={organizationQuery.isFetching}
                    error={organizationQuery.error} onRetry={() => { void organizationQuery.refetch(); }}
                    fieldError={form.formState.errors.ownerOrganizationId?.message}
                    hint={<>
                      이 조직의 업무 자료로 등록됩니다. 담당자가 변경되어도 업무 조직은 유지됩니다.
                      {!organizationQuery.isLoading && !organizationQuery.error && organizations.length === 0 ? <p className="text-sm text-muted-foreground">PMS 이용이 승인된 소속 조직이 없습니다. 사용자 메뉴에서 소속·서비스 이용을 신청해 주세요.</p> : null}
                    </>}
                    onChange={field.onChange} />
                )} />
                {organizationQuery.error ? <SsooFormRegion><SsooErrorNotice error={organizationQuery.error} actions={[{ label: '다시 조회', onClick: () => organizationQuery.refetch(), intent: 'retry' }]} /></SsooFormRegion> : null}
                <FormField span="full"
                  label="프로젝트명"
                  required
                  error={form.formState.errors.projectName?.message}
                >
                  <Input
                    {...form.register('projectName')}
                    placeholder="예: ○○사 ERP 고도화 요청"
                  />
                </FormField>
                <Controller name="customerId" control={form.control} render={({ field }) => (
          <PmsEntityPicker changeOnly label="고객사" scopeKey={`request-create:${currentTab?.id ?? "new"}:customer`} value={field.value} triggerRef={field.ref}
            options={customers.map(customer => ({ value: String(customer.id), label: customer.customerName, caption: formatCustomerLookupCaption(customer) }))}
            disabled={loading || registrationComplete} loading={customerQuery.isFetching} error={customerQuery.isError ? customerQuery.error : undefined}
            onRetry={() => { void customerQuery.refetch(); }} fieldError={form.formState.errors.customerId?.message}

            onChange={value => { field.onChange(value); form.setValue('plantId', ''); form.setValue('systemInstanceId', ''); }} />
        )} />
                <FormField group label="우선순위">{controlProps => <>
                  <Controller
                    name="requestPriorityCode"
                    control={form.control}
                    render={({ field }) => (
                      <Select
                        value={field.value || EMPTY_SELECT_VALUE}
                        onValueChange={(v) =>
                          field.onChange(v === EMPTY_SELECT_VALUE ? '' : v)
                        }
                      >
                        <SelectTrigger {...controlProps}>
                          <SelectValue placeholder="우선순위를 선택하세요" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={EMPTY_SELECT_VALUE}>
                            선택 안함
                          </SelectItem>
                          {REQUEST_PRIORITY_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </>}</FormField>
                <Controller name="plantId" control={form.control} render={({ field }) => (
          <PmsEntityPicker changeOnly label="플랜트/사이트" scopeKey={`request-create:${currentTab?.id ?? "new"}:${selectedCustomerId ?? ""}:site`} value={field.value} triggerRef={field.ref}
            options={sites.map(site => ({ value: String(site.siteId), label: site.siteName, caption: site.siteCode }))}
            disabled={loading || registrationComplete} loading={siteQuery.isFetching} error={siteQuery.isError ? siteQuery.error : undefined}
            onRetry={() => { void siteQuery.refetch(); }} fieldError={form.formState.errors.plantId?.message}

            onChange={value => { field.onChange(value); form.setValue('systemInstanceId', ''); }} />
        )} />
                <Controller name="systemInstanceId" control={form.control} render={({ field }) => (
          <PmsEntityPicker changeOnly label="시스템 인스턴스" scopeKey={`request-create:${currentTab?.id ?? "new"}:${selectedCustomerId ?? ""}:${selectedPlantId ?? ""}:instance`} value={field.value} triggerRef={field.ref}
            options={instances.map(instance => ({ value: String(instance.systemInstanceId), label: instance.instanceName, caption: instance.instanceCode }))}
            disabled={loading || registrationComplete} loading={instanceQuery.isFetching} error={instanceQuery.isError ? instanceQuery.error : undefined}
            onRetry={() => { void instanceQuery.refetch(); }} fieldError={form.formState.errors.systemInstanceId?.message}

            onChange={value => { field.onChange(value); }} />
        )} />
                <FormField group label="요청 출처">{controlProps => <>
                  <Controller
                    name="requestSourceCode"
                    control={form.control}
                    render={({ field }) => (
                      <Select
                        value={field.value || EMPTY_SELECT_VALUE}
                        onValueChange={(v) =>
                          field.onChange(v === EMPTY_SELECT_VALUE ? '' : v)
                        }
                      >
                        <SelectTrigger {...controlProps}>
                          <SelectValue placeholder="요청 출처를 선택하세요" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={EMPTY_SELECT_VALUE}>
                            선택 안함
                          </SelectItem>
                          {REQUEST_SOURCE_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </>}</FormField>
                <FormField group label="요청 채널">{controlProps => <>
                  <Controller
                    name="requestChannelCode"
                    control={form.control}
                    render={({ field }) => (
                      <Select
                        value={field.value || EMPTY_SELECT_VALUE}
                        onValueChange={(v) =>
                          field.onChange(v === EMPTY_SELECT_VALUE ? '' : v)
                        }
                      >
                        <SelectTrigger {...controlProps}>
                          <SelectValue placeholder="요청 채널을 선택하세요" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value={EMPTY_SELECT_VALUE}>
                            선택 안함
                          </SelectItem>
                          {REQUEST_CHANNEL_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                </>}</FormField>
              </SsooFormGrid>
            </fieldset>
          ),
        },
        {
          key: 'detail',
          title: '상세 정보',
          description: '요청 상세 내용을 입력합니다',
          children: (
            <fieldset disabled={loading || registrationComplete} className="min-w-0">
              <SsooFormGrid>
                <FormField span="full"
                  label="요청 요약"
                >
                  <Textarea
                    {...form.register('requestSummary')}
                    rows={3}
                    placeholder="요청 내용을 간략히 요약하세요"
                  />
                </FormField>
                <FormField span="full"
                  label="상세 설명"
                >
                  <Textarea
                    {...form.register('description')}
                    rows={5}
                    placeholder="고객 요청 사항의 상세 내용을 입력하세요"
                  />
                </FormField>
                {submitError && <SsooFormRegion>{(
                  <SsooErrorNotice className="p-4">
                    <p className="text-sm text-destructive">{submitError}</p>
                  </SsooErrorNotice>
                )}</SsooFormRegion>}
                <SsooFormRegion><div className="bg-ssoo-info-bg border border-ssoo-info-border rounded-lg p-4">
                  <p className="text-sm font-medium text-ssoo-info mb-2">
                    📌 등록 시 자동 설정되는 값
                  </p>
                  <ul className="text-sm text-ssoo-info space-y-1">
                    <li>• 상태: <strong>요청 (Request)</strong></li>
                    <li>• 단계: <strong>대기 (Waiting)</strong></li>
                  </ul>
                </div></SsooFormRegion>
              </SsooFormGrid>
            </fieldset>
          ),
        },
      ]}
      onFormSubmit={form.handleSubmit(onSubmit)}
      onCancel={navigateToList}
      submitLabel="등록"
      cancelLabel="취소"
      submitting={loading || registrationComplete}
      submitDisabled={registrationComplete || !form.formState.isValid}
    />
  );
}
