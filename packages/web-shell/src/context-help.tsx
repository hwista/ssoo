'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Info, X } from 'lucide-react';
import { Button } from '@ssoo/web-ui';

/** Optional explanation. Native popover supplies top-layer, outside-click and Escape dismissal. */
export function SsooContextHelp({ label, children }: { label: string; children: ReactNode }) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popover = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const closeOnResize = () => popover.current?.hidePopover();
    window.addEventListener('resize', closeOnResize);
    return () => window.removeEventListener('resize', closeOnResize);
  }, []);
  const [position, setPosition] = useState<{ left: number; top?: number; bottom?: number }>({ left: 8, top: 8 });
  return <>
    <Button ref={trigger} type="button" variant="ghost" size="icon" aria-label={label} title={label}
      popoverTarget={id} onClick={() => {
        const rect = trigger.current?.getBoundingClientRect();
        if (rect) setPosition({ left: Math.max(8, Math.min(rect.left, window.innerWidth - 328)), ...(rect.bottom < window.innerHeight / 2 ? { top: rect.bottom + 8 } : { bottom: window.innerHeight - rect.top + 8 }) });
      }}><Info aria-hidden className="h-4 w-4" /></Button>
    <div ref={popover} id={id} popover="auto" role="dialog" aria-label={label}
      className="fixed m-0 max-h-[60dvh] w-80 max-w-[calc(100vw-1rem)] overflow-auto rounded-md border border-border bg-popover p-3 text-sm text-popover-foreground shadow-md"
      style={{ top: 'auto', bottom: 'auto', right: 'auto', ...position }}>
      <div className="mb-2 flex items-center justify-between gap-2"><span className="font-medium">{label}</span><Button type="button" variant="ghost" size="icon" aria-label="도움말 닫기" popoverTarget={id} popoverTargetAction="hide" onClick={() => trigger.current?.focus()}><X aria-hidden className="h-4 w-4" /></Button></div>
      <div className="whitespace-normal break-words">{children}</div>
    </div>
  </>;
}
