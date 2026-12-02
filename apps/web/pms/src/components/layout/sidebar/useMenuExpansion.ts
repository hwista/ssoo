'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useSidebarStore } from '@/stores/sidebar.store';
import type { MenuItem } from '@/types';

/** Show the work areas initially and reveal the current program after tab/URL navigation. */
export function useMenuExpansion(menus: MenuItem[], activeMenuCode?: string) {
  const initializedRoots = useRef(new Set<string>());
  const expandMenu = useSidebarStore(state => state.expandMenu);

  useEffect(() => {
    for (const menu of menus) {
      if (menu.menuType === 'group' && !initializedRoots.current.has(menu.menuId)) {
        initializedRoots.current.add(menu.menuId);
        expandMenu(menu.menuId);
      }
    }
  }, [menus, expandMenu]);

  const revealMenu = useCallback((menuCode: string) => {
    const reveal = (items: MenuItem[], ancestors: string[]): boolean => {
      for (const item of items) {
        if (item.menuCode === menuCode) {
          ancestors.forEach(expandMenu);
          return true;
        }
        if (reveal(item.children, [...ancestors, item.menuId])) return true;
      }
      return false;
    };
    reveal(menus, []);
  }, [menus, expandMenu]);

  useEffect(() => {
    if (activeMenuCode) revealMenu(activeMenuCode);
  }, [activeMenuCode, revealMenu]);

  return revealMenu;
}
