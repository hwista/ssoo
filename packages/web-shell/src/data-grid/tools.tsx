"use client";

import * as React from "react";
import type { ColumnState, GridApi } from "ag-grid-community";
import {
  Button,
  Checkbox,
  Dialog,
  DialogDescription,
  DialogTitle,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@ssoo/web-ui";
import { SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter } from "../workspace-dialog";
import {
  SSOO_GRID_MAX_COLUMN_WIDTH,
  gridColumnLabel,
  safeGridCsvValue,
  gridPreferenceKey,
  sanitizeGridView,
  type SsooGridExportOptions,
  type SsooGridView,
  type SsooGridViewColumn,
} from "./model";

interface GridToolsProps<T> {
  api: GridApi<T> | null;
  gridId?: string;
  preferenceScope?: string;
  columnsEnabled: boolean;
  filtersEnabled: boolean;
  filterRowOpen: boolean;
  onFilterRowOpenChange: (open: boolean) => void;
  server: boolean;
  exportOptions?: SsooGridExportOptions;
  defaultVisibility?: Record<string, boolean>;
  viewMode: "mobile" | "desktop";
  protectedColumnIds: string[];
  density: "compact" | "comfortable";
  onDensityChange: (value: "compact" | "comfortable") => void;
  total: number;
  dataScopeLabel?: string;
  onLayoutChanged?: () => void;
  onPinningIntent?: (ids?: readonly string[]) => void;
  columnStateForPreferences?: (state: ColumnState[]) => ColumnState[];
}

const refreshEvents = [
  "columnVisible",
  "columnMoved",
  "columnPinned",
  "columnResized",
  "newColumnsLoaded",
  "filterChanged",
  "sortChanged",
  "selectionChanged",
  "paginationChanged",
] as const;

export function SsooGridTools<T>({
  api,
  gridId,
  preferenceScope,
  columnsEnabled,
  filtersEnabled,
  filterRowOpen,
  onFilterRowOpenChange,
  server,
  exportOptions,
  defaultVisibility,
  viewMode,
  protectedColumnIds,
  density,
  onDensityChange,
  total,
  dataScopeLabel,
  onLayoutChanged,
  onPinningIntent,
  columnStateForPreferences,
}: GridToolsProps<T>) {
  const [open, setOpen] = React.useState(false);
  const [displayOpen, setDisplayOpen] = React.useState(false);
  const displayId = React.useId();
  const [message, setMessage] = React.useState("");
  const [viewName, setViewName] = React.useState("기본 보기");
  const [activeView, setActiveView] = React.useState<string | null>(null);
  const [views, setViews] = React.useState<Record<string, SsooGridView>>({});
  const defaultDensity = React.useRef(density);
  const [, refresh] = React.useReducer((value: number) => value + 1, 0);
  const layoutCallback = React.useRef(onLayoutChanged);
  layoutCallback.current = onLayoutChanged;
  const defaults = React.useRef<{
    api: GridApi<T>;
    schema: string;
    columns: SsooGridViewColumn[];
  } | null>(null);
  const key = gridPreferenceKey(
    gridId ? `${gridId}:${viewMode}` : undefined,
    preferenceScope,
  );
  const allColumns = api && !api.isDestroyed() ? (api.getColumns() ?? []) : [];
  const schema = allColumns
    .map((column) => column.getColId())
    .sort()
    .join("|");
  const protectedSchema = [...protectedColumnIds].sort().join("|");

  React.useEffect(() => {
    if (!api || api.isDestroyed()) return;
    const update = () => {
      refresh();
      layoutCallback.current?.();
    };
    for (const event of refreshEvents) api.addEventListener(event, update);
    return () => {
      if (!api.isDestroyed())
        for (const event of refreshEvents)
          api.removeEventListener(event, update);
    };
  }, [api]);

  const defaultColumns = () =>
    (defaults.current?.columns ?? []).map((column) => ({
      ...column,
      hide: protectedColumnIds.includes(column.colId)
        ? false
        : defaultVisibility?.[column.colId] === undefined
          ? viewMode === "mobile"
            ? false
            : column.hide
          : !defaultVisibility[column.colId],
    }));
  const apply = (view: SsooGridView) => {
    if (!api || api.isDestroyed()) return;
    const baseline = new Map(
      defaultColumns().map((column) => [column.colId, column]),
    );
    onPinningIntent?.();
    api.applyColumnState({
      state: view.columns.map((column) => ({
        ...baseline.get(column.colId),
        ...column,
        // Earlier saved views own explicit widths; don't silently turn them into flex layouts.
        ...(column.width !== undefined && column.flex === undefined ? { flex: null } : {}),
      })),
      applyOrder: true,
    });
    onDensityChange(view.density ?? defaultDensity.current);
  };
  const applyDefault = () => {
    if (!api || api.isDestroyed()) return;
    // Applying a presentation-only state intentionally leaves sorting/filtering untouched.
    api.applyColumnState({ state: defaultColumns(), applyOrder: true });
    onDensityChange(defaultDensity.current);
  };

  React.useEffect(() => {
    if (!api || api.isDestroyed() || !schema) return;
    const ids = api.getColumns()?.map((column) => column.getColId()) ?? [];
    if (defaults.current?.api !== api || defaults.current.schema !== schema) {
      const old = defaults.current?.api === api ? defaults.current.columns : [];
      const current =
        sanitizeGridView(
          { columns: columnStateForPreferences?.(api.getColumnState()) ?? api.getColumnState() },
          ids,
          protectedColumnIds,
        )?.columns ?? [];
      defaults.current = {
        api,
        schema,
        columns: current.map(
          (column) => old.find((item) => item.colId === column.colId) ?? column,
        ),
      };
    }
    setViews({});
    setMessage("");
    setViewName("기본 보기");
    setActiveView(null);
    applyDefault();
    if (!key) return;
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return;
      const saved: unknown = JSON.parse(raw);
      if (!saved || typeof saved !== "object" || Array.isArray(saved))
        throw new Error("Invalid preferences");
      const value = saved as { active?: unknown; views?: unknown };
      const entries =
        value.views &&
        typeof value.views === "object" &&
        !Array.isArray(value.views)
          ? Object.entries(value.views)
          : [];
      const parsed = Object.fromEntries(
        entries.slice(0, 5).flatMap(([name, preference]) => {
          const view = sanitizeGridView(preference, ids, protectedColumnIds);
          return view && name.trim() && name.length <= 40
            ? [[name, view] as const]
            : [];
        }),
      );
      setViews(parsed);
      if (
        typeof value.active === "string" &&
        Object.hasOwn(parsed, value.active)
      ) {
        apply(parsed[value.active]);
        setViewName(value.active);
        setActiveView(value.active);
      }
    } catch {
      setMessage("저장한 보기를 불러오지 못했습니다. 기본 보기를 사용합니다.");
    }
    // Sorting the schema prevents a column move from reloading preferences and undoing the move.
    // Inline visibility/ID arrays must not reset a layout during ordinary row refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, key, schema, protectedSchema]);

  const reset = () => {
    onPinningIntent?.();
    applyDefault();
    setViewName("기본 보기");
    setActiveView(null);
    try {
      if (key) localStorage.setItem(key, JSON.stringify({ views }));
      setMessage("열 설정을 초기화했습니다.");
    } catch {
      setMessage(
        "열 설정은 초기화했지만 저장 상태를 지우지 못했습니다. 다시 초기화하세요.",
      );
    }
  };
  const save = () => {
    if (!api || api.isDestroyed() || !key) return;
    const name = viewName.trim();
    if (!name) {
      setMessage("보기 이름을 입력하세요.");
      return;
    }
    if (!Object.hasOwn(views, name) && Object.keys(views).length >= 5) {
      setMessage(
        "보기는 5개까지 저장할 수 있습니다. 기존 보기를 선택하거나 삭제하세요.",
      );
      return;
    }
    const view = sanitizeGridView(
      { columns: columnStateForPreferences?.(api.getColumnState()) ?? api.getColumnState(), density },
      api.getColumns()?.map((column) => column.getColId()) ?? [],
      protectedColumnIds,
    );
    if (!view) return;
    const next = { ...views, [name]: view };
    try {
      localStorage.setItem(key, JSON.stringify({ active: name, views: next }));
      setViews(next);
      setViewName(name);
      setActiveView(name);
      setMessage("보기를 저장했습니다.");
    } catch {
      setMessage(
        "보기를 저장하지 못했습니다. 브라우저 저장 공간을 확인한 뒤 다시 저장하세요.",
      );
    }
  };
  const activate = (name: string) => {
    apply(views[name]);
    setViewName(name);
    setActiveView(name);
    try {
      if (key)
        localStorage.setItem(key, JSON.stringify({ active: name, views }));
      setMessage(`${name} 적용됨`);
    } catch {
      setMessage(
        "보기를 적용했지만 선택을 저장하지 못했습니다. 다시 적용하세요.",
      );
    }
  };
  const remove = () => {
    if (!key) return;
    const next = { ...views };
    delete next[viewName];
    try {
      localStorage.setItem(key, JSON.stringify({ views: next }));
      setViews(next);
      onPinningIntent?.();
      applyDefault();
      setViewName("기본 보기");
      setActiveView(null);
      setMessage("저장한 보기를 삭제했습니다.");
    } catch {
      setMessage("보기를 삭제하지 못했습니다. 다시 시도하세요.");
    }
  };
  const exportRows = (scope: "page" | "selected" | "filtered") => {
    if (
      !api ||
      api.isDestroyed() ||
      !exportOptions ||
      (server && scope === "filtered")
    )
      return;
    const allowed = exportOptions.columns.filter((column) => {
      const definition = api.getColumn(column.id)?.getColDef();
      return definition && (definition.field || definition.valueGetter);
    });
    if (!allowed.length) {
      setMessage("내보낼 수 있는 항목이 없습니다.");
      return;
    }
    const paginated = api.getGridOption("pagination") === true;
    const start = paginated
      ? api.paginationGetCurrentPage() * api.paginationGetPageSize()
      : 0;
    const end = paginated ? start + api.paginationGetPageSize() : Infinity;
    api.exportDataAsCsv({
      fileName: `${exportOptions.fileName}-${scope}.csv`,
      columnKeys: allowed.map((column) => column.id),
      exportedRows: "filteredAndSorted",
      onlySelected: scope === "selected",
      skipColumnGroupHeaders: true,
      skipPinnedTop: true,
      skipPinnedBottom: true,
      shouldRowBeSkipped: ({ node }) =>
        scope === "page" &&
        ((node.rowIndex ?? -1) < start || (node.rowIndex ?? -1) >= end),
      processCellCallback: (params) => safeGridCsvValue(params.value),
      processHeaderCallback: (params) =>
        safeGridCsvValue(
          allowed.find((column) => column.id === params.column.getColId())
            ?.label ?? "",
        ),
    });
    setMessage(
      `${scope === "selected" ? "선택 행" : scope === "page" ? "현재 페이지" : "조회 결과"}를 내보냈습니다.`,
    );
  };

  if (!api || api.isDestroyed()) return null;
  const ordered = api
    .getColumnState()
    .map((state) => api.getColumn(state.colId))
    .filter((column) => column != null);
  const columns = ordered.filter(
    (column) =>
      column.getColId() !== "select" &&
      column.getColId() !== "ag-Grid-SelectionColumn",
  );
  const filterable =
    !server && filtersEnabled
      ? columns.filter((column) => column.isFilterAllowed())
      : [];
  const sortable = columns.filter((column) => column.isSortable());
  const sorted = api
    .getColumnState()
    .filter((column) => column.sort)
    .sort((a, b) => (a.sortIndex ?? 0) - (b.sortIndex ?? 0))[0];
  const activeFilters = Object.keys(api.getFilterModel()).length;
  const selectedCount = api.getSelectedNodes().length;
  const sortValue = sorted
    ? JSON.stringify({ colId: sorted.colId, sort: sorted.sort })
    : "none";
  const changeSort = (value: string) => {
    const state: ColumnState[] =
      value === "none" ? [] : [JSON.parse(value) as ColumnState];
    api.applyColumnState({
      state,
      defaultState: { sort: null, sortIndex: null },
    });
  };
  const fitColumns = (kind: "content" | "viewport") => {
    const state = api.getColumnState();
    // Content fitting retains measured pixel widths; viewport fitting restores responsive flex.
    const baseline = defaultColumns().filter(column => api.getColumn(column.colId)?.isVisible() && !api.getColumn(column.colId)?.getPinned());
    if (kind === "viewport" && baseline.some(column => column.flex)) {
      // Keep numeric/status widths purposeful; only flexible text absorbs remaining space.
      api.applyColumnState({ state: baseline.map(column => ({ colId: column.colId, width: column.width, flex: column.flex ?? null })) });
    } else {
      api.applyColumnState({ state: state.map(column => ({ colId: column.colId, flex: null })) });
      if (kind === "content") api.autoSizeAllColumns();
      else api.sizeColumnsToFit();
    }
    setMessage(kind === "content" ? "표시된 내용에 맞췄습니다." : "화면 너비에 맞췄습니다.");
  };
  const move = (id: string, offset: number) => {
    const order = api.getColumnState().map((column) => column.colId);
    const target = order.indexOf(id) + offset;
    if (
      target >= 0 &&
      target < order.length &&
      order[target] !== "select" &&
      order[target] !== "ag-Grid-SelectionColumn"
    )
      api.moveColumns([id], target);
  };
  if (
    !columnsEnabled &&
    !filterable.length &&
    !exportOptions &&
    !(viewMode === "mobile" && sortable.length)
  )
    return null;

  return (
    <div className="shrink-0 space-y-2 px-3 py-2" data-ssoo-grid-tools>
      <div className={viewMode === "mobile" ? "grid grid-cols-2 items-center gap-2 [&>button]:min-w-0 [&>button]:w-full" : "flex flex-wrap items-center gap-2"}>
        <span className="mr-auto break-keep text-caption text-muted-foreground">{dataScopeLabel ?? `조회 ${total.toLocaleString()}건`}</span>
        {columnsEnabled || (viewMode === "mobile" && (sortable.length > 0 || filterable.length > 0)) ? <Button type="button" variant="ghost" size="gridTool" aria-expanded={displayOpen} aria-controls={displayId} onClick={() => setDisplayOpen(value => !value)}>목록 설정</Button> : null}
        <div id={displayId} hidden={!displayOpen} className={displayOpen ? 'col-span-2 flex min-w-0 flex-wrap items-center gap-2' : 'hidden'}>
        {columnsEnabled && key ? <Select value={activeView === null ? "default" : `view:${activeView}`} onValueChange={value => { if (value === "default") reset(); else activate(value.slice(5)); }}>
          <SelectTrigger size="gridTool" className={viewMode === "mobile" ? "w-full min-w-0" : "w-32"} aria-label="목록 보기"><SelectValue /></SelectTrigger>
          <SelectContent><SelectItem value="default">기본 보기</SelectItem>{Object.keys(views).map(name => <SelectItem key={name} value={`view:${name}`}>{name === "기본 보기" ? "기본 보기 (저장됨)" : name}</SelectItem>)}</SelectContent>
        </Select> : null}
        {columnsEnabled && viewMode === "desktop" ? <>
          <Select value={density} onValueChange={value => onDensityChange(value as "compact" | "comfortable")}>
            <SelectTrigger size="gridTool" className="w-24" aria-label="행 간격"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="compact">촘촘하게</SelectItem><SelectItem value="comfortable">여유 있게</SelectItem></SelectContent>
          </Select>
          <Button type="button" variant="outline" size="gridTool" onClick={() => fitColumns("content")}>내용 맞춤</Button>
          <Button type="button" variant="outline" size="gridTool" onClick={() => fitColumns("viewport")}>화면 맞춤</Button>
        </> : null}
        {columnsEnabled ? <Button type="button" variant="outline" size="gridTool" onClick={() => setOpen(true)}>열 설정</Button> : null}
        {viewMode === "mobile" && sortable.length ? (
          <Select value={sortValue} onValueChange={changeSort}>
            <SelectTrigger size="gridTool" className="w-full min-w-0" aria-label="목록 정렬">
              <SelectValue placeholder="정렬" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">기본 순서</SelectItem>
              {sortable.flatMap((column) =>
                (["asc", "desc"] as const).map((sort) => (
                  <SelectItem
                    key={`${column.getColId()}-${sort}`}
                    value={JSON.stringify({ colId: column.getColId(), sort })}
                  >
                    {gridColumnLabel(column)}{" "}
                    {sort === "desc" ? "내림차순" : "오름차순"}
                  </SelectItem>
                )),
              )}
            </SelectContent>
          </Select>
        ) : null}
        {filterable.length && viewMode === "mobile" ? (
          <Select
            value=""
            onValueChange={(id) => {
              api.ensureColumnVisible(id);
              api.showColumnFilter(id);
            }}
          >
            <SelectTrigger size="gridTool" className="w-full min-w-0" aria-label="열 필터" data-ssoo-grid-filter-trigger>
              <SelectValue
                placeholder={`열 필터${activeFilters ? ` (${activeFilters})` : ""}`}
              />
            </SelectTrigger>
            <SelectContent>
              {filterable.map((column) => (
                <SelectItem key={column.getColId()} value={column.getColId()}>
                  {gridColumnLabel(column)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        </div>
        {viewMode === "mobile" && (sorted || activeFilters > 0) ? <span className="col-span-2 text-caption text-muted-foreground">{sorted ? `${gridColumnLabel(api.getColumn(sorted.colId)!)} ${sorted.sort === 'desc' ? '내림차순' : '오름차순'}` : '기본 순서'}{activeFilters > 0 ? ` · 열 필터 ${activeFilters}개 적용` : ''}</span> : null}
        {filterable.length && viewMode === "desktop" ? (
          <Button type="button" variant="outline" size="gridTool"
            aria-expanded={filterRowOpen}
            onClick={() => onFilterRowOpenChange(!filterRowOpen)}>
            열 필터 {filterRowOpen ? "접기" : "펼치기"}{activeFilters ? ` (${activeFilters})` : ""}
          </Button>
        ) : null}
        {!server && activeFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="gridTool"
            onClick={() => api.setFilterModel(null)}
          >
            필터 초기화
          </Button>
        ) : null}
        {sorted ? <Button type="button" variant="ghost" size="gridTool" onClick={() => changeSort("none")}>정렬 초기화</Button> : null}
        {exportOptions
          ? (exportOptions.scopes ?? ["page"])
              .filter((scope) => !server || scope !== "filtered")
              .map((scope) => (
                <Button
                  key={scope}
                  type="button"
                  variant="outline"
                  size="gridTool"
                  disabled={scope === "selected" && !selectedCount}
                  onClick={() => exportRows(scope)}
                >
                  {scope === "selected"
                    ? "선택 행"
                    : scope === "filtered"
                      ? "조회 결과"
                      : "현재 페이지"}{" "}
                  내보내기
                </Button>
              ))
          : null}
      </div>
      {message ? (
        <p role="status" className="text-caption text-muted-foreground">
          {message}
        </p>
      ) : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <SsooWorkspaceDialogContent size="workspace">
          <SsooWorkspaceDialogHeader>
            <DialogTitle>열 설정</DialogTitle>
            <DialogDescription>
              목록의 표시 항목과 배치를 조정합니다.
            </DialogDescription>
          </SsooWorkspaceDialogHeader>
          <SsooWorkspaceDialogBody>
          <div className="space-y-3">
            {columns.map((column, index) => {
              const id = column.getColId();
              const label = gridColumnLabel(column);
              const intendedPin = columnStateForPreferences?.([{ colId: id, pinned: column.getPinned() }])[0]?.pinned ?? column.getPinned();
              return (
                <div
                  key={id}
                  className="flex flex-wrap items-center gap-2 border-b pb-3"
                >
                  <label className="flex min-w-32 flex-1 items-center gap-2">
                    <Checkbox
                      checked={column.isVisible()}
                      disabled={protectedColumnIds.includes(id)}
                      onCheckedChange={(value) =>
                        api.setColumnsVisible([id], value === true)
                      }
                      aria-label={`${label} 표시`}
                    />
                    <span className="text-body-sm">{label}</span>
                  </label>
                  {viewMode === "desktop" ? <><Input
                    type="number"
                    min={column.getMinWidth()}
                    max={Math.min(column.getMaxWidth() ?? SSOO_GRID_MAX_COLUMN_WIDTH, SSOO_GRID_MAX_COLUMN_WIDTH)}
                    disabled={!column.isResizable()}
                    className="w-24"
                    aria-label={`${label} 너비`}
                    value={Math.round(column.getActualWidth())}
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      if (column.isResizable() && value >= column.getMinWidth() && value <= Math.min(column.getMaxWidth() ?? SSOO_GRID_MAX_COLUMN_WIDTH, SSOO_GRID_MAX_COLUMN_WIDTH))
                        api.setColumnWidths([{ key: id, newWidth: value }]);
                    }}
                  />
                  <Select
                    value={
                      intendedPin === "right"
                        ? "right"
                        : intendedPin
                          ? "left"
                          : "none"
                    }
                    onValueChange={(value) => {
                      onPinningIntent?.([id]);
                      api.applyColumnState({
                        state: [
                          {
                            colId: id,
                            pinned:
                              value === "none"
                                ? null
                                : (value as "left" | "right"),
                          },
                        ],
                      });
                      refresh();
                    }}
                  >
                    <SelectTrigger
                      className="w-28"
                      aria-label={`${label} 고정`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">고정 안 함</SelectItem>
                      <SelectItem value="left">왼쪽 고정</SelectItem>
                      <SelectItem value="right">오른쪽 고정</SelectItem>
                    </SelectContent>
                  </Select></> : null}
                  <Button
                    type="button"
                    variant="outline"
                    size="gridTool"
                    disabled={index === 0}
                    onClick={() => move(id, -1)}
                    aria-label={`${label} 앞으로`}
                  >
                    앞으로
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="gridTool"
                    disabled={index === columns.length - 1}
                    onClick={() => move(id, 1)}
                    aria-label={`${label} 뒤로`}
                  >
                    뒤로
                  </Button>
                </div>
              );
            })}
          </div>
          {key ? (
            <div className="space-y-2 border-t pt-3">
              <div className="flex flex-wrap gap-2">
                {Object.keys(views).map((name) => (
                  <Button
                    key={name}
                    type="button"
                    variant="secondary"
                    size="gridTool"
                    onClick={() => activate(name)}
                  >
                    {name} 적용
                  </Button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2">
                <Input
                  className="min-w-0 flex-1"
                  aria-label="보기 이름"
                  value={viewName}
                  maxLength={40}
                  onChange={(event) => setViewName(event.target.value)}
                />
                <Button type="button" onClick={save}>
                  보기 저장
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={remove}
                  disabled={!Object.hasOwn(views, viewName)}
                >
                  보기 삭제
                </Button>
              </div>
            </div>
          ) : null}
          </SsooWorkspaceDialogBody>
          <SsooWorkspaceDialogFooter feedback={message ? (
            <p role="status" className="text-caption">
              {message}
            </p>
          ) : null} leading={
            <Button type="button" variant="outline" onClick={reset}>
              열 초기화
            </Button>
          }>
            <Button type="button" onClick={() => setOpen(false)}>
              닫기
            </Button>
          </SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
    </div>
  );
}
