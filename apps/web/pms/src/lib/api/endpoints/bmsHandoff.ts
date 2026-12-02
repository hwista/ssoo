import { apiClient } from '../client';
import type { ApiResponse } from '../types';
import type {
  BmsContract,
  BmsContractListResponse,
  BmsContractPmsHandoffPreview,
  BmsContractPmsHandoffReadiness,
  BmsContractStatus,
} from '@ssoo/types/bms';

export interface BmsContractHandoffCandidateFilters {
  search?: string;
  status?: BmsContractStatus | 'all';
  readyOnly?: boolean;
}

export interface BmsContractPmsHandoffCandidate {
  contractId: string;
  contractCode: string;
  customerName: string;
  contractName: string;
  ownerName: string;
  status: BmsContractStatus;
  confirmed: boolean;
  readiness: BmsContractPmsHandoffReadiness;
  blockedReasons: string[];
  wbsCode?: string;
  contractStartDate: string;
  contractEndDate: string;
  revenueTotal: number;
  externalCostTotal: number;
  marginRate: number;
  billingPlanCount: number;
  pmsHandoffStatus: BmsContract['pmsHandoffStatus'];
  updatedAt: string;
}

function buildCandidate(contract: BmsContract): BmsContractPmsHandoffCandidate {
  const billingRevenueTotal = contract.billingPlan.reduce(
    (sum, line) => sum + line.revenueAmount,
    0,
  );
  const billingExternalCostTotal = contract.billingPlan.reduce(
    (sum, line) => sum + line.externalCostAmount,
    0,
  );
  const blockedReasons = [
    ...(!contract.confirmed ? ['계약 확정 전'] : []),
    ...(!contract.wbsCode ? ['WBS 미지정'] : []),
    ...(contract.billingPlan.length === 0 ? ['청구계획 없음'] : []),
    ...(billingRevenueTotal !== contract.revenueTotal ? ['청구계획 매출 합계 불일치'] : []),
    ...(billingExternalCostTotal !== contract.externalCostTotal ? ['청구계획 외부원가 합계 불일치'] : []),
  ];

  return {
    contractId: contract.id,
    contractCode: contract.code,
    customerName: contract.customerName,
    contractName: contract.contractName,
    ownerName: contract.ownerName,
    status: contract.status,
    confirmed: contract.confirmed,
    readiness: blockedReasons.length === 0 ? 'ready' : 'blocked',
    blockedReasons,
    wbsCode: contract.wbsCode,
    contractStartDate: contract.contractStartDate,
    contractEndDate: contract.contractEndDate,
    revenueTotal: contract.revenueTotal,
    externalCostTotal: contract.externalCostTotal,
    marginRate: contract.marginRate,
    billingPlanCount: contract.billingPlan.length,
    pmsHandoffStatus: contract.pmsHandoffStatus,
    updatedAt: contract.updatedAt,
  };
}

export const bmsHandoffApi = {
  listCandidates: async (
    filters?: BmsContractHandoffCandidateFilters,
  ): Promise<ApiResponse<BmsContractPmsHandoffCandidate[]>> => {
    const response = await apiClient.get<ApiResponse<BmsContractListResponse>>('/bms/contracts', {
      params: {
        search: filters?.search?.trim() || undefined,
        status: filters?.status ?? 'all',
        sort: 'updated-desc',
      },
    });

    if (!response.data.success || !response.data.data) {
      return {
        success: false,
        data: null,
        message: response.data.message || 'BMS 계약 후보를 불러오지 못했습니다.',
      };
    }

    const candidates = response.data.data.items
      .map(buildCandidate)
      .filter((candidate) => !filters?.readyOnly || candidate.readiness === 'ready');

    return {
      success: true,
      data: candidates,
      message: response.data.message || '',
    };
  },

  getPreview: async (
    contractId: string,
  ): Promise<ApiResponse<BmsContractPmsHandoffPreview>> => {
    const response = await apiClient.get<ApiResponse<BmsContractPmsHandoffPreview>>(
      `/bms/contracts/${encodeURIComponent(contractId)}/pms-handoff-preview`,
    );
    return response.data;
  },
};
