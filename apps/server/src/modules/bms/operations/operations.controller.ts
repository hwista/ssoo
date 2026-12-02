import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { success } from '../../../common/index.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsAccessService } from '../access/access.service.js';
import { BmsOperationsFeatureGuard } from '../access/bms-operations-feature.guard.js';
import { BmsOpportunityFeatureGuard } from '../access/bms-opportunity-feature.guard.js';
import { RequireBmsOperationsFeature } from '../access/require-bms-operations-feature.decorator.js';
import { RequireBmsOpportunityFeature } from '../access/require-bms-opportunity-feature.decorator.js';
import { BmsDataQualityService } from './data-quality.service.js';
import { BmsOperationAttemptListQueryDto } from './dto/attempts.dto.js';
import { BmsOperationsPreviewQueryDto } from './dto/operations.dto.js';
import { OperationsService } from './operations.service.js';
import { BmsOperationAttemptService } from './operation-attempt.service.js';
import { BmsOperationRetryService } from './operation-retry.service.js';
import { BmsLaunchReadinessService } from './launch-readiness.service.js';
import { BmsReadinessService } from './readiness.service.js';
import { BmsSettingsService } from './settings.service.js';

@ApiTags('bms-operations')
@ApiBearerAuth()
@Controller('bms/operations')
@UseGuards(RolesGuard, BmsOpportunityFeatureGuard, BmsOperationsFeatureGuard)
export class OperationsController {
  constructor(
    private readonly operationsService: OperationsService,
    private readonly accessService: BmsAccessService,
    private readonly settingsService: BmsSettingsService,
    private readonly readinessService: BmsReadinessService,
    private readonly launchReadinessService: BmsLaunchReadinessService,
    private readonly dataQualityService: BmsDataQualityService,
    private readonly attemptService: BmsOperationAttemptService,
    private readonly retryService: BmsOperationRetryService,
  ) {}

  @Get('preview')
  @RequireBmsOpportunityFeature('canViewOpportunity')
  @ApiOperation({ summary: 'BMS 운영 기준 preview' })
  @ApiOkResponse({ description: '원천 데모 시스템 관리 항목을 SSOO 공용 Admin/Auth/DMS 경계로 재해석한 읽기용 preview' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 운영 기준 preview 조회 권한 없음' })
  async preview(@Query() query: BmsOperationsPreviewQueryDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.operationsService.getPreview(query, currentUser));
  }

  @Get('access')
  @ApiOperation({ summary: 'BMS 운영 권한 snapshot' })
  async access(@CurrentUser() currentUser: TokenPayload) {
    return success(await this.accessService.getOperationsAccess(currentUser));
  }

  @Get('overview')
  @RequireBmsOperationsFeature('canReadOperations')
  @ApiOperation({ summary: 'BMS 런칭 운영 overview' })
  async overview(
    @CurrentUser() currentUser: TokenPayload,
    @Query() query: BmsOperationsPreviewQueryDto,
  ) {
    const [access, preview, settings, readiness, dataQuality] = await Promise.all([
      this.accessService.getOperationsAccess(currentUser),
      this.operationsService.getPreview(query, currentUser),
      this.settingsService.getDefault(),
      this.readinessService.getReadiness(),
      this.dataQualityService.getReport(currentUser),
    ]);
    return success({ access, preview, settings, readiness, dataQuality });
  }

  @Get('readiness')
  @RequireBmsOperationsFeature('canReadOperations')
  @ApiOperation({ summary: 'BMS live launch readiness' })
  async readiness() {
    return success(await this.readinessService.getReadiness());
  }

  @Get('launch-readiness')
  @RequireBmsOperationsFeature('canReadOperations')
  @ApiOperation({ summary: 'BMS owner launch readiness snapshot' })
  async launchReadiness(@CurrentUser() currentUser: TokenPayload) {
    return success(await this.launchReadinessService.getSnapshot(currentUser));
  }

  @Get('data-quality')
  @RequireBmsOperationsFeature('canReadOperations')
  @ApiOperation({ summary: 'BMS 원장 데이터 품질 진단' })
  async dataQuality(@CurrentUser() currentUser: TokenPayload) {
    return success(await this.dataQualityService.getReport(currentUser));
  }

  @Get('attempts')
  @RequireBmsOperationsFeature('canReadOperations')
  @ApiOperation({ summary: 'BMS 운영 attempt 원장 조회' })
  async attempts(@Query() query: BmsOperationAttemptListQueryDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.attemptService.list(query, currentUser));
  }

  @Get('attempts/:id')
  @RequireBmsOperationsFeature('canReadOperations')
  @ApiOperation({ summary: 'BMS 운영 attempt 상세 조회' })
  async attempt(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.attemptService.get(id, currentUser));
  }

  @Post('attempts/:id/retry')
  @RequireBmsOperationsFeature('canExecuteOperations')
  @ApiOperation({ summary: '실패한 BMS 운영 attempt 안전 재시도' })
  async retryAttempt(
    @Param('id') id: string,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    const result = await this.retryService.retry(id, currentUser);
    this.launchReadinessService.invalidate();
    return success(result);
  }
}
