'use client';

import { useIsMutating } from '@tanstack/react-query';
import { useCurrentTab } from './useCurrentTab';
import { useSsooUnsavedChanges } from '@ssoo/web-shell';

/** Keep the project pane protected even when a pending mutation's row unmounts. */
export function useProjectMutationBusy(): boolean {
  const owner = useCurrentTab();
  const pending = useIsMutating({ predicate: mutation => Boolean(owner?.id) && mutation.meta?.pmsOwnerTabId === owner?.id }) > 0;
  useSsooUnsavedChanges(false, pending);
  return pending;
}
