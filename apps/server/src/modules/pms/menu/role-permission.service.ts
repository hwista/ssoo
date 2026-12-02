import { Injectable } from '@nestjs/common';
import { NavigationRoleService } from '../../common/navigation/navigation-role.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
/** Compatibility URLs share the platform menu-role mutation owner. */
@Injectable()
export class RolePermissionService {
  constructor(private readonly common: NavigationRoleService) {}
  getRoles(actor: TokenPayload) { return this.common.roles('pms', actor); }
  getRoleMenuPermissions(role: string, actor: TokenPayload) { return this.common.permissions('pms', role, actor); }
  updateRoleMenuPermissions(role: string, changes: { menuId: string; accessType: string; expectedAccessType?: string }[], actor: TokenPayload) { return this.common.save('pms', role, actor, changes); }
}
