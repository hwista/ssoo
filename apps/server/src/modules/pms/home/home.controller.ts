import { BadRequestException, Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiInternalServerErrorResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { success } from '../../../common/index.js';
import { ApiError } from '../../../common/swagger/api-response.dto.js';
import { HomeService } from './home.service.js';

@ApiTags('home')
@ApiBearerAuth()
@Controller('home')
@UseGuards(RolesGuard)
export class HomeController {
  constructor(private readonly homeService: HomeService) {}

  @Get('work-queue')
  @ApiOperation({ summary: 'PMS 전체 접근 범위의 업무별 판단 큐' })
  @ApiOkResponse({ description: '현재/완료 범위의 업무 신호와 운영 집계' })
  async getWorkQueue(@CurrentUser() currentUser: TokenPayload, @Query('recordStatus') recordStatus = 'active') {
    if (recordStatus !== 'active' && recordStatus !== 'completed' && recordStatus !== 'all') throw new BadRequestException('프로젝트 기록 조건이 올바르지 않습니다.');
    return success(await this.homeService.getSummary(currentUser, { detailed: true, recordStatus }));
  }

  @Get('summary')
  @ApiOperation({ summary: 'PMS 홈 요약' })
  @ApiOkResponse({ description: 'PMS 홈 요약' })
  @ApiUnauthorizedResponse({ type: ApiError })
  @ApiInternalServerErrorResponse({ type: ApiError, description: '서버 오류' })
  async getSummary(@CurrentUser() currentUser: TokenPayload) {
    const summary = await this.homeService.getSummary(currentUser);
    return success(summary);
  }
}
