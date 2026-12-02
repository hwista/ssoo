/** Restore a popup's entry point without taking focus from a newer popup. */
export function restoreWorkspaceFocus(target: HTMLElement | null, closingPopup: EventTarget | null) {
  if (!target?.isConnected || !target.getClientRects().length || target.closest('[inert]') || target.matches(':disabled')) return;
  const activePopup = document.activeElement?.closest('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
  if (activePopup && activePopup !== closingPopup && !activePopup.contains(target)) return;
  target.focus({ preventScroll: true });
}
