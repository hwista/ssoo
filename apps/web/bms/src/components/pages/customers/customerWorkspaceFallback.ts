import type { BmsCustomerListResponse } from '@ssoo/types/bms';

export const customerFallback: BmsCustomerListResponse = {
  summary: {
    totalCount: 0,
    filteredCount: 0,
    prospectCount: 0,
    activeCount: 0,
    partnerCount: 0,
    inactiveCount: 0,
    activityBackfillCount: 0,
    activeFilters: { search: '', type: 'all', sort: 'updated-desc' },
  },
  items: [],
};
