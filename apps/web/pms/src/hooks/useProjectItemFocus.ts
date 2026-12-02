'use client';
import { useEffect, useRef } from 'react';

export function useProjectItemFocus(code: string | undefined, data: unknown, activeView?: string) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!code || !data) return;
    const frame = requestAnimationFrame(() => {
      const target = Array.from(ref.current?.querySelectorAll<HTMLElement>('[data-pms-item]') ?? [])
        .find(element => (element.dataset.pmsItem === code || element.dataset.pmsItemId === code) && element.getClientRects().length > 0);
      target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      target?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [code, data, activeView]);
  return ref;
}
