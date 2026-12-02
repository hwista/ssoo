'use client';

import { useQuery } from '@tanstack/react-query';
import { bmsHandoffApi } from '@/lib/api';
import type {
  BmsContractHandoffCandidateFilters,
  BmsContractPmsHandoffCandidate,
} from '@/lib/api/endpoints/bmsHandoff';
import type { ApiResponse } from '@/lib/api/types';
import type { BmsContractPmsHandoffPreview } from '@ssoo/types/bms';

export const bmsHandoffKeys = {
  all: ['bms-handoff'] as const,
  candidates: (filters?: BmsContractHandoffCandidateFilters) =>
    [...bmsHandoffKeys.all, 'candidates', filters] as const,
  preview: (contractId?: string) =>
    [...bmsHandoffKeys.all, 'preview', contractId] as const,
};

export function useBmsContractHandoffCandidates(
  filters?: BmsContractHandoffCandidateFilters,
  enabled = true,
) {
  return useQuery<ApiResponse<BmsContractPmsHandoffCandidate[]>, Error>({
    queryKey: bmsHandoffKeys.candidates(filters),
    queryFn: () => bmsHandoffApi.listCandidates(filters),
    enabled,
    staleTime: 60 * 1000,
  });
}

export function useBmsContractPmsHandoffPreview(contractId?: string) {
  return useQuery<ApiResponse<BmsContractPmsHandoffPreview>, Error>({
    queryKey: bmsHandoffKeys.preview(contractId),
    queryFn: () => bmsHandoffApi.getPreview(contractId!),
    enabled: Boolean(contractId),
    staleTime: 30 * 1000,
  });
}
