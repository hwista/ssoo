import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEventHandler,
  type MouseEventHandler,
  type KeyboardEventHandler,
  type ReactElement,
  type ReactNode,
  type Ref,
} from 'react';
import { cn } from './cn';
import { SSOO_SHELL_METRICS } from './shell-metrics';
import { Button } from '@ssoo/web-ui';
import { ChevronLeft, ChevronRight, Pin, X } from 'lucide-react';
import { canReorderSsooMdiTabs, type SsooMdiLifecycle, type SsooMdiTab } from './mdi-lifecycle';
import { SsooMdiTools, getSsooMdiTabLabel } from './mdi-tools';
import { SsooMdiTabMenu } from './mdi-tab-menu';
import { SsooErrorNotice } from './error-recovery';
import { SsooMdiPromptDialog } from './mdi-prompt';

interface SsooTabBarShellProps {
  toolsSlot?: ReactNode;
  leftControlSlot?: ReactNode;
  rightControlSlot?: ReactNode;
  children?: ReactNode;
  onScroll?: () => void;
  scrollRef?: Ref<HTMLDivElement>;
}

function SsooTabBarShell({
  toolsSlot,
  leftControlSlot,
  rightControlSlot,
  children,
  onScroll,
  scrollRef,
}: SsooTabBarShellProps) {
  return (
    <div className="flex shrink-0 flex-col border-b border-border bg-muted sm:flex-row sm:items-end">
      <div className="flex min-w-0 flex-1 items-end" style={{ height: SSOO_SHELL_METRICS.tabBar.containerHeight }}>
        {leftControlSlot}
        <div ref={scrollRef} onScroll={onScroll} role="tablist" aria-label="열린 업무 화면" className="flex min-w-0 flex-1 items-end overflow-x-auto scrollbar-hide">
          {children}
        </div>
        {rightControlSlot}
      </div>
      {toolsSlot}
    </div>
  );
}

export interface SsooTabBarControlButtonProps {
  children: ReactNode;
  title?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
}

export function SsooTabBarControlButton({ children, title, onClick, className }: SsooTabBarControlButtonProps) {
  return (
    <Button variant="plain" size="plain"
      type="button"
      title={title}
      onClick={onClick}
      className={cn('h-control-h shrink-0 px-2 transition-colors hover:bg-muted', className)}
    >
      {children}
    </Button>
  );
}

export type SsooTabBarIconSize = 'control' | 'item' | 'home';
export type SsooTabBarIconTone = 'default' | 'editing' | 'inverse';

export interface SsooTabBarIconProps {
  active?: boolean;
  children: ReactNode;
  className?: string;
  size?: SsooTabBarIconSize;
  tone?: SsooTabBarIconTone;
}

function cloneIconElement(icon: ReactNode, className: string) {
  if (!isValidElement<{ className?: string }>(icon)) {
    return icon;
  }

  return cloneElement(icon as ReactElement<{ className?: string }>, {
    className: cn(className, icon.props.className),
  });
}

export function SsooTabBarIcon({
  active = false,
  children,
  className,
  size = 'item',
  tone = 'default',
}: SsooTabBarIconProps) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center',
        tone === 'default' && (active ? 'text-ssoo-primary' : 'text-muted-foreground'),
        tone === 'editing' && (active ? 'text-ssoo-primary/80' : 'text-ssoo-primary/70'),
        tone === 'inverse' && (active ? 'text-ssoo-primary' : 'text-primary-foreground'),
        className
      )}
      aria-hidden
    >
      {cloneIconElement(
        children,
        cn(
          size === 'control' && 'h-4 w-4',
          size === 'item' && 'h-4 w-4',
          size === 'home' && 'h-5 w-5'
        )
      )}
    </span>
  );
}

export interface SsooTabBarHomeButtonProps {
  active?: boolean;
  children: ReactNode;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
  buttonClassName?: string;
}

export function SsooTabBarHomeButton({ active = false, children, onClick, className, buttonClassName }: SsooTabBarHomeButtonProps) {
  return (
    <div
      className={cn(
        'flex h-control-h w-10 shrink-0 items-center justify-center border-r border-border transition-colors',
        active ? 'border-b-2 border-b-ls-red bg-ssoo-content-border' : 'bg-ls-gray hover:bg-ssoo-content-border/80',
        className
      )}
    >
      <Button variant="plain" size="plain" type="button" aria-label="홈으로" title="홈으로" aria-current={active ? 'page' : undefined} onClick={onClick} className={cn('flex h-full w-full items-center justify-center', buttonClassName)}>
        {children}
      </Button>
    </div>
  );
}

export interface SsooTabBarItemProps {
  active?: boolean;
  disabled?: boolean;
  draggable?: boolean;
  dragging?: boolean;
  dragOver?: boolean;
  iconSlot?: ReactNode;
  modified?: boolean;
  title: string;
  actionIconSlot?: ReactNode;
  actionTitle?: string;
  onActionClick?: MouseEventHandler<HTMLButtonElement>;
  statusTone?: SsooTabBarStatusDotTone;
  onClick?: MouseEventHandler<HTMLButtonElement>;
  onDragStart?: DragEventHandler<HTMLDivElement>;
  onDragOver?: DragEventHandler<HTMLDivElement>;
  onDragEnd?: DragEventHandler<HTMLDivElement>;
  onDragLeave?: DragEventHandler<HTMLDivElement>;
  onDrop?: DragEventHandler<HTMLDivElement>;
  onKeyDown?: KeyboardEventHandler<HTMLButtonElement>;
  tabId?: string;
  tabIndex?: number;
  pinned?: boolean;
  menuSlot?: ReactNode;
  onContextMenu?: MouseEventHandler<HTMLDivElement>;
  className?: string;
}

export function SsooTabBarItem({
  active = false,
  disabled = false,
  draggable = false,
  dragging = false,
  dragOver = false,
  iconSlot,
  modified = false,
  title,
  actionIconSlot,
  actionTitle,
  onActionClick,
  statusTone,
  onClick,
  onDragStart,
  onDragOver,
  onDragEnd,
  onDragLeave,
  onDrop,
  onKeyDown,
  tabId,
  tabIndex,
  pinned,
  menuSlot,
  onContextMenu,
  className,
}: SsooTabBarItemProps) {
  const handleActionClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    event.stopPropagation();
    onActionClick?.(event);
  };

  return (
    <div
      draggable={draggable && !disabled}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onContextMenu={onContextMenu}
      className={cn(
        'group flex h-control-h shrink-0 cursor-pointer select-none items-center gap-1.5 border-r border-border px-3 transition-all',
        disabled && 'cursor-not-allowed opacity-50',
        !disabled && active ? 'border-b-2 border-b-ls-red bg-ssoo-content-border' : null,
        !disabled && !active && !pinned ? 'hover:bg-muted' : null,
        !disabled && !active && pinned && 'ssoo-mdi-pinned',
        dragging && 'opacity-50',
        dragOver && !disabled && 'border-l-2 border-l-ssoo-primary',
        modified && 'italic',
        className
      )}
    >
      <Button
        variant="plain"
        size="plain"
        type="button"
        role="tab"
        aria-selected={active}
        title={title}
        data-mdi-tab-id={tabId}
        tabIndex={tabIndex}
        onKeyDown={onKeyDown}
        disabled={disabled}
        onClick={onClick}
        className="flex h-full min-w-0 flex-1 justify-start gap-1.5 px-3 text-left disabled:pointer-events-none disabled:opacity-100"
      >
        {pinned && <Pin className="h-3 w-3 shrink-0" aria-label="고정" />}
        {iconSlot}
        <span className={cn('max-w-[120px] truncate text-sm', !disabled && active ? 'font-medium text-ssoo-primary' : 'text-muted-foreground')}>
          {title}
        </span>
      </Button>
      {statusTone ? <SsooTabBarStatusDot tone={statusTone} /> : null}
      {menuSlot}
      {actionIconSlot ? (
        <SsooTabBarCloseButton active={active} title={actionTitle} onClick={handleActionClick}>
          {actionIconSlot}
        </SsooTabBarCloseButton>
      ) : null}
    </div>
  );
}

export interface SsooTabBarCloseButtonProps {
  active?: boolean;
  children: ReactNode;
  title?: string;
  onClick?: MouseEventHandler<HTMLButtonElement>;
}

export function SsooTabBarCloseButton({
  active = false,
  children,
  title,
  onClick,
}: SsooTabBarCloseButtonProps) {
  return (
    <Button variant="plain" size="plain"
      type="button"
      tabIndex={active ? 0 : -1}
      title={title}
      onClick={onClick}
      className={cn(
        'flex h-control-h-sm w-control-h-sm items-center justify-center rounded opacity-0 transition-opacity',
        'pointer-events-none group-hover:pointer-events-auto group-hover:opacity-100 group-focus-within:pointer-events-auto group-focus-within:opacity-100',
        active && 'pointer-events-auto opacity-100',
        active ? 'hover:bg-ssoo-primary/20' : 'hover:bg-muted'
      )}
    >
      {cloneIconElement(children, cn('h-3 w-3', active ? 'text-ssoo-primary' : 'text-muted-foreground'))}
    </Button>
  );
}

export type SsooTabBarStatusDotTone = 'transparent' | 'primary' | 'danger';

export interface SsooTabBarStatusDotProps {
  tone?: SsooTabBarStatusDotTone;
}

export function SsooTabBarStatusDot({ tone = 'transparent' }: SsooTabBarStatusDotProps) {
  return (
    <span
      className={cn(
        'h-1.5 w-1.5 shrink-0 rounded-full',
        tone === 'transparent' && 'bg-transparent',
        tone === 'primary' && 'bg-ssoo-primary/70',
        tone === 'danger' && 'bg-destructive/60'
      )}
      aria-hidden
    />
  );
}

export interface SsooMdiTabDescriptor {
  id: string;
  title: string;
  closable?: boolean;
}

export interface SsooMdiTabRenderState {
  active: boolean;
  dragging: boolean;
  dragOver: boolean;
  home: boolean;
}

export interface SsooMdiTabBarProps<TTab extends SsooMdiTab> {
  tabs: readonly TTab[];
  lifecycle: SsooMdiLifecycle<TTab>;
  activeTabId: string | null;
  homeTabId?: string;
  leftControlIconSlot?: ReactNode;
  rightControlIconSlot?: ReactNode;
  getTabId?: (tab: TTab) => string;
  getTabTitle?: (tab: TTab) => string;
  getTabIcon?: (tab: TTab, state: SsooMdiTabRenderState) => ReactNode;
  getTabIconTone?: (tab: TTab, state: SsooMdiTabRenderState) => SsooTabBarIconTone;
  getTabModified?: (tab: TTab, state: SsooMdiTabRenderState) => boolean;
  getTabStatusTone?: (tab: TTab, state: SsooMdiTabRenderState) => SsooTabBarStatusDotTone | undefined;
  getTabActionIcon?: (tab: TTab, state: SsooMdiTabRenderState) => ReactNode;
  getTabActionTitle?: (tab: TTab, state: SsooMdiTabRenderState) => string | undefined;
  isTabHome?: (tab: TTab) => boolean;
  isTabClosable?: (tab: TTab) => boolean;
  onNavigateTab?: (tab: TTab) => void;
  onRefreshTab?: (tab: TTab) => Promise<unknown>;
  isTabAvailable?: (tab: TTab) => boolean;
  onActionTab?: (tab: TTab, event: Parameters<NonNullable<SsooTabBarItemProps['onActionClick']>>[0]) => void;
  onReorderTabs?: (fromIndex: number, toIndex: number) => void;
}

function getDefaultTabId<TTab extends SsooMdiTabDescriptor>(tab: TTab): string {
  return tab.id;
}

function getDefaultTabTitle<TTab extends SsooMdiTabDescriptor>(tab: TTab): string {
  return getSsooMdiTabLabel(tab);
}

function isScrollable(element: HTMLDivElement | null): boolean {
  if (!element) return false;
  return element.scrollWidth > element.clientWidth;
}

export function SsooMdiTabBar<TTab extends SsooMdiTab>({
  tabs,
  lifecycle,
  activeTabId,
  homeTabId,
  leftControlIconSlot = <ChevronLeft />,
  rightControlIconSlot = <ChevronRight />,
  getTabId = getDefaultTabId,
  getTabTitle = getDefaultTabTitle,
  getTabIcon,
  getTabIconTone,
  getTabModified,
  getTabStatusTone,
  getTabActionIcon,
  getTabActionTitle,
  isTabHome,
  isTabClosable,
  onNavigateTab,
  onRefreshTab,
  isTabAvailable,
  onActionTab,
  onReorderTabs,
}: SsooMdiTabBarProps<TTab>) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const lastRevealedTab = useRef<string | null | undefined>(undefined);
  const [showLeftArrow, setShowLeftArrow] = useState(false);
  const [showRightArrow, setShowRightArrow] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const bindings = useRef({ tabs, getTabModified, onNavigateTab, onRefreshTab });
  bindings.current = { tabs, getTabModified, onNavigateTab, onRefreshTab };
  useEffect(() => lifecycle.registerTabNavigation(tab => bindings.current.onNavigateTab?.(tab)), [lifecycle.registerTabNavigation]);
  useEffect(() => lifecycle.registerTabRefresh(tab => bindings.current.onRefreshTab?.(tab) ?? Promise.reject(new Error('Missing refresh adapter'))), [lifecycle.registerTabRefresh]);
  useEffect(() => lifecycle.registerModifiedTabs(id => {
    const tab = bindings.current.tabs.find(item => item.id === id);
    return Boolean(tab && bindings.current.getTabModified?.(tab, { active: false, dragging: false, dragOver: false, home: false }));
  }), [lifecycle.registerModifiedTabs]);

  const resolveIsHome = useCallback((tab: TTab) => {
    if (isTabHome) return isTabHome(tab);
    return homeTabId ? getTabId(tab) === homeTabId : !tab.closable;
  }, [getTabId, homeTabId, isTabHome]);

  const checkScrollState = useCallback(() => {
    const element = scrollRef.current;
    if (!element) return;

    setShowLeftArrow(element.scrollLeft > 0);
    setShowRightArrow(element.scrollLeft < element.scrollWidth - element.clientWidth - 1);
  }, []);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const reveal = () => {
      lastRevealedTab.current = activeTabId;
      const selected = element.querySelector<HTMLElement>('[role="tab"][aria-selected="true"], [aria-current="page"]');
      selected?.parentElement?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      checkScrollState();
    };
    // Metadata, pinning and order changes must not pull browsing back to the
    // active tab while a menu is attached to another tab.
    const activeChanged = lastRevealedTab.current !== activeTabId;
    const frame = requestAnimationFrame(activeChanged ? reveal : checkScrollState);
    // Arrow controls change the inner width while the user scrolls. Only an
    // outer frame resize should reveal the active tab again; browsing must stay put.
    const frameElement = element.parentElement ?? element;
    let frameWidth = frameElement.clientWidth;
    // Never update React state inside observer delivery: it lets React flush
    // pending sync work (e.g. a lazily loaded MDI page) mid-delivery, which
    // resizes shallower observed targets ("ResizeObserver loop completed with
    // undelivered notifications"). Coalesce into the next frame instead.
    let resizeFrame = 0;
    const observer = new ResizeObserver(() => {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        const nextWidth = frameElement.clientWidth;
        if (nextWidth !== frameWidth) { frameWidth = nextWidth; reveal(); }
        else checkScrollState();
      });
    });
    observer.observe(frameElement);
    observer.observe(element);
    for (const child of Array.from(element.children)) observer.observe(child);
    return () => { cancelAnimationFrame(frame); cancelAnimationFrame(resizeFrame); observer.disconnect(); };
  }, [checkScrollState, tabs, activeTabId]);

  const handleScroll = useCallback((direction: 'left' | 'right') => {
    const element = scrollRef.current;
    if (!element) return;

    element.scrollBy({
      left: direction === 'left' ? -200 : 200,
      behavior: 'smooth',
    });
  }, []);

  const handleDragStart = useCallback((index: number): DragEventHandler<HTMLDivElement> => (event) => {
    if (resolveIsHome(tabs[index])) {
      event.preventDefault();
      return;
    }
    setDraggedIndex(index);
    event.dataTransfer.effectAllowed = 'move';
  }, [resolveIsHome, tabs]);

  const handleDragOver = useCallback((index: number): DragEventHandler<HTMLDivElement> => (event) => {
    if (resolveIsHome(tabs[index]) || (draggedIndex !== null && !canReorderSsooMdiTabs(tabs, draggedIndex, index))) return;
    event.preventDefault();
    if (draggedIndex !== null && index !== draggedIndex) {
      setDragOverIndex(index);
    }
  }, [draggedIndex, resolveIsHome, tabs]);

  const handleDrop = useCallback((target: number): DragEventHandler<HTMLDivElement> => event => {
    event.preventDefault();
    if (draggedIndex !== null && canReorderSsooMdiTabs(tabs, draggedIndex, target) && draggedIndex !== target) {
      (onReorderTabs ?? lifecycle.reorderTabs)(draggedIndex, target);
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
  }, [tabs, draggedIndex, onReorderTabs, lifecycle.reorderTabs]);

  const handleDragEnd = useCallback(() => { setDraggedIndex(null); setDragOverIndex(null); }, []);

  const handleDragLeave = useCallback(() => {
    setDragOverIndex(null);
  }, []);

  const moveFocus = (tab: TTab) => requestAnimationFrame(() => {
    const target = Array.from(scrollRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? []).find(element => element.dataset.mdiTabId === tab.id);
    target?.focus();
  });
  const handleKeyDown = (tab: TTab): KeyboardEventHandler<HTMLButtonElement> => event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const items = tabs.filter(item => !resolveIsHome(item));
    const index = items.indexOf(tab);
    const direction = event.key === 'ArrowLeft' ? -1 : 1;
    if (event.ctrlKey && event.shiftKey && event.key.startsWith('Arrow')) {
      const target = items[index + direction];
      if (target) (onReorderTabs ?? lifecycle.reorderTabs)(tabs.indexOf(tab), tabs.indexOf(target));
      moveFocus(tab);
      return;
    }
    const target = event.key === 'Home' ? items[0] : event.key === 'End' ? items.at(-1) : items[(index + direction + items.length) % items.length];
    if (target) { lifecycle.activateTab(target.id); moveFocus(target); }
  };
  const home = tabs.find(resolveIsHome);
  const homeIcon = home ? getTabIcon?.(home, { active: home.id === activeTabId, dragging: false, dragOver: false, home: true }) : null;
  const canScroll = isScrollable(scrollRef.current);

  return (
    <><SsooTabBarShell
      toolsSlot={<SsooMdiTools tabs={tabs} activeTabId={activeTabId} lifecycle={lifecycle} isTabAvailable={isTabAvailable} onReorder={onReorderTabs ?? lifecycle.reorderTabs} />}
      scrollRef={scrollRef}
      onScroll={checkScrollState}
      leftControlSlot={<div className="flex shrink-0 items-end">
        {home && <SsooMdiTabMenu tab={home} tabs={tabs} active={home.id === activeTabId} lifecycle={lifecycle} onReorder={onReorderTabs ?? lifecycle.reorderTabs}>
          {menuProps => <div className="group flex items-center" onContextMenu={menuProps.onContextMenu}>
            <SsooTabBarHomeButton active={home.id === activeTabId} onClick={() => lifecycle.activateTab(home.id)}>{homeIcon && <SsooTabBarIcon active={home.id === activeTabId} size="home">{homeIcon}</SsooTabBarIcon>}</SsooTabBarHomeButton>
            {menuProps.menuSlot}
          </div>}
        </SsooMdiTabMenu>}
        {canScroll && showLeftArrow ? (
          <SsooTabBarControlButton title="이전 열린 화면 보기" onClick={() => handleScroll('left')}>
            {leftControlIconSlot ? (
              <SsooTabBarIcon size="control">{leftControlIconSlot}</SsooTabBarIcon>
            ) : null}
          </SsooTabBarControlButton>
        ) : null}
      </div>}
      rightControlSlot={
        canScroll && showRightArrow ? (
          <SsooTabBarControlButton title="다음 열린 화면 보기" onClick={() => handleScroll('right')}>
            {rightControlIconSlot ? (
              <SsooTabBarIcon size="control">{rightControlIconSlot}</SsooTabBarIcon>
            ) : null}
          </SsooTabBarControlButton>
        ) : null
      }
    >
      {tabs.map((tab, index) => {
        const tabId = getTabId(tab);
        const active = tabId === activeTabId;
        const home = resolveIsHome(tab);
        const renderState: SsooMdiTabRenderState = {
          active,
          dragging: draggedIndex === index,
          dragOver: dragOverIndex === index,
          home,
        };
        const tabIcon = getTabIcon?.(tab, renderState);

        if (home) return null;

        const closable = isTabClosable?.(tab) ?? Boolean(tab.closable);
        return (
          <SsooMdiTabMenu key={tabId} tab={tab} tabs={tabs} active={active} lifecycle={lifecycle} onReorder={onReorderTabs ?? lifecycle.reorderTabs}>
          {menuProps => <SsooTabBarItem
            {...menuProps}
            title={getTabTitle(tab)}
            tabId={tabId}
            tabIndex={active || (!tabs.some(item => item.id === activeTabId && item.closable) && tab === tabs.find(item => item.closable)) ? 0 : -1}
            pinned={tab.pinned}
            onKeyDown={handleKeyDown(tab)}
            onDrop={handleDrop(index)}
            active={active}
            draggable
            dragging={renderState.dragging}
            dragOver={renderState.dragOver}
            onClick={() => lifecycle.activateTab(tabId)}
            onDragStart={handleDragStart(index)}
            onDragOver={handleDragOver(index)}
            onDragEnd={handleDragEnd}
            onDragLeave={handleDragLeave}
            iconSlot={
              tabIcon ? (
                <SsooTabBarIcon active={active} tone={getTabIconTone?.(tab, renderState)}>
                  {tabIcon}
                </SsooTabBarIcon>
              ) : null
            }
            modified={lifecycle.isTabModified(tabId)}
            statusTone={lifecycle.isTabModified(tabId) ? 'danger' : getTabStatusTone?.(tab, renderState)}
            actionTitle={getTabActionTitle?.(tab, renderState) ?? `${getTabTitle(tab)} 닫기`}
            actionIconSlot={closable ? (getTabActionIcon?.(tab, renderState) ?? <X />) : null}
            onActionClick={(event) => { if (onActionTab) onActionTab(tab, event); else lifecycle.closeTab(tabId); }}
          />}
          </SsooMdiTabMenu>
        );
      })}
    </SsooTabBarShell>
    {lifecycle.refreshingTabId && <p role="status" className="px-3 text-sm text-muted-foreground">현재 화면을 새로고침하고 있습니다.</p>}
    {lifecycle.tabError && <SsooErrorNotice message={lifecycle.tabError} actions={[{ label: '다시 시도', onClick: () => { if (activeTabId) lifecycle.requestRefreshTab(activeTabId); } }, { label: '오류 닫기', onClick: lifecycle.dismissTabError }]} />}
    {lifecycle.tabPrompt && <SsooMdiPromptDialog key={`${lifecycle.tabPrompt.kind}:${lifecycle.tabPrompt.requestedTitle ?? lifecycle.tabPrompt.targetIds.join(',')}`} tabs={tabs} activeTabId={activeTabId} lifecycle={lifecycle} />}
    </>
  );
}
