'use client';

import { useEffect, useRef, useState } from 'react';
import { Badge, Button, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from '@ssoo/web-ui';
import { Check, GripVertical, History, List, Pin, X } from 'lucide-react';
import { SsooSearchInput } from './search-input';
import { getSsooMdiCloseTargets, type SsooMdiLifecycle, type SsooMdiTab } from './mdi-lifecycle';
import { useSsooMdiListDrag } from './mdi-list-drag';
import { cn } from './cn';

export function getSsooMdiTabLabel(tab: Pick<SsooMdiTab, 'title' | 'contextLabel'>): string {
  return tab.contextLabel && !tab.title.includes(tab.contextLabel) ? `${tab.title} · ${tab.contextLabel}` : tab.title;
}

/** Invalidate cached reads without refetching other mounted tabs; only the requested pane remounts. */
export async function refreshSsooMdiCache(cache: { invalidateQueries: (filters: { refetchType: 'none' }) => Promise<unknown> }) {
  await cache.invalidateQueries({ refetchType: 'none' });
}

export function SsooMdiTools<T extends SsooMdiTab>({ tabs, activeTabId, lifecycle, isTabAvailable = () => true, onReorder = lifecycle.reorderTabs }: {
  tabs: readonly T[];
  activeTabId: string | null;
  lifecycle: SsooMdiLifecycle<T>;
  isTabAvailable?: (tab: T) => boolean;
  onReorder?: (from: number, to: number) => void;
}) {
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [listOpen, setListOpen] = useState(false);
  const [showRecent, setShowRecent] = useState(false);
  const [query, setQuery] = useState('');
  useEffect(() => {
    if (!listOpen) return;
    const frame = requestAnimationFrame(() => search.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [listOpen]);
  const business = tabs.filter(tab => tab.closable);
  const recent = lifecycle.recentlyClosedTabs.filter(isTabAvailable);
  const shown = (showRecent ? recent : business).filter(tab => getSsooMdiTabLabel(tab).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const drag = useSsooMdiListDrag({ tabs, shown, enabled: listOpen && !showRecent, container: list, onReorder });
  const run = (action: () => void) => { setListOpen(false); window.setTimeout(action, 0); };
  const closeRequest = (kind: 'unpinned' | 'all') => ({ kind, availableIds: tabs.map(tab => tab.id) });
  const unpin = (id: string) => {
    lifecycle.setTabPinned(id, false);
    requestAnimationFrame(() => Array.from(list.current?.querySelectorAll<HTMLElement>('[data-mdi-screen-id]') ?? []).find(row => row.dataset.mdiScreenId === id)?.focus({ preventScroll: true }));
  };

  return <div className="flex shrink-0 items-center justify-end px-2 py-1" data-ssoo-mdi-tools>
    <DropdownMenu modal={false} open={listOpen} onOpenChange={next => { setListOpen(next); if (next) { setShowRecent(false); setQuery(''); } }}>
      <DropdownMenuTrigger asChild>
        <Button data-mdi-list-trigger variant="outline" size="pageAction" title="탭 목록" aria-label={`탭 목록 ${business.length}개`}>
          <List aria-hidden /><Badge variant="muted">{business.length}</Badge>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} collisionPadding={8} aria-label="탭 목록"
        onEscapeKeyDown={event => { if (drag.isDragging()) { event.preventDefault(); drag.cancel(); } }}
        onInteractOutside={event => { if (drag.isDragging()) { event.preventDefault(); drag.cancel(); } }}
        className="flex max-h-[var(--radix-dropdown-menu-content-available-height)] w-[min(24rem,calc(100vw-1rem))] flex-col">
        <div className="shrink-0 space-y-2 p-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium">{showRecent ? '최근 닫은 탭' : `열린 탭 ${business.length}개`}</span>
            <Button variant="ghost" size="sm" onClick={() => { setShowRecent(!showRecent); setQuery(''); search.current?.focus(); }}>
              {showRecent ? <List aria-hidden /> : <History aria-hidden />}{showRecent ? '열린 탭' : `최근 닫음 ${recent.length}`}
            </Button>
          </div>
          <SsooSearchInput ref={search} id="mdi-tab-list-query" name="mdi-tab-list-query" intent="in-view-search" ariaLabel="열린 탭 제목·대상 검색"
            placeholder="탭 제목·대상 검색" value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Escape' || event.key === 'Tab') return;
              event.stopPropagation();
              if (event.key === 'ArrowDown') { event.preventDefault(); list.current?.querySelector<HTMLElement>('[data-mdi-screen-id]')?.focus(); }
            }} />
        </div>
        <div ref={list} className="min-h-0 max-h-[min(22rem,45dvh)] overflow-y-auto" data-mdi-screen-list>
          {shown.map(tab => {
            const label = getSsooMdiTabLabel(tab);
            const drop = drag.position?.targetId === tab.id;
            return <div key={tab.id} data-mdi-list-row={tab.id} className={cn('relative flex items-center',
              drag.position?.sourceId === tab.id && 'opacity-60',
              drop && !drag.position?.after && 'before:pointer-events-none before:absolute before:inset-x-0 before:top-0 before:border-t-2 before:border-ssoo-primary',
              drop && drag.position?.after && 'after:pointer-events-none after:absolute after:inset-x-0 after:bottom-0 after:border-b-2 after:border-ssoo-primary')}>
              {!showRecent && <DropdownMenuItem asChild onSelect={event => event.preventDefault()}>
                <Button variant="ghost" size="icon" className="shrink-0 touch-none" data-mdi-reorder-handle={tab.id}
                  aria-label={`${label} 순서 이동`} title="순서 이동" data-mdi-dragging={drag.position?.sourceId === tab.id || undefined}
                  {...drag.handleProps(tab.id)} onClick={event => { event.preventDefault(); event.stopPropagation(); }}><GripVertical aria-hidden /></Button>
              </DropdownMenuItem>}
              <DropdownMenuItem data-mdi-screen-id={tab.id} className="h-auto min-h-control-h min-w-0 flex-1" title={label}
                onSelect={event => { if (drag.isDragging()) { event.preventDefault(); return; } run(() => showRecent ? lifecycle.reopenTab(tab.id) : lifecycle.activateTab(tab.id)); }}>
                <span className="flex w-4 shrink-0 items-center">{!showRecent && tab.id === activeTabId && <Check aria-label="현재 탭" />}</span>
                <span className="min-w-0 flex-1 whitespace-normal break-words">{label}</span>
                {!showRecent && lifecycle.isTabModified(tab.id) && <span className="shrink-0 text-caption text-destructive">미저장</span>}
              </DropdownMenuItem>
              {!showRecent && tab.pinned && <DropdownMenuItem asChild onSelect={event => { event.preventDefault(); unpin(tab.id); }}>
                <Button variant="ghost" size="icon" className="shrink-0" aria-label={`${label} 고정 해제`} title="고정 해제"><Pin aria-hidden /></Button>
              </DropdownMenuItem>}
            </div>;
          })}
          {!shown.length && <p role="status" className="p-3 text-sm text-muted-foreground">{query ? '일치하는 탭이 없습니다.' : showRecent ? '최근 닫은 탭이 없습니다.' : '열린 업무 탭이 없습니다.'}</p>}
        </div>
        {drag.position && <span className="sr-only" role="status">순서 이동 중. 방향키로 이동, Enter로 완료, Escape로 취소합니다.</span>}
        <DropdownMenuSeparator />
        {showRecent ? <DropdownMenuItem disabled={!recent.length} onSelect={event => { event.preventDefault(); lifecycle.clearRecentlyClosedTabs(); }}>최근 닫은 기록 지우기</DropdownMenuItem>
          : <>{(['unpinned', 'all'] as const).map(kind => <DropdownMenuItem key={kind} disabled={!getSsooMdiCloseTargets(tabs, closeRequest(kind)).length}
              onSelect={() => run(() => lifecycle.requestCloseTabs(closeRequest(kind)))}><X aria-hidden />{kind === 'all' ? '모든 탭 닫기' : '고정 제외 모두 닫기'}</DropdownMenuItem>)}</>}
      </DropdownMenuContent>
    </DropdownMenu>
  </div>;
}
