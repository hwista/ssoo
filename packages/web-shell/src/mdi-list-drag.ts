'use client';

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { canReorderSsooMdiTabs, type SsooMdiTab } from './mdi-lifecycle';

interface DragPosition { sourceId: string; targetId: string | null; after: boolean }
interface DragSession extends DragPosition {
  handle: HTMLButtonElement;
  pointerId?: number;
  startX: number;
  startY: number;
  x: number;
  y: number;
  moved: boolean;
  keyboardIndex?: number;
}

/** Gesture state stays local; only a completed drop changes the shared tab order. */
export function useSsooMdiListDrag<T extends SsooMdiTab>({ tabs, shown, enabled, container, onReorder }: {
  tabs: readonly T[];
  shown: readonly T[];
  enabled: boolean;
  container: RefObject<HTMLDivElement | null>;
  onReorder: (from: number, to: number) => void;
}) {
  const bindings = useRef({ tabs, shown, onReorder });
  bindings.current = { tabs, shown, onReorder };
  const session = useRef<DragSession | null>(null);
  const frame = useRef<number | null>(null);
  const suppressPointerClick = useRef(false);
  const [position, setPosition] = useState<DragPosition | null>(null);
  const publish = () => {
    const current = session.current;
    setPosition(current?.moved ? { sourceId: current.sourceId, targetId: current.targetId, after: current.after } : null);
  };
  const cancel = useCallback(() => {
    const current = session.current;
    session.current = null;
    if (current?.moved && current.pointerId !== undefined) suppressPointerClick.current = true;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    if (current?.pointerId !== undefined && current.handle.hasPointerCapture(current.pointerId)) current.handle.releasePointerCapture(current.pointerId);
    setPosition(null);
    current?.handle.focus({ preventScroll: true });
  }, []);
  const commit = () => {
    const current = session.current;
    if (current?.moved && current.targetId) {
      const latest = bindings.current;
      const from = latest.tabs.findIndex(tab => tab.id === current.sourceId);
      const target = latest.tabs.findIndex(tab => tab.id === current.targetId);
      if (canReorderSsooMdiTabs(latest.tabs, from, target)) {
        const insertion = target + Number(current.after);
        const to = insertion - Number(from < insertion);
        if (from !== to) latest.onReorder(from, to);
      }
    }
    cancel();
  };
  const locate = () => {
    const current = session.current;
    const viewport = container.current;
    if (!current || !viewport) return;
    const bounds = viewport.getBoundingClientRect();
    const inside = current.x >= bounds.left && current.x <= bounds.right && current.y >= bounds.top && current.y <= bounds.bottom;
    const row = inside ? document.elementFromPoint(current.x, current.y)?.closest<HTMLElement>('[data-mdi-list-row]') : null;
    const id = row && viewport.contains(row) ? row.dataset.mdiListRow : undefined;
    const latest = bindings.current;
    const from = latest.tabs.findIndex(tab => tab.id === current.sourceId);
    const target = latest.tabs.findIndex(tab => tab.id === id);
    const valid = id && id !== current.sourceId && canReorderSsooMdiTabs(latest.tabs, from, target);
    const next = valid ? id : null;
    const after = Boolean(row && current.y > row.getBoundingClientRect().top + row.getBoundingClientRect().height / 2);
    if (current.targetId !== next || current.after !== after) {
      current.targetId = next;
      current.after = after;
      publish();
    }
  };
  const scroll = () => {
    const current = session.current;
    const viewport = container.current;
    if (!current || !viewport || current.pointerId === undefined) return;
    if (current.moved) {
      const bounds = viewport.getBoundingClientRect();
      if (current.x >= bounds.left && current.x <= bounds.right && current.y >= bounds.top && current.y <= bounds.bottom) {
        const delta = current.y < bounds.top + 32 ? -8 : current.y > bounds.bottom - 32 ? 8 : 0;
        if (delta) { viewport.scrollTop += delta; locate(); }
      }
    }
    frame.current = requestAnimationFrame(scroll);
  };
  useEffect(() => {
    if (!enabled) cancel();
    // Releasing pointer capture can retarget the browser's following click to a
    // different row. Consume that click, including when the drop was cancelled.
    const clearClick = () => { suppressPointerClick.current = false; };
    const startKeyboardGesture = () => { if (!session.current) clearClick(); };
    const consumeClick = (event: MouseEvent) => {
      if (!suppressPointerClick.current) return;
      event.preventDefault(); event.stopPropagation();
    };
    if (enabled) {
      document.addEventListener('pointerdown', clearClick, true);
      document.addEventListener('keydown', startKeyboardGesture, true);
      document.addEventListener('click', consumeClick, true);
    }
    return () => {
      document.removeEventListener('pointerdown', clearClick, true);
      document.removeEventListener('keydown', startKeyboardGesture, true);
      document.removeEventListener('click', consumeClick, true);
      suppressPointerClick.current = false;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      session.current = null;
    };
  }, [enabled, cancel]);

  const handleProps = (id: string) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => {
      if (!enabled || event.button !== 0 || session.current) return;
      event.preventDefault(); event.stopPropagation(); event.currentTarget.focus({ preventScroll: true });
      session.current = { sourceId: id, targetId: null, after: false, handle: event.currentTarget, pointerId: event.pointerId,
        startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
      frame.current = requestAnimationFrame(scroll);
    },
    onPointerMove: (event: PointerEvent<HTMLButtonElement>) => {
      const current = session.current;
      if (!current || current.pointerId !== event.pointerId) return;
      event.preventDefault(); event.stopPropagation();
      current.x = event.clientX; current.y = event.clientY;
      if (!current.moved && Math.hypot(current.x - current.startX, current.y - current.startY) >= 6) { current.moved = true; publish(); }
      if (current.moved) locate();
    },
    onPointerUp: (event: PointerEvent<HTMLButtonElement>) => {
      if (session.current?.pointerId !== event.pointerId) return;
      event.preventDefault(); event.stopPropagation(); commit();
    },
    onPointerCancel: () => cancel(),
    onLostPointerCapture: () => { if (session.current?.pointerId !== undefined) cancel(); },
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => {
      if (event.key === 'Escape' && session.current) { event.preventDefault(); event.stopPropagation(); cancel(); return; }
      if (![' ', 'Enter', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      if (!session.current && event.key.startsWith('Arrow')) return;
      event.preventDefault(); event.stopPropagation();
      const latest = bindings.current;
      const source = latest.tabs.find(tab => tab.id === id);
      const group = latest.shown.filter(tab => Boolean(tab.pinned) === Boolean(source?.pinned));
      const sourceIndex = group.findIndex(tab => tab.id === id);
      if (event.key === ' ' || event.key === 'Enter') {
        if (session.current) commit();
        else { session.current = { sourceId: id, targetId: null, after: false, handle: event.currentTarget, startX: 0, startY: 0, x: 0, y: 0, moved: true, keyboardIndex: sourceIndex }; publish(); }
        return;
      }
      const current = session.current;
      if (!current || current.keyboardIndex === undefined) return;
      const index = Math.min(Math.max(current.keyboardIndex + (event.key === 'ArrowDown' ? 1 : -1), 0), group.length - 1);
      current.keyboardIndex = index;
      current.targetId = index === sourceIndex ? null : group[index]?.id ?? null;
      current.after = index > sourceIndex;
      publish();
      Array.from(container.current?.querySelectorAll<HTMLElement>('[data-mdi-list-row]') ?? []).find(row => row.dataset.mdiListRow === group[index]?.id)?.scrollIntoView({ block: 'nearest' });
    },
  });
  return { position, handleProps, cancel, isDragging: () => Boolean(session.current) };
}
