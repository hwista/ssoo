import { BadRequestException, Body, Controller, Delete, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import type { BmsOwnerLookupQuery } from '@ssoo/types/bms';
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/index.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import type { BmsRecordTargetType } from './access.service.js';
import { BmsExecutionTeamDto, BmsRecordShareDto } from './dto/record-access.dto.js';
import { BmsRecordAccessService } from './record-access.service.js';

const targetType = (value: string): BmsRecordTargetType => {
  if (value === 'opportunity' || value === 'contract') return value;
  throw new BadRequestException('대상은 영업기회 또는 계약입니다.');
};

@ApiTags('bms-access')
@ApiBearerAuth()
@Controller('bms/record-access')
@UseGuards(RolesGuard)
export class BmsRecordAccessController {
  constructor(private readonly service: BmsRecordAccessService) {}

  @Get('participant-organizations')
  @ApiOperation({ summary: '참여 조직으로 지정할 수 있는 내부 조직 목록(사업부 작성 범위가 있는 사람)' })
  async participantOrganizations(@CurrentUser() user: TokenPayload) {
    return success(await this.service.participantOrganizations(user));
  }

  @Get('user-candidates')
  @ApiOperation({ summary: '할당 직원으로 지정할 수 있는 활성 사용자 후보(사업부 작성 범위가 있는 사람)' })
  async userCandidates(@Query() query: BmsOwnerLookupQuery, @CurrentUser() user: TokenPayload) {
    return success(await this.service.userCandidates(user, query));
  }

  @Get(':type/:key')
  @ApiOperation({ summary: '영업기회(그룹 코드)·계약(계약 코드)의 실행 팀·참여 조직·할당 직원 조회' })
  @ApiOkResponse({ description: '자료를 볼 수 있는 사람만 조회. canManage 는 소유 사업부 작성 범위와 자료 편집 권한을 함께 가진 경우' })
  async list(@Param('type') type: string, @Param('key') key: string, @CurrentUser() user: TokenPayload) {
    return success(await this.service.list(user, targetType(type), key));
  }

  @Put(':type/:key/execution-team')
  @ApiOperation({ summary: '실행 팀 변경(같은 사업부의 BMS 조직)' })
  async setExecutionTeam(@Param('type') type: string, @Param('key') key: string, @Body() body: BmsExecutionTeamDto, @CurrentUser() user: TokenPayload) {
    return success(await this.service.setExecutionTeam(user, targetType(type), key, body.orgId));
  }

  @Post(':type/:key/shares')
  @ApiOperation({ summary: '참여 조직 또는 할당 직원 추가(조회/수정)' })
  async addShare(@Param('type') type: string, @Param('key') key: string, @Body() body: BmsRecordShareDto, @CurrentUser() user: TokenPayload) {
    return success(await this.service.addShare(user, targetType(type), key, body));
  }

  @Delete(':type/:key/shares/:shareId')
  @ApiOperation({ summary: '참여 조직 또는 할당 직원 해제(이력 보존)' })
  async removeShare(@Param('type') type: string, @Param('key') key: string, @Param('shareId') shareId: string, @CurrentUser() user: TokenPayload) {
    return success(await this.service.removeShare(user, targetType(type), key, shareId));
  }
}
