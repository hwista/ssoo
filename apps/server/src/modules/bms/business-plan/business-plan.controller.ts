import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Post, Put, Query, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiCreatedResponse, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { PLAN_XLSX_MAX_BYTES, PLAN_XLSX_MIME, type PlanImportFile } from './business-plan-xlsx.js';
import { success } from '../../../common/index.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsDomainFeatureGuard } from '../access/bms-domain-feature.guard.js';
import { RequireBmsDomainFeature } from '../access/require-bms-domain-feature.decorator.js';
import { BusinessPlanService } from './business-plan.service.js';
import {
  BmsBusinessPlanCarryForwardDto,
  BmsBusinessPlanBulkRowsDto,
  BmsBusinessPlanCarryContractsDto,
  BmsBusinessPlanListQueryDto,
  BmsBusinessPlanMonthlyPlanInputDto,
  BmsBusinessPlanPerformanceActualInputDto,
  BmsBusinessPlanPerformanceQueryDto,
  BmsBusinessPlanPreviewQueryDto,
  BmsBusinessPlanRowUpsertDto,
  BmsBusinessPlanRowWbsUpdateDto,
  BmsBusinessPlanSnapshotDto,
} from './dto/business-plan.dto.js';

@ApiTags('bms-business-plan')
@ApiBearerAuth()
@Controller('bms/business-plan')
@UseGuards(RolesGuard, BmsDomainFeatureGuard)
export class BusinessPlanController {
  constructor(private readonly businessPlanService: BusinessPlanService) {}

  @Get('plans')
  @RequireBmsDomainFeature('canReadBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획 차수 원장 목록' })
  @ApiOkResponse({ description: '저장된 사업계획 차수와 확정 상태' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 사업계획 조회 권한 없음' })
  async plans(@Query() query: BmsBusinessPlanListQueryDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.listPlans(query, currentUser));
  }

  @Post('plans/snapshot')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획 preview를 차수 원장으로 저장' })
  @ApiBody({ type: BmsBusinessPlanSnapshotDto })
  @ApiOkResponse({ description: '저장된 사업계획 draft 차수' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 사업계획 저장 권한 없음' })
  async snapshot(@Body() body: BmsBusinessPlanSnapshotDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.createPlanSnapshot(body, BigInt(currentUser.userId)));
  }

  @Post('plans/carry-forward')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: '전년도 확정 사업계획을 새 기준년도 draft 차수로 이월' })
  @ApiBody({ type: BmsBusinessPlanCarryForwardDto })
  @ApiOkResponse({ description: '전년 이월로 저장된 사업계획 draft 차수' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 사업계획 저장 권한 없음' })
  async carryForward(@Body() body: BmsBusinessPlanCarryForwardDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.createCarryForwardSnapshot(body, BigInt(currentUser.userId)));
  }

  @Get('carry-contracts')
  @RequireBmsDomainFeature('canReadBusinessPlan')
  @ApiOperation({ summary: '전년부터 진행 중인 확정 계약의 사업계획 입력 후보' })
  @ApiOkResponse({ description: '청구계획 또는 진행률 기준 계약별 입력값 (미저장)' })
  async carryContracts(@Query() query: BmsBusinessPlanCarryContractsDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.getCarryContracts(query, currentUser));
  }

  @Post('plans/:id/versions')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: '최신 BMS 사업계획을 다음 draft 차수로 복사' })
  @ApiOkResponse({ description: '복사 생성된 다음 사업계획 draft 차수' })
  async createVersion(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.createPlanVersion(id, BigInt(currentUser.userId)));
  }

  @Post('plans/:id/rows')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: '최신 draft 사업계획 행 추가' })
  @ApiBody({ type: BmsBusinessPlanRowUpsertDto })
  @ApiOkResponse({ description: '행 추가가 반영된 사업계획 차수' })
  async createRow(
    @Param('id') id: string,
    @Body() body: BmsBusinessPlanRowUpsertDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.businessPlanService.createPlanRow(id, body, BigInt(currentUser.userId)));
  }

  @Get('plans/:id/import/template')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: '내 사업부 빈 미확정 사업계획의 표준 XLSX 양식' })
  @ApiOkResponse({ description: '선택 차수·사업부·연도 전용 XLSX', content: { [PLAN_XLSX_MIME]: { schema: { type: 'string', format: 'binary' } } } })
  async importTemplate(@Param('id') id: string, @CurrentUser() user: TokenPayload, @Res() response: Response) {
    const buffer = await this.businessPlanService.planImportTemplate(id, BigInt(user.userId));
    response.setHeader('Content-Type', PLAN_XLSX_MIME);
    response.setHeader('Content-Disposition', 'attachment; filename="business-plan-template.xlsx"');
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(buffer);
  }

  @Post('plans/:id/import/validate')
  @HttpCode(200)
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: PLAN_XLSX_MAX_BYTES, files: 1, fields: 0 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOperation({ summary: '사업계획 표준 XLSX 검증 (저장 없음)' })
  @ApiOkResponse({ description: '대상·행 수·연도별 원 단위 매출 및 외부원가 합계' })
  async validateImport(@Param('id') id: string, @UploadedFile() file: PlanImportFile | undefined, @CurrentUser() user: TokenPayload) {
    if (!file) throw new BadRequestException('표준 XLSX 파일을 선택해 주세요.');
    return success(await this.businessPlanService.validatePlanImport(id, file, BigInt(user.userId)));
  }

  @Post('plans/:id/import')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: PLAN_XLSX_MAX_BYTES, files: 1, fields: 0 } }))
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', required: ['file'], properties: { file: { type: 'string', format: 'binary' } } } })
  @ApiOperation({ summary: '내 사업부 빈 미확정 사업계획에 XLSX 전체 행 등록 (원자적 저장)' })
  @ApiCreatedResponse({ description: '파일 재검증 및 전체 행 등록이 완료된 사업계획' })
  async importRows(@Param('id') id: string, @UploadedFile() file: PlanImportFile | undefined, @CurrentUser() user: TokenPayload) {
    if (!file) throw new BadRequestException('표준 XLSX 파일을 선택해 주세요.');
    return success(await this.businessPlanService.importPlanRows(id, file, BigInt(user.userId)));
  }

  @Put('plans/:id/rows')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: '최신 draft 사업계획 여러 행을 한 트랜잭션으로 저장' })
  @ApiBody({ type: BmsBusinessPlanBulkRowsDto })
  @ApiOkResponse({ description: '전체 행 저장이 반영된 사업계획 차수' })
  async saveRows(@Param('id') id: string, @Body() body: BmsBusinessPlanBulkRowsDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.savePlanRows(id, body.rows, BigInt(currentUser.userId)));
  }

  @Put('plans/:id/rows/:rowCode')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: '최신 draft 사업계획 행 수정' })
  @ApiBody({ type: BmsBusinessPlanRowUpsertDto })
  @ApiOkResponse({ description: '행 수정이 반영된 사업계획 차수' })
  async updateRow(
    @Param('id') id: string,
    @Param('rowCode') rowCode: string,
    @Body() body: BmsBusinessPlanRowUpsertDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.businessPlanService.updatePlanRow(id, rowCode, body, BigInt(currentUser.userId)));
  }

  @Put('plans/:id/rows/:rowCode/wbs')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획 행 WBS 코드 수정. 확정·이전 차수에서도 허용' })
  @ApiBody({ type: BmsBusinessPlanRowWbsUpdateDto })
  @ApiOkResponse({ description: 'WBS 코드가 반영된 사업계획 차수' })
  async updateRowWbs(
    @Param('id') id: string,
    @Param('rowCode') rowCode: string,
    @Body() body: BmsBusinessPlanRowWbsUpdateDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.businessPlanService.updatePlanRowWbs(
      id,
      rowCode,
      body.wbsCode,
      BigInt(currentUser.userId),
    ));
  }

  @Delete('plans/:id/rows/:rowCode')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: '최신 draft 사업계획 행 삭제' })
  @ApiOkResponse({ description: '행 삭제가 반영된 사업계획 차수' })
  async deleteRow(
    @Param('id') id: string,
    @Param('rowCode') rowCode: string,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.businessPlanService.deletePlanRow(id, rowCode, BigInt(currentUser.userId)));
  }

  @Delete('plans/:id')
  @RequireBmsDomainFeature('canDeleteBusinessPlan')
  @ApiOperation({ summary: '관리자용 최신 미확정 BMS 사업계획 차수 삭제' })
  @ApiOkResponse({ description: '삭제된 차수와 이전 선택 후보' })
  async deletePlan(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.deletePlan(id, BigInt(currentUser.userId)));
  }

  @Post('plans/:id/lines/:lineId/monthly-plan')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획 draft line 월별 계획 매출 직접 입력' })
  @ApiBody({ type: BmsBusinessPlanMonthlyPlanInputDto })
  @ApiOkResponse({ description: '월별 계획 입력이 반영된 사업계획 차수' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 사업계획 저장 권한 없음' })
  async updateMonthlyPlan(
    @Param('id') id: string,
    @Param('lineId') lineId: string,
    @Body() body: BmsBusinessPlanMonthlyPlanInputDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.businessPlanService.updateMonthlyPlanLine(
      id,
      lineId,
      body,
      BigInt(currentUser.userId),
    ));
  }

  @Post('performance-actual/monthly')
  @RequireBmsDomainFeature('canWriteBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획대비실적 월별 실적 직접 입력' })
  @ApiBody({ type: BmsBusinessPlanPerformanceActualInputDto })
  @ApiOkResponse({ description: '월별 실적 직접 입력이 반영된 조정 원장' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 사업계획대비실적 직접 입력 권한 없음' })
  async savePerformanceActual(
    @Body() body: BmsBusinessPlanPerformanceActualInputDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.businessPlanService.savePerformanceActualInput(
      body,
      BigInt(currentUser.userId),
    ));
  }

  @Post('plans/:id/confirm')
  @RequireBmsDomainFeature('canConfirmBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획 차수 확정' })
  @ApiOkResponse({ description: '확정된 사업계획 차수' })
  async confirm(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.confirmPlan(id, BigInt(currentUser.userId)));
  }

  @Post('plans/:id/reopen')
  @RequireBmsDomainFeature('canConfirmBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획 차수 확정 해제' })
  @ApiOkResponse({ description: '확정 해제된 사업계획 차수' })
  async reopen(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.reopenPlan(id, BigInt(currentUser.userId)));
  }

  @Get('preview')
  @RequireBmsDomainFeature('canReadBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획 3개년 preview' })
  @ApiOkResponse({ description: '영업기회 pipeline과 확정 계약 청구계획/실적 기반 읽기용 사업계획 후보' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 사업계획 preview 조회 권한 없음' })
  async preview(@Query() query: BmsBusinessPlanPreviewQueryDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.getPreview(query, currentUser));
  }

  @Get('performance-preview')
  @RequireBmsDomainFeature('canReadBusinessPlan')
  @ApiOperation({ summary: 'BMS 사업계획대비실적 월별 preview' })
  @ApiOkResponse({ description: '원천 호환 확정 사업계획 대 확정 계약 청구계획 또는 SSOO 확장 청구실적 기반 월별 사업계획대비실적' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 사업계획대비실적 preview 조회 권한 없음' })
  async performancePreview(@Query() query: BmsBusinessPlanPerformanceQueryDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.businessPlanService.getPerformancePreview(query, currentUser));
  }
}
