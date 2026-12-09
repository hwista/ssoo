"use client";

import * as React from "react";
import type { ICellRendererParams } from "ag-grid-community";
import { Button, Checkbox, cn } from "@ssoo/web-ui";
import type { SsooGridColumnDef } from "./types";
import { SsooGridCellContent } from './cell';

export interface SsooGridMobileContext<TData, TValue = unknown> {
  /** The grid supplies normalized column IDs and owns accessors and visibility. */
  columns: SsooGridColumnDef<TData, TValue>[];
  mobileSummaryColumns?: string[];
  onRowClick?: (record: TData) => void;
  mobileRowAction?: string | false;
  enableRowSelection?: boolean;
  selectedRowId?: string | number | null;
  expandedRowIds: Set<string>;
  onExpansionChange: (rowId: string, open: boolean) => void;
}

// AG keeps full-width renderer params until a row refresh. React context carries
// current owner permissions/callbacks without remounting rows or resetting height.
export const SsooGridMobileContextBridge = React.createContext<unknown>(null);

export type SsooGridMobileRecordProps<TData, TValue = unknown> = Omit<
  ICellRendererParams<TData, TValue, SsooGridMobileContext<TData, TValue>>,
  "context"
> & { context?: SsooGridMobileContext<TData, TValue> };

function columnId<TData, TValue>(
  column: SsooGridColumnDef<TData, TValue>,
  index: number,
): string {
  return (
    column.id ??
    column.accessorKey?.replaceAll(".", "_") ??
    (typeof column.header === "string" ? column.header : `column-${index}`)
  );
}

/** A virtualized full-width row; business cells and actions stay with the caller. */
export function SsooGridMobileRecord<TData, TValue = unknown>({
  data,
  node,
  api,
  context: initialContext,
}: SsooGridMobileRecordProps<TData, TValue>) {
  const liveContext = React.useContext(SsooGridMobileContextBridge) as SsooGridMobileContext<TData, TValue> | null;
  const context = liveContext ?? initialContext;
  const rowId = node.id ?? "";
  const hasRecord = data !== undefined && Boolean(context);
  const recordRef = React.useRef<HTMLDivElement>(null);
  const selectionId = React.useId();
  const [selected, setSelected] = React.useState(
    () => node.isSelected() === true,
  );
  const [expanded, setExpanded] = React.useState(
    () => context?.expandedRowIds.has(rowId) ?? false,
  );
  const [columnRevision, setColumnRevision] = React.useState(0);

  React.useEffect(() => {
    const update = () => setSelected(node.isSelected() === true);
    update();
    node.addEventListener("rowSelected", update);
    return () => node.removeEventListener("rowSelected", update);
  }, [node]);

  React.useEffect(() => {
    setExpanded(context?.expandedRowIds.has(rowId) ?? false);
  }, [context?.expandedRowIds, rowId]);

  React.useEffect(() => {
    const update = () => setColumnRevision((revision) => revision + 1);
    api.addEventListener("displayedColumnsChanged", update);
    return () => {
      if (!api.isDestroyed())
        api.removeEventListener("displayedColumnsChanged", update);
    };
  }, [api]);

  React.useEffect(() => {
    const element = recordRef.current;
    if (!element) return;
    let frame: number | undefined;
    let disposed = false;
    const measure = () => {
      if (frame !== undefined || disposed) return;
      // Defer grid layout updates out of ResizeObserver and AG Grid's render pass.
      frame = requestAnimationFrame(() => {
        frame = undefined;
        if (disposed || api.isDestroyed() || !element.isConnected) return;
        if (element.closest('[data-ssoo-data-grid]')?.getAttribute('data-grid-view') !== 'cards') return;
        const rect = element.getBoundingClientRect();
        if (!Number.isFinite(rect.width) || !Number.isFinite(rect.height) || rect.width <= 0 || rect.height <= 0) return;
        // A translated/animated row can report 237.000061px for a 237px box.
        // AG owns layout CSS pixels, not transformed viewport coordinates.
        const style = window.getComputedStyle(element);
        const boxExtras = style.boxSizing === "border-box" ? 0 :
          Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom) +
          Number.parseFloat(style.borderTopWidth) + Number.parseFloat(style.borderBottomWidth);
        // Ancestor zoom affects both row and card; only the card's own zoom
        // changes the space it occupies inside the row.
        const ownZoom = Number.parseFloat(style.zoom) || 1;
        const layoutHeight = (Number.parseFloat(style.height) + boxExtras) * ownZoom;
        if (!Number.isFinite(layoutHeight) || layoutHeight <= 0) return;
        const height = Math.max(48, Math.ceil(layoutHeight));
        if (Math.abs((node.rowHeight ?? 0) - height) < 1) return;
        node.setRowHeight(height);
        api.onRowHeightChanged();
      });
    };
    const observer = new ResizeObserver(measure);
    // A grid-model reset can change row height without resizing the card itself.
    node.addEventListener("heightChanged", measure);
    observer.observe(element);
    measure();
    return () => {
      disposed = true;
      node.removeEventListener("heightChanged", measure);
      observer.disconnect();
      if (frame !== undefined) cancelAnimationFrame(frame);
    };
  }, [api, node, hasRecord]);

  const fields = React.useMemo(() => {
    if (!context || api.isDestroyed()) return [];
    const definitions = new Map(
      context.columns.map((column, index) => [columnId(column, index), column]),
    );
    return api.getAllDisplayedColumns().flatMap((column) => {
      const id = column.getColId();
      const definition = definitions.get(id);
      if (!definition || id === "select") return [];
      return [
        {
          id,
          definition,
          label:
            definition.meta?.label ??
            (typeof definition.header === "string" ? definition.header : id),
        },
      ];
    });
  }, [api, context, columnRevision]);

  if (data === undefined || !context) return null;

  const summaryIds = new Set(context.mobileSummaryColumns ?? []);
  const active =
    context.selectedRowId != null && String(context.selectedRowId) === rowId;
  const primary = fields.filter(
    (field) =>
      summaryIds.has(field.id) ||
      field.id === "actions" ||
      field.id === "action",
  );
  // A caller without a summary still gets an identifiable first field.
  if (!primary.length && fields.length) primary.push(fields[0]!);
  // The owner's first summary field identifies the record; retain the user's
  // displayed column order for the other fields.
  const identityIndex = primary.findIndex(field => field.id === context.mobileSummaryColumns?.[0]);
  if (identityIndex > 0) primary.unshift(...primary.splice(identityIndex, 1));
  const secondary = fields.filter((field) => !primary.includes(field));
  const valueFor = (id: string) =>
    api.getCellValue<TValue>({ rowNode: node, colKey: id, from: "data" });
  const firstValue = primary[0] ? valueFor(primary[0].id) : undefined;
  const recordLabel =
    typeof firstValue === "string" || typeof firstValue === "number"
      ? String(firstValue).slice(0, 100)
      : "행";
  const renderFields = (visible: typeof fields) => (
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2">
      {visible.map(({ id, label, definition }, index) => {
        const value = valueFor(id);
        const content = definition.cell
          ? <SsooGridCellContent render={definition.cell} context={{
              row: { id: rowId, original: data },
              getValue: () => value as TValue,
            }} />
          : value == null
            ? null
            : String(value);
        return (
          <div key={id} className={cn("min-w-0 space-y-1", (
            definition.meta?.mobileSpan === "full" || id === "actions" || id === "action" ||
            (definition.meta?.mobileSpan !== "half" && visible === primary && index === 0)
          ) && "col-span-2")}>
            <dt className="text-caption text-muted-foreground">{label}</dt>
            <dd
              className="min-w-0 text-body-sm"
              style={{ overflowWrap: "anywhere" }}
            >
              {content}
            </dd>
          </div>
        );
      })}
    </dl>
  );

  return (
    <div
      ref={recordRef}
      className={cn(
        "w-full min-w-0 space-y-3 whitespace-normal border-b bg-card p-3",
        selected && "bg-ssoo-content-bg",
        active && "bg-ssoo-primary/10",
      )}
      data-ssoo-mobile-record
      data-row-id={rowId}
      data-state={selected ? "selected" : undefined}
      data-active={active ? "true" : undefined}
      // Native controls own their activation/editing keys. Tab must reach AG so
      // it can move between virtual rows after the card's last/first control.
      onKeyDown={(event) => { if (event.key !== "Tab") event.stopPropagation(); }}
    >
      {context.enableRowSelection ? (
        <div className="flex items-center gap-2">
          <Checkbox
            id={selectionId}
            checked={selected}
            disabled={!node.selectable}
            aria-label={`${recordLabel} 선택`}
            onCheckedChange={(checked) => node.setSelected(checked === true)}
          />
          <label htmlFor={selectionId} className="text-body-sm">
            선택
          </label>
        </div>
      ) : null}
      {renderFields(primary)}
      {context.onRowClick && context.mobileRowAction !== false ? (
        <Button
          type="button"
          variant="outline"
          size="gridAction"
          onClick={() => context.onRowClick?.(data)}
        >
          {context.mobileRowAction ?? "상세 열기"}
        </Button>
      ) : null}
      {secondary.length ? (
        <details
          open={expanded}
          onToggle={(event) => {
            const open = event.currentTarget.open;
            if (open === expanded) return;
            setExpanded(open);
            context.onExpansionChange(rowId, open);
          }}
        >
          <summary className="cursor-pointer py-2 text-body-sm text-muted-foreground">
            상세 정보
          </summary>
          {expanded ? (
            <div className="border-t pt-2">{renderFields(secondary)}</div>
          ) : null}
        </details>
      ) : null}
    </div>
  );
}
