'use client';

import { useState, type ReactNode } from 'react';
import { Button } from '@ssoo/web-ui';
import { SsooWorkspaceCollection, type SsooWorkspaceCollectionProps } from './workspace-collection';

export interface SsooWorkspacePickerProps<T> extends Omit<SsooWorkspaceCollectionProps<T>, 'renderItem' | 'viewport'> {
  /** Independent selection tasks fill the workspace; embedded choices stay bounded. */
  viewport?: 'workspace' | 'choices';
  selectedKey?: string;
  onSelect: (item: T) => void;
  describe: (item: T) => { title: ReactNode; detail?: ReactNode; status?: ReactNode; disabled?: boolean; selectLabel: string };
  disabled?: boolean;
  collapseAfterSelect?: boolean;
}

/** Entity-neutral choice presentation. Eligibility and data remain owner decisions. */
export function SsooWorkspacePicker<T>({ selectedKey, onSelect, describe, disabled, collapseAfterSelect = false, viewport = 'choices', ...collection }: SsooWorkspacePickerProps<T>) {
  const [expanded, setExpanded] = useState(!selectedKey);
  const [lastChoice, setLastChoice] = useState<T | null>(null);
  const selectedItem = collection.items?.find(item => String(collection.itemKey(item)) === selectedKey)
    ?? (lastChoice && String(collection.itemKey(lastChoice)) === selectedKey ? lastChoice : null);
  if (collapseAfterSelect && !expanded && selectedItem) {
    const description = describe(selectedItem);
    return <section aria-label={collection.label} className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-md border p-3">
      <div className="min-w-0 break-words"><p className="text-caption text-muted-foreground">{collection.label}</p><p className="text-sm font-medium">{description.title}</p>{description.detail ? <p className="text-caption text-muted-foreground">{description.detail}</p> : null}{description.status ? <p className="text-caption">{description.status}</p> : null}</div>
      <Button type="button" variant="outline" disabled={disabled} onClick={() => setExpanded(true)}>선택 변경</Button>
    </section>;
  }
  return <SsooWorkspaceCollection {...collection} viewport={viewport} itemLayout="choice" renderItem={item => {
    const description = describe(item);
    const selected = String(collection.itemKey(item)) === selectedKey;
    return <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <div className="grid min-w-0 flex-1 gap-x-4 gap-y-1 break-words md:grid-cols-[minmax(0,2fr)_minmax(0,2fr)_minmax(0,1fr)] md:items-center">
        <p className="font-medium">{description.title}</p>
        {description.detail ? <p className="text-caption text-muted-foreground">{description.detail}</p> : null}
        {description.status ? <p className="text-caption">{description.status}</p> : null}
      </div>
      <Button type="button" variant={selected ? 'default' : 'outline'} aria-pressed={selected}
        aria-label={description.selectLabel} disabled={disabled || description.disabled}
        onClick={() => { onSelect(item); setLastChoice(item); if (collapseAfterSelect) setExpanded(false); }}>{selected ? '선택됨' : '선택'}</Button>
    </div>;
  }} />;
}
