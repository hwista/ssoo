import type { SuppressKeyboardEventParams } from "ag-grid-community";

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
