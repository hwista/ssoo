"use client";

import * as React from "react";
import { AgGridReact } from "ag-grid-react";
import {
  AllCommunityModule,
  themeQuartz,
  type ColDef,
  type GridApi,
  type ICellRendererParams,
  type IHeaderParams,
  type GetRowIdParams,
} from "ag-grid-community";
import { AG_GRID_LOCALE_KR } from "@ag-grid-community/locale";
import { SsooErrorPanel } from "../error-recovery";
import { SsooSearchInput } from "../search-input";
import { useSsooMobileViewport } from "../mobile-shell";
import { cn } from "../cn";
import { GRID_RHYTHM } from "./rhythm";
import { SsooGridTools } from "./tools";
import { excludeGridDecorativeScrollersFromTabOrder, preserveGridActionKeys, preserveGridMobileKeys } from "./keyboard";
import { SSOO_GRID_MAX_COLUMN_WIDTH, gridDateCompare, gridDateFilterCompare, gridSelectionSignature, gridSortingEnabled } from "./model";
import { useGridBodyHeight } from "./layout";
import { useGridPinningRecovery } from "./pinning";
import { SsooGridMobileRecord, SsooGridMobileContextBridge, type SsooGridMobileContext } from "./mobile";
import {
  SsooDataGridPagination,
  SsooDataGridSecondPanel,
  SsooDataGridSecondToggleButton,
} from "./chrome";
import type { SsooDataGridProps } from "./props";
import type { SsooGridColumnDef } from "./types";
import { SsooGridCellContent } from "./cell";

function GridDesktopCell<TData, TValue>({ data, node, value, render }: ICellRendererParams<TData, TValue> & {
  render: NonNullable<SsooGridColumnDef<TData, TValue>['cell']>;
}) {
  return data ? <div className="min-w-0 w-full" data-ssoo-grid-cell-content style={{ overflowWrap: "anywhere" }}>
    <SsooGridCellContent render={render} context={{ row: { id: node.id ?? '', original: data }, getValue: () => value as TValue }} />
  </div> : null;
}

const gridModules = [AllCommunityModule];
// Stable structural options keep viewport/density state renders from rebuilding AG cells.
const defaultColumnDefinition = { suppressHeaderMenuButton: true, suppressKeyboardEvent: preserveGridMobileKeys };
const selectionColumnDefinition = { width: 44, minWidth: 44, maxWidth: 44, pinned: "left" as const, suppressKeyboardEvent: preserveGridMobileKeys };
const fullWidthRendererParams = { suppressMouseEventHandling: () => true };
const gridTheme = /* @__PURE__ */ themeQuartz.withParams({
  accentColor: "var(--ssoo-primary)",
  backgroundColor: "hsl(var(--card))",
  foregroundColor: "hsl(var(--foreground))",
  borderColor: "var(--ssoo-content-border)",
  headerBackgroundColor: "var(--ssoo-content-background)",
  fontFamily: "inherit",
  fontSize: 13,
  headerFontSize: 13,
  rowHeight: GRID_RHYTHM.compact.row,
  headerHeight: GRID_RHYTHM.header,
  cellHorizontalPadding: GRID_RHYTHM.horizontal,
  inputHeight: 28,
  spacing: 4,
  wrapperBorderRadius: 6,
});
const isInteractive = (event?: Event | null) =>
  event?.target instanceof HTMLElement &&
  Boolean(
    event.target.closest(
      'button,a,input,select,textarea,[role="checkbox"],[role="combobox"]',
    ),
  );

export function SsooDataGrid<TData, TValue = unknown>({
  gridId,
  preferenceScope,
  selectionScopeKey,
  columns,
  data,
  defaultColumnVisibility,
  mobileSummaryColumns,
  mobileRowAction = "상세 열기",
  enableColumnTools = true,
  enableColumnFilters = false,
  enableColumnVisibility = false,
  enableSorting = true,
  sorting,
  onSortingChange,
  enableRowSelection = false,
  onSelectionChange,
  getRowId,
  selectedRowId,
  enableSearch = false,
  searchField,
  searchPlaceholder = "검색...",
  pagination,
  enableClientPagination = false,
  exportOptions,
  loading = false,
  error,
  onRetry,
  onRowClick,
  emptyState,
  className,
  tableClassName,
  fitViewport = false,
  heightMode,
  density: initialDensity = "compact",
  dataScopeLabel,
  headerClassName,
  headerCellClassName,
  secondGrid,
}: SsooDataGridProps<TData, TValue>) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const mobileViewport = useSsooMobileViewport();
  const [containerWidth, setContainerWidth] = React.useState<number | null>(null);
  const mobile = Boolean(mobileSummaryColumns) && (mobileViewport || (containerWidth !== null && containerWidth < GRID_RHYTHM.cardBreakpoint));
  // AG may apply React prop changes after a row redraw. Keep the predicate
  // stable so the redraw always reads the current presentation mode.
  const mobileMode = React.useRef(mobile);
  mobileMode.current = mobile;
  const isFullWidthRow = React.useCallback(() => mobileMode.current, []);
  const [filterRowOpen, setFilterRowOpen] = React.useState(false);
  React.useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const measure = () => { if (element.clientWidth > 0) setContainerWidth(element.clientWidth); };
    // Update React state after observer delivery, not inside it (see tabbar.tsx).
    let frame = 0;
    const observer = new ResizeObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; measure(); });
    });
    observer.observe(element);
    measure();
    return () => { cancelAnimationFrame(frame); observer.disconnect(); };
  }, [error, loading]);
  const popupTriggers = React.useRef(new WeakMap<HTMLElement, HTMLElement>());
  const mode = heightMode ?? (fitViewport ? "bounded" : "fill");
  const [density, setDensity] = React.useState(initialDensity);
  const server = Boolean(pagination && !enableClientPagination);
  const canSort = gridSortingEnabled(enableSorting, server, onSortingChange);
  const [api, setApi] = React.useState<GridApi<TData> | null>(null);
  React.useEffect(() => {
    const gridRoot = containerRef.current?.querySelector<HTMLElement>(".ag-root-wrapper");
    if (!api || !gridRoot) return;
    return excludeGridDecorativeScrollersFromTabOrder(gridRoot);
  }, [api]);
  const [query, setQuery] = React.useState("");
  const [counts, setCounts] = React.useState({
    total: data.length,
    selected: 0,
    page: 1,
    pageSize: pagination?.pageSize ?? 10,
  });
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [internalSecondOpen, setInternalSecondOpen] = React.useState(
    secondGrid?.defaultOpen ?? false,
  );
  const secondOpen = secondGrid?.isOpen ?? internalSecondOpen;
  const secondExpanded = Boolean(secondGrid?.enabled && secondOpen);
  const bodyRef = React.useRef<HTMLDivElement>(null);
  const [primaryMinimum, setPrimaryMinimum] = React.useState(0);
  React.useEffect(() => {
    // The body's outer scroll exists only for two open, non-overlapping lanes.
    // Do not leave the restored full parent grid at a hidden outer offset.
    if (!secondExpanded && bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [secondExpanded]);
  const rowIdCallback = React.useRef(getRowId);
  rowIdCallback.current = getRowId;
  const stableRowId = React.useCallback(
    (params: GetRowIdParams<TData>) =>
      String(rowIdCallback.current?.(params.data) ?? ""),
    [],
  );
  const callback = React.useRef(onSelectionChange);
  callback.current = onSelectionChange;
  const selectionSignature = React.useRef("");
  const searchId = React.useId().replace(/:/g, "");
  React.useEffect(() => {
    if (!api) return;
    // Radix listens on document capture. Keep Escape inside the grid's own popup
    // before it can dismiss the containing business dialog.
    const closePopup = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.isComposing || api.isDestroyed() || !(event.target instanceof Element)) return;
      const popup = event.target.closest<HTMLElement>('[data-ssoo-grid-popup]');
      if (popup?.dataset.ssooGridPopup !== searchId || !popup.closest('[role="dialog"]')) return;
      event.preventDefault();
      event.stopPropagation();
      const trigger = popupTriggers.current.get(popup);
      api.hidePopupMenu();
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
    };
    window.addEventListener("keydown", closePopup, true);
    return () => window.removeEventListener("keydown", closePopup, true);
  }, [api, searchId]);
  const normalized = React.useMemo(
    () =>
      columns.map((column, index) => ({
        ...column,
        id:
          column.id ??
          column.accessorKey?.replaceAll(".", "_") ??
          (typeof column.header === "string"
            ? column.header
            : `column-${index}`),
      })),
    [columns],
  );
  const pinning = useGridPinningRecovery(api, containerRef, mobile, gridId, preferenceScope,
    JSON.stringify(normalized.map(column => column.id).sort()));
  const protectedColumnIds = React.useMemo(
    () =>
      normalized
        .filter(
          (column, index) =>
            index === 0 ||
            column.enableHiding === false ||
            ["actions", "action", "select"].includes(column.id) ||
            column.header === "작업" ||
            mobileSummaryColumns?.includes(column.id),
        )
        .map((column) => column.id),
    [normalized, mobileSummaryColumns],
  );
  const identityError = React.useMemo(() => {
    if (!getRowId) return null;
    const ids = data.map((row) => String(getRowId(row) ?? ""));
    return ids.some((id) => !id.trim()) || new Set(ids).size !== ids.length
      ? "목록 데이터가 중복되었거나 대상을 식별할 수 없습니다. 다시 조회해 주세요."
      : null;
  }, [data, getRowId]);
  const canSelect = enableRowSelection && Boolean(getRowId) && !identityError;
  const notifySelection = React.useCallback((grid: GridApi<TData>) => {
    if (grid.isDestroyed()) return;
    const selected = grid.getSelectedRows();
    const signature = gridSelectionSignature(selected);
    if (signature !== selectionSignature.current) {
      selectionSignature.current = signature;
      callback.current?.(selected);
    }
  }, []);
  React.useEffect(() => {
    if (error || identityError) {
      selectionSignature.current = "[]";
      callback.current?.([]);
    }
  }, [error, identityError]);
  const refreshCounts = React.useCallback((grid: GridApi<TData>) => {
    if (grid.isDestroyed()) return;
    const next = {
      total: grid.getDisplayedRowCount(),
      selected: grid.getSelectedRows().length,
      page: grid.paginationGetCurrentPage() + 1,
      pageSize: grid.paginationGetPageSize(),
    };
    setCounts((old) =>
      old.total === next.total &&
      old.selected === next.selected &&
      old.page === next.page &&
      old.pageSize === next.pageSize
        ? old
        : next,
    );
  }, []);
  React.useEffect(() => {
    if (!api || api.isDestroyed()) return;
    api.deselectAll();
    setExpanded(new Set());
    notifySelection(api);
  }, [
    api,
    gridId,
    preferenceScope,
    selectionScopeKey,
    pagination?.page,
    pagination?.pageSize,
    identityError,
    notifySelection,
  ]);
  React.useEffect(() => {
    if (!api || api.isDestroyed()) return;
    // Query state belongs to this user and program, not to a stored layout.
    setQuery("");
    api.setFilterModel(null);
    if (!sorting) api.applyColumnState({ defaultState: { sort: null } });
    api.paginationGoToFirstPage();
  }, [api, gridId, preferenceScope]);
  React.useEffect(() => {
    if (!api || api.isDestroyed() || !sorting) return;
    api.applyColumnState({
      state: sorting.map((item, index) => ({
        colId: item.id,
        sort: item.desc ? "desc" : "asc",
        sortIndex: index,
      })),
      defaultState: { sort: null },
    });
  }, [api, sorting]);
  const previousSelectedRowId = React.useRef(selectedRowId);
  React.useEffect(() => {
    const previous = previousSelectedRowId.current;
    previousSelectedRowId.current = selectedRowId;
    if (!api || api.isDestroyed() || previous === selectedRowId) return;
    api.redrawRows();
  }, [api, selectedRowId]);
  React.useEffect(() => {
    if (!api || api.isDestroyed()) return;
    const frame = requestAnimationFrame(() => {
      if (api.isDestroyed()) return;
      // Reset the baseline before redrawing: the new cards' DOM measurement
      // must be the last height owner. Offscreen rows retain this estimate until
      // their cards mount; normal desktop auto-height resumes from the same base.
      api.forEachNode((node) => node.setRowHeight(mobile ? 240 : GRID_RHYTHM[density].row));
      api.onRowHeightChanged();
      api.redrawRows();
    });
    return () => cancelAnimationFrame(frame);
  }, [api, mobile, density]);

  const fallbackFlexId = normalized.some(column => column.flex)
    ? undefined
    : normalized.find(column => (column.accessorKey || column.accessorFn) && column.dataType !== "number" && defaultColumnVisibility?.[column.id] !== false && !["actions", "action", "select"].includes(column.id))?.id;

  const definitions = React.useMemo<ColDef<TData>[]>(
    () =>
      normalized.map((column) => {
        const readable = Boolean(column.accessorKey || column.accessorFn);
        const getValue = (record: TData, index: number) =>
          column.accessorFn
            ? column.accessorFn(record, index)
            : column.accessorKey
                ?.split(".")
                .reduce<unknown>(
                  (value, key) =>
                    value && typeof value === "object"
                      ? (value as Record<string, unknown>)[key]
                      : undefined,
                  record,
                );
        const sampleIndex = data.findIndex((record, index) => getValue(record, index) != null);
        const sample = sampleIndex >= 0 ? getValue(data[sampleIndex]!, sampleIndex) : undefined;
        const dataType = column.dataType ?? (typeof sample === "number" ? "number" : typeof sample === "boolean" ? "boolean" : "text");
        const align = column.align ?? (dataType === "number" ? "right" : "left");
        const flex = column.flex ?? (column.id === fallbackFlexId ? 1 : undefined);
        const filterAllowed = !server && readable && ((enableColumnFilters && column.enableColumnFilter !== false) || (enableSearch && searchField === column.id));
        const definition: ColDef<TData> = {
          colId: column.id,
          headerName:
            typeof column.header === "string"
              ? column.header
              : (column.meta?.label ?? column.id),
          cellDataType: dataType === "dateString" ? false : dataType,
          valueGetter: (params) =>
            params.data
              ? getValue(params.data, params.node?.rowIndex ?? 0)
              : undefined,
          sortable: canSort && readable && column.enableSorting !== false,
          comparator: server ? () => 0 : dataType === "dateString" ? gridDateCompare : undefined,
          filter: filterAllowed ? dataType === "number" ? "agNumberColumnFilter" : dataType === "dateString" ? "agDateColumnFilter" : "agTextColumnFilter" : false,
          filterParams: column.filterValues?.length ? {
            filterOptions: ["empty", ...column.filterValues.map((item, index) => ({ displayKey: `state-${index}`, displayName: item.label, numberOfInputs: 0, predicate: (_values: unknown[], value: unknown) => String(value ?? "") === item.value }))],
            maxNumConditions: 1,
          } : dataType === "dateString" ? { comparator: gridDateFilterCompare, isValidDate: (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value)) } : undefined,
          floatingFilter: filterAllowed && enableColumnFilters && filterRowOpen && !mobile,
          suppressHeaderFilterButton: !enableColumnFilters,
          resizable: enableColumnTools && column.enableResizing !== false,
          suppressMovable: !enableColumnTools,
          initialPinned: column.defaultPinned !== undefined
            ? column.defaultPinned ?? false
            : ["actions", "action"].includes(column.id) ? "right" : undefined,
          suppressSizeToFit: ["actions", "action", "select"].includes(column.id),
          initialWidth: column.actions ? GRID_RHYTHM.actionColumn[column.actions] : column.size ?? (column.id === "actions" ? 240 : 180),
          initialFlex: flex,
          minWidth: column.actions ? GRID_RHYTHM.actionColumn[column.actions] : column.minSize ?? (flex ? Math.min(column.size ?? 140, 180) : 60),
          maxWidth: column.maxSize ?? (flex ? SSOO_GRID_MAX_COLUMN_WIDTH : 800),
          initialHide:
            mobile || protectedColumnIds.includes(column.id)
              ? false
              : defaultColumnVisibility?.[column.id] === false,
          lockVisible: protectedColumnIds.includes(column.id),
          wrapText: column.wrapText ?? Boolean(column.cell),
          autoHeight: !mobile && (column.wrapText ?? Boolean(column.cell)),
          tooltipValueGetter: params => params.value == null ? "" : String(params.value),
          cellStyle: {
            overflowWrap: "anywhere",
            lineHeight: "1.5",
            display: "grid",
            gridTemplateColumns: "minmax(0, 1fr)",
            alignItems: "center",
            textAlign: align,
          },
          cellRenderer: column.cell ? GridDesktopCell<TData, TValue> : undefined,
          suppressKeyboardEvent: mobile ? preserveGridMobileKeys : column.cell
            ? preserveGridActionKeys
            : undefined,
          cellRendererParams: {
            render: column.cell,
            suppressMouseEventHandling: (params: { event?: Event }) =>
              isInteractive(params.event),
          },
          headerClass: cn(headerCellClassName, align === "right" && "[&_.ag-header-cell-label]:justify-end", align === "center" && "[&_.ag-header-cell-label]:justify-center"),
        };
        if (typeof column.header === "function") {
          const renderHeader = column.header;
          definition.headerComponent = (params: IHeaderParams) =>
            renderHeader({
              column: {
                id: column.id,
                getIsSorted: () => params.column.getSort() || false,
                getCanSort: () => Boolean(definition.sortable),
                toggleSorting: (desc) =>
                  params.setSort(desc ? "desc" : "asc", false),
              },
            });
        }
        return definition;
      }),
    [
      normalized,
      data,
      canSort,
      server,
      enableColumnFilters,
      filterRowOpen,
      enableSearch,
      searchField,
      enableColumnTools,
      defaultColumnVisibility,
      mobile,
      protectedColumnIds,
      headerCellClassName,
      fallbackFlexId,
      density,
    ],
  );
  const mobileContext: SsooGridMobileContext<TData, TValue> = {
    columns: normalized,
    mobileSummaryColumns: mobileSummaryColumns ?? [],
    onRowClick,
    mobileRowAction,
    enableRowSelection: canSelect,
    selectedRowId,
    expandedRowIds: expanded,
    onExpansionChange: (id, open) =>
      setExpanded((old) => {
        const next = new Set(old);
        if (open) next.add(id);
        else next.delete(id);
        return next;
      }),
  };
  const bodyHeight = useGridBodyHeight(api, containerRef, mode, mobile, density, enableColumnFilters && filterRowOpen && !server, data,
    secondExpanded ? primaryMinimum + GRID_RHYTHM.detailBodyMin : 0,
    secondExpanded ? setPrimaryMinimum : undefined);
  if (error || identityError)
    return (
      <SsooErrorPanel
        className={className}
        error={error ?? identityError}
        title="데이터를 불러오지 못했습니다"
        onRetry={onRetry}
      />
    );
  const secondEnabled = Boolean(secondGrid?.enabled);
  const pageIndex = server ? (pagination?.page ?? 1) : counts.page;
  const pageSize = server ? (pagination?.pageSize ?? 10) : counts.pageSize;
  const total = server ? (pagination?.total ?? data.length) : counts.total;
  const showPager = Boolean(pagination || enableClientPagination);
  const toggleSecond = () => {
    if (secondGrid?.isOpen === undefined) setInternalSecondOpen(!secondOpen);
    secondGrid?.onOpenChange?.(!secondOpen);
  };
  return (
    <SsooGridMobileContextBridge.Provider value={mobileContext}>
    <div
      ref={containerRef}
      className={cn(
        "flex min-h-0 w-full flex-col rounded-lg border border-ssoo-content-border bg-card",
        mode === "fill" ? "h-full" : "shrink-0",
        className,
      )}
      data-ssoo-data-grid
      data-grid-id={gridId}
      data-grid-mode={server ? "server" : "client"}
      data-grid-engine="ag-grid-community"
      data-grid-density={density}
      data-grid-view={mobile ? "cards" : "table"}
      // Virtualized row replacement must not anchor the containing document to a
      // row that is about to disappear or change height.
      style={{ '--ssoo-grid-cell-py': `${GRID_RHYTHM[density].padding}px`, overflowAnchor: 'none' } as React.CSSProperties}
      data-grid-height-mode={mode}
    >
      {enableSearch && searchField && !server ? (
        <div className="mb-2 max-w-sm">
          <SsooSearchInput
            id={`grid-${searchId}-filter`}
            name={`grid-${searchId}-query`}
            ariaLabel={searchPlaceholder}
            intent="data-filter"
            value={query}
            placeholder={searchPlaceholder}
            onChange={(event) => {
              const value = event.target.value;
              setQuery(value);
              if (api && !api.isDestroyed())
                void api
                  .setColumnFilterModel(
                    searchField,
                    value
                      ? { filterType: "text", type: "contains", filter: value }
                      : null,
                  )
                  .then(() => api.onFilterChanged());
            }}
          />
        </div>
      ) : null}
      <SsooGridTools
        api={api}
        onPinningIntent={pinning.cancel}
        columnStateForPreferences={pinning.preferenceState}
        gridId={gridId}
        preferenceScope={preferenceScope}
        columnsEnabled={enableColumnTools || enableColumnVisibility}
        filtersEnabled={enableColumnFilters && !server}
        filterRowOpen={filterRowOpen}
        onFilterRowOpenChange={setFilterRowOpen}
        server={server}
        exportOptions={exportOptions}
        defaultVisibility={mobile ? {} : defaultColumnVisibility}
        viewMode={mobile ? "mobile" : "desktop"}
        protectedColumnIds={protectedColumnIds}
        density={density}
        onDensityChange={setDensity}
        total={total}
        dataScopeLabel={dataScopeLabel ?? (server ? `현재 페이지 ${data.length}건 / 전체 ${total}건` : undefined)}
      />
      <div
        ref={bodyRef}
        className={cn("relative flex min-h-0 flex-1", secondExpanded ? "flex-col overflow-x-hidden overflow-y-auto" : "overflow-hidden")}
        data-ssoo-grid-body
        style={
          mode !== "fill"
            ? { flexBasis: bodyHeight, height: bodyHeight, flexGrow: 0, flexShrink: 0 }
            : undefined
        }
      >
        <div
          className={cn(
            "min-h-0 min-w-0 w-full flex-1",
            mobile && "[&_.ag-header]:hidden",
            tableClassName,
            headerClassName,
          )}
          style={secondExpanded ? { minHeight: primaryMinimum } : { height: "100%" }}
          data-ssoo-grid-primary
          data-ssoo-mobile-records={mobile ? "" : undefined}
        >
          <AgGridReact<TData>
            modules={gridModules}
            theme={gridTheme}
            popupParent={
              typeof document === "undefined" ? undefined
                : containerRef.current?.closest<HTMLElement>('[role="dialog"]') ?? document.body
            }
            postProcessPopup={({ ePopup, eventSource }) => {
              ePopup.dataset.ssooGridPopup = searchId;
              const trigger = mobile
                ? containerRef.current?.querySelector<HTMLElement>('[data-ssoo-grid-filter-trigger]')
                : eventSource;
              if (trigger) popupTriggers.current.set(ePopup, trigger);
            }}
            localeText={AG_GRID_LOCALE_KR}
            rowData={data}
            columnDefs={definitions}
            getRowId={getRowId ? stableRowId : undefined}
            loading={loading}
            enableCellTextSelection
            context={mobileContext}
            defaultColDef={defaultColumnDefinition}
            pagination={enableClientPagination}
            paginationPageSize={pagination?.pageSize ?? 10}
            paginationPageSizeSelector={false}
            suppressPaginationPanel
            rowSelection={
              canSelect
                ? {
                    mode: "multiRow",
                    selectAll: "currentPage",
                    enableClickSelection: false,
                    checkboxes: !mobile,
                    headerCheckbox: !mobile,
                  }
                : undefined
            }
            selectionColumnDef={selectionColumnDefinition}
            rowHeight={mobile ? 240 : GRID_RHYTHM[density].row}
            headerHeight={mobile ? 0 : GRID_RHYTHM.header}
            floatingFiltersHeight={GRID_RHYTHM.filter}
            suppressHeaderFocus={mobile}
            suppressHorizontalScroll={mobile}
            isFullWidthRow={isFullWidthRow}
            fullWidthCellRenderer={SsooGridMobileRecord<TData, TValue>}
            fullWidthCellRendererParams={fullWidthRendererParams}
            noRowsOverlayComponent={() => (
              <div className="p-4 text-center text-body-sm">
                {emptyState ?? "조회된 데이터가 없습니다"}
              </div>
            )}
            processUnpinnedColumns={pinning.process}
            onColumnPinned={pinning.pinned}
            onGridReady={(event) => {
              pinning.bind(event.api);
              setApi(event.api);
              refreshCounts(event.api);
            }}
            onGridPreDestroyed={() => setApi(null)}
            onModelUpdated={(event) => refreshCounts(event.api)}
            onSelectionChanged={(event) => {
              refreshCounts(event.api);
              notifySelection(event.api);
            }}
            onRowDataUpdated={(event) => {
              refreshCounts(event.api);
              notifySelection(event.api);
            }}
            onPaginationChanged={(event) => {
              if (event.newPage) event.api.deselectAll();
              refreshCounts(event.api);
            }}
            onFilterChanged={(event) => {
              event.api.deselectAll();
              event.api.paginationGoToFirstPage();
              refreshCounts(event.api);
            }}
            onSortChanged={(event) => {
              if (onSortingChange) {
                const next = event.api
                    .getColumnState()
                    .filter((column) => column.sort)
                    .sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0))
                    .map((column) => ({
                      id: column.colId,
                      desc: column.sort === "desc",
                    }));
                if (JSON.stringify(next) !== JSON.stringify(sorting)) onSortingChange(next);
              }
            }}
            onRowClicked={(event) => {
              if (!mobile && event.data && !isInteractive(event.event))
                onRowClick?.(event.data);
            }}
            onCellKeyDown={(event) => {
              const key = event.event as KeyboardEvent | undefined;
              if (
                key?.key === "Enter" &&
                (!mobile || (key.target instanceof HTMLElement && key.target.getAttribute("role") === "row")) &&
                !key.defaultPrevented &&
                event.data &&
                !isInteractive(key)
              ) {
                key.preventDefault();
                onRowClick?.(event.data);
              }
            }}
            getRowStyle={(params) =>
              selectedRowId != null && params.node.id === String(selectedRowId)
                ? { backgroundColor: "var(--ssoo-content-border)" }
                : undefined
            }
          />
        </div>
        {secondEnabled ? (
          <SsooDataGridSecondPanel
            isOpen={secondOpen}
            height={secondGrid?.height ?? "66%"}
          >
            {secondGrid?.content}
          </SsooDataGridSecondPanel>
        ) : null}
      </div>
      {canSelect || showPager || secondEnabled ? (
        <div data-ssoo-grid-footer className="relative flex shrink-0 flex-wrap items-center gap-3 px-3 py-2">
          {secondEnabled ? (
            <div className={secondExpanded ? "mx-auto flex shrink-0 justify-center" : "absolute -top-3 left-1/2 z-20 -translate-x-1/2"}>
              <SsooDataGridSecondToggleButton
                isOpen={secondOpen}
                onToggle={toggleSecond}
              />
            </div>
          ) : null}
          {canSelect ? (
            <span className="basis-full whitespace-nowrap text-caption md:basis-auto">
              {counts.selected}개 선택됨
              {server ? ` / 현재 페이지 ${data.length}개` : ""}
            </span>
          ) : null}
          {showPager ? (
            <SsooDataGridPagination
              page={pageIndex}
              pageSize={pageSize}
              total={total}
              onPageChange={(next) => {
                if (server) pagination?.onPageChange(next);
                else api?.paginationGoToPage(next - 1);
              }}
              onPageSizeChange={
                server
                  ? pagination?.onPageSizeChange
                  : (size) => {
                      api?.setGridOption("paginationPageSize", size);
                      pagination?.onPageSizeChange?.(size);
                    }
              }
              disabled={loading || pagination?.disabled}
              className="min-w-0 flex-1 basis-full md:basis-0"
            />
          ) : null}
        </div>
      ) : null}
    </div>
    </SsooGridMobileContextBridge.Provider>
  );
}
