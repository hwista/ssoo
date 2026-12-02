'use client';

import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import type {
  ApproveDmsDocumentAccessRequestPayload,
  CreateDmsDocumentAccessRequestPayload,
  CreateDmsDocumentDirectGrantPayload,
  DmsDocumentAccessRequestListQuery,
  DmsDocumentAccessRequestRole,
  DmsDocumentAccessRequestStatusFilter,
  DmsDocumentAccessRequestSummary,
  DmsDocumentDirectGrantResult,
  DmsManagedDocumentSummary,
  RejectDmsDocumentAccessRequestPayload,
  TransferDocumentOwnershipPayload,
  TransferDocumentOwnershipResult,
  UpdateDmsDocumentGrantRolePayload,
  UpdateDmsDocumentGrantRoleResult,
  UpdateDocumentVisibilityPayload,
} from '@ssoo/types/dms';
import { accessApi } from '@/lib/api/access';
import { getErrorMessage } from '@/lib/api/core';
import { aiSearchKeys } from '@/hooks/queries/useAiSearch';
import { useDocumentAccessRequestStore } from './dialog-store';

export const accessRequestKeys = {
  all: ['dms-access-requests'] as const,
  managedDocuments: ['dms-managed-documents'] as const,
  my: (query: DmsDocumentAccessRequestListQuery = {}) => [
    ...accessRequestKeys.all,
    'my',
    query.status ?? 'all',
    query.path ?? '',
  ] as const,
  inbox: (query: DmsDocumentAccessRequestListQuery = {}) => [
    ...accessRequestKeys.all,
    'inbox',
    query.status ?? 'all',
    query.path ?? '',
  ] as const,
};

interface AccessRequestQueryOptions {
  enabled?: boolean;
}

async function unwrap<T>(promise: Promise<{ success: boolean; data?: T; error?: string; message?: string }>): Promise<T> {
  const response = await promise;
  if (!response.success || response.data === undefined) {
    throw new Error(getErrorMessage(response));
  }
  return response.data;
}

function invalidateRequestQueries(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: accessRequestKeys.all });
  void queryClient.invalidateQueries({ queryKey: accessRequestKeys.managedDocuments });
  void queryClient.invalidateQueries({ queryKey: aiSearchKeys.results() });
}

function updateManagedDocumentGrantRole(
  queryClient: QueryClient,
  documentId: string,
  grantId: string,
  role: DmsDocumentAccessRequestRole,
) {
  queryClient.setQueryData<DmsManagedDocumentSummary[]>(
    accessRequestKeys.managedDocuments,
    (documents) => documents?.map((document) => {
      if (document.documentId !== documentId) {
        return document;
      }

      return {
        ...document,
        grants: document.grants.map((grant) => (
          grant.grantId === grantId ? { ...grant, role } : grant
        )),
      };
    }),
  );
}

export function useManageableDocumentsQuery(options: AccessRequestQueryOptions = {}) {
  return useQuery({
    queryKey: accessRequestKeys.managedDocuments,
    queryFn: () => unwrap<DmsManagedDocumentSummary[]>(accessApi.listManageableDocuments()),
    enabled: options.enabled ?? true,
  });
}

export function useMyDocumentAccessRequestsQuery(
  status: DmsDocumentAccessRequestStatusFilter = 'all',
  options: AccessRequestQueryOptions = {},
) {
  return useQuery({
    queryKey: accessRequestKeys.my({ status }),
    queryFn: () => unwrap(accessApi.listMyRequests({ status })),
    enabled: options.enabled ?? true,
  });
}

export function useMyDocumentAccessRequestsForPathQuery(
  query: DmsDocumentAccessRequestListQuery,
  options: AccessRequestQueryOptions = {},
) {
  return useQuery({
    queryKey: accessRequestKeys.my(query),
    queryFn: () => unwrap(accessApi.listMyRequests(query)),
    // Grant expiry has no required stream event; reopening must not reuse a fresh five-minute snapshot.
    staleTime: 0,
    enabled: options.enabled ?? true,
  });
}

export function useDocumentAccessInboxQuery(
  query: DmsDocumentAccessRequestListQuery = { status: 'pending' },
  options: AccessRequestQueryOptions = {},
) {
  return useQuery({
    queryKey: accessRequestKeys.inbox(query),
    queryFn: () => unwrap(accessApi.listInboxRequests(query)),
    enabled: options.enabled ?? true,
  });
}

export function useCreateReadAccessRequestMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateDmsDocumentAccessRequestPayload) => (
      unwrap<DmsDocumentAccessRequestSummary>(accessApi.createReadRequest(payload))
    ),
    onSuccess: () => {
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useApproveDocumentAccessRequestMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      accessRequestId: string;
      payload: ApproveDmsDocumentAccessRequestPayload;
    }) => unwrap<DmsDocumentAccessRequestSummary>(
      accessApi.approveRequest(params.accessRequestId, params.payload),
    ),
    onSuccess: () => {
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useRejectDocumentAccessRequestMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      accessRequestId: string;
      payload: RejectDmsDocumentAccessRequestPayload;
    }) => unwrap<DmsDocumentAccessRequestSummary>(
      accessApi.rejectRequest(params.accessRequestId, params.payload),
    ),
    onSuccess: () => {
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useCancelDocumentAccessRequestMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      accessRequestId: string;
    }) => unwrap<DmsDocumentAccessRequestSummary>(
      accessApi.cancelRequest(params.accessRequestId),
    ),
    onSuccess: (data) => {
      useDocumentAccessRequestStore.getState().clearRequestState(data.path);
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useUpdateDocumentVisibilityMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      documentId: string;
      payload: UpdateDocumentVisibilityPayload;
    }) => unwrap<{ documentId: string; visibilityScope: string }>(
      accessApi.updateDocumentVisibility(params.documentId, params.payload),
    ),
    onSuccess: () => {
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useTransferDocumentOwnershipMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      documentId: string;
      payload: TransferDocumentOwnershipPayload;
    }) => unwrap<TransferDocumentOwnershipResult>(
      accessApi.transferOwnership(params.documentId, params.payload),
    ),
    onSuccess: () => {
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useRevokeDocumentGrantMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      documentId: string;
      grantId: string;
    }) => unwrap<{ grantId: string; documentId: string }>(
      accessApi.revokeGrant(params.documentId, params.grantId),
    ),
    onSuccess: async ({ documentId, grantId }) => {
      // A pending list response must not restore a grant whose revocation the server confirmed.
      await queryClient.cancelQueries({ queryKey: accessRequestKeys.managedDocuments, exact: true });
      queryClient.setQueryData<DmsManagedDocumentSummary[]>(
        accessRequestKeys.managedDocuments,
        (documents) => documents?.map((document) => {
          if (document.documentId !== documentId || !document.grants.some((grant) => grant.grantId === grantId)) {
            return document;
          }

          const grants = document.grants.filter((grant) => grant.grantId !== grantId);
          return {
            ...document,
            grants,
            grantSummary: {
              total: grants.length,
              read: grants.filter((grant) => grant.role === 'read').length,
              write: grants.filter((grant) => grant.role === 'write').length,
              manage: grants.filter((grant) => grant.role === 'manage').length,
              expired: grants.filter((grant) => grant.expiresAt && Date.parse(grant.expiresAt) < Date.now()).length,
            },
          };
        }),
      );
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useUpdateDocumentGrantRoleMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: {
      documentId: string;
      grantId: string;
      payload: UpdateDmsDocumentGrantRolePayload;
    }) => unwrap<UpdateDmsDocumentGrantRoleResult>(
      accessApi.updateGrantRole(params.documentId, params.grantId, params.payload),
    ),
    onMutate: async (params) => {
      await queryClient.cancelQueries({ queryKey: accessRequestKeys.managedDocuments });
      const previousManagedDocuments = queryClient.getQueryData<DmsManagedDocumentSummary[]>(
        accessRequestKeys.managedDocuments,
      );

      updateManagedDocumentGrantRole(
        queryClient,
        params.documentId,
        params.grantId,
        params.payload.role,
      );

      return { previousManagedDocuments };
    },
    onError: (_error, _params, context) => {
      if (context?.previousManagedDocuments) {
        queryClient.setQueryData(
          accessRequestKeys.managedDocuments,
          context.previousManagedDocuments,
        );
      }
    },
    onSettled: () => {
      invalidateRequestQueries(queryClient);
    },
  });
}

export function useCreateDirectGrantMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: CreateDmsDocumentDirectGrantPayload) => (
      unwrap<DmsDocumentDirectGrantResult>(accessApi.createDirectGrant(payload))
    ),
    onSuccess: () => {
      invalidateRequestQueries(queryClient);
    },
  });
}
