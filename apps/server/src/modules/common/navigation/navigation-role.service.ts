import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../../../database/database.service.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';
import { ApplicationAccessService } from '../access/application-access.service.js';
import { participationId } from '../onboarding/participation-write.service.js';
import { normalizeNavigationAccess } from './navigation-policy.js';

@Injectable()
export class NavigationRoleService {
  constructor(private readonly db: DatabaseService, private readonly access: ApplicationAccessService) {}
  async roles(application: string, actor: TokenPayload) {
    await this.access.authorize(application, actor);
    const rows = await this.db.client.role.findMany({ where: { isActive: true, NOT: { roleScopeCode: { startsWith: 'object:' } }, OR: [{ applicationCode: null }, { applicationCode: application }] }, orderBy: [{ sortOrder: 'asc' }, { roleCode: 'asc' }] });
    return rows.map(role => ({ id: role.roleId.toString(), codeValue: role.roleCode, displayNameKo: role.roleName, scope: role.roleScopeCode }));
  }
  async permissions(application: string, roleCode: string, actor: TokenPayload) {
    await this.access.authorize(application, actor);
    const role = await this.db.client.role.findFirst({ where: { roleCode, isActive: true, NOT: { roleScopeCode: { startsWith: 'object:' } }, OR: [{ applicationCode: null }, { applicationCode: application }] }, include: { rolePermissions: { where: { isActive: true, permission: { isActive: true } }, include: { permission: true } } } });
    if (!role) throw new NotFoundException('이 앱에서 사용할 역할을 찾을 수 없습니다.');
    const [menus, relations] = await Promise.all([
      this.db.menu.findMany({ where: { applicationCode: application, isActive: true }, orderBy: [{ menuLevel: 'asc' }, { sortOrder: 'asc' }] }),
      this.db.client.roleMenu.findMany({ where: { roleCode, menu: { applicationCode: application } } }),
    ]);
    const byMenu = new Map(relations.map(row => [row.menuId.toString(), row]));
    const capabilities = new Set(role.rolePermissions.map(row => row.permission.permissionCode));
    return menus.map(menu => {
      const row = byMenu.get(menu.id.toString());
      const baselineAccessType = menu.requiredPermissionCode ? capabilities.has('system.override') || capabilities.has(menu.requiredPermissionCode) ? 'full' : 'none' : normalizeNavigationAccess(row?.baselineAccessType ?? menu.defaultAccessType);
      const overridden = !menu.requiredPermissionCode && row?.isActive && row.accessType !== baselineAccessType;
      return { menuId: menu.id.toString(), menuCode: menu.menuCode, menuName: menu.menuName, menuPath: menu.menuPath,
        parentMenuId: menu.parentMenuId?.toString() ?? null, menuLevel: menu.menuLevel, isAdminMenu: menu.isAdminMenu, sortOrder: menu.sortOrder,
        accessType: overridden ? normalizeNavigationAccess(row.accessType) : baselineAccessType,
        baselineAccessType, accessSource: menu.requiredPermissionCode ? 'system-override' : overridden ? 'role-override' : 'baseline', isEditable: !menu.requiredPermissionCode,
      };
    });
  }
  async save(application: string, roleCode: string, actor: TokenPayload, changes: { menuId: string; accessType: string; expectedAccessType?: string }[]) {
    await this.access.authorize(application, actor);
    if (!await this.db.client.role.count({ where: { roleCode, isActive: true, NOT: { roleScopeCode: { startsWith: 'object:' } }, OR: [{ applicationCode: null }, { applicationCode: application }] } })) throw new NotFoundException('이 앱의 역할을 찾을 수 없습니다.');
    if (new Set(changes.map(change => change.menuId)).size !== changes.length) throw new BadRequestException('중복된 메뉴 변경입니다.');
    await this.db.client.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`navigation.tree.${application}`}))`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`navigation.role.${application}.${roleCode}`}))`;
      for (const change of changes) {
        if (!['full', 'read', 'none'].includes(change.accessType)) throw new BadRequestException('메뉴 접근 값을 확인해 주세요.');
        const menuId = participationId(change.menuId);
        const menu = await tx.menu.findFirst({ where: { id: menuId, applicationCode: application, isActive: true } });
        if (!menu) throw new NotFoundException('이 앱의 활성 메뉴를 찾을 수 없습니다.');
        if (menu.requiredPermissionCode) throw new BadRequestException('기능 권한으로 결정되는 메뉴는 역할·기능 연결에서 변경해 주세요.');
        const previous = await tx.roleMenu.findUnique({ where: { ux_cm_role_menu_r_role_menu: { roleCode, menuId } } });
        const baseline = normalizeNavigationAccess(previous?.baselineAccessType ?? menu.defaultAccessType);
        const current = previous?.isActive ? normalizeNavigationAccess(previous.accessType) : baseline;
        if (change.expectedAccessType === undefined || current !== change.expectedAccessType) throw new ConflictException('다른 작업에서 메뉴 권한이 변경되었습니다. 최신 권한을 비교한 뒤 다시 저장해 주세요.');
        const data = { accessType: change.accessType, baselineAccessType: baseline, isActive: change.accessType !== baseline,
          updatedBy: BigInt(actor.userId), lastSource: 'platform-navigation', lastActivity: 'menu.role-access.update' };
        await tx.roleMenu.upsert({ where: { ux_cm_role_menu_r_role_menu: { roleCode, menuId } },
          create: { ...data, roleCode, menuId, createdBy: BigInt(actor.userId) }, update: data });
      }
    });
    return { updated: changes.length };
  }
}
