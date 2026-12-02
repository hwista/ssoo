'use client';
import { SharedApplicationMenuTree } from '@ssoo/web-auth';
import { useLayoutStore, useMenuStore, useTabStore } from '@/stores';
import { useOpenTabWithConfirm } from '@/hooks';
import { Shield } from 'lucide-react';

export function AdminMenu() {
  const { adminMenus, favorites, addFavorite, removeFavorite } = useMenuStore();
  const { tabs, activeTabId } = useTabStore();
  const closeMobileMenu = useLayoutStore(state => state.closeMobileMenu);
  const openTab = useOpenTabWithConfirm();
  const activeTab = tabs.find(tab => tab.id === activeTabId);
  return <SharedApplicationMenuTree nodes={adminMenus} activeMenuCode={activeTab?.menuCode}
    favoriteIds={new Set(favorites.map(item => item.menuId))}
    onFavorite={(item, active) => { if (active) void addFavorite({ menuId: item.menuId, menuCode: item.menuCode, menuName: item.menuName, menuPath: item.menuPath || '', icon: item.icon }); else void removeFavorite(item.menuId); }}
    onNavigate={async item => { if (item.menuPath && await openTab({ menuCode: item.menuCode, menuId: item.menuId, title: item.menuName, icon: item.icon, path: item.menuPath })) closeMobileMenu(); }} />;
}
export { Shield as AdminIcon };
