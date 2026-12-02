'use client';

import { Settings } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  AuthUserMenu,
  getSsooUserSurfaceTabId,
  getSsooUserSurfaceTabPath,
  getSsooUserSurfaceTabTitle,
  useSharedLogout,
  type SsooUserSurfaceTabKind,
} from '@ssoo/web-auth';
import { LOGIN_PATH } from '@/lib/constants/routes';
import { useAuthStore, useMenuStore } from '@/stores';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';

interface UserMenuProps {
  /** 드롭다운 너비 (부모 액션 영역 기준) */
  dropdownWidth?: number;
}

/**
 * 사용자 프로필 드롭다운 메뉴
 * - 사용자 정보 표시 (loginId)
 * - 개인 설정
 * - 로그아웃
 */
export function UserMenu({ dropdownWidth }: UserMenuProps) {
  const user = useAuthStore((state) => state.user);
  const openTab = useOpenTabWithConfirm();
  const menuMap = useMenuStore((state) => state.menuMap);
  const managementShortcuts = [...menuMap.values()].filter(menu =>
    menu.accessType !== 'none' && ['/admin/code', '/admin/menu', '/admin/role'].includes(menu.menuPath ?? ''));
  const router = useRouter();
  const handleLogout = useSharedLogout({
    authStore: useAuthStore,
    navigate: (path) => router.replace(path),
    loginPath: LOGIN_PATH,
  });

  const openUserSurfaceTab = (kind: SsooUserSurfaceTabKind) => {
    const title = getSsooUserSurfaceTabTitle(kind);
    const path = getSsooUserSurfaceTabPath(kind);
    openTab({
      menuCode: getSsooUserSurfaceTabId(kind),
      menuId: getSsooUserSurfaceTabId(kind),
      title,
      icon: kind === 'personal-settings' ? 'Settings' : 'User',
      path,
      closable: true,
      activate: true,
    });
  };

  return (
    <AuthUserMenu
      user={user}
      dropdownWidth={dropdownWidth}
      onLogout={handleLogout}
      actions={[{ key: 'project-settings', label: '프로젝트 사용 설정', icon: Settings, onSelect: () => {
        openTab({ menuCode: 'project.settings', menuId: 'pms-settings', title: '프로젝트 사용 설정', path: '/project-settings', icon: 'Settings', closable: true, activate: true });
      } }, ...managementShortcuts.map(menu => ({
        key: menu.menuCode, label: menu.menuName, icon: Settings,
        onSelect: () => { void openTab({ menuCode: menu.menuCode, menuId: menu.menuId, title: menu.menuName, path: menu.menuPath!, closable: true, activate: true }); },
      }))]}
      accountCenter={{ snsAppUrl: process.env.NEXT_PUBLIC_SNS_APP_URL }}
      userSurfaces={{
        myProfile: { onSelect: () => openUserSurfaceTab('my-profile') },
        personalSettings: { onSelect: () => openUserSurfaceTab('personal-settings') },
      }}
    />
  );
}
