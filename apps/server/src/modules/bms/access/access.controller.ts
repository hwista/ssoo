import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/index.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsAccessService } from './access.service.js';

@ApiTags('bms-access')
@ApiBearerAuth()
@Controller('bms/access')
@UseGuards(RolesGuard)
export class BmsAccessController {
  constructor(private readonly accessService: BmsAccessService) {}

  @Get('my-division')
  @ApiOperation({ summary: '로그인 계정의 BMS 기본 사업부 조회' })
  @ApiOkResponse({ description: '유효한 기본 소속이며 BMS 이용이 승인된 사업부. 확인할 수 없으면 빈 배열.' })
  async myDivision(@CurrentUser() currentUser: TokenPayload) {
    return success(await this.accessService.myDivision(currentUser));
  }

  @Get('me')
  @ApiOperation({ summary: 'BMS 계약·계획·원가·보고·공급자 설정 전역 접근 스냅샷' })
  @ApiOkResponse({ description: '공용 permission resolution 기반 BMS 도메인 접근 스냅샷' })
  @ApiQuery({ name: 'ownerOrganizationId', required: false, type: String, description: '대상 업무 조직 ID' })
  async myAccess(@CurrentUser() currentUser: TokenPayload, @Query('ownerOrganizationId') organizationId?: string) {
    const scope = organizationId ? await this.accessService.resolveReadOrganization(currentUser, organizationId) : undefined;
    return success(await this.accessService.getDomainAccess(currentUser, scope));
  }
}
