'use client';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { useCustomerOptions } from '@/hooks/queries/useCustomers';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';

import { Badge, type BadgeProps } from '@ssoo/web-ui';

import { useCallback, useMemo } from 'react';
import { ListPageTemplate } from '@/components/templates';
import { Button } from '@/components/ui/button';
import { PROJECT_LIST_STAGE_OPTIONS, projectListRecordFilter, projectListStageValue } from '@/lib/project-list-filters';
import { useTabValue } from '@/hooks/useTabValue';
import type { SsooDataGridColumnDef as ColumnDef } from '@ssoo/web-shell';
import type { FilterValues } from '@/components/common/page/Header';
import { useProjectList } from '@/hooks/queries';
import type { Project, ProjectFilters, ProjectStageCode } from '@/lib/api/endpoints/projects';
import { formatCustomerLookupLabel, formatProjectCustomerLabel, formatProjectExecutionAssetLabel } from '@/lib/project-display';
import { formatPmsAmount, formatPmsDate } from '@/lib/pms-format';

const stageOptions = PROJECT_LIST_STAGE_OPTIONS;

const stageLabels: Record<ProjectStageCode, string> = {
  waiting: '대기',
  in_progress: '진행',
  done: '완료',
};

const columns: ColumnDef<Project>[] = [
  {
    accessorKey: 'id',
    enableHiding: false,
    header: '프로젝트번호',
    size: 130,
    dataType: "text",
    minSize: 120,
    cell: ({ row }) => `PRJ-${String(row.original.id).padStart(6, '0')}`,
  },
  {
    accessorKey: 'projectName',
    enableHiding: false,
    header: '프로젝트명',
    size: 240,
    dataType: "text",
    minSize: 180,
    flex: 1,
  },
  {
    accessorKey: 'stageCode',
    enableHiding: false,
    header: '단계',
    size: 90,
    dataType: "text",
    minSize: 88,
    cell: ({ row }) => {
      const stage = row.original.stageCode;
      const colorMap: Record<ProjectStageCode, BadgeProps['variant']> = {
        waiting: 'warning',
        in_progress: 'success',
        done: 'muted',
      };
      return (
        <Badge variant={colorMap[stage]}>
          {stageLabels[stage]}
        </Badge>
      );
    },
  },
  {
    id: 'customer',
    header: '고객사',
    size: 160,
    dataType: "text",
    minSize: 128,
    cell: ({ row }) => formatProjectCustomerLabel(row.original),
  },
  {
    id: 'executionAsset',
    header: '실행 자산',
    size: 180,
    dataType: "text",
    minSize: 144,
    cell: ({ row }) => formatProjectExecutionAssetLabel(row.original),
  },
  {
    id: 'contractAmount',
    align: 'right',
    header: '계약금액',
    size: 130,
    dataType: "text",
    minSize: 120,
    cell: ({ row }) => {
      return formatPmsAmount(
        row.original.executionDetail?.contractAmount,
        row.original.executionDetail?.contractUnitCode ?? '',
      );
    },
  },
  {
    id: 'contractSignedAt',
    header: '계약일',
    size: 112,
    dataType: "text",
    minSize: 104,
    cell: ({ row }) => formatPmsDate(row.original.executionDetail?.contractSignedAt),
  },
  {
    accessorKey: 'createdAt',
    header: '등록일',
    size: 112,
    dataType: "dateString",
    minSize: 104,
    cell: ({ row }) => formatPmsDate(row.original.createdAt),
  },
];

export function ExecutionListPage() {
  const openTab = useOpenTabWithConfirm();
  const [page, setPage] = useTabValue('page', 1);
  const [pageSize, setPageSize] = useTabValue('pageSize', 10);
  const [filters, setFilters] = useTabValue<ProjectFilters>('filters', {
    statusCode: 'execution',
  });

  const { data: response, isLoading, error, refetch } = useProjectList({
    ...filters,
    ...projectListRecordFilter(projectListStageValue(filters)),
    statusCode: 'execution',
    page,
    pageSize,
  });
  const customerQuery = useCustomerOptions();
  const { data: customersResponse } = customerQuery;

  const projects = useMemo(() => response?.data?.items ?? [], [response]);
  const total = response?.data?.total ?? 0;
  const apiError = response && !response.success
    ? new Error(response.message || '요청 처리 중 오류가 발생했습니다.')
    : null;
  const customerOptions = useMemo(() => (
    customersResponse?.data?.items.map((customer) => ({
      label: formatCustomerLookupLabel(customer),
      value: String(customer.id),
    })) ?? []
  ), [customersResponse]);

  const handleSearch = useCallback((values: FilterValues) => {
    setFilters({
      statusCode: 'execution',
      search: values.projectName?.trim() || undefined,
      ...projectListRecordFilter(values.stageCode),
      customerId: values.customerId || undefined,
    });
    setPage(1);
  }, [setFilters, setPage]);

  const handleReset = useCallback(() => {
    setFilters({ statusCode: 'execution' });
    setPage(1);
  }, [setFilters, setPage]);

  const handleRowClick = useCallback((row: Project) => {
    openTab({
      menuCode: `project.detail`,
      menuId: `project.detail.${row.id}`,
      title: `PRJ-${String(row.id).padStart(6, '0')} ${row.projectName}`,
      path: '/project/detail',
      params: { id: String(row.id) },
    });
  }, [openTab]);

  return (
    <ListPageTemplate
      breadcrumb={['수행', '프로젝트 목록']}
      header={{
        filterNotice: customerQuery.isError ? <SsooErrorNotice error={customerQuery.error} actions={[{ label: '고객사 목록 다시 조회', intent: 'retry', onClick: () => customerQuery.refetch() }]} /> : undefined,
        defaultFilterValues: { projectName: filters.search ?? '', customerId: String(filters.customerId ?? ''), stageCode: projectListStageValue(filters) },
        collapsible: true,
        filters: [
          { key: 'projectName', type: 'text', id: 'pms-execution-project-search-input', name: 'pms-execution-project-search-query', ariaLabel: '수행 프로젝트명 검색', placeholder: '프로젝트명' },
          { key: 'customerId', type: 'select', placeholder: '고객사', options: customerOptions, width: '240px' },
          { key: 'stageCode', type: 'select', placeholder: '운영 상태', options: stageOptions },
        ],
        onSearch: handleSearch,
        onReset: handleReset,
      }}
      table={{
        gridId: 'pms.execution.projects',
        heightMode: 'fill',
        density: 'comfortable',
        enableSorting: false,
        enableColumnFilters: false,
        mobileRowAction: false,
        selectionScopeKey: JSON.stringify([page, pageSize, filters]),
        mobileSummaryColumns: ['projectName', 'stageCode', 'actions'],
        columns: [...columns, {
          id: 'actions',
          header: '작업',
          size: 120,
          dataType: "text",
          minSize: 112,
          enableHiding: false,
          enableSorting: false,
          enableColumnFilter: false,
          cell: ({ row }) => <Button variant="outline" size="gridAction" onClick={(event) => { event.stopPropagation(); handleRowClick(row.original); }}>상세 보기</Button>,
        }],
        data: projects,
        loading: isLoading,
        error: apiError || error,
        onRetry: () => refetch(),
        onRowClick: handleRowClick,
        getRowId: (row) => row.id,
        headerClassName: 'bg-ssoo-content-bg',
        headerCellClassName: 'bg-ssoo-content-bg',
        pagination: {
          page,
          pageSize,
          total,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
        },
      }}
    />
  );
}
