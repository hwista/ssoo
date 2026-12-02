import type { SsooAppKey } from './auth';

export type NavigationAccess = 'full' | 'read' | 'none';
/** Menu visibility never grants permission to execute a business operation. */
export interface ApplicationMenuItem {
  menuId: string;
  application?: SsooAppKey;
  menuCode: string;
  menuName: string;
  menuNameEn?: string | null;
  searchKeywords?: string | null;
  menuType: string;
  menuPath?: string | null;
  icon?: string | null;
  sortOrder: number;
  menuLevel: number;
  parentMenuId?: string | null;
  isVisible: boolean;
  isEnabled?: boolean;
  isAdminMenu: boolean;
  description?: string | null;
  accessType: NavigationAccess;
  children: ApplicationMenuItem[];
}
export interface ApplicationFavorite {
  id: string;
  menuId: string;
  menuCode: string;
  menuName: string;
  menuPath?: string | null;
  icon?: string | null;
  sortOrder: number;
}
export interface ApplicationNavigation {
  application: SsooAppKey;
  generalMenus: ApplicationMenuItem[];
  adminMenus: ApplicationMenuItem[];
  favorites: ApplicationFavorite[];
  canManage: boolean;
  manageableApplications: SsooAppKey[];
}
