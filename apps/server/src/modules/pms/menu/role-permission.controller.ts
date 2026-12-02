import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { Controller, Get, Put, Param, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import { RolePermissionService } from './role-permission.service.js';
import { success } from '../../../common/index.js';
import { UpdateRolePermissionsDto } from './dto/role-permission.dto.js';

@ApiTags('Role Permissions')
@ApiBearerAuth()
@Controller('roles')
@UseGuards(RolesGuard)
export class RolePermissionController {
  constructor(
    private readonly rolePermissionService: RolePermissionService,
  ) {}

  @Get()
  @ApiOperation({ summary: '역할 목록 조회' })
  async getRoles(@CurrentUser() actor: TokenPayload) {
    const data = await this.rolePermissionService.getRoles(actor);
    return success(data);
  }

  @Get(':roleCode/menus')
  @ApiOperation({ summary: '역할별 메뉴 권한 조회' })
  async getRoleMenuPermissions(@Param('roleCode') roleCode: string, @CurrentUser() actor: TokenPayload) {
    const data =
      await this.rolePermissionService.getRoleMenuPermissions(roleCode, actor);
    return success(data);
  }

  @Put(':roleCode/menus')
  @ApiOperation({ summary: '역할별 메뉴 권한 일괄 수정' })
  async updateRoleMenuPermissions(
    @Param('roleCode') roleCode: string,
    @Body() dto: UpdateRolePermissionsDto,
    @CurrentUser() actor: TokenPayload,
  ) {
    await this.rolePermissionService.updateRoleMenuPermissions(
      roleCode,
      dto.permissions, actor,
    );
    return success({ updated: true });
  }
}
