import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/index.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsDomainFeatureGuard } from '../access/bms-domain-feature.guard.js';
import { RequireBmsDomainFeature } from '../access/require-bms-domain-feature.decorator.js';
import { BusinessYearService } from './business-year.service.js';
import { CreateBusinessYearDto, UpdateBusinessYearDto } from './dto/business-year.dto.js';

@ApiTags('bms-business-years')
@ApiBearerAuth()
@Controller('bms/business-years')
@UseGuards(RolesGuard, BmsDomainFeatureGuard)
export class BusinessYearController {
  constructor(private readonly service: BusinessYearService) {}

  @Get()
  @RequireBmsDomainFeature('canReadBusinessYear')
  @ApiOperation({ summary: 'BMS 사업연도 목록 조회' })
  async list() { return success(await this.service.list()); }

  @Post()
  @RequireBmsDomainFeature('canManageBusinessYear')
  @ApiOperation({ summary: 'BMS 사업연도 추가' })
  async create(@Body() dto: CreateBusinessYearDto, @CurrentUser() user: TokenPayload) {
    return success(await this.service.create(dto.year, BigInt(user.userId)));
  }

  @Put(':id')
  @RequireBmsDomainFeature('canManageBusinessYear')
  @ApiOperation({ summary: 'BMS 사업연도 활성·비활성 변경' })
  async update(@Param('id') id: string, @Body() dto: UpdateBusinessYearDto, @CurrentUser() user: TokenPayload) {
    return success(await this.service.setActive(id, dto.isActive, BigInt(user.userId)));
  }

  @Delete(':id')
  @RequireBmsDomainFeature('canManageBusinessYear')
  @ApiOperation({ summary: '비활성 BMS 사업연도 삭제' })
  async remove(@Param('id') id: string, @CurrentUser() user: TokenPayload) {
    return success(await this.service.remove(id, BigInt(user.userId)));
  }
}
