export interface BmsOwnerLookupItem {
  userId: string;
  userName: string;
  displayName?: string | null;
  loginId?: string | null;
  email?: string | null;
  departmentCode?: string | null;
  positionCode?: string | null;
  primaryOrganizationId?: string | null;
  primaryOrganizationCode?: string | null;
  primaryOrganizationName?: string | null;
  primaryOrganizationScope?: string | null;
}

export interface BmsOwnerLookupQuery {
  search?: string;
  limit?: number;
}

