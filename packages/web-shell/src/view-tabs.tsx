'use client';

import { useEffect, useId, useRef } from 'react';
import { Button } from '@ssoo/web-ui';
import { cn } from './cn';
import type { SsooPageIndexRailProps } from './page-index-rail';

export type SsooViewTabsProps = Omit<SsooPageIndexRailProps, 'layout' | 'showItemMeta' | 'title' | 'description'> & { panelId?: string };

/** Replaces the current program's view. Section scrolling remains SsooPageIndexRail. */
export function SsooViewTabs({ items, activeItemId, onItemSelect, ariaLabel = '화면 보기', panelId, className }: SsooViewTabsProps) {
  const id = useId();
  const railRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const reveal = () => {
      const active = rail.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!active) return;
      const bounds = rail.getBoundingClientRect();
      const target = active.getBoundingClientRect();
      if (target.left < bounds.left) rail.scrollLeft += target.left - bounds.left;
      else if (target.right > bounds.right) rail.scrollLeft += target.right - bounds.right;
    };
    reveal();
    const observer = new ResizeObserver(reveal);
    observer.observe(rail);
    return () => observer.disconnect();
  }, [activeItemId]);
  return <div ref={railRef} role="tablist" aria-label={ariaLabel} className={cn('flex min-w-0 shrink-0 gap-1 overflow-x-auto border-b border-border', className)} data-ssoo-view-tabs
    onKeyDown={event => {
      const tabs = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not(:disabled)'));
      const current = tabs.indexOf(document.activeElement as HTMLButtonElement);
      let next = current;
      if (event.key === 'ArrowRight') next = (current + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') next = (current - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault(); tabs[next]?.focus();
    }}>
    {items.map(item => <Button key={item.id} id={`${id}-${item.id}`} role="tab" type="button" variant="plain" size="plain"
      aria-selected={item.id === activeItemId} aria-controls={panelId} tabIndex={item.id === activeItemId ? 0 : -1} disabled={item.disabled}
      onClick={() => onItemSelect(item)}
      className={cn('shrink-0 border-b-2 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', item.id === activeItemId ? 'border-primary font-semibold text-primary' : 'border-transparent text-muted-foreground hover:text-foreground')}>
      {item.label}{item.meta && <span className="ml-2 text-xs">{item.meta}</span>}
    </Button>)}
  </div>;
}
