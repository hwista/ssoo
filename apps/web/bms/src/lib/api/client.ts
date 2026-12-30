import type { AxiosRequestConfig } from 'axios';
import { createSharedAxiosApiClient, SharedApiError } from '@ssoo/web-auth';

// BMS 화면은 같은 출처 프록시(/api/bms/...)를 거친다. 프록시가 X-SSOO-App 헤더와 파일·스트림 응답 전달을 맡는다.
// 토큰 주입과 401 세션 복원·재시도는 공용 클라이언트가 처리하므로 화면에서 Authorization을 직접 넣지 않는다(CORE-API-02).
// 기존 fetch 호출에는 시간 제한이 없었다(견적 AI 추출 등 긴 요청). 동작을 바꾸지 않도록 0(제한 없음)으로 둔다.
export const apiClient = createSharedAxiosApiClient({ baseURL: '/api', timeout: 0 });

export { SharedApiError as ApiError };

interface BmsResponseEnvelope<T> {
  success: boolean;
  data: T;
  error?: { message?: string };
}

/** BMS 서버 응답 봉투({ success, data })를 풀어 data만 돌려준다. HTTP 오류는 공용 클라이언트가 SharedApiError로 바꾼다. */
export async function bmsRequest<T>(config: AxiosRequestConfig, fallbackMessage: string): Promise<T> {
  const response = await apiClient.request<BmsResponseEnvelope<T>>(config);
  if (!response.data?.success) {
    throw new SharedApiError(response.data?.error?.message || fallbackMessage, response.status);
  }
  return response.data.data;
}

export interface BmsDownloadedFile {
  blob: Blob;
  contentType: string;
  contentDisposition: string;
}

/** 파일 응답(DOCX 등)을 받는다. 오류 응답의 JSON 본문은 공용 클라이언트가 읽어 서버 문구를 살린다. */
export async function bmsDownload(config: AxiosRequestConfig): Promise<BmsDownloadedFile> {
  const response = await apiClient.request<Blob>({ ...config, responseType: 'blob' });
  return {
    blob: response.data,
    contentType: String(response.headers['content-type'] ?? ''),
    contentDisposition: String(response.headers['content-disposition'] ?? ''),
  };
}
