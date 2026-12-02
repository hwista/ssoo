import type { SsooMdiTab, SsooMdiState, SsooMdiActions } from '@ssoo/web-shell';

// ============================================
// Tab Types
// MDI 탭 관련 타입 정의
// ============================================

/**
 * MDI 탭 아이템
 */
export interface TabItem extends SsooMdiTab {
  id: string; // 탭 고유 ID (menuCode + params로 생성)
  menuCode: string; // 메뉴 코드
  menuId: string; // 메뉴 ID
  title: string; // 탭 제목
  icon?: string; // 아이콘
  path?: string; // 원본 경로
  closable: boolean; // 닫기 가능 여부 (대시보드는 false)
  params?: Record<string, string>; // 동적 파라미터 (예: projectId)
  openedAt: Date; // 열린 시각
  lastActiveAt: Date; // 마지막 활성화 시각
}

/**
 * 탭 열기 옵션
 */
export interface OpenTabOptions {
  menuCode: string;
  menuId: string;
  title: string;
  icon?: string;
  path?: string;
  params?: Record<string, string>;
  closable?: boolean; // 기본값: true
  activate?: boolean; // 열면서 활성화 여부, 기본값: true
  replaceExisting?: boolean; // 같은 menuCode 탭이 있으면 교체
}

export type TabStoreState = SsooMdiState<TabItem>;
export interface TabStoreActions extends SsooMdiActions<TabItem, OpenTabOptions> {
  getTabByMenuCode: (menuCode: string, params?: Record<string, string>) => TabItem | undefined;
}
