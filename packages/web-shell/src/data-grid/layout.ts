"use client";

import * as React from "react";
import type { GridApi } from "ag-grid-community";
import { GRID_RHYTHM } from "./rhythm";

/** Measure AG's row model, not a second fixed-height approximation of business rows. */
export function useGridBodyHeight<T>(
  api: GridApi<T> | null,
  container: React.RefObject<HTMLDivElement | null>,
  mode: "content" | "bounded" | "fill",
  mobile: boolean,
  density: "compact" | "comfortable",
  filters: boolean,
  revision: unknown,
  minimumBodyHeight = 0,
) {
  const [height, setHeight] = React.useState(200);
  React.useEffect(() => {
    if (!api || api.isDestroyed() || !container.current) return;
    const element = container.current;
    const viewport = element.querySelector<HTMLElement>(".ag-grid-viewport");
    // The page lane (or dialog scroll area) owns the available height. Browser
    // height alone ignores headers, filters, modal padding and nested layouts.
    let boundary = element.parentElement;
    while (boundary && !/(auto|scroll|hidden|clip)/.test(getComputedStyle(boundary).overflowY))
      boundary = boundary.parentElement;
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (api.isDestroyed() || !element.clientWidth) return;
      // Contain wheel/touch chaining only when this grid can actually scroll.
      // A short table must still allow its containing document to scroll.
      if (viewport) {
        const boundary = viewport.scrollHeight > viewport.clientHeight + 1 ? "contain" : "auto";
        if (viewport.style.overscrollBehaviorY !== boundary) viewport.style.overscrollBehaviorY = boundary;
      }
      if (mode === "fill") return;
      const header = mobile ? 0 : GRID_RHYTHM.header + (filters ? GRID_RHYTHM.filter : 0);
      const pager = api.getGridOption("pagination") === true;
      const start = pager ? api.paginationGetCurrentPage() * api.paginationGetPageSize() : 0;
      const end = Math.min(api.getDisplayedRowCount(), pager ? start + api.paginationGetPageSize() : Infinity);
      let rows = 0;
      for (let index = start; index < end && rows < 1600; index++)
        rows += api.getDisplayedRowAtIndex(index)?.rowHeight ?? (mobile ? 240 : GRID_RHYTHM[density].row);
      if (start === end) rows = 96;
      const width = element.clientWidth;
      const columnsWidth = api.getAllDisplayedColumns().reduce((sum, column) => sum + column.getActualWidth(), 0);
      const scrollbar = !mobile && columnsWidth > width + 2 ? 16 : 0;
      const body = element.querySelector<HTMLElement>('[data-ssoo-grid-body]');
      const chrome = element.getBoundingClientRect().height - (body?.getBoundingClientRect().height ?? 0);
      const boundaryStyle = boundary ? getComputedStyle(boundary) : null;
      const availableHeight = boundary?.clientHeight ?? window.innerHeight;
      let top = element.getBoundingClientRect().top
        - (boundary ? boundary.getBoundingClientRect().top + boundary.clientTop : 0);
      // Normalize to the unscrolled position; scrolling must not resize the grid.
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        top += parent.scrollTop;
        if (parent === boundary) break;
      }
      const bottomPadding = parseFloat(boundaryStyle?.paddingBottom ?? '0') || 0;
      const remaining = availableHeight - top - chrome - bottomPadding;
      // Keep one complete mobile record and an opened detail readable. When a
      // preceding section consumes the lane, its scroll owner reveals the grid.
      const firstCard = mobile && start < end
        ? (api.getDisplayedRowAtIndex(start)?.rowHeight ?? 240) + 2
        : 0;
      const minimum = Math.max(header + GRID_RHYTHM[density].row, firstCard, minimumBodyHeight);
      const available = remaining >= minimum ? remaining : availableHeight - chrome - bottomPadding;
      const limit = Math.max(minimum, Math.min(mode === "content" ? 800 : Infinity, available));
      const next = Math.min(limit, Math.max(minimumBodyHeight, Math.ceil(header + rows + scrollbar + 3)));
      setHeight(previous => Math.abs(previous - next) > 1 ? next : previous);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    const events = ["modelUpdated", "firstDataRendered", "gridSizeChanged", "columnResized", "columnVisible", "paginationChanged"] as const;
    events.forEach(event => api.addEventListener(event, schedule));
    const observer = new ResizeObserver(schedule);
    observer.observe(element);
    if (boundary) observer.observe(boundary);
    if (viewport) observer.observe(viewport);
    // Auto-height cell measurements can complete after the initial row-model event.
    const mutationObserver = new MutationObserver(schedule);
    mutationObserver.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      if (viewport) viewport.style.overscrollBehaviorY = "";
      mutationObserver.disconnect();
      window.removeEventListener("resize", schedule);
      if (!api.isDestroyed()) events.forEach(event => api.removeEventListener(event, schedule));
    };
  }, [api, container, mode, mobile, density, filters, revision, minimumBodyHeight]);
  return height;
}
