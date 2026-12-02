'use client';

import * as React from 'react';
import { Home } from 'lucide-react';

import { cn } from './cn';
import { useSsooMobileViewport } from './mobile-shell';
import { SsooPageHeader, type SsooPageHeaderProps } from './page-header';
import { SsooPageIndexRail, type SsooPageIndexRailProps } from './page-index-rail';
import { SsooViewTabs, type SsooViewTabsProps } from './view-tabs';
import {
  SSOO_CONTENT_PAGE_METRICS,
  SsooContentPageTemplate,
  type SsooContentPageTone,
} from './content-page-template';
import {
  SsooPageBreadcrumb,
  type SsooPageBreadcrumbItem,
} from './page-breadcrumb';

export const SSOO_WORKSPACE_PAGE_CONTENT_WIDTH_PX =
  SSOO_CONTENT_PAGE_METRICS.platformContentWidthPx;

export type SsooWorkspaceContentWidth = 'platform' | 'standard' | 'fluid';

export type SsooWorkspacePageDataAttributes = Partial<
  Record<`data-${string}`, string | number | boolean | undefined>
>;

export interface SsooWorkspacePageProps {
  breadcrumb?: Array<string | SsooPageBreadcrumbItem>;
  breadcrumbItems?: SsooPageBreadcrumbItem[];
  breadcrumbRootIconSlot?: React.ReactNode;
  breadcrumbAriaLabel?: string;
  title?: React.ReactNode;
  compact?: boolean;
  description?: string;
  status?: React.ReactNode;
  headerActions?: Partial<Omit<SsooPageHeaderProps, 'title' | 'description' | 'status' | 'className'>>;
  headerSlot?: React.ReactNode;
  index?: Omit<SsooPageIndexRailProps, 'className'>;
  viewTabs?: SsooViewTabsProps;
  /** Scroll the body without adding another visual surface. */
  scrollBody?: boolean;
  children?: React.ReactNode;
  contentWidth?: SsooWorkspaceContentWidth;
  pageTone?: SsooContentPageTone;
  className?: string;
  contentClassName?: string;
  contentDataAttributes?: SsooWorkspacePageDataAttributes;
}

function toBreadcrumbItem(item: string | SsooPageBreadcrumbItem, index: number): SsooPageBreadcrumbItem {
  if (typeof item !== 'string') {
    return item;
  }

  return {
    id: `${index}-${item}`,
    label: item,
    path: item,
  };
}

function createWorkspaceBreadcrumbSlot({
  breadcrumb,
  breadcrumbItems,
  breadcrumbRootIconSlot,
  breadcrumbAriaLabel,
}: Pick<
  SsooWorkspacePageProps,
  'breadcrumb' | 'breadcrumbItems' | 'breadcrumbRootIconSlot' | 'breadcrumbAriaLabel'
>) {
  const items = breadcrumbItems ?? breadcrumb?.map(toBreadcrumbItem) ?? [];

  return (
    <SsooPageBreadcrumb
      items={items}
      rootIconSlot={breadcrumbRootIconSlot === undefined ? <Home className="h-3.5 w-3.5" /> : breadcrumbRootIconSlot}
      ariaLabel={breadcrumbAriaLabel ?? '업무 화면 경로'}
    />
  );
}

export function SsooWorkspacePage({
  breadcrumb,
  breadcrumbItems,
  breadcrumbRootIconSlot,
  breadcrumbAriaLabel,
  title,
  compact = false,
  description,
  status,
  headerActions,
  headerSlot,
  index,
  viewTabs,
  scrollBody = false,
  children,
  contentWidth = 'platform',
  pageTone = 'neutral',
  className,
  contentClassName,
  contentDataAttributes,
}: SsooWorkspacePageProps) {
  const mobile = useSsooMobileViewport();
  const panelId = React.useId();
  const hasStatus = status !== undefined && status !== null && status !== false;
  const mainContentSlot = (
    <div className={cn('flex h-full min-h-0 min-w-0 overflow-hidden', className)} data-ssoo-workspace-page>
      <div
        {...contentDataAttributes}
        className={cn('flex h-full min-h-0 w-full flex-col gap-3', scrollBody ? 'overflow-auto [&>*]:shrink-0' : 'overflow-hidden', contentClassName)}
        data-ssoo-workspace-content-lane
        id={viewTabs ? panelId : undefined}
        role={viewTabs ? 'tabpanel' : undefined}
        aria-label={viewTabs ? String(viewTabs.items.find(item => item.id === viewTabs.activeItemId)?.label ?? '') : undefined}
      >
        {children}
      </div>
    </div>
  );

  return (
    <SsooContentPageTemplate
      preserveBodyViewport
      frameWidth={contentWidth}
      breadcrumbSlot={createWorkspaceBreadcrumbSlot({
        breadcrumb,
        breadcrumbItems,
        breadcrumbRootIconSlot,
        breadcrumbAriaLabel,
      })}
      headerSlot={<>
        {title || description || hasStatus || headerActions ? <SsooPageHeader mode="viewer" extraActionsPosition="right" {...headerActions} title={title} description={description} status={status} wrapContent compact={compact} /> : null}
        {index && (mobile || compact) ? <div data-ssoo-workspace-index><SsooPageIndexRail {...index} layout="horizontal" /></div> : null}
        {viewTabs ? <SsooViewTabs {...viewTabs} panelId={panelId} /> : null}
        {headerSlot}
      </>}
      leftSubContentSlot={index && !mobile && !compact ? <SsooPageIndexRail {...index} /> : null}
      mainContentSlot={mainContentSlot}
      pageTone={pageTone}
      pageVariant="fluid"
      contentSurface="plain"
      sidecarMode="hidden"
    />
  );
}
