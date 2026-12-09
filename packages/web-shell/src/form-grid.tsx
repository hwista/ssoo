'use client';

import type { ReactNode } from 'react';
import { cn } from './cn';

export type SsooFieldSpan = 1 | 2 | 3 | 'full';

/** Form geometry follows the available panel, not the browser width. */
export function SsooFormGrid({ children, columns = 2 }: {
  children: ReactNode;
  columns?: 1 | 2 | 3;
}) {
  return <div className="min-w-0 [container-type:inline-size] [container-name:ssoo-form]" data-ssoo-form>
    <div data-ssoo-form-grid={columns} className={cn(
      'grid min-w-0 grid-cols-1 items-start gap-x-4 gap-y-3 [&>[data-ssoo-field]]:row-span-3 [&>[data-ssoo-field]]:grid-rows-subgrid [&>[data-ssoo-span=full]]:col-span-full',
      columns >= 2 && "[@container_ssoo-form_(min-width:32rem)]:grid-cols-2 [@container_ssoo-form_(min-width:32rem)]:[&>[data-ssoo-span='2']]:col-span-2 [@container_ssoo-form_(min-width:32rem)]:[&>[data-ssoo-span='3']]:col-span-2",
      columns === 3 && "[@container_ssoo-form_(min-width:50rem)]:grid-cols-3 [@container_ssoo-form_(min-width:50rem)]:[&>[data-ssoo-span='3']]:col-span-3",
    )}>{children}</div>
  </div>;
}

/** Non-field content occupies an explicit lane without pretending to be an input. */
export function SsooFormRegion({ children, span = 'full', id }: {
  children: ReactNode;
  span?: SsooFieldSpan;
  id?: string;
}) {
  return <div id={id} className="min-w-0 scroll-mt-4" data-ssoo-form-region data-ssoo-span={span}>{children}</div>;
}
