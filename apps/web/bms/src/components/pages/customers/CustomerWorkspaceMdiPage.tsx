'use client';

import { useSsooWorkspaceQueryUpdate } from '@ssoo/web-shell';
import type { BmsCustomerSort, BmsCustomerType } from '@ssoo/types/bms';
import { CustomerWorkspaceClient, type CustomerWorkspaceQuery } from './CustomerWorkspaceClient';
import { customerFallback } from './customerWorkspaceFallback';

function normalizeQuery(path: string): CustomerWorkspaceQuery {
  const [, queryString = ''] = path.split('?');
  const searchParams = new URLSearchParams(queryString);
  const type = searchParams.get('type') as BmsCustomerType | 'all' | 'current' | null;
  const sort = searchParams.get('sort') as BmsCustomerSort | null;
  const view = searchParams.get('view');

  return {
    search: (searchParams.get('search') ?? '').trim(),
    type: type && ['prospect', 'active', 'partner', 'inactive', 'all'].includes(type) ? type : 'current',
    sort: sort && ['activity-desc', 'name-asc'].includes(sort) ? sort : 'updated-desc',
    selected: searchParams.get('selected') ?? '',
    create: searchParams.get('create') === 'customer',
    view: view === 'list' || view === 'customer' || view === 'activity' ? view : undefined,
  };
}

export function CustomerWorkspaceMdiPage({ path, active }: { path: string; active: boolean }) {
  const updateQuery = useSsooWorkspaceQueryUpdate();
  return <CustomerWorkspaceClient data={customerFallback} query={normalizeQuery(path)} active={active}
    onCreated={id => updateQuery({ selected: id, create: undefined, view: 'customer' })}
    onViewChange={(view, selectedId) => updateQuery({ view, selected: selectedId })} />;
}
