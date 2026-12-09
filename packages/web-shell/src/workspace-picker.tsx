'use client';

import { useMemo, useState, type ReactNode } from 'react';
import { Button } from '@ssoo/web-ui';
import type { SsooWorkspaceCollectionProps } from './workspace-collection';
import { SsooDataGrid } from './data-grid/grid';
import type { SsooGridColumnDef } from './data-grid/types';
import { SsooErrorNotice } from './error-recovery';
import { SsooWorkspaceDisclosure, SsooWorkspaceSection } from './workspace-section';

export interface SsooWorkspacePickerProps<T> extends Omit<SsooWorkspaceCollectionProps<T>, 'renderItem' | 'viewport'> {
  /** Independent selection tasks fill the workspace; embedded choices stay bounded. */
  viewport?: 'workspace' | 'choices';
  selectedKey?: string;
  onSelect: (item: T) => void;
  describe: (item: T) => { title: ReactNode; detail?: ReactNode; status?: ReactNode; disabled?: boolean; selectLabel: string };
  disabled?: boolean;
  collapseAfterSelect?: boolean;
  /** Keep a pending choice visible independently of the current search results. */
  showSelection?: boolean;
  /** Owner-supplied description when a choice is absent from loaded results. Not eligibility. */
  selectionSummary?: { title: ReactNode; detail?: ReactNode; status?: ReactNode };
  /** Business columns share the platform grid; the picker appends its selection action. */
  columns?: SsooGridColumnDef<T>[];
  columnLabels?: { title?: string; detail?: string; status?: string };
}

/** Entity-neutral choice presentation. Eligibility and data remain owner decisions. */
export function SsooWorkspacePicker<T>({ selectedKey, onSelect, describe, disabled, collapseAfterSelect = false, showSelection = false, selectionSummary, viewport = 'choices', columns, columnLabels, ...collection }: SsooWorkspacePickerProps<T>) {
  const [expanded, setExpanded] = useState(!selectedKey);
  const [lastChoice, setLastChoice] = useState<T | null>(null);
  const resultItem = collection.items?.find(item => String(collection.itemKey(item)) === selectedKey);
  const selectedItem = resultItem ?? (lastChoice && String(collection.itemKey(lastChoice)) === selectedKey ? lastChoice : null);
  const cachedDescription = selectedItem ? describe(selectedItem) : null;
  const description = !resultItem && selectionSummary ? { ...cachedDescription, ...selectionSummary } : cachedDescription;
  const selection = (collapseAfterSelect || showSelection) && selectedKey && description ? <section aria-label={`${collection.label} 현재 선택`} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-md border p-3">
    <div className="min-w-0 break-words"><p className="text-caption text-muted-foreground">{collection.label} · 현재 선택</p><p className="text-sm font-medium">{description.title}</p>{description.detail ? <p className="text-caption text-muted-foreground">{description.detail}</p> : null}{description.status ? <p className="text-caption">{description.status}</p> : null}</div>
  </section> : null;
  const data = useMemo(() => [...(collection.items ?? [])], [collection.items]);
  const gridColumns: SsooGridColumnDef<T>[] = columns ? [...columns] : [
    { id: 'picker-title', header: columnLabels?.title ?? '대상', minSize: 180, flex: 1,
      cell: ({ row }) => describe(row.original).title },
    ...(data.some(item => describe(item).detail != null) ? [{ id: 'picker-detail', header: columnLabels?.detail ?? '상세', minSize: 180, flex: 1,
      cell: ({ row }: { row: { original: T } }) => describe(row.original).detail }] : []),
    ...(data.some(item => describe(item).status != null) ? [{ id: 'picker-status', header: columnLabels?.status ?? '상태', minSize: 120,
      cell: ({ row }: { row: { original: T } }) => describe(row.original).status }] : []),
  ];
  gridColumns.push({ id: 'picker-select', header: '선택', actions: 'single', enableHiding: false,
    cell: ({ row }) => {
      const item = row.original;
      const itemDescription = describe(item);
      const selected = String(collection.itemKey(item)) === selectedKey;
      return <Button type="button" variant={selected ? 'default' : 'outline'} aria-pressed={selected}
        aria-label={itemDescription.selectLabel} disabled={disabled || collection.loading || Boolean(collection.error) || itemDescription.disabled}
        onClick={() => { onSelect(item); setLastChoice(item); if (collapseAfterSelect) setExpanded(false); }}>{selected ? '선택됨' : '선택'}</Button>;
    },
  });
  const results = <SsooWorkspaceSection title={collection.title} description={collection.description}
    actions={collection.actions} layout={viewport === 'workspace' ? 'workspace' : 'flow'} aria-label={collection.label}>
    {collection.filters}
    {collection.error ? <SsooErrorNotice error={collection.error} actions={collection.errorActions} /> : null}
    {collection.loading && collection.loadingMessage ? <p role="status" className="text-sm">{collection.loadingMessage}</p> : null}
    <SsooDataGrid columns={gridColumns} data={data} loading={collection.loading}
      getRowId={item => String(collection.itemKey(item))} selectedRowId={selectedKey}
      enableSorting={false} enableColumnTools={false} enableColumnFilters={false}
      heightMode={viewport === 'workspace' ? 'fill' : 'bounded'} fitViewport={viewport === 'workspace'}
      pagination={collection.pagination} mobileSummaryColumns={gridColumns.map(column => column.id ?? column.accessorKey ?? '')}
      mobileRowAction={false} emptyState={collection.error ? <span>조회 결과를 확인하지 못했습니다.</span> : <div className="space-y-2">
        <p role="status">{collection.empty.message}</p>
        {collection.empty.description ? <p>{collection.empty.description}</p> : null}
        {collection.empty.actions}
      </div>} />
    {!collection.pagination && !collection.loading && collection.items && (!collection.error || data.length > 0)
      ? <p className="text-sm text-muted-foreground">조회 {data.length.toLocaleString()}건</p> : null}
    {collection.footer}
  </SsooWorkspaceSection>;
  return <>{selection}{collapseAfterSelect && selection
    ? <SsooWorkspaceDisclosure layout="inline" summary={expanded ? '후보 접기' : '선택 변경'} open={expanded} disabled={disabled}
      onToggle={event => setExpanded(event.currentTarget.open)}>{results}</SsooWorkspaceDisclosure>
    : results}</>;
}
