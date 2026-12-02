import type { ApplicationMenuItem, ApplicationFavorite, NavigationAccess } from '../common/navigation';

export type PmsAccessType = NavigationAccess;
export type PmsAccessMenuItem = ApplicationMenuItem;
export type PmsFavoriteMenuItem = ApplicationFavorite;

/**
 * PMS navigation-centric access snapshot.
 *
 * Returned by `GET /api/menus/my` and used to hydrate the main menu, favorites,
 * and other navigation state for the PMS shell.
 *
 * This snapshot does not include a shared `policy` trace. PMS object-level
 * policy is resolved separately through `GET /api/projects/:id/access`, which
 * returns `PmsProjectAccessSnapshot`.
 */
export interface PmsAccessSnapshot {
  generalMenus: PmsAccessMenuItem[];
  adminMenus: PmsAccessMenuItem[];
  favorites: PmsFavoriteMenuItem[];
}
