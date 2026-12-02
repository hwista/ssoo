'use client';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { useCustomerOptions } from '@/hooks/queries/useCustomers';
import { openPmsTab } from '@/hooks/useOpenTabWithConfirm';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';

import { useState, useCallback, useMemo, useEffect } from 'react';
import { Plus } from 'lucide-react';
import {
  SsooDataGrid,
  SsooGridLink,
  SsooGridActions,
  SsooProgramLink,
  SsooDataWorkspacePage,
  type SsooDataGridColumnDef,
  type SsooDataGridProps,
  type SsooDataWorkspaceFilterValues,
} from '@ssoo/web-shell';
import { PROJECT_LIST_STAGE_OPTIONS, projectListRecordFilter, projectListStageValue } from '@/lib/project-list-filters';
import { useTabValue } from '@/hooks/useTabValue';
import { useAuthStore } from '@/stores/auth.store';
import { Badge, type BadgeProps } from '@ssoo/web-ui';
import { useProjectList, useProjectMembers } from '@/hooks/queries';
import type { Project, ProjectFilters, ProjectRequestDetail, ProjectStageCode, ProjectStatusCode } from '@/lib/api/endpoints/projects';
import { formatCustomerLookupLabel, formatProjectCustomerLabel, formatProjectExecutionAssetLabel } from '@/lib/project-display';
import { formatPmsDate } from '@/lib/pms-format';
import { formatProjectMemberOwnerLabel } from '@/components/pages/project/tabs/ProjectMemberOwnerSelect';
import { workspaceHref } from '@/lib/workspace-navigation';
import type { OpenTabOptions } from '@/types';

const stageOptions = PROJECT_LIST_STAGE_OPTIONS;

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

type RequestDetailRow = ProjectRequestDetail & {
  requestOwnerLabel: string;
};

function projectDetailEntry(project: Project): OpenTabOptions {
  return {
    menuCode: 'project.detail',
    menuId: `project.detail.${project.id}`,
    title: `PRJ-${String(project.id).padStart(6, '0')} ${project.projectName}`,
    path: '/project/detail',
    params: { id: String(project.id) },
  };
}

const columns: SsooDataGridColumnDef<Project>[] = [
  {
    accessorKey: 'id',
    enableHiding: false,
    header: '요청번호',
    size: 130,
    dataType: "text",
    minSize: 120,
    cell: ({ row }) => {
      const label = `REQ-${String(row.original.id).padStart(6, '0')}`;
      return (
        <SsooGridLink
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void openPmsTab(projectDetailEntry(row.original));
          }}
        >
          {label}
        </SsooGridLink>
      );
    },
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
    accessorKey: 'statusCode',
    header: '상태',
    size: 90,
    dataType: "text",
    minSize: 88,
    cell: ({ row }) => {
      const status = row.original.statusCode;
      return (
        <Badge variant="info">
          {statusLabels[status]}
        </Badge>
      );
    },
  },
  {
    accessorKey: 'createdAt',
    header: '등록일',
    size: 112,
    dataType: "dateString",
    minSize: 104,
    cell: ({ row }) => formatPmsDate(row.original.createdAt),
  },
  {
    id: 'actions',
    header: '프로젝트',
    enableHiding: false,
    size: 180,
    minSize: 160,
    cell: ({ row }) => {
      const entry = projectDetailEntry(row.original);
      return <SsooGridActions onClick={(event) => event.stopPropagation()}>
        <SsooProgramLink href={workspaceHref(entry)} onNavigate={() => { void openPmsTab(entry); }}>
          프로젝트 상세 열기
        </SsooProgramLink>
      </SsooGridActions>;
    },
  },
];

const detailColumns: SsooDataGridColumnDef<RequestDetailRow>[] = [
  {
    accessorKey: 'requestSourceCode',
    header: '요청구분',
    size: 120,
    dataType: "text",
    minSize: 104,
    cell: ({ row }) => row.original.requestSourceCode || '-',
  },
  {
    accessorKey: 'requestChannelCode',
    header: '접수채널',
    size: 120,
    dataType: "text",
    minSize: 104,
    cell: ({ row }) => row.original.requestChannelCode || '-',
  },
  {
    accessorKey: 'requestSummary',
    header: '요약',
    size: 240,
    dataType: "text",
    minSize: 180,
    flex: 1,
    wrapText: true,
    cell: ({ row }) => row.original.requestSummary || '-',
  },
  {
    accessorKey: 'requestReceivedAt',
    header: '접수일',
    size: 112,
    dataType: "dateString",
    minSize: 104,
    cell: ({ row }) => formatPmsDate(row.original.requestReceivedAt),
  },
  {
    accessorKey: 'requestPriorityCode',
    header: '우선순위',
    size: 104,
    dataType: "text",
    minSize: 96,
    cell: ({ row }) => row.original.requestPriorityCode || '-',
  },
  {
    accessorKey: 'requestOwnerLabel',
    header: '담당자',
    size: 120,
    dataType: "text",
    minSize: 104,
    cell: ({ row }) => row.original.requestOwnerLabel,
  },
  {
    accessorKey: 'memo',
    header: '메모',
    size: 240,
    dataType: "text",
    minSize: 180,
    flex: 1,
    wrapText: true,
    cell: ({ row }) => row.original.memo || '-',
  },
];

export function RequestListPage() {
  const userId = useAuthStore((state) => state.user?.userId);
  const openTab = useOpenTabWithConfirm();
  const [page, setPage] = useTabValue('page', 1);
  const [pageSize, setPageSize] = useTabValue('pageSize', 10);
  const [filters, setFilters] = useTabValue<ProjectFilters>('filters', {
    statusCode: 'request',
  });
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [isSecondGridOpen, setIsSecondGridOpen] = useState(false);

  const { data: response, isLoading, error, refetch } = useProjectList({
    ...filters,
    ...projectListRecordFilter(projectListStageValue(filters)),
    statusCode: 'request',
    page,
    pageSize,
  });
  const customerQuery = useCustomerOptions();
  const { data: customersResponse } = customerQuery;
  const selectedProjectId = selectedProject ? Number(selectedProject.id) : 0;
  const { data: selectedProjectMembersResponse } = useProjectMembers(selectedProjectId);

  const projects = useMemo(() => response?.data?.items ?? [], [response]);
  useEffect(() => {
    setSelectedProject((current) => current
      ? projects.find((project) => project.id === current.id) ?? null
      : null);
  }, [projects]);

  const clearSelection = useCallback(() => {
    setSelectedProject(null);
    setIsSecondGridOpen(false);
  }, []);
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

  const selectedProjectMembers = useMemo(
    () => selectedProjectMembersResponse?.data ?? [],
    [selectedProjectMembersResponse],
  );

  const detailRows = useMemo<RequestDetailRow[]>(() => {
    if (!selectedProject) {
      return [];
    }
    const detail = selectedProject.requestDetail;
    const requestOwnerUserId = detail?.requestOwnerUserId ?? null;

    return [
      {
        requestSourceCode: detail?.requestSourceCode ?? null,
        requestChannelCode: detail?.requestChannelCode ?? null,
        requestSummary: detail?.requestSummary ?? null,
        requestReceivedAt: detail?.requestReceivedAt ?? null,
        requestPriorityCode: detail?.requestPriorityCode ?? null,
        requestOwnerUserId,
        requestOwnerLabel: formatProjectMemberOwnerLabel(selectedProjectMembers, requestOwnerUserId),
        memo: detail?.memo ?? null,
      },
    ];
  }, [selectedProject, selectedProjectMembers]);

  const handleCreate = () => {
    openTab({
      menuCode: 'request.create',
      menuId: 'request.create',
      title: '요청 등록',
      path: '/request/create',
    });
  };

  const handleSearch = useCallback((values: SsooDataWorkspaceFilterValues) => {
    const nextFilters: ProjectFilters = {
      statusCode: 'request',
      search: values.projectName?.trim() || undefined,
      ...projectListRecordFilter(values.stageCode),
      customerId: values.customerId || undefined,
    };

    setFilters(nextFilters);
    setPage(1);
    clearSelection();
  }, [clearSelection, setFilters, setPage]);

  const handleReset = useCallback(() => {
    setFilters({ statusCode: 'request' });
    setPage(1);
    clearSelection();
  }, [clearSelection, setFilters, setPage]);

  const handleRowClick = useCallback((row: Project) => {
    setSelectedProject(row);
    setIsSecondGridOpen(true);
  }, []);

  const table: SsooDataGridProps<Project, unknown> = {
        gridId: 'pms.request.projects',
        heightMode: 'fill',
        density: 'comfortable',
        enableSorting: false,
        enableColumnFilters: false,
        mobileRowAction: '요청 요약 보기',
        preferenceScope: userId ? String(userId) : undefined,
        selectionScopeKey: JSON.stringify([page, pageSize, filters]),
        mobileSummaryColumns: ['projectName', 'stageCode', 'actions'],
        columns,
        data: projects,
        loading: isLoading,
        error: apiError || error,
        onRetry: () => refetch(),
        onRowClick: handleRowClick,
        getRowId: (row) => row.id,
        selectedRowId: selectedProject?.id ?? null,
        headerClassName: 'bg-ssoo-content-bg',
        headerCellClassName: 'bg-ssoo-content-bg',
        secondGrid: {
          enabled: true,
          content: (
            <SsooDataGrid
              gridId="pms.request.detail"
              heightMode="content"
              density="comfortable"
              preferenceScope={userId ? String(userId) : undefined}
              selectionScopeKey={String(selectedProject?.id ?? '')}
              getRowId={() => String(selectedProject?.id ?? 'request-detail')}
              enableColumnTools={false}
              enableColumnFilters={false}
              enableSorting={false}
              mobileSummaryColumns={['requestSummary', 'requestPriorityCode', 'requestOwnerLabel']}
              columns={detailColumns}
              data={detailRows}
              loading={false}
              className="h-auto"
              headerClassName="bg-ssoo-content-bg"
              headerCellClassName="bg-ssoo-content-bg"
              emptyState={<div className="text-center text-sm text-muted-foreground">행을 선택하세요.</div>}
            />
          ),
          defaultOpen: Boolean(selectedProject),
          isOpen: isSecondGridOpen,
          onOpenChange: setIsSecondGridOpen,
        },
        pagination: {
          page,
          pageSize,
          total,
          onPageChange: (nextPage) => { clearSelection(); setPage(nextPage); },
          onPageSizeChange: (nextPageSize) => { clearSelection(); setPage(1); setPageSize(nextPageSize); },
        },
  };

  return (
    <SsooDataWorkspacePage
      breadcrumb={['요청', '요청 목록']}
      toolbar={{
        filterSummary: [filters.search, customerOptions.find(option => String(option.value) === String(filters.customerId))?.label, stageOptions.find(option => option.value === projectListStageValue(filters))?.label].filter(Boolean).join(" · ") || "전체 조건",
        defaultFilterValues: { projectName: filters.search ?? '', customerId: String(filters.customerId ?? ''), stageCode: projectListStageValue(filters) },
        collapsible: true,
        actions: [
          {
            label: '등록',
            icon: <Plus className="h-4 w-4" />,
            onClick: handleCreate,
          },
        ],
        filters: [
          { key: 'projectName', type: 'text', id: 'pms-request-project-search-input', name: 'pms-request-project-search-query', ariaLabel: '요청 프로젝트명 검색', placeholder: '프로젝트명' },
          { key: 'customerId', type: 'select', placeholder: '고객사', options: customerOptions, width: '240px' },
          { key: 'stageCode', type: 'select', placeholder: '운영 상태', options: stageOptions },
        ],
        onSearch: handleSearch,
        onReset: handleReset,
      }}
      statusSlot={customerQuery.isError ? <SsooErrorNotice error={customerQuery.error} actions={[{ label: '고객사 목록 다시 조회', intent: 'retry', onClick: () => customerQuery.refetch() }]} /> : undefined}
    >
      <SsooDataGrid {...table} />
    </SsooDataWorkspacePage>
  );
}
