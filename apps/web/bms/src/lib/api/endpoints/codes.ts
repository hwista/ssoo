import { bmsRequest } from '../client';

export interface CodeItemResponse {
  codeValue: string;
  displayNameKo: string;
  sortOrder: number;
  isActive: boolean;
}

export const codesApi = {
  /** 공통코드 그룹 목록(`/api/codes` 프록시). */
  listGroup: (codeGroup: string, signal?: AbortSignal) =>
    bmsRequest<CodeItemResponse[]>({ url: '/codes', method: 'GET', params: { codeGroup }, signal }, '공통코드를 불러오지 못했습니다.'),
};
