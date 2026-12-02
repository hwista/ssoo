import type { QueryClient } from '@tanstack/react-query';

/** The management ledger and every project's chooser consume the same template owner. */
export function invalidatePmsTemplateViews(queryClient: QueryClient, kind: 'deliverables' | 'close-conditions') {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['pms-template-groups', kind] }),
    queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] === 'projects'
      && queryKey[1] === 'detail' && queryKey[3] === kind && queryKey[4] === 'templates' }),
  ]);
}
