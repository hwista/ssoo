import { apiClient } from '../client';
import type { ApiResponse } from '../types';

export interface OrganizationItem {
  orgId: string;
  orgCode: string;
  orgName: string;
  orgType: string;
  orgClass: string;
  scope: string;
  levelType?: string | null;
  parentOrgId?: string | null;
  parent?: { orgId: string; orgCode: string; orgName: string } | null;
  activeChildCount: number;
  activeMemberCount: number;
  isActive: boolean;
  memo?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateOrganizationRequest {
  orgName: string;
  orgType: string;
  scope?: 'internal' | 'external';
  parentOrgId?: string | null;
  memo?: string;
}

export type UpdateOrganizationRequest = Partial<CreateOrganizationRequest> & {
  isActive?: boolean;
};

export interface OrganizationImpact {
  organizationId: string;
  children: Array<{ id: string; name: string }>;
  memberships: number;
  grants: number;
  authorities: number;
  permissions: number;
  requests: number;
  canDeactivate: boolean;
}

export interface ParentOrganizationOption {
  id: string;
  code: string;
  name: string;
  type: string;
  scope: 'internal' | 'external';
  path: string[];
}

export interface ParentOrganizationPage {
  items: ParentOrganizationOption[];
  total: number;
  page: number;
  pageSize: number;
}

export const organizationsApi = {
  parentCandidates: (scope: 'internal' | 'external', query: string, page: number, excludeId?: string, signal?: AbortSignal) =>
    apiClient.get<ApiResponse<ParentOrganizationPage>>('/organizations/parent-candidates', { params: { scope, query, page, excludeId }, signal }).then(response => response.data.data!),
  impact: (id: string) => apiClient.get<ApiResponse<OrganizationImpact>>(`/organizations/${id}/impact`).then(response => response.data.data!),
  list: (includeInactive = false) =>
    apiClient
      .get<ApiResponse<OrganizationItem[]>>('/organizations', { params: { includeInactive } })
      .then((response) => response.data),
  create: (data: CreateOrganizationRequest) =>
    apiClient.post<ApiResponse<OrganizationItem>>('/organizations', data).then((response) => response.data),
  update: (id: string, data: UpdateOrganizationRequest) =>
    apiClient.put<ApiResponse<OrganizationItem>>(`/organizations/${id}`, data).then((response) => response.data),
  deactivate: (id: string) =>
    apiClient.delete<ApiResponse<OrganizationItem>>(`/organizations/${id}`).then((response) => response.data),
};
