import type { BmsOwnerLookupQuery } from '@ssoo/types/bms';
import { BmsOwnerLookupService } from '../owner-lookup/owner-lookup.service.js';
import { Body, Controller, Delete, Get, Headers, Param, Post, Put, Query, Res, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { BmsContractListQuery } from '@ssoo/types/bms';
import type { Response as ExpressResponse } from 'express';
import { success } from '../../../common/index.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { formatContentDisposition } from '../../dms/file/file.constants.js';
import { BmsDomainFeatureGuard } from '../access/bms-domain-feature.guard.js';
import { RequireBmsDomainFeature } from '../access/require-bms-domain-feature.decorator.js';
import { ContractService } from './contract.service.js';
import { type UploadedVendorQuoteFile, VendorQuoteExtractService, VendorQuoteFileInterceptor } from '../vendor-quote/vendor-quote-extract.service.js';
import {
  BmsBillingSplitPreviewDto,
  BmsContractBillingActualUpsertDto,
  BmsContractDmsDocumentDraftDto,
  BmsContractDmsDocumentExecutionEvidenceDto,
  BmsContractDmsDocumentLifecycleExecutionDto,
  BmsContractPerformanceQueryDto,
  BmsContractUpsertDto,
} from './dto/contract.dto.js';

@ApiTags('bms-contracts')
@ApiBearerAuth()
@Controller('bms/contracts')
@UseGuards(RolesGuard, BmsDomainFeatureGuard)
export class ContractController {
  constructor(
    private readonly contractService: ContractService,
    private readonly ownerLookup: BmsOwnerLookupService,
    private readonly vendorQuoteExtractService: VendorQuoteExtractService,
  ) {}

  @Get('owners/lookup')
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 신규 계약 담당자 후보 조회' })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: '기본20, 최대50' })
  @ApiOkResponse({ description: '활성 사용자 담당자 후보 목록' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: '해당 업무 변경 권한 없음' })
  async createOwnerCandidates(@Query() query: BmsOwnerLookupQuery) {
    return success(await this.ownerLookup.findCandidates(query));
  }

  @Get(':id/owners/lookup')
  @ApiParam({ name: 'id', type: String, description: '편집할 업무 대상 ID 또는 code' })
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 기존 계약 담당자 후보 조회' })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: '기본20, 최대50' })
  @ApiOkResponse({ description: '활성 사용자 담당자 후보 목록' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: '해당 업무 변경 권한 없음' })
  async updateOwnerCandidates(@Query() query: BmsOwnerLookupQuery) {
    return success(await this.ownerLookup.findCandidates(query));
  }

  @Get()
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: 'BMS 계약 현황 목록' })
  @ApiQuery({ name: 'view', required: false, enum: ['source-list'], description: '원천 계약현황의 검색·원값 금액·정렬 기준' })
  @ApiQuery({ name: 'sort', required: false, enum: ['updated-desc', 'created-desc', 'customer-asc', 'revenue-desc', 'margin-desc', 'start-asc'] })
  @ApiOkResponse({ description: 'BMS 계약 목록과 요약' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 계약 조회 권한 없음' })
  async list(@Query() query: BmsContractListQuery, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.contractService.listResponse(query, currentUser));
  }

  @Post('billing-split-preview')
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: 'BMS 계약 청구계획 자동 분할 미리보기' })
  @ApiBody({ type: BmsBillingSplitPreviewDto })
  @ApiOkResponse({ description: '계약 기간과 총액 기준 청구계획 분할 후보' })
  async billingSplitPreview(@Body() body: BmsBillingSplitPreviewDto) {
    return success(this.contractService.previewBillingSplit(body));
  }

  @Post('vendor-quote-extract')
  @RequireBmsDomainFeature('canWriteContract')
  @UseInterceptors(VendorQuoteFileInterceptor)
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: '업체 견적서에서 원가 품목 추출 (저장하지 않음)' })
  @ApiOkResponse({ description: '미리보기용 견적 품목, 공급업체, 합계 비교 안내' })
  async extractVendorQuote(@UploadedFile() file: UploadedVendorQuoteFile | undefined, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.vendorQuoteExtractService.extract(file, currentUser.userId));
  }

  @Post()
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 계약 생성' })
  @ApiBody({ type: BmsContractUpsertDto })
  @ApiOkResponse({ description: '생성된 BMS 계약' })
  async create(@Body() body: BmsContractUpsertDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.contractService.createContract(body, BigInt(currentUser.userId)));
  }

  @Get('monthly-performance')
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: 'BMS 계약대비실적 월별 조회' })
  @ApiOkResponse({ description: '확정 계약 기준 월별 청구계획/실적/차이' })
  async monthlyPerformance(@Query() query: BmsContractPerformanceQueryDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.contractService.getMonthlyPerformance(query, currentUser));
  }

  @Get(':id/billing-actual')
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: 'BMS 계약 청구실적 조회' })
  @ApiOkResponse({ description: '계약 청구계획 대비 실적' })
  async billingActual(@Param('id') id: string) {
    return success(await this.contractService.getBillingActual(id));
  }

  @Put(':id/billing-actual')
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 계약 청구실적 저장' })
  @ApiBody({ type: BmsContractBillingActualUpsertDto })
  @ApiOkResponse({ description: '저장된 계약 청구실적' })
  async updateBillingActual(
    @Param('id') id: string,
    @Body() body: BmsContractBillingActualUpsertDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.contractService.replaceBillingActual(id, body, BigInt(currentUser.userId)));
  }

  @Get(':id/pms-handoff-preview')
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: 'BMS 계약 기반 PMS 인계 후보 미리보기' })
  @ApiOkResponse({ description: 'PMS 실행 프로젝트 생성을 수행하지 않는 읽기용 계약 스냅샷' })
  async pmsHandoffPreview(@Param('id') id: string) {
    return success(await this.contractService.getPmsHandoffPreview(id));
  }

  @Get(':id/dms-document-preview')
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: 'BMS 계약 기반 DMS 계약서 문서 패킷 미리보기' })
  @ApiOkResponse({ description: 'DMS 저장 전 계약서 입력 패킷' })
  async dmsDocumentPreview(@Param('id') id: string) {
    return success(await this.contractService.getDmsDocumentPreview(id));
  }

  @Post(':id/dms-document-draft')
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 계약 DMS markdown 초안 저장' })
  @ApiBody({ type: BmsContractDmsDocumentDraftDto })
  @ApiOkResponse({ description: 'DMS markdown 초안 저장 결과' })
  async createDmsDocumentDraft(
    @Param('id') id: string,
    @Body() body: BmsContractDmsDocumentDraftDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.contractService.createDmsDocumentDraft(id, body, currentUser));
  }

  @Post(':id/dms-document-execution-evidence')
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 계약 DMS lifecycle 실행 evidence 기록' })
  @ApiBody({ type: BmsContractDmsDocumentExecutionEvidenceDto })
  @ApiOkResponse({ description: 'DMS 실행 evidence가 반영된 계약 문서 handoff snapshot' })
  async recordDmsDocumentExecutionEvidence(
    @Param('id') id: string,
    @Body() body: BmsContractDmsDocumentExecutionEvidenceDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.contractService.recordDmsDocumentExecutionEvidence(id, body, currentUser));
  }

  @Post(':id/dms-document-lifecycle-execution')
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 계약 handoff 기반 DMS lifecycle artifact 실행' })
  @ApiBody({ type: BmsContractDmsDocumentLifecycleExecutionDto })
  @ApiOkResponse({ description: 'DMS artifact 생성과 BMS evidence snapshot 반영 결과' })
  async executeDmsDocumentLifecycle(
    @Param('id') id: string,
    @Body() body: BmsContractDmsDocumentLifecycleExecutionDto,
    @CurrentUser() currentUser: TokenPayload,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ) {
    return success(await this.contractService.executeDmsDocumentLifecycle(
      id,
      body,
      currentUser,
      { idempotencyKey },
    ));
  }

  @Get(':id/dms-document-artifacts/:kind')
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: '완료된 BMS 계약 DMS DOCX/PDF 산출물 다운로드' })
  async downloadDmsDocumentArtifact(
    @Param('id') id: string,
    @Param('kind') kind: string,
    @Res() response: ExpressResponse,
  ) {
    const artifact = await this.contractService.readDmsDocumentArtifact(id, kind);
    response.setHeader('Content-Type', artifact.contentType);
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Content-Length', String(artifact.buffer.length));
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('Content-Disposition', formatContentDisposition('attachment', artifact.fileName));
    response.status(200).send(artifact.buffer);
  }

  @Get(':id')
  @RequireBmsDomainFeature('canReadContract')
  @ApiOperation({ summary: 'BMS 계약 상세' })
  @ApiOkResponse({ description: 'BMS 계약 상세' })
  async detail(@Param('id') id: string) {
    return success(await this.contractService.getContract(id));
  }

  @Put(':id')
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 계약 수정' })
  @ApiBody({ type: BmsContractUpsertDto })
  @ApiOkResponse({ description: '수정된 BMS 계약' })
  async update(
    @Param('id') id: string,
    @Body() body: BmsContractUpsertDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.contractService.updateContract(id, body, BigInt(currentUser.userId)));
  }

  @Post(':id/confirm')
  @RequireBmsDomainFeature('canConfirmContract')
  @ApiOperation({ summary: 'BMS 계약 확정' })
  @ApiOkResponse({ description: '확정된 BMS 계약' })
  async confirm(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.contractService.confirmContract(id, BigInt(currentUser.userId)));
  }

  @Post(':id/reopen')
  @RequireBmsDomainFeature('canConfirmContract')
  @ApiOperation({ summary: 'BMS 계약 확정 해제' })
  @ApiOkResponse({ description: '확정 해제된 BMS 계약' })
  async reopen(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.contractService.reopenContract(id, BigInt(currentUser.userId)));
  }

  @Delete(':id')
  @RequireBmsDomainFeature('canWriteContract')
  @ApiOperation({ summary: 'BMS 계약 삭제' })
  @ApiOkResponse({ description: '삭제된 BMS 계약' })
  async delete(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.contractService.deleteContract(id, BigInt(currentUser.userId)));
  }
}
