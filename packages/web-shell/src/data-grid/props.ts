import type * as React from "react";
import type { SsooGridColumnDef } from "./types";
import type { SsooGridExportOptions } from "./model";
import type { SsooDataGridPagination, SsooDataGridSecondPanel } from "./chrome";
export type SsooGridSorting = Array<{ id: string; desc: boolean }>;

export interface SsooDataGridProps<TData, TValue> {
  /** Stable program key; presentation preferences require an authenticated preferenceScope. */
  gridId?: string;
  preferenceScope?: string;
  selectionScopeKey?: string;
  enableColumnTools?: boolean;
  enableColumnFilters?: boolean;
  sorting?: SsooGridSorting;
  onSortingChange?: (sorting: SsooGridSorting) => void;
  exportOptions?: SsooGridExportOptions;
  defaultColumnVisibility?: Record<string, boolean>;
  /** Mobile summaries reuse the same cells/actions; remaining fields stay in expandable details. */
  mobileSummaryColumns?: string[];
  mobileRowAction?: string | false;
  columns: SsooGridColumnDef<TData, TValue>[];
  data: TData[];
  loading?: boolean;
  error?: Error | string | null;
  onRetry?: () => void;
  onRowClick?: (row: TData) => void;
  getRowId?: (row: TData) => string | number;
  selectedRowId?: string | number | null;
  enableRowSelection?: boolean;
  onSelectionChange?: (selectedRows: TData[]) => void;
  enableSearch?: boolean;
  searchField?: string;
  searchPlaceholder?: string;
  enableColumnVisibility?: boolean;
  enableSorting?: boolean;
  pagination?: SsooDataGridPagination;
  enableClientPagination?: boolean;
  emptyState?: React.ReactNode;
  className?: string;
  tableClassName?: string;
  fitViewport?: boolean;
  heightMode?: "content" | "bounded" | "fill";
  density?: "compact" | "comfortable";
  /** Visible scope of a capped, non-paginated result; never a promise of all server rows. */
  dataScopeLabel?: string;
  headerClassName?: string;
  headerCellClassName?: string;
  secondGrid?: SsooDataGridSecondPanel;
}
