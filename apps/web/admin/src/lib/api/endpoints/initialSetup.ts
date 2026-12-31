export interface SetupStatus { required: boolean; enabled: boolean }

/**
 * 최초 관리자 설정(로그인 전). 공용 클라이언트를 쓰지 않는다: 세션이 없는 단계라 401 세션 복원이 필요 없고,
 * 서버가 5xx로 보내는 설치 안내(설치 코드 미준비·기준정보 미준비)를 공용 오류 모델이 일반 문구로 바꾸면 안 된다.
 */
export async function setupRequest<T>(body?: Record<string, string>): Promise<T> {
  // eslint-disable-next-line no-restricted-syntax -- 로그인 전 공개 호출. 위 설명대로 공용 클라이언트 예외(CORE-API-02)
  const response = await fetch('/api/initial-setup', { method: body ? 'POST' : 'GET', cache: 'no-store',
    headers: { 'Content-Type': 'application/json' }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  if (!response.ok || !result.success) throw new Error(result.error?.message ?? '최초 설정 상태를 확인하지 못했습니다.');
  return result.data as T;
}
