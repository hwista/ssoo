"use client";

import * as React from "react";
import type { GridApi } from "ag-grid-community";
import { GRID_RHYTHM } from "./rhythm";

/** A picker can grow into its dialog's capacity; its current auto-height is not
 * a constraint. Other lanes, intermediate scrollers and multiple grids retain
 * their existing allocated-height contract. */
function pickerSurface(boundary: HTMLElement | null, element: HTMLElement) {
  if (boundary?.dataset.ssooDialogBody !== "picker") return null;
  const owner = boundary.parentElement;
  const form = owner?.matches('form[data-ssoo-dialog-form]') ? owner : null;
  // The canonical form preserves submission ownership. Admit exactly this one
  // non-scrolling wrapper, never an arbitrary ancestor or intermediate scroller.
  if (form && /(auto|scroll|hidden|clip)/.test(getComputedStyle(form).overflowY)) return null;
  const surface = form ? form.parentElement : owner;
  if (!surface?.matches('[data-ssoo-workspace-dialog]:not([data-ssoo-workspace-dialog="media"])')) return null;
  const grids = boundary.querySelectorAll('[data-ssoo-data-grid]');
  return grids.length === 1 && grids[0] === element ? surface : null;
}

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
  onPrimaryMinimumChange?: (height: number) => void,
) {
  const [height, setHeight] = React.useState(200);
  React.useEffect(() => {
    if (!api || api.isDestroyed() || !container.current) return;
    const element = container.current;
    const viewport = element.querySelector<HTMLElement>(".ag-grid-viewport");
    // Only a grid inside the canonical supplementary panel shares its parent's
    // body scroll. Other nested grids/dialogs keep their own containment.
    const secondPanel = element.closest<HTMLElement>("[data-ssoo-data-grid-second-panel]");
    const secondBody = secondPanel?.parentElement;
    const inSecondLane = Boolean(secondBody?.matches("[data-ssoo-grid-body]")
      && secondBody.parentElement?.matches("[data-ssoo-data-grid]"));
    // The page lane (or dialog scroll area) owns the available height. Browser
    // height alone ignores headers, filters, modal padding and nested layouts.
    let boundary = element.parentElement;
    while (boundary && !/(auto|scroll|hidden|clip)/.test(getComputedStyle(boundary).overflowY))
      boundary = boundary.parentElement;
    const surface = mode === "bounded" ? pickerSurface(boundary, element) : null;
    let frame = 0;
    const measure = () => {
      frame = 0;
      if (api.isDestroyed() || !element.clientWidth) return;
      // Contain wheel/touch chaining only when this grid can actually scroll.
      // A short table must still allow its containing document to scroll.
      if (viewport) {
        // An open main lane shares a body scroller with its detail. At the end
        // of its own rows, wheel/touch must be able to reach that next lane.
        const boundary = !onPrimaryMinimumChange && !inSecondLane && viewport.scrollHeight > viewport.clientHeight + 1 ? "contain" : "auto";
        if (viewport.style.overscrollBehaviorY !== boundary) viewport.style.overscrollBehaviorY = boundary;
      }
      if (mode === "fill" && !onPrimaryMinimumChange) return;
      const header = mobile ? 0 : GRID_RHYTHM.header + (filters ? GRID_RHYTHM.filter : 0);
      const pager = api.getGridOption("pagination") === true;
      const start = pager ? api.paginationGetCurrentPage() * api.paginationGetPageSize() : 0;
      const end = Math.min(api.getDisplayedRowCount(), pager ? start + api.paginationGetPageSize() : Infinity);
      const width = element.clientWidth;
      const columnsWidth = api.getAllDisplayedColumns().reduce((sum, column) => sum + column.getActualWidth(), 0);
      const scrollbar = !mobile && columnsWidth > width + 2 ? 16 : 0;
      // An open supplementary lane must not shrink its parent to a header-only
      // viewport. This minimum also applies to fill, without resizing its owner.
      const firstRowHeight = start < end ? api.getDisplayedRowAtIndex(start)?.rowHeight : undefined;
      onPrimaryMinimumChange?.(Math.ceil(header + (start === end ? 96
        : firstRowHeight ?? (mobile ? 240 : GRID_RHYTHM[density].row)) + scrollbar + 3));
      if (mode === "fill") return;
      let rows = 0;
      for (let index = start; index < end && rows < 1600; index++)
        rows += api.getDisplayedRowAtIndex(index)?.rowHeight ?? (mobile ? 240 : GRID_RHYTHM[density].row);
      if (start === end) rows = 96;
      const body = element.querySelector<HTMLElement>('[data-ssoo-grid-body]');
      const boundaryStyle = boundary ? getComputedStyle(boundary) : null;
      const maxHeight = surface ? parseFloat(getComputedStyle(surface).maxHeight) : NaN;
      const capacity = surface && boundary && pickerSurface(boundary, element) === surface && Number.isFinite(maxHeight)
        ? Math.max(0, maxHeight - (surface.offsetHeight - boundary.clientHeight))
        : null;
      const availableHeight = capacity ?? boundary?.clientHeight ?? window.innerHeight;
      // Shared dialogs animate with scale. Capacity uses layout pixels, so do
      // not mix transformed offsets with untransformed client/offset heights.
      const scale = capacity !== null && boundary?.offsetHeight
        ? boundary.getBoundingClientRect().height / boundary.offsetHeight
        : 1;
      const chrome = (element.getBoundingClientRect().height - (body?.getBoundingClientRect().height ?? 0)) / (scale || 1);
      let top = element.getBoundingClientRect().top
        - (boundary ? boundary.getBoundingClientRect().top + boundary.clientTop * scale : 0);
      top /= scale || 1;
      // Normalize to the unscrolled position; scrolling must not resize the grid.
      for (let parent = element.parentElement; parent; parent = parent.parentElement) {
        top += parent.scrollTop;
        if (parent === boundary) break;
      }
      const bottomPadding = parseFloat(boundaryStyle?.paddingBottom ?? '0') || 0;
      const following = capacity !== null && boundary ? Math.max(0, ...Array.from(boundary.children, child => {
        const style = getComputedStyle(child);
        if (style.position === "absolute" || style.position === "fixed" || style.display === "none") return 0;
        return (child.getBoundingClientRect().bottom - element.getBoundingClientRect().bottom) / (scale || 1)
          + (parseFloat(style.marginBottom) || 0);
      })) : 0;
      const remaining = availableHeight - top - chrome - bottomPadding - following;
      // Keep one complete mobile record and an opened detail readable. When a
      // preceding section consumes the lane, its scroll owner reveals the grid.
      const firstCard = mobile && start < end
        ? (api.getDisplayedRowAtIndex(start)?.rowHeight ?? 240) + 2
        : 0;
      // Wrapped desktop cells can exceed the nominal density height. Preserve
      // one complete first page row even when an intrinsic wrapper is the lane.
      const firstDesktopRow = !mobile && typeof firstRowHeight === "number" && Number.isFinite(firstRowHeight)
        && firstRowHeight > GRID_RHYTHM[density].row
        ? header + firstRowHeight + scrollbar + 3 : 0;
      const minimum = Math.max(header + GRID_RHYTHM[density].row, firstCard, firstDesktopRow, minimumBodyHeight);
      const available = capacity !== null ? Math.max(minimum, remaining)
        : remaining >= minimum ? remaining : availableHeight - chrome - bottomPadding;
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
    let pickerRegions = new Set<Element>();
    const observePickerRegions = () => {
      if (!surface || !boundary) return;
      // Header/footer feedback and body content may resize while the capped
      // dialog itself stays unchanged. Observe their allocation too.
      const formRegions = boundary.parentElement?.matches('form[data-ssoo-dialog-form]')
        ? Array.from(boundary.parentElement.children) : [];
      const next = new Set<Element>([surface, ...Array.from(surface.children), ...formRegions, ...Array.from(boundary.children)]);
      [element, boundary, viewport].forEach(node => { if (node) next.delete(node); });
      pickerRegions.forEach(node => { if (!next.has(node)) observer.unobserve(node); });
      next.forEach(node => { if (!pickerRegions.has(node)) observer.observe(node); });
      pickerRegions = next;
    };
    observePickerRegions();
    // Auto-height cell measurements can complete after the initial row-model event.
    const mutationObserver = new MutationObserver(schedule);
    mutationObserver.observe(element, { childList: true, subtree: true, attributes: true, attributeFilter: ["style"] });
    const regionObserver = surface ? new MutationObserver(() => { observePickerRegions(); schedule(); }) : null;
    if (surface) regionObserver?.observe(surface, { childList: true, subtree: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer.disconnect();
      if (viewport) viewport.style.overscrollBehaviorY = "";
      mutationObserver.disconnect();
      regionObserver?.disconnect();
      window.removeEventListener("resize", schedule);
      if (!api.isDestroyed()) events.forEach(event => api.removeEventListener(event, schedule));
    };
  }, [api, container, mode, mobile, density, filters, revision, minimumBodyHeight, onPrimaryMinimumChange]);
  return height;
}
