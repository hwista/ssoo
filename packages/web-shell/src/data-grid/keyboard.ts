import type { SuppressKeyboardEventParams } from "ag-grid-community";

/** AG's aria-hidden scrollbar replicas must not become native browser Tab stops. */
export function excludeGridDecorativeScrollersFromTabOrder(gridRoot: HTMLElement): () => void {
  const scrollers = Array.from(gridRoot.querySelectorAll<HTMLElement>(
    '.ag-body-horizontal-scroll[aria-hidden="true"] > .ag-body-horizontal-scroll-viewport,' +
    '.ag-body-vertical-scroll[aria-hidden="true"] > .ag-body-vertical-scroll-viewport',
  )).filter(element => element.closest(".ag-root-wrapper") === gridRoot);
  const previous = scrollers.map(element => ({ element, tabIndex: element.getAttribute("tabindex") }));
  for (const { element } of previous) element.tabIndex = -1;
  return () => {
    for (const { element, tabIndex } of previous) {
      if (element.getAttribute("tabindex") !== "-1") continue;
      if (tabIndex === null) element.removeAttribute("tabindex");
      else element.setAttribute("tabindex", tabIndex);
    }
  };
}

/** Full-width cards retain AG's row/virtualization navigation at their boundaries. */
export function preserveGridMobileKeys<TData>({
  event,
}: SuppressKeyboardEventParams<TData>): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  const record = target.closest<HTMLElement>("[data-ssoo-mobile-record]") ??
    target.closest('[role="row"]')?.querySelector<HTMLElement>("[data-ssoo-mobile-record]");
  if (!record || event.key !== "Tab") return false;
  const controls = Array.from(record.querySelectorAll<HTMLElement>(
    'button,a[href],input,select,textarea,summary,[tabindex]',
  )).filter(control =>
    control.tabIndex >= 0 && !control.matches(":disabled") &&
    control.offsetWidth > 0 && control.offsetHeight > 0 &&
    !control.closest('[inert],[hidden],[aria-hidden="true"]'),
  );
  const index = controls.findIndex(control => control === target || control.contains(target));
  const next = index < 0
    ? event.shiftKey ? controls.length - 1 : 0
    : index + (event.shiftKey ? -1 : 1);
  // At a card boundary AG brings the previous/next virtual row into view, or
  // transfers focus outside the grid. Never trap focus inside the rendered page.
  if (next < 0 || next >= controls.length) return false;
  event.preventDefault();
  controls[next]?.focus();
  return true;
}

/** AG Grid owns cell navigation; custom business controls own Tab/Enter inside their cell. */
export function preserveGridActionKeys<TData>({
  event,
}: SuppressKeyboardEventParams<TData>): boolean {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return false;
  const cell = target.closest<HTMLElement>('[role="gridcell"]');
  if (!cell) return false;
  const controls = Array.from(
    cell.querySelectorAll<HTMLElement>(
      'button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex="0"]',
    ),
  ).filter(
    (control) =>
      control.offsetWidth > 0 &&
      control.offsetHeight > 0 &&
      control.getAttribute("aria-hidden") !== "true",
  );
  if (!controls.length) return false;
  if (target === cell && ["Enter", "F2"].includes(event.key)) {
    event.preventDefault();
    controls[0]?.focus();
    return true;
  }
  if (event.key !== "Tab") return false;
  const index = controls.findIndex(
    (control) => control === target || control.contains(target),
  );
  const next =
    index < 0
      ? event.shiftKey
        ? controls.length - 1
        : 0
      : index + (event.shiftKey ? -1 : 1);
  if (next < 0 || next >= controls.length) return false;
  event.preventDefault();
  controls[next]?.focus();
  return true;
}
