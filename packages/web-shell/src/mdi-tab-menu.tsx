'use client';

import { useState, type MouseEventHandler, type ReactNode } from 'react';
import { Button, DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@ssoo/web-ui';
import { ArrowLeft, ArrowRight, ChevronDown, Pin, PinOff, RotateCw, X } from 'lucide-react';
import { canReorderSsooMdiTabs, getSsooMdiCloseTargets, type SsooMdiLifecycle, type SsooMdiTab } from './mdi-lifecycle';
import { getSsooMdiTabLabel } from './mdi-tools';

/** The menu always acts on its owning tab, including when opened with right-click. */
export function SsooMdiTabMenu<T extends SsooMdiTab>({ tab, tabs, active, lifecycle, onReorder, children }: {
  tab: T;
  tabs: readonly T[];
  active: boolean;
  lifecycle: SsooMdiLifecycle<T>;
  onReorder: (from: number, to: number) => void;
  children: (props: { menuSlot: ReactNode; onContextMenu: MouseEventHandler<HTMLDivElement> }) => ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const index = tabs.indexOf(tab);
  const request = (kind: 'others' | 'right') => ({ kind, anchorId: tab.id, availableIds: tabs.map(item => item.id) });
  const otherIds = getSsooMdiCloseTargets(tabs, request('others'));
  const rightIds = getSsooMdiCloseTargets(tabs, request('right'));
  const label = getSsooMdiTabLabel(tab);
  const run = (action: () => void) => { setOpen(false); window.setTimeout(action, 0); };
  return <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
    {children({
      onContextMenu: event => { event.preventDefault(); setOpen(true); },
      menuSlot: <DropdownMenuTrigger asChild><Button variant="ghost" size="xsIcon" tabIndex={active ? 0 : -1}
        aria-label={`${label} 탭 작업`} title="탭 작업" className={active ? 'shrink-0' : 'shrink-0 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100'}><ChevronDown aria-hidden /></Button></DropdownMenuTrigger>,
    })}
    <DropdownMenuContent align="start" collisionPadding={8} aria-label={`${label} 탭 작업`}
      onCloseAutoFocus={event => {
        // The previous menu's exit animation may finish after another menu opens.
        // Keep focus in that menu instead of restoring this tab's trigger.
        if (document.querySelector('[role="menu"][data-state="open"]')) event.preventDefault();
      }}
      className="max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-[calc(100vw-1rem)] overflow-y-auto">
      {tab.closable && <DropdownMenuItem onSelect={() => lifecycle.setTabPinned(tab.id, !tab.pinned)}>{tab.pinned ? <PinOff aria-hidden /> : <Pin aria-hidden />}{tab.pinned ? '고정 해제' : '탭 고정'}</DropdownMenuItem>}
      <DropdownMenuItem disabled={Boolean(lifecycle.refreshingTabId)} onSelect={() => run(() => lifecycle.requestRefreshTab(tab.id))}><RotateCw aria-hidden />이 탭 새로고침</DropdownMenuItem>
      {tab.closable && <><DropdownMenuSeparator />
      <DropdownMenuItem disabled={!otherIds.length} onSelect={() => run(() => lifecycle.requestCloseTabs(request('others')))}><X aria-hidden />다른 탭 닫기</DropdownMenuItem>
      <DropdownMenuItem disabled={!rightIds.length} onSelect={() => run(() => lifecycle.requestCloseTabs(request('right')))}><X aria-hidden />오른쪽 탭 닫기</DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem disabled={!canReorderSsooMdiTabs(tabs, index, index - 1)} onSelect={() => onReorder(index, index - 1)}><ArrowLeft aria-hidden />왼쪽으로 이동</DropdownMenuItem>
      <DropdownMenuItem disabled={!canReorderSsooMdiTabs(tabs, index, index + 1)} onSelect={() => onReorder(index, index + 1)}><ArrowRight aria-hidden />오른쪽으로 이동</DropdownMenuItem></>}
    </DropdownMenuContent>
  </DropdownMenu>;
}
