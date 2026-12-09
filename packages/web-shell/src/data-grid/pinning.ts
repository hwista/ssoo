"use client";

import * as React from "react";
import type { Column, ColumnPinnedEvent, ColumnState, GridApi, ProcessUnpinnedColumnsParams } from "ag-grid-community";

type PendingPin = { column: Column; side: "left" | "right"; confirmed: boolean };

/** AG may temporarily unpin columns to retain its 50px centre viewport. Keep
 * that responsive adjustment separate from the user's column preferences. */
function createPinningRecovery<T>(root: () => HTMLElement | null, isMobile: () => boolean) {
  let api: GridApi<T> | null = null;
  let frame = 0;
  const pending = new Map<string, PendingPin>();
  const attempts = new Map<Column, string>();
  const bind = (next: GridApi<T>) => {
    if (api !== next) { pending.clear(); attempts.clear(); api = next; }
  };
  const cancel = (ids?: readonly string[]) => {
    if (ids) for (const id of ids) {
      const column = api?.getColumn(id);
      if (column) attempts.delete(column);
      pending.delete(id);
    }
    else { pending.clear(); attempts.clear(); }
  };
  const current = (id: string, item: PendingPin) =>
    api && !api.isDestroyed() && api.getColumn(id) === item.column && item.column.getPinned() === null;
  const preferenceState = (state: ColumnState[]): ColumnState[] => state.map(column => {
    const item = pending.get(column.colId);
    return item && current(column.colId, item) ? { ...column, pinned: item.side } : column;
  });
  const restore = () => {
    frame = 0;
    if (!api || api.isDestroyed() || isMobile()) return;
    const owner = root();
    const viewport = owner?.querySelector<HTMLElement>(".ag-grid-viewport");
    if (!viewport || viewport.closest('[data-ssoo-data-grid]') !== owner) return;
    // This is the same full viewport used by AG, less its decorative vertical
    // scrollbar. Strict spare space preserves AG's centre-width protection.
    const scrollbar = owner?.querySelector<HTMLElement>(".ag-body-vertical-scroll");
    const width = viewport.clientWidth - (scrollbar?.offsetWidth ?? 0);
    let pinnedWidth = [...api.getDisplayedLeftColumns(), ...api.getDisplayedRightColumns()]
      .reduce((sum, column) => sum + column.getActualWidth(), 0);
    const state: ColumnState[] = [];
    for (const [id, item] of pending) {
      if (!current(id, item)) { pending.delete(id); attempts.delete(item.column); continue; }
      if (!item.confirmed || !item.column.isVisible()) continue;
      const columnWidth = item.column.getActualWidth();
      const attempt = `${width}:${pinnedWidth}:${columnWidth}`;
      if (attempts.get(item.column) === attempt || pinnedWidth + columnWidth >= width - 50) continue;
      attempts.set(item.column, attempt);
      pinnedWidth += columnWidth;
      state.push({ colId: id, pinned: item.side });
    }
    // Do not include order, width, visibility, filters or sorting here.
    if (state.length) api.applyColumnState({ state });
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(restore); };
  const process = (params: ProcessUnpinnedColumnsParams<T>) => {
    bind(params.api);
    for (const column of params.columns) {
      const side = column.getPinned();
      if (side !== "left" && side !== "right") continue;
      pending.set(column.getColId(), { column, side, confirmed: false });
    }
    return params.columns;
  };
  const pinned = (event: ColumnPinnedEvent<T>) => {
    bind(event.api);
    for (const column of event.columns ?? (event.column ? [event.column] : [])) {
      const id = column.getColId();
      const item = pending.get(id);
      if (event.source === "viewportSizeFeature" && event.pinned === null) {
        if (item?.column === column) item.confirmed = true;
      } else {
        // Explicit API/drag pin changes supersede responsive recovery. A
        // no-change explicit unpin is cancelled at the GridTools entry point.
        if (event.pinned === null || column.getPinned() !== null) {
          pending.delete(id);
          attempts.delete(column);
        }
      }
    }
    schedule();
  };
  const dispose = (owner?: GridApi<T>) => {
    // A new gridReady may precede cleanup of the previous API effect.
    if (owner && api !== owner) return;
    cancelAnimationFrame(frame); frame = 0; pending.clear(); attempts.clear(); api = null;
  };
  return { bind, cancel, preferenceState, process, pinned, schedule, dispose };
}

export function useGridPinningRecovery<T>(
  api: GridApi<T> | null,
  container: React.RefObject<HTMLDivElement | null>,
  mobile: boolean,
  gridId: string | undefined,
  preferenceScope: string | undefined,
  schema: string,
) {
  const mobileRef = React.useRef(mobile);
  mobileRef.current = mobile;
  const recovery = React.useMemo(() => createPinningRecovery<T>(() => container.current, () => mobileRef.current),
    // A different owner/schema must never inherit a pending responsive pin.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [container, gridId, preferenceScope, schema]);
  React.useEffect(() => {
    if (!api || api.isDestroyed() || !container.current) return;
    recovery.bind(api);
    const observer = new ResizeObserver(recovery.schedule);
    observer.observe(container.current);
    const events = ["gridSizeChanged", "columnResized", "columnVisible", "displayedColumnsChanged"] as const;
    for (const event of events) api.addEventListener(event, recovery.schedule);
    recovery.schedule();
    return () => {
      observer.disconnect();
      if (!api.isDestroyed()) for (const event of events) api.removeEventListener(event, recovery.schedule);
      recovery.dispose(api);
    };
  }, [api, container, recovery]);
  React.useEffect(() => () => recovery.dispose(), [recovery]);
  React.useEffect(() => { recovery.schedule(); }, [mobile, recovery]);
  return recovery;
}
