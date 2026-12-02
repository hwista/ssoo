import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { Controller, Get, Post, Put, Delete, Param, Body, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import { MenuAdminService } from './menu-admin.service.js';
import { success } from '../../../common/index.js';
import { CreateMenuDto, UpdateMenuDto } from './dto/menu-admin.dto.js';

@ApiTags('Menu Administration')
@ApiBearerAuth()
@Controller('menus/admin')
@UseGuards(RolesGuard)
export class MenuAdminController {
  constructor(private readonly menuAdminService: MenuAdminService) {}

  @Get()
  @ApiOperation({ summary: '전체 메뉴 목록 (관리자)' })
  async findAll(@CurrentUser() actor: TokenPayload) {
    const data = await this.menuAdminService.findAll(actor);
    return success(data);
  }

  @Get(':id')
  @ApiOperation({ summary: '메뉴 상세 조회 (관리자)' })
  async findOne(@Param('id') id: string, @CurrentUser() actor: TokenPayload) {
    const data = await this.menuAdminService.findOne(BigInt(id), actor);
    return success(data);
  }

  @Post()
  @ApiOperation({ summary: '메뉴 생성' })
  async create(@Body() dto: CreateMenuDto, @CurrentUser() actor: TokenPayload) {
    const result = await this.menuAdminService.create(dto, actor);
    return success(result);
  }

  @Put(':id')
  @ApiOperation({ summary: '메뉴 수정' })
  async update(@Param('id') id: string, @Body() dto: UpdateMenuDto, @CurrentUser() actor: TokenPayload) {
    const result = await this.menuAdminService.update(BigInt(id), dto, actor);
    return success(result);
  }

  @Delete(':id')
  @ApiOperation({ summary: '메뉴 비활성화' })
  async deactivate(@Param('id') id: string, @CurrentUser() actor: TokenPayload) {
    const result = await this.menuAdminService.deactivate(BigInt(id), actor);
    return success(result);
  }
}
