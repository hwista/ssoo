import { NavigationRoleService } from './navigation-role.service.js';
import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';
import { success } from '../../../common/index.js';
import { participationId } from '../onboarding/participation-write.service.js';
import { NavigationService } from './navigation.service.js';
import { NavigationAdminService } from './navigation-admin.service.js';
import { CreateNavigationDto, UpdateNavigationDto, NavigationActiveDto, NavigationFavoriteDto, NavigationRolePermissionsDto } from './navigation.dto.js';

@ApiTags('Platform navigation')
@ApiBearerAuth()
@Controller('navigation/:application')
export class NavigationController {
  constructor(private readonly navigation: NavigationService, private readonly administration: NavigationAdminService, private readonly roles: NavigationRoleService) {}
  @Get('roles')
  async roleList(@Param('application') app: string, @CurrentUser() actor: TokenPayload) { return success(await this.roles.roles(app, actor)); }
  @Get('roles/:code/menus')
  async roleMenus(@Param('application') app: string, @Param('code') code: string, @CurrentUser() actor: TokenPayload) { return success(await this.roles.permissions(app, code, actor)); }
  @Put('roles/:code/menus')
  async roleSave(@Param('application') app: string, @Param('code') code: string, @CurrentUser() actor: TokenPayload, @Body() dto: NavigationRolePermissionsDto) { return success(await this.roles.save(app, code, actor, dto.permissions)); }
  @Get('my')
  async my(@Param('application') app: string, @CurrentUser() actor: TokenPayload) { return success(await this.navigation.snapshot(app, actor)); }
  @Post('favorites')
  async favorite(@Param('application') app: string, @CurrentUser() actor: TokenPayload, @Body() dto: NavigationFavoriteDto) { return success(await this.navigation.addFavorite(app, actor, participationId(dto.menuId))); }
  @Delete('favorites/:id')
  async removeFavorite(@Param('application') app: string, @Param('id') id: string, @CurrentUser() actor: TokenPayload) { return success(await this.navigation.removeFavorite(app, actor, participationId(id))); }
  @Get('menus')
  async list(@Param('application') app: string, @CurrentUser() actor: TokenPayload) { return success(await this.administration.list(app, actor)); }
  @Post('menus')
  async create(@Param('application') app: string, @CurrentUser() actor: TokenPayload, @Body() dto: CreateNavigationDto) { return success(await this.administration.save(app, actor, null, dto)); }
  @Put('menus/:id')
  async update(@Param('application') app: string, @Param('id') id: string, @CurrentUser() actor: TokenPayload, @Body() dto: UpdateNavigationDto) { return success(await this.administration.save(app, actor, id, dto)); }
  @Put('menus/:id/active')
  async active(@Param('application') app: string, @Param('id') id: string, @CurrentUser() actor: TokenPayload, @Body() dto: NavigationActiveDto) { return success(await this.administration.setActive(app, actor, id, dto.active, dto.reason, dto.expectedRevision)); }
}
