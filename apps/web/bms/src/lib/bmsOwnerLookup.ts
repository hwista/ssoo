import type { BmsOpportunityOwnerLookupItem } from '@ssoo/types/bms';

export const getOwnerLookupDisplayName = (item: BmsOpportunityOwnerLookupItem) => item.displayName?.trim() || item.userName;

export const formatOwnerLookupLabel = (item: BmsOpportunityOwnerLookupItem) => [
  getOwnerLookupDisplayName(item),
  item.loginId ? `@${item.loginId}` : null,
  item.email,
  item.primaryOrganizationName ?? item.departmentCode,
].filter(Boolean).join(' · ');
