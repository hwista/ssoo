import type { BmsExecutionTeamOptions } from '@ssoo/types/bms';
import { bmsRequest } from '../client';

export interface DivisionOption { id: string; name: string; canWrite?: boolean }

const DIVISION_FALLBACK = '사업부를 조회할 수 없습니다.';

async function readDivisionList(url: string, signal?: AbortSignal): Promise<DivisionOption[]> {
  const data = await bmsRequest<unknown>({ url, method: 'GET', signal }, DIVISION_FALLBACK);
  if (!Array.isArray(data)) throw new Error(DIVISION_FALLBACK);
  return data.map((item: DivisionOption) => ({ id: String(item.id), name: String(item.name), canWrite: item.canWrite }));
}

export const organizationsApi = {
  /** 로그인 계정의 소속 사업부(보통 1개). */
  businessDivision: (signal?: AbortSignal) => readDivisionList('/bms/business-division', signal),
  /** 볼 수 있는 사업부 목록(canWrite: 등록 가능 여부). */
  divisionOptions: (signal?: AbortSignal) => readDivisionList('/bms/division-options', signal),
  /** 사업부의 실행 팀 후보. */
  executionTeams: (divisionId: string, signal?: AbortSignal) =>
    bmsRequest<BmsExecutionTeamOptions>({ url: '/bms/execution-teams', method: 'GET', params: { divisionId }, signal }, '실행 팀 후보를 조회할 수 없습니다.'),
};
