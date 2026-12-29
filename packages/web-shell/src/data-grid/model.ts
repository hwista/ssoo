import type { Column } from "ag-grid-community";

export const SSOO_GRID_MAX_COLUMN_WIDTH = 10_000;

/** Presentation only. Row data, filters, sorting, selection and permissions are never persisted. */
export interface SsooGridViewColumn {
  colId: string;
  hide?: boolean;
  width?: number;
  flex?: number | null;
  pinned?: "left" | "right" | null;
}
export interface SsooGridView {
  columns: SsooGridViewColumn[];
  density?: "compact" | "comfortable";
}
export interface SsooGridExportOptions {
  fileName: string;
  /** Explicit allowlist: visibility does not grant permission to export a field. */
  columns: Array<{ id: string; label: string }>;
  scopes?: Array<"page" | "selected" | "filtered">;
}
export function gridColumnLabel(column: Column): string {
  return column.getColDef().headerName ?? column.getColId();
}
export function gridPreferenceKey(
  gridId?: string,
  userScope?: string,
): string | undefined {
  return gridId && userScope
    ? `ssoo:grid:v1:${encodeURIComponent(userScope)}:${encodeURIComponent(gridId)}`
    : undefined;
}
function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}
/** Accept earlier presentation preferences, while returning only the AG Grid column-state allowlist. */
export function sanitizeGridView(
  value: unknown,
  ids: string[],
  protectedIds: string[] = [],
): SsooGridView | undefined {
  const source = record(value);
  if (!source) return undefined;
  const allowed = new Set(ids);
  let input: unknown[];
  if (Array.isArray(source.columns)) input = source.columns;
  else {
    // Earlier releases stored the same presentation fields in separate maps.
    const visibility = record(source.visibility) ?? {};
    const sizing = record(source.sizing) ?? {};
    const pinning = record(source.pinning) ?? {};
    const order = Array.isArray(source.order)
      ? source.order.filter(
          (id): id is string => typeof id === "string" && allowed.has(id),
        )
      : [];
    const left = Array.isArray(pinning.left) ? pinning.left : [];
    const right = Array.isArray(pinning.right) ? pinning.right : [];
    input = [...new Set([...order, ...ids])].map((colId) => ({
      colId,
      hide:
        typeof visibility[colId] === "boolean" ? !visibility[colId] : undefined,
      width: sizing[colId],
      pinned: left.includes(colId)
        ? "left"
        : right.includes(colId)
          ? "right"
          : null,
    }));
  }
  const seen = new Set<string>();
  const columns: SsooGridViewColumn[] = [];
  for (const entry of input) {
    const item = record(entry);
    if (
      !item ||
      typeof item.colId !== "string" ||
      !allowed.has(item.colId) ||
      seen.has(item.colId)
    )
      continue;
    seen.add(item.colId);
    const column: SsooGridViewColumn = { colId: item.colId };
    if (protectedIds.includes(item.colId)) column.hide = false;
    else if (typeof item.hide === "boolean") column.hide = item.hide;
    if (typeof item.width === "number" && Number.isFinite(item.width))
      column.width = Math.max(60, Math.min(SSOO_GRID_MAX_COLUMN_WIDTH, item.width));
    if (item.flex === null) column.flex = null;
    else if (typeof item.flex === "number" && Number.isFinite(item.flex) && item.flex > 0)
      column.flex = Math.min(10, item.flex);
    if (item.pinned === true) column.pinned = "left";
    else if (item.pinned === false) column.pinned = null;
    else if (
      item.pinned === null ||
      item.pinned === "left" ||
      item.pinned === "right"
    )
      column.pinned = item.pinned;
    columns.push(column);
  }
  for (const colId of ids)
    if (!seen.has(colId))
      columns.push({
        colId,
        ...(protectedIds.includes(colId) ? { hide: false } : {}),
      });
  return { columns, ...(source.density === "compact" || source.density === "comfortable" ? { density: source.density } : {}) };
}

/** Preserve timestamp ordering while filtering by the operator's local calendar day. */
export function gridDateCompare(left: unknown, right: unknown): number {
  const time = (value: unknown) => typeof value === "string" || value instanceof Date ? new Date(value).getTime() : NaN;
  const a = time(left), b = time(right);
  return Number.isNaN(a) ? (Number.isNaN(b) ? 0 : -1) : Number.isNaN(b) ? 1 : a - b;
}
export function gridDateFilterCompare(filterDate: Date, value: unknown): number {
  if (typeof value !== "string") return -1;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return -1;
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime() - filterDate.getTime();
}
/** AG Grid owns CSV serialization. Only neutralize spreadsheet formulas in string values. */
export function safeGridCsvValue(value: unknown): string {
  if (value == null || typeof value === "object") return "";
  const text = String(value);
  // eslint-disable-next-line no-control-regex -- CSV 수식 주입 방어: 앞쪽 제어문자까지 포함해 검사
  return typeof value === "string" && /^[\s\u0000-\u001f]*[=+@-]/.test(text)
    ? `'${text}`
    : text;
}
export function gridSortingEnabled(
  enabled: boolean,
  server: boolean,
  onServerSort?: (sorting: Array<{ id: string; desc: boolean }>) => void,
): boolean {
  return enabled && (!server || Boolean(onServerSort));
}
/** In-memory comparison only: notify changed row revisions without feedback loops from inline arrays. */
export function gridSelectionSignature(rows: unknown[]): string {
  const seen = new WeakSet<object>();
  return JSON.stringify(rows, (_key, value: unknown) => {
    if (typeof value === "bigint") return String(value);
    if (value && typeof value === "object") {
      if (seen.has(value)) return "[Circular]";
      seen.add(value);
    }
    return value;
  });
}
