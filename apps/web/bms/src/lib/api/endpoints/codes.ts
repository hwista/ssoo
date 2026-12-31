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
  /** 공통코드 관리(등록·수정·비활성·영구 삭제·참조 확인). `path`는 `/api/codes` 아래 상대 경로다. */
  manage: <T>(path: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', body?: unknown) =>
    bmsRequest<T>({ url: `/codes${path}`, method, ...(body ? { data: body } : {}) }, '코드 요청에 실패했습니다.'),
};
