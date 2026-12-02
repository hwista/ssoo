import type { SsooMdiTab, SsooMdiState, SsooMdiActions } from '@ssoo/web-shell';

// ============================================
// Tab Types
// MDI 탭 관련 타입 정의 (PMS 컨벤션)
// ============================================

/**
 * 탭 아이템 (문서 탭)
 * 
 * PMS와의 차이점:
 * - menuCode, menuId 없음 (DMS는 메뉴 기반이 아님)
 * - status, params, data 없음 (단순화)
 * - path 필수 (DMS는 파일 경로 기반)
 */
export interface TabItem extends SsooMdiTab {
  id: string;
  title: string;
  icon?: string;
  path: string;          // DMS 필수 (파일 경로 기반)
  isEditing?: boolean;
  reloadSeq?: number;
  closable: boolean;
  openedAt: Date;
  lastActiveAt: Date;
}

/**
 * 탭 열기 옵션
 */
export interface OpenTabOptions {
  id?: string;
  title: string;
  icon?: string;
  path: string;          // DMS 필수
  closable?: boolean;
  activate?: boolean;
  reloadOnExisting?: boolean;
}

export type TabStoreState = SsooMdiState<TabItem>;
export type TabStoreActions = SsooMdiActions<TabItem, OpenTabOptions>;
