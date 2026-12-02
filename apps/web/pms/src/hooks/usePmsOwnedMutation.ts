'use client';

import { useMutation, type UseMutationOptions } from '@tanstack/react-query';
import { useCurrentTab } from './useCurrentTab';

/** Preserve the initiating pane identity in the mutation cache after a row unmounts. */
export function usePmsOwnedMutation<TData = unknown, TError = Error, TVariables = void, TContext = unknown>(
  options: UseMutationOptions<TData, TError, TVariables, TContext>,
) {
  const owner = useCurrentTab();
  return useMutation({ ...options, meta: { ...options.meta, pmsOwnerTabId: owner?.id } });
}
