import type {
  BmsOwnerLookupItem, BmsParticipantOrganizationOption, BmsRecordAccessLevel, BmsRecordAccessList, BmsRecordAccessTargetType,
} from '@ssoo/types/bms';
import { bmsRequest } from '../client';

const FALLBACK = '공유 대상을 처리하지 못했습니다. 다시 시도해 주세요.';
const recordPath = (targetType: BmsRecordAccessTargetType, targetKey: string) => `/bms/record-access/${targetType}/${encodeURIComponent(targetKey)}`;

export interface RecordAccessShareRequest {
  kind: 'participant_org' | 'assigned_user';
  orgId?: string;
  userId?: string;
  accessLevel: BmsRecordAccessLevel;
}

export const recordAccessApi = {
  get: (targetType: BmsRecordAccessTargetType, targetKey: string, signal?: AbortSignal) =>
    bmsRequest<BmsRecordAccessList>({ url: recordPath(targetType, targetKey), method: 'GET', signal }, FALLBACK),
  setExecutionTeam: (targetType: BmsRecordAccessTargetType, targetKey: string, orgId: string | null) =>
    bmsRequest<BmsRecordAccessList>({ url: `${recordPath(targetType, targetKey)}/execution-team`, method: 'PUT', data: { orgId } }, FALLBACK),
  addShare: (targetType: BmsRecordAccessTargetType, targetKey: string, request: RecordAccessShareRequest) =>
    bmsRequest<BmsRecordAccessList>({ url: `${recordPath(targetType, targetKey)}/shares`, method: 'POST', data: request }, FALLBACK),
  removeShare: (targetType: BmsRecordAccessTargetType, targetKey: string, shareId: string) =>
    bmsRequest<BmsRecordAccessList>({ url: `${recordPath(targetType, targetKey)}/shares/${encodeURIComponent(shareId)}`, method: 'DELETE' }, FALLBACK),
  participantOrganizations: (signal?: AbortSignal) =>
    bmsRequest<BmsParticipantOrganizationOption[]>({ url: '/bms/record-access/participant-organizations', method: 'GET', signal }, FALLBACK),
  userCandidates: (search: string, signal?: AbortSignal) =>
    bmsRequest<BmsOwnerLookupItem[]>({ url: '/bms/record-access/user-candidates', method: 'GET', params: { limit: '50', ...(search ? { search } : {}) }, signal }, FALLBACK),
};
