import { createSharedAxiosApiClient, SharedApiError } from '@ssoo/web-auth';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api';

export { SharedApiError as ApiError };

export const apiClient = createSharedAxiosApiClient({ baseURL: API_BASE_URL });

/**
 * Admin 자체 Next route(`/api/launch-readiness` 등)용 같은 출처 클라이언트. 토큰 주입·401 세션 복원은 apiClient와 같다.
 * route가 여러 서버 조회를 모아 응답하므로 시간 제한을 두지 않는다(route가 조회마다 제한을 둔다).
 */
export const appRouteClient = createSharedAxiosApiClient({ baseURL: '/api', timeout: 0 });
