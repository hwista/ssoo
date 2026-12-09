/** Organization shape is independent of its internal/external scope. */
export const ORGANIZATION_TYPES = [
  { value: 'company', label: '회사' },
  { value: 'headquarters', label: '본부' },
  { value: 'business_unit', label: '사업부' },
  { value: 'team', label: '팀' },
] as const;

export type OrganizationType = (typeof ORGANIZATION_TYPES)[number]['value'];
export type OrganizationScope = 'internal' | 'external';
