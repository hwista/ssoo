import { BadRequestException, Body, Controller, Get, Param, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/index.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsOperationsFeatureGuard } from './bms-operations-feature.guard.js';
import { BmsOrganizationUnitDto } from './dto/record-access.dto.js';
import { BmsOrganizationUnitService } from './organization-unit.service.js';
import { RequireBmsOperationsFeature } from './require-bms-operations-feature.decorator.js';

const id = (value: string | null, message: string): bigint | null => {
  if (value === null) return null;
  if (!/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) throw new BadRequestException(message);
  return BigInt(value);
};

@ApiTags('bms-settings')
@ApiBearerAuth()
@Controller('bms/organization-units')
@UseGuards(RolesGuard, BmsOperationsFeatureGuard)
export class BmsOrganizationUnitController {
  constructor(private readonly service: BmsOrganizationUnitService) {}

  @Get()
  @RequireBmsOperationsFeature('canReadOperations')
  @ApiOperation({ summary: '내부 조직별 BMS 사용 여부와 BMS 사업부 매핑 조회' })
  @ApiOkResponse({ description: '사용 중인 내부 조직 전체와 매핑' })
  async list() {
    return success(await this.service.list());
  }

  @Put(':orgId')
  @RequireBmsOperationsFeature('canManageSettings')
  @ApiOperation({ summary: '조직의 BMS 사업부 지정(자기 자신이면 사업부) 또는 해제' })
  async set(@Param('orgId') orgId: string, @Body() body: BmsOrganizationUnitDto, @CurrentUser() user: TokenPayload) {
    return success(await this.service.set(id(orgId, '조직 ID가 올바르지 않습니다.')!, id(body.divisionOrgId, '사업부 조직 ID가 올바르지 않습니다.'), BigInt(user.userId)));
  }
}
