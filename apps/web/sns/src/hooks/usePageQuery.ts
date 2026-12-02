'use client';

import { useSsooWorkspaceQueryValue, useSsooWorkspaceQueryUpdate } from '@ssoo/web-shell';

/** Domain filters live in the tab path so navigation and reload restore the same view. */
export function usePageQuery() {
  const keyword = useSsooWorkspaceQueryValue('q');
  const category = useSsooWorkspaceQueryValue('category');
  const page = useSsooWorkspaceQueryValue('page');
  const change = useSsooWorkspaceQueryUpdate();
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ q: keyword, category, page })) if (value) params.set(key, value);
  const update = (values: Record<string, string | number | undefined>) => {
    change(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value === undefined ? undefined : String(value)])));
  };
  return { params, update };
}
