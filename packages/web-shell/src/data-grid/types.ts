import type { ReactNode } from "react";

/** Business renderers receive records and values, not a vendor's row model. */
export interface SsooGridCellContext<TData, TValue = unknown> {
  row: {
    id: string;
    original: TData;
  };
  getValue: () => TValue;
}

export interface SsooGridHeaderColumn {
  id: string;
  getIsSorted: () => "asc" | "desc" | false;
  getCanSort: () => boolean;
  toggleSorting: (descending?: boolean) => void;
}

export interface SsooGridHeaderContext {
  column: SsooGridHeaderColumn;
}

export interface SsooGridColumnMeta {
  /** Human-readable label for custom headers, mobile fields and column tools. */
  label?: string;
  /** Keep long/multi-line business values across the full mobile record width. */
  mobileSpan?: "full" | "half";
  [key: string]: unknown;
}

/** Platform-owned column contract shared by desktop grids and mobile records. */
export interface SsooGridColumnDef<TData, TValue = unknown> {
  id?: string;
  accessorKey?: string;
  accessorFn?: (record: TData, index: number) => TValue;
  header?: string | ((context: SsooGridHeaderContext) => ReactNode);
  /** Render callback; place hooks in a returned component. Persist editors outside virtualized rows. */
  cell?: (context: SsooGridCellContext<TData, TValue>) => ReactNode;
  /** Action-column geometry belongs to the shared grid; handlers stay with the owner. */
  actions?: "single" | "group";
  size?: number;
  minSize?: number;
  maxSize?: number;
  /** Share remaining viewport width; a manually resized/saved column keeps its width. */
  flex?: number;
  /** Initial pinning only; saved user layouts still win. null opts out of action-ID inference. */
  defaultPinned?: "left" | "right" | null;
  dataType?: "text" | "number" | "dateString" | "boolean";
  /** Finite business states. Values must match the column's string accessor. */
  filterValues?: Array<{ label: string; value: string }>;
  /** Shared header and value alignment; business identity may override numeric inference. */
  align?: "left" | "center" | "right";
  wrapText?: boolean;
  enableSorting?: boolean;
  enableHiding?: boolean;
  enableColumnFilter?: boolean;
  enableResizing?: boolean;
  meta?: SsooGridColumnMeta;
}
