'use client';

import { DataGrid } from '@/components/common/datagrid';

import type { Project } from '@/lib/api/endpoints/projects';
import { formatProjectCustomerName, formatProjectExecutionAssetLabel } from '@/lib/project-display';
import { formatPmsDate } from '@/lib/pms-format';
import { SsooGridLink, SsooGridText, SsooWorkspaceCollection, type SsooDataGridPaginationProps } from '@ssoo/web-shell';

const STATUS_LABELS = { request: '요청/인계', proposal: '제안 참조', execution: '수행', transition: '종료/전환' };
const STAGE_LABELS = { waiting: '대기', in_progress: '진행중', done: '완료' };

function period(project: Project) {
  const stage = project.projectStatuses?.find((item) => item.statusCode === project.statusCode);
  const start = stage?.expectedStartAt ? Date.parse(stage.expectedStartAt) : NaN;
  const end = stage?.expectedEndAt ? Date.parse(stage.expectedEndAt) : NaN;
  const valid = Number.isFinite(start) && Number.isFinite(end) && end >= start;
  return { start, end, valid, label: valid
    ? `${formatPmsDate(stage!.expectedStartAt)} ~ ${formatPmsDate(stage!.expectedEndAt)}`
    : !stage?.expectedStartAt && !stage?.expectedEndAt ? '일정 미정' : '기간 확인 필요' };
}

export function ProjectViews({ projects, view, onOpen, pagination }: {
  projects: Project[]; view: 'list' | 'timeline'; onOpen: (project: Project) => void; pagination: SsooDataGridPaginationProps;
}) {
  if (view === 'list') return (
    <div className="flex h-full min-h-0 flex-col" aria-label="내 프로젝트 목록">
      <DataGrid<(typeof projects)[number],unknown>
        gridId="pms.my-projects.list"
        dataScopeLabel="현재 서버 조회 페이지"
        density="comfortable"
        data={projects}
        getRowId={(project) => project.id}

        pagination={pagination}
        mobileSummaryColumns={["project","status","asset"]}
        enableSorting={false} enableColumnFilters={false}
        columns={[
          {
            id: 'project',
            header: "프로젝트",
            accessorFn: (project) => project.projectName,
            enableHiding: false,
            size: 260,
            dataType: "text",
            minSize: 200,
            flex: 2,
            wrapText: true,
            cell: ({ row: { original: project } }) => (<SsooGridText primary={<SsooGridLink onClick={() => onOpen(project)}>{project.projectName}</SsooGridLink>} secondary={`PRJ-${String(project.id).padStart(6, '0')}`} />)
          },
          {
            id: 'status',
            header: "단계 / 상태",
            accessorFn: (project) => `${STATUS_LABELS[project.statusCode]} ${STAGE_LABELS[project.stageCode]}`,
            enableHiding: false,
            size: 160,
            dataType: "text",
            minSize: 140,
            cell: ({ row: { original: project } }) => (<>{STATUS_LABELS[project.statusCode]} / {STAGE_LABELS[project.stageCode]}</>)
          },
          {
            id: 'asset',
            header: "고객사 / 자산",
            accessorFn: (project) => `${formatProjectCustomerName(project)} ${formatProjectExecutionAssetLabel(project)}`,
            size: 220,
            dataType: "text",
            minSize: 160,
            flex: 1,
            cell: ({ row: { original: project } }) => (<>{formatProjectCustomerName(project)} / {formatProjectExecutionAssetLabel(project)}</>)
          },
          {
            id: 'owner',
            header: "담당자",
            accessorFn: (project) => project.currentOwnerUserId? '지정됨':'미지정',
            size: 112,
            dataType: "text",
            minSize: 96,

          },
          {
            id: 'updated',
            header: "최근 수정",
            accessorFn: (project) => project.updatedAt,
            size: 112,
            dataType: "dateString",
            minSize: 104,
            cell: ({ row: { original: project } }) => (<>{formatPmsDate(project.updatedAt)}</>)
          }
        ]}
      />
    </div>
  );

  const rows = projects.map((project) => ({ project, ...period(project) }));
  const dated = rows.filter((row) => row.valid);
  const min = dated.length ? Math.min(...dated.map((row) => row.start)) : 0;
  const max = dated.length ? Math.max(...dated.map((row) => row.end)) : 0;
  const span = Math.max(max - min, 86_400_000);
  return (
    <SsooWorkspaceCollection label="내 프로젝트 타임라인" viewport="workspace" items={rows} itemKey={row => row.project.id}
      pagination={pagination} empty={{ message: '선택한 범위에 프로젝트가 없습니다.' }}
      description={<><span>현재 단계의 예정 기간입니다. 일정이 없는 프로젝트도 표시합니다.</span>{dated.length > 0 && <span> · {formatPmsDate(new Date(min).toISOString())} ~ {formatPmsDate(new Date(max).toISOString())}</span>}</>}
      renderItem={row => (
        <div className="space-y-2">
          <SsooGridLink onClick={() => onOpen(row.project)}>{row.project.projectName}</SsooGridLink>
          <p className="text-xs text-muted-foreground">PRJ-{String(row.project.id).padStart(6, '0')} · {STATUS_LABELS[row.project.statusCode]} · {STAGE_LABELS[row.project.stageCode]} · {row.label}</p>
          {row.valid && <svg viewBox="0 0 1000 20" preserveAspectRatio="none" className="mt-2 h-5 w-full" role="img" aria-label={`${row.project.projectName} 예정 기간 ${row.label}`}>
            <rect x="0" y="6" width="1000" height="8" rx="4" className="fill-muted" />
            <rect x={((row.start - min) / span) * 984} y="3" width={Math.max(8, ((row.end - row.start) / span) * 984)} height="14" rx="4" className="fill-ssoo-primary" />
          </svg>}
        </div>
      )}
    />
  );
}
