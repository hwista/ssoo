'use client';

import type { ReactNode } from 'react';
import { cn } from './cn';
import { SSOO_PAGE_CHROME_CLASSES, SSOO_PAGE_CHROME_METRICS } from './page-chrome-metrics';

export interface SsooPageChromeStackProps {
  breadcrumbSlot: ReactNode;
  headerSlot: ReactNode;
  children: ReactNode;
  className?: string;
  /** One width for breadcrumb, header and body. Includes neither outer padding. */
  contentMaxWidthPx?: number;
}

export function SsooPageChromeStack({
  breadcrumbSlot,
  headerSlot,
  children,
  className,
  contentMaxWidthPx,
}: SsooPageChromeStackProps) {
  return (
    <div className={cn(SSOO_PAGE_CHROME_CLASSES.stack, 'mx-auto w-full min-w-0', className)}
      style={contentMaxWidthPx ? { maxWidth: contentMaxWidthPx + SSOO_PAGE_CHROME_METRICS.stackPaddingPx * 2 } : undefined}
      data-ssoo-page-frame>
      {breadcrumbSlot}
      {headerSlot}
      {children}
    </div>
  );
}
