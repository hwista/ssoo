import { Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/index.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsDomainFeatureGuard } from '../access/bms-domain-feature.guard.js';
import { RequireBmsDomainFeature } from '../access/require-bms-domain-feature.decorator.js';
import { CreateLaborUnitPriceDto, UpdateLaborUnitPriceDto } from './dto/labor-unit-price.dto.js';
import { LaborUnitPriceService } from './labor-unit-price.service.js';

@ApiTags('bms-labor-unit-prices')
@ApiBearerAuth()
@Controller('bms/labor-unit-prices')
@UseGuards(RolesGuard, BmsDomainFeatureGuard)
export class LaborUnitPriceController {
  constructor(private readonly service: LaborUnitPriceService) {}

  @Get()
  @RequireBmsDomainFeature('canReadLaborUnitPrice')
  @ApiOperation({ summary: 'BMS 내부인력 단가 목록 조회' })
  @ApiQuery({ name: 'year', required: false, description: '사업연도(4자리)' })
  async list(@Query('year') year?: string) { return success(await this.service.list(year)); }

  @Post()
  @RequireBmsDomainFeature('canManageLaborUnitPrice')
  @ApiOperation({ summary: 'BMS 내부인력 단가 등록' })
  async create(@Body() dto: CreateLaborUnitPriceDto, @CurrentUser() user: TokenPayload) {
    return success(await this.service.create(dto, BigInt(user.userId)));
  }

  @Put(':id')
  @RequireBmsDomainFeature('canManageLaborUnitPrice')
  @ApiOperation({ summary: 'BMS 내부인력 단가 수정' })
  async update(@Param('id') id: string, @Body() dto: UpdateLaborUnitPriceDto, @CurrentUser() user: TokenPayload) {
    return success(await this.service.update(id, dto, BigInt(user.userId)));
  }

  @Delete(':id')
  @RequireBmsDomainFeature('canManageLaborUnitPrice')
  @ApiOperation({ summary: 'BMS 내부인력 단가 삭제' })
  async remove(@Param('id') id: string) {
    return success(await this.service.remove(id));
  }
}
