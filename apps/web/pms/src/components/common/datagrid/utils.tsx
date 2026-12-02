'use client';

import { SsooGridActions, SsooGridLink, type SsooDataGridColumnDef as ColumnDef, type SsooGridHeaderContext } from '@ssoo/web-shell';
import { ArrowUpDown } from 'lucide-react';

import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';


/**
 * 정렬 가능한 헤더를 생성하는 유틸리티 함수
 *
 * @example
 * ```tsx
 * const columns: ColumnDef<User>[] = [
 *   {
 *     accessorKey: 'name',
 *     header: createSortableHeader('이름'),
 *   },
 * ];
 * ```
 */
export function createSortableHeader(label: string) {
  const SortableHeader = ({ column }: SsooGridHeaderContext) => (
    <SsooGridLink
      disabled={!column.getCanSort()}
      onClick={() => column.toggleSorting(column.getIsSorted() === 'asc')}
    >
      {label}
      <ArrowUpDown className="ml-2 icon-body" />
    </SsooGridLink>
  );
  SortableHeader.displayName = `SortableHeader(${label})`;
  return SortableHeader;
}

/**
 * 작업 버튼 컬럼을 생성하는 유틸리티 함수
 *
 * @example
 * ```tsx
 * const columns: ColumnDef<User>[] = [
 *   { accessorKey: 'name', header: '이름' },
 *   createActionsColumn([
 *     { label: '수정', onClick: (row) => handleEdit(row) },
 *     { label: '삭제', onClick: (row) => handleDelete(row), variant: 'destructive' },
 *   ]),
 * ];
 * ```
 */
export function createActionsColumn<TData>(
  actions: {
    label: string;
    onClick: (row: TData) => void;
    variant?: 'default' | 'destructive';
  }[]
): ColumnDef<TData> {
  return {
    id: 'actions',
    header: '작업',
    enableSorting: false,
    enableColumnFilter: false,
    minSize: 160,
    enableHiding: false,
    cell: ({ row }) => {
      return (
        <SsooGridActions>
          {actions.map((action, index) => (
            <Button
              key={index}
              variant="ghost"
              size="gridAction"
              onClick={(event) => {
                event.stopPropagation();
                action.onClick(row.original);
              }}
              className={cn(action.variant === 'destructive' && 'text-destructive')}
            >
              {action.label}
            </Button>
          ))}
        </SsooGridActions>
      );
    },
  };
}
