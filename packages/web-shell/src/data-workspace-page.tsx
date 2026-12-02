'use client';
import { SsooProgramLink } from './program-link';
import { SSOO_WORKSPACE_RESULT_HEIGHT } from './workspace-layout';

import * as React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Home,
  Loader2,
  RotateCcw,
  Search,
} from 'lucide-react';

import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ssoo/web-ui';

import { cn } from './cn';
import { useSsooMobileViewport } from './mobile-shell';
import type { SsooContentPageTone } from './content-page-template';
import {
  SSOO_PAGE_CHROME_METRICS,
  SSOO_PAGE_CHROME_CLASSES,
} from './page-chrome-metrics';
import type { SsooPageBreadcrumbItem } from './page-breadcrumb';
import {
  SsooWorkspacePage,
  type SsooWorkspaceContentWidth,
  type SsooWorkspacePageProps,
} from './workspace-page';
import { SsooSearchInput } from './search-input';
import { SSOO_FILTER_FIELD_WIDTHS } from './workspace-filters';
import { SsooDataGrid } from './data-grid/grid';
import type { SsooDataGridProps } from './data-grid/props';
export { SsooDataGrid } from './data-grid/grid';
export type { SsooDataGridProps } from './data-grid/props';
export { SsooDataGridPagination, SsooDataGridSecondPanel, SsooDataGridSecondToggleButton } from './data-grid/chrome';
export type { SsooDataGridPaginationProps } from './data-grid/chrome';
export type { SsooGridColumnDef as SsooDataGridColumnDef } from './data-grid/types';
export type { GridApi as SsooDataGridTable } from 'ag-grid-community';

const ALL_FILTER_VALUE = '__all__';

export interface SsooDataWorkspaceAction {
  href?: string;
  external?: boolean;
  label: React.ReactNode;
  icon?: React.ReactNode;
  variant?: 'default' | 'secondary' | 'outline' | 'destructive' | 'ghost' | 'link';
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export interface SsooDataWorkspaceFilterOption {
  label: string;
  value: string;
}

interface SsooDataWorkspaceFilterFieldBase {
  key: string;
  label?: string;
  placeholder?: string;
  width?: string;
  size?: 'standard' | 'wide';
}

export interface SsooDataWorkspaceTextFilterField extends SsooDataWorkspaceFilterFieldBase {
  type: 'text';
  id: string;
  name: string;
  ariaLabel: string;
}

export interface SsooDataWorkspaceSelectFilterField extends SsooDataWorkspaceFilterFieldBase {
  type: 'select';
  options?: SsooDataWorkspaceFilterOption[];
}

export interface SsooDataWorkspaceDateFilterField extends SsooDataWorkspaceFilterFieldBase {
  type: 'date' | 'dateRange';
}

export type SsooDataWorkspaceFilterField =
  | SsooDataWorkspaceTextFilterField
  | SsooDataWorkspaceSelectFilterField
  | SsooDataWorkspaceDateFilterField;

export type SsooDataWorkspaceFilterValues = Record<string, string>;

export interface SsooDataWorkspaceToolbarProps {
  filterSummary?: string;
  filterToggleLabel?: string;
  actions?: SsooDataWorkspaceAction[];
  filters?: SsooDataWorkspaceFilterField[];
  filterSlot?: React.ReactNode;
  filterValues?: SsooDataWorkspaceFilterValues;
  defaultFilterValues?: SsooDataWorkspaceFilterValues;
  onFilterValuesChange?: (values: SsooDataWorkspaceFilterValues) => void;
  onSearch?: (values: SsooDataWorkspaceFilterValues) => void;
  onReset?: () => void;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  collapseOnMobile?: boolean;
  className?: string;
}

export interface SsooDataWorkspaceContentProps {
  fitContent?: boolean;
  layout?: 'single' | 'vertical' | 'horizontal';
  ratio?: [number, number];
  children: React.ReactNode;
  className?: string;
}

export interface SsooDataWorkspacePageProps<TData = unknown, TValue = unknown> {
  compact?: boolean;
  title?: SsooWorkspacePageProps['title'];
  description?: string;
  headerActions?: SsooWorkspacePageProps['headerActions'];
  index?: SsooWorkspacePageProps['index'];
  viewTabs?: SsooWorkspacePageProps['viewTabs'];
  breadcrumb?: Array<string | SsooPageBreadcrumbItem>;
  breadcrumbItems?: SsooPageBreadcrumbItem[];
  breadcrumbRootIconSlot?: React.ReactNode;
  breadcrumbAriaLabel?: string;
  toolbar?: SsooDataWorkspaceToolbarProps;
  content?: Omit<SsooDataWorkspaceContentProps, 'children' | 'className'>;
  table?: Omit<SsooDataGridProps<TData, TValue>, 'className'>;
  statusSlot?: React.ReactNode;
  children?: React.ReactNode;
  contentWidth?: SsooWorkspaceContentWidth;
  pageTone?: SsooContentPageTone;
  className?: string;
  contentClassName?: string;
}

export function SsooDataWorkspacePage<TData = unknown, TValue = unknown>({
  compact = false,
  title,
  description,
  headerActions,
  index,
  viewTabs,
  breadcrumb,
  breadcrumbItems,
  breadcrumbRootIconSlot,
  breadcrumbAriaLabel,
  toolbar,
  content,
  table,
  statusSlot,
  children,
  contentWidth = 'platform',
  pageTone = 'neutral',
  className,
  contentClassName,
}: SsooDataWorkspacePageProps<TData, TValue>) {
  const mobile = useSsooMobileViewport();
  const [collapsed, setCollapsed] = React.useState<boolean | undefined>();
  const hasFilters = Boolean(toolbar?.filters?.length || toolbar?.filterSlot);
  const collapsible = toolbar?.collapsible !== false;
  const isCollapsed = collapsed ?? toolbar?.defaultCollapsed ?? (collapsible && mobile);
  const compactControls = compact ? { collapsed: isCollapsed } : undefined;
  const resolvedHeaderActions: SsooWorkspacePageProps['headerActions'] = compact ? {
    ...headerActions,
    iconSlots: { ...headerActions?.iconSlots, loading: headerActions?.iconSlots?.loading ?? <Loader2 className="h-4 w-4 animate-spin" /> },
    extraActionsPosition: 'right',
    extraActions: [
      ...(toolbar?.actions ?? []).map(action => ({ ...action, variant: action.variant ?? (action.href ? 'link' as const : 'default' as const) })),
      ...(headerActions?.extraActions ?? []),
      ...(hasFilters && collapsible ? [{ label: `검색 조건 ${isCollapsed ? '펼치기' : '접기'}`, variant: 'outline' as const, ariaExpanded: !isCollapsed, onClick: () => setCollapsed(!isCollapsed) }] : []),
    ],
  } : headerActions;
  const headerSlot = toolbar ? <SsooDataWorkspaceHeader collapseOnMobile {...toolbar} compactControls={compactControls} /> : null;

  return (
    <SsooWorkspacePage
      compact={compact}
      title={title}
      description={description}
      headerActions={resolvedHeaderActions}
      index={index}
      viewTabs={viewTabs}
      breadcrumb={breadcrumb}
      breadcrumbItems={breadcrumbItems}
      breadcrumbRootIconSlot={breadcrumbRootIconSlot === undefined ? <Home className="h-3.5 w-3.5" /> : breadcrumbRootIconSlot}
      breadcrumbAriaLabel={breadcrumbAriaLabel ?? '데이터 화면 경로'}
      headerSlot={headerSlot}
      scrollBody
      contentWidth={contentWidth}
      pageTone={pageTone}
      className={className}
      contentClassName={contentClassName}
      contentDataAttributes={{ 'data-ssoo-data-workspace': true }}
    >
      {statusSlot ? <div className="shrink-0 text-sm empty:hidden" role="status">{statusSlot}</div> : null}
      <SsooDataWorkspaceContent {...content}>
        {children ?? (table ? <SsooDataGrid {...table} heightMode={table.heightMode ?? (content?.fitContent ? undefined : 'fill')} /> : null)}
      </SsooDataWorkspaceContent>
    </SsooWorkspacePage>
  );
}

function SsooDataWorkspaceHeader({
  compactControls,
  filterSummary,
  filterToggleLabel = "검색 조건",
  actions,
  filters,
  filterSlot,
  filterValues,
  defaultFilterValues,
  onFilterValuesChange,
  onSearch,
  onReset,
  collapsible = true,
  defaultCollapsed,
  collapseOnMobile = false,
  className,
}: SsooDataWorkspaceToolbarProps & { compactControls?: { collapsed: boolean } }) {
  const mobile = useSsooMobileViewport();
  const [collapsed, setCollapsed] = React.useState<boolean | undefined>(defaultCollapsed);
  const isCollapsed = compactControls?.collapsed ?? collapsed ?? (collapseOnMobile && collapsible && mobile);
  const [internalFilterValues, setInternalFilterValues] = React.useState<SsooDataWorkspaceFilterValues>(defaultFilterValues ?? {});
  const resolvedFilterValues = filterValues ?? internalFilterValues;
  const hasActions = Boolean(actions?.length);
  const hasFilters = Boolean(filters?.length || filterSlot);
  const showFilterRow = hasFilters && !isCollapsed;

  const setNextFilterValues = React.useCallback((nextValues: SsooDataWorkspaceFilterValues) => {
    if (filterValues === undefined) {
      setInternalFilterValues(nextValues);
    }
    onFilterValuesChange?.(nextValues);
  }, [filterValues, onFilterValuesChange]);

  const handleFilterChange = React.useCallback((key: string, value: string) => {
    setNextFilterValues({ ...resolvedFilterValues, [key]: value });
  }, [resolvedFilterValues, setNextFilterValues]);

  const handleSearch = React.useCallback(() => {
    onSearch?.(resolvedFilterValues);
  }, [onSearch, resolvedFilterValues]);

  const handleReset = React.useCallback(() => {
    setNextFilterValues({});
    onReset?.();
  }, [onReset, setNextFilterValues]);

  if (!hasActions && !hasFilters) {
    return null;
  }

  if (compactControls && (!hasFilters || isCollapsed)) {
    return filterSummary ? <p className="px-4 text-caption text-muted-foreground" data-ssoo-filter-summary>{filterSummary}</p> : null;
  }

  return (
    <section
      className={cn(
        SSOO_PAGE_CHROME_CLASSES.header,
        'flex-col items-stretch justify-start gap-0 overflow-hidden p-0',
        collapseOnMobile && 'shrink-0',
        className,
      )}
      style={{ minHeight: SSOO_PAGE_CHROME_METRICS.headerMinHeightPx }}
      data-ssoo-data-workspace-header
      data-ssoo-data-workspace-toolbar
    >
      {!compactControls ? <div className={cn(
        'flex min-h-[52px] items-center justify-between gap-3 px-4 py-2',
        showFilterRow && 'border-b border-ssoo-content-border',
      )}>
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          {hasActions ? actions?.map((action, index) => action.href && !action.disabled && !action.loading
            ? <SsooProgramLink key={index} href={action.href} external={action.external} onNavigate={action.onClick} variant={action.variant ?? 'link'}>{action.label}</SsooProgramLink>
            : (
            <Button
              key={index}
              type="button"
              variant={action.variant ?? 'default'}
              size="pageAction"
              onClick={action.onClick}
              disabled={action.disabled || action.loading}
            >
              {action.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : action.icon}
              <span>{action.label}</span>
            </Button>
          )) : null}
        </div>

        {collapsible && hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={!isCollapsed}
            onClick={() => setCollapsed(!isCollapsed)}
            className="shrink-0"
          >
            <span>{filterToggleLabel ? `${filterToggleLabel} ` : ''}{isCollapsed ? '펼치기' : '접기'}</span>
            {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>
        ) : null}
      </div> : null}

      {filterSummary ? <p className="px-4 pt-2 text-caption text-muted-foreground" data-ssoo-filter-summary>{filterSummary}</p> : null}
      {showFilterRow ? (
        <div className={cn("flex min-h-[52px] flex-wrap items-center gap-3 px-4 py-2", collapseOnMobile && mobile && "max-h-[28dvh] overflow-y-auto")}>
          {filterSlot}
          {filters?.length ? <SsooDataWorkspaceFilterBar
            fields={filters ?? []}
            values={resolvedFilterValues}
            onChange={handleFilterChange}
            onEnterSearch={handleSearch}
            className="min-w-[min(100%,520px)] flex-1"
          /> : null}
          {filters?.length ? <div className="ml-auto flex shrink-0 items-center gap-2">
            <Button type="button" variant="default" size="pageAction" onClick={handleSearch}>
              <Search className="h-4 w-4" />
              <span>검색</span>
            </Button>
            <Button type="button" variant="outline" size="pageAction" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              <span>초기화</span>
            </Button>
          </div> : null}
        </div>
      ) : null}
    </section>
  );
}

export function SsooDataWorkspaceToolbar({
  filterSummary,
  filterToggleLabel = '검색 조건',
  actions,
  filters,
  filterSlot,
  filterValues,
  defaultFilterValues,
  onFilterValuesChange,
  onSearch,
  onReset,
  collapsible = true,
  defaultCollapsed,
  collapseOnMobile = false,
  className,
}: SsooDataWorkspaceToolbarProps) {
  const mobile = useSsooMobileViewport();
  const [collapsed, setCollapsed] = React.useState<boolean | undefined>(defaultCollapsed);
  const isCollapsed = collapsed ?? (collapseOnMobile && collapsible && mobile);
  const [internalFilterValues, setInternalFilterValues] = React.useState<SsooDataWorkspaceFilterValues>(defaultFilterValues ?? {});
  const resolvedFilterValues = filterValues ?? internalFilterValues;
  const hasActions = Boolean(actions?.length);
  const hasFilters = Boolean(filters?.length || filterSlot);

  const setNextFilterValues = React.useCallback((nextValues: SsooDataWorkspaceFilterValues) => {
    if (filterValues === undefined) {
      setInternalFilterValues(nextValues);
    }
    onFilterValuesChange?.(nextValues);
  }, [filterValues, onFilterValuesChange]);

  const handleFilterChange = React.useCallback((key: string, value: string) => {
    setNextFilterValues({ ...resolvedFilterValues, [key]: value });
  }, [resolvedFilterValues, setNextFilterValues]);

  const handleSearch = React.useCallback(() => {
    onSearch?.(resolvedFilterValues);
  }, [onSearch, resolvedFilterValues]);

  const handleReset = React.useCallback(() => {
    setNextFilterValues({});
    onReset?.();
  }, [onReset, setNextFilterValues]);

  return (
    <section
      className={cn('shrink-0 overflow-hidden rounded-lg border border-ssoo-content-border bg-card', className)}
      data-ssoo-data-workspace-toolbar
    >
      <div className={cn('flex min-h-[52px] items-center justify-between gap-3 px-4 py-2', hasFilters && !isCollapsed && 'border-b border-ssoo-content-border')}>
        <div className="flex min-w-0 items-center gap-2">
          {hasActions ? actions?.map((action, index) => action.href && !action.disabled && !action.loading
            ? <SsooProgramLink key={index} href={action.href} external={action.external} onNavigate={action.onClick} variant={action.variant ?? 'link'}>{action.label}</SsooProgramLink>
            : (
            <Button
              key={index}
              type="button"
              variant={action.variant ?? 'default'}
              size="pageAction"
              onClick={action.onClick}
              disabled={action.disabled || action.loading}
            >
              {action.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : action.icon}
              <span>{action.label}</span>
            </Button>
          )) : null}
          {filterSummary ? <p className="text-caption text-muted-foreground" data-ssoo-filter-summary>{filterSummary}</p> : null}
        </div>

        {collapsible ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-expanded={!isCollapsed}
            onClick={() => setCollapsed(!isCollapsed)}
          >
            <span>{filterToggleLabel} {isCollapsed ? '펼치기' : '접기'}</span>
            {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </Button>
        ) : null}
      </div>

      {!isCollapsed && hasFilters ? (
        <div className={cn("flex min-h-[52px] flex-wrap items-center gap-3 px-4 py-2", collapseOnMobile && mobile && "max-h-[28dvh] overflow-y-auto")}>
          {filterSlot}
          {filters?.length ? <SsooDataWorkspaceFilterBar
            fields={filters ?? []}
            values={resolvedFilterValues}
            onChange={handleFilterChange}
            onEnterSearch={handleSearch}
            className="flex-1"
          /> : null}
          {filters?.length ? <div className="flex shrink-0 items-center gap-2">
            <Button type="button" variant="default" size="pageAction" onClick={handleSearch}>
              <Search className="h-4 w-4" />
              <span>검색</span>
            </Button>
            <Button type="button" variant="outline" size="pageAction" onClick={handleReset}>
              <RotateCcw className="h-4 w-4" />
              <span>초기화</span>
            </Button>
          </div> : null}
        </div>
      ) : null}
    </section>
  );
}

export interface SsooDataWorkspaceFilterBarProps {
  fields: SsooDataWorkspaceFilterField[];
  values: SsooDataWorkspaceFilterValues;
  onChange: (key: string, value: string) => void;
  onEnterSearch?: () => void;
  className?: string;
}

export function SsooDataWorkspaceFilterBar({
  fields,
  values,
  onChange,
  onEnterSearch,
  className,
}: SsooDataWorkspaceFilterBarProps) {
  const fieldId = React.useId();
  const handleKeyDown = React.useCallback((event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') {
      onEnterSearch?.();
    }
  }, [onEnterSearch]);

  return (
    <div className={cn('flex flex-wrap items-center gap-3', className)}>
      {fields.map((field) => {
        const value = values[field.key] ?? '';
        const width = field.width ?? SSOO_FILTER_FIELD_WIDTHS[field.size ?? (field.type === 'text' ? 'wide' : 'standard')];

        if (field.type === 'select') {
          return (
            <div key={field.key} className="max-w-full min-w-0" style={{ width }} data-ssoo-filter-field>
              {field.label ? <label htmlFor={`${fieldId}-${field.key}`} className="mb-1 block text-caption ssoo-text-primary-70">{field.label}</label> : null}
              <Select
                value={value || ALL_FILTER_VALUE}
                onValueChange={(nextValue) => onChange(field.key, nextValue === ALL_FILTER_VALUE ? '' : nextValue)}
              >
                <SelectTrigger id={`${fieldId}-${field.key}`} aria-label={field.label ?? field.placeholder ?? '전체'} className="h-control-h">
                  <SelectValue placeholder={field.placeholder ?? '전체'} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL_FILTER_VALUE}>{field.placeholder ?? '전체'}</SelectItem>
                  {field.options?.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        }

        if (field.type === 'text') {
          return (
            <div key={field.key} className="max-w-full min-w-0" style={{ width }} data-ssoo-filter-field>
              {field.label ? <label className="mb-1 block text-caption ssoo-text-primary-70" htmlFor={field.id}>{field.label}</label> : null}
              <SsooSearchInput
                id={field.id}
                name={field.name}
                ariaLabel={field.ariaLabel}
                intent="data-filter"
                value={value}
                placeholder={field.placeholder}
                onChange={(event) => onChange(field.key, event.target.value)}
                onKeyDown={handleKeyDown}
                className="h-control-h"
              />
            </div>
          );
        }

        if (field.type === 'dateRange') {
          const startValue = values[`${field.key}_start`] ?? '';
          const endValue = values[`${field.key}_end`] ?? '';
          return (
            <div key={field.key} className="flex min-w-0 items-center gap-2">
              {field.label ? <label className="text-caption ssoo-text-primary-70">{field.label}</label> : null}
              <Input
                type="date"
                value={startValue}
                onChange={(event) => onChange(`${field.key}_start`, event.target.value)}
                className="h-control-h w-36"
              />
              <span className="ssoo-text-primary-60">~</span>
              <Input
                type="date"
                value={endValue}
                onChange={(event) => onChange(`${field.key}_end`, event.target.value)}
                className="h-control-h w-36"
              />
            </div>
          );
        }

        return (
          <div key={field.key} className="min-w-0" style={{ width }}>
            {field.label ? <label className="mb-1 block text-caption ssoo-text-primary-70">{field.label}</label> : null}
            <Input
              type="date"
              value={value}
              placeholder={field.placeholder}
              onChange={(event) => onChange(field.key, event.target.value)}
              className="h-control-h"
            />
          </div>
        );
      })}
    </div>
  );
}

export function SsooDataWorkspaceContent({
  fitContent = false,
  layout = 'single',
  ratio = [50, 50],
  children,
  className,
}: SsooDataWorkspaceContentProps) {
  const childArray = React.Children.toArray(children);

  const getChildStyle = (index: number): React.CSSProperties | undefined => {
    if (layout === 'single' || childArray.length <= 1) {
      return { flex: 1 };
    }

    return { flex: ratio[index] ?? 50 };
  };

  return (
    <section
      className={cn(
        'min-h-0 min-w-0',
        fitContent ? 'shrink-0' : SSOO_WORKSPACE_RESULT_HEIGHT,
        layout === 'single' && 'flex flex-col',
        layout === 'vertical' && 'flex flex-col gap-0',
        layout === 'horizontal' && 'flex flex-row gap-0',
        className,
      )}
      data-ssoo-data-workspace-content
    >
      {childArray.map((child, index) => (
        <div
          key={index}
          style={getChildStyle(index)}
          className={cn(
            'flex min-h-0 min-w-0 flex-col [&>[data-ssoo-data-grid]]:flex-1',
            layout === 'vertical' && index > 0 && 'border-t border-ssoo-content-border',
            layout === 'horizontal' && index > 0 && 'border-l border-ssoo-content-border',
          )}
        >
          {child}
        </div>
      ))}
    </section>
  );
}
