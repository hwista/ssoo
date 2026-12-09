'use client';

import type { Key, ReactNode } from 'react';
import { cn } from './cn';
import { SSOO_WORKSPACE_RESULT_HEIGHT } from './workspace-layout';
import { SsooDataGridPagination, type SsooDataGridPagination as Pagination } from './data-grid/chrome';
import { SsooErrorNotice, type SsooErrorNoticeProps } from './error-recovery';
import { SsooWorkspaceSection } from './workspace-section';

export interface SsooWorkspaceCollectionProps<T> {
  title?: ReactNode;
  description?: ReactNode;
  label: string;
  filters?: ReactNode;
  actions?: ReactNode;
  items: readonly T[] | undefined;
  itemKey: (item: T) => Key;
  renderItem: (item: T) => ReactNode;
  loading?: boolean;
  loadingMessage?: string;
  error?: unknown;
  errorActions?: SsooErrorNoticeProps['actions'];
  empty: { message: ReactNode; description?: ReactNode; actions?: ReactNode };
  pagination?: Pagination;
  footer?: ReactNode;
  viewport?: 'content' | 'choices' | 'workspace';
  itemLayout?: 'record' | 'choice';
}

/** Collection presentation only; the owner supplies queries, filters and mutations. */
export function SsooWorkspaceCollection<T>({
  title, description, label, filters, actions, items, itemKey, renderItem,
  loading = false, loadingMessage = '목록을 불러오는 중…', error, errorActions,
  empty, pagination, footer, viewport = 'content', itemLayout = 'record',
}: SsooWorkspaceCollectionProps<T>) {
  return <SsooWorkspaceSection layout={viewport === 'workspace' ? 'workspace' : 'flow'} title={title} description={description} aria-label={label}>
    <div className={cn("min-w-0 overflow-hidden rounded-lg border border-ssoo-content-border bg-card", viewport === 'workspace' && [SSOO_WORKSPACE_RESULT_HEIGHT, "flex flex-col"])} data-ssoo-collection data-ssoo-collection-viewport={viewport} aria-busy={loading}>
      {filters || actions ? <div className="flex shrink-0 flex-wrap items-end justify-between gap-3 border-b border-ssoo-content-border p-4" data-ssoo-collection-controls>
        {filters ? <div className="flex min-w-0 grow basis-48 flex-wrap items-end gap-4">{filters}</div> : null}
        {actions ? <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div> : null}
      </div> : null}
      <div className={viewport === 'workspace' ? "min-h-0 flex-1 overflow-y-auto" : undefined} data-ssoo-collection-body>
      {error ? <div className="p-4"><SsooErrorNotice error={error} actions={errorActions} /></div> : null}
      {loading ? <p role="status" className="p-4 text-sm text-muted-foreground">{loadingMessage}</p> : items && (!error || items.length > 0) ? <>
        {items.length ? <ul className={viewport === 'choices' ? 'max-h-[min(24rem,50dvh)] overflow-y-auto divide-y divide-ssoo-content-border' : 'divide-y divide-ssoo-content-border'} data-ssoo-collection-records>
          {items.map(item => <li key={itemKey(item)} className={cn('min-w-0 space-y-3 break-words text-sm', itemLayout === 'choice' ? 'px-4 py-2' : 'p-4')}>{renderItem(item)}</li>)}
        </ul> : <div className="space-y-3 p-5 text-sm" data-ssoo-collection-empty>
          <p role="status">{empty.message}</p>
          {empty.description ? <p className="text-muted-foreground">{empty.description}</p> : null}
          {empty.actions ? <div className="flex flex-wrap gap-2">{empty.actions}</div> : null}
        </div>}
      </> : null}
      </div>
      {!loading && items && (!error || items.length > 0) ? <div className="shrink-0 border-t border-ssoo-content-border p-4" data-ssoo-collection-footer>
          {pagination ? <SsooDataGridPagination {...pagination} /> : <p className="text-sm text-muted-foreground">조회 {items.length.toLocaleString()}건</p>}
        </div> : null}
      {footer ? <div className="shrink-0 space-y-3 border-t border-ssoo-content-border p-4">{footer}</div> : null}
    </div>
  </SsooWorkspaceSection>;
}
