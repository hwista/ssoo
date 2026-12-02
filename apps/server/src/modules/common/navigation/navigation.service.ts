import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import type { ApplicationMenuItem, ApplicationNavigation, SsooAppKey } from '@ssoo/types/common';
import { DatabaseService } from '../../../database/database.service.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';
import { AccessFoundationService } from '../access/access-foundation.service.js';
import { accessApplication, ScopedAccessService } from '../access/scoped-access.service.js';
import { PlatformAdmissionService } from '../onboarding/platform-admission.service.js';
import { accessibleNavigationTree, flattenNavigation, resolveNavigationAccess } from './navigation-policy.js';

@Injectable()
export class NavigationService {
  constructor(private readonly db: DatabaseService, private readonly foundation: AccessFoundationService, private readonly admission: PlatformAdmissionService, private readonly scoped: ScopedAccessService) {}

  async snapshot(applicationCode: string, actor: TokenPayload): Promise<ApplicationNavigation> {
    const application = accessApplication(applicationCode);
    if (!application || !['admin', 'pms', 'bms'].includes(application)) throw new BadRequestException('메뉴 관리 대상 앱이 아닙니다.');
    const userId = BigInt(actor.userId);
    const state = await this.admission.state(userId);
    const context = await this.foundation.resolveActionPermissionContext(actor);
    const roles = application === 'admin' ? [] : await this.foundation.getServiceRoleCodes(userId, application);
    const empty: ApplicationNavigation = { application, generalMenus: [], adminMenus: [], favorites: [], canManage: false, manageableApplications: [] };
    if (state.status !== 'active' || (application !== 'admin' && !context.policy.hasSystemOverride && !roles.length)) return empty;
    const now = new Date();
    const assigned = await this.scoped.resolve({ userId: actor.userId, organizationIds: (await this.foundation.getUserOrganizationIds(userId, now)).map(id => id.toString()), application, admitted: true, evaluatedAt: now.toISOString() });
    const [menus, definitions, roleMenus, exceptions, favorites] = await Promise.all([
      this.db.menu.findMany({ where: { applicationCode: application, isActive: true }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }),
      this.db.client.role.findMany({ where: { roleCode: { in: roles }, isActive: true }, orderBy: [{ navigationPriority: 'desc' }, { roleCode: 'asc' }] }),
      this.db.client.roleMenu.findMany({ where: { roleCode: { in: [...new Set([...roles, ...assigned.roleCodes])] }, menu: { applicationCode: application } } }),
      this.db.client.userMenu.findMany({ where: { userId, isActive: true, menu: { applicationCode: application }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] } }),
      this.db.userFavorite.findMany({ where: { userId, isActive: true, menu: { applicationCode: application } }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }),
    ]);
    // Legacy service roles use the common role directory's explicit navigation precedence, not app-local role names.
    const roleCode = definitions[0]?.roleCode;
    const roleByMenu = new Map(roleMenus.filter(row => row.roleCode === roleCode).map(row => [row.menuId.toString(), row]));
    const exceptionByMenu = new Map(exceptions.map(row => [row.menuId.toString(), row]));
    const permissions = new Set(context.grantedPermissionCodes);
    const manageableApplications = (['admin', 'pms', 'bms'] as SsooAppKey[]).filter(app => context.policy.hasSystemOverride || permissions.has(`${app}.access.manage`));
    if (manageableApplications.length) permissions.add('common.access.manage');
    if ((await this.admission.reviewAuthorities(userId)).length) permissions.add('common.requests.review');
    const items: ApplicationMenuItem[] = menus.map(menu => ({
      menuId: menu.id.toString(), application, menuCode: menu.menuCode, menuName: menu.menuName,
      menuNameEn: menu.menuNameEn, menuType: menu.menuType, menuPath: menu.menuPath, icon: menu.icon,
      sortOrder: menu.sortOrder, menuLevel: menu.menuLevel, parentMenuId: menu.parentMenuId?.toString() ?? null,
      isVisible: menu.isVisible, isEnabled: menu.isEnabled, isAdminMenu: menu.isAdminMenu,
      description: menu.description, searchKeywords: menu.searchKeywords, children: [],
      accessType: resolveNavigationAccess({ defaultAccess: menu.defaultAccessType, requiredPermission: menu.requiredPermissionCode,
        permissions, systemOverride: context.policy.hasSystemOverride, role: roleByMenu.get(menu.id.toString()),
        additionalRoles: roleMenus.filter(row => row.menuId === menu.id && assigned.roleCodes.includes(row.roleCode) && row.roleCode !== roleCode), exception: exceptionByMenu.get(menu.id.toString()) }),
    }));
    const tree = accessibleNavigationTree(items);
    const accessible = new Map(flattenNavigation(tree).filter(item => item.accessType !== 'none' && item.menuPath).map(item => [item.menuId, item]));
    return { application, canManage: context.policy.hasSystemOverride || permissions.has(`${application}.access.manage`), manageableApplications,
      generalMenus: tree.filter(item => !item.isAdminMenu), adminMenus: tree.filter(item => item.isAdminMenu),
      favorites: favorites.flatMap(favorite => {
        const item = accessible.get(favorite.menuId.toString());
        return item ? [{ id: favorite.id.toString(), menuId: item.menuId, menuCode: item.menuCode, menuName: item.menuName, menuPath: item.menuPath, icon: item.icon, sortOrder: favorite.sortOrder }] : [];
      }),
    };
  }

  async addFavorite(application: string, actor: TokenPayload, menuId: bigint) {
    const snapshot = await this.snapshot(application, actor);
    const item = flattenNavigation([...snapshot.generalMenus, ...snapshot.adminMenus]).find(menu => menu.menuId === menuId.toString() && menu.accessType !== 'none' && menu.menuPath);
    if (!item) throw new ForbiddenException('접근할 수 있는 메뉴만 즐겨찾기에 추가할 수 있습니다.');
    const userId = BigInt(actor.userId);
    const favorite = await this.db.client.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`navigation.favorites.${actor.userId}.${application}`}))`;
      const existing = await tx.userFavorite.findUnique({ where: { ux_cm_user_favorite_r_user_menu: { userId, menuId } } });
      if (existing?.isActive) return existing;
      const max = await tx.userFavorite.aggregate({ where: { userId, isActive: true, menu: { applicationCode: application } }, _max: { sortOrder: true } });
      const sortOrder = (max._max.sortOrder ?? -1) + 1;
      return tx.userFavorite.upsert({ where: { ux_cm_user_favorite_r_user_menu: { userId, menuId } }, create: { userId, menuId, sortOrder }, update: { isActive: true, sortOrder } });
    });
    return { id: favorite.id.toString(), menuId: item.menuId, menuCode: item.menuCode, menuName: item.menuName, menuPath: item.menuPath, icon: item.icon, sortOrder: favorite.sortOrder };
  }

  async removeFavorite(application: string, actor: TokenPayload, menuId: bigint) {
    // Removing a stale favorite remains possible after access was revoked.
    await this.db.userFavorite.updateMany({ where: { userId: BigInt(actor.userId), menuId, menu: { applicationCode: application } }, data: { isActive: false } });
    return { removed: true };
  }
}
