import type { BmsOwnerLookupQuery } from '@ssoo/types/bms';
import { BmsOwnerLookupService } from '../owner-lookup/owner-lookup.service.js';
import { Body, Controller, Get, Param, Post, Put, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiForbiddenResponse, ApiOkResponse, ApiOperation, ApiParam, ApiQuery, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { success } from '../../../common/index.js';
import { ApiOkObjectResponse } from '../../../common/swagger/api-response.decorator.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import { Roles } from '../../common/auth/decorators/roles.decorator.js';
import { RolesGuard } from '../../common/auth/guards/roles.guard.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { BmsAccessService } from '../access/access.service.js';
import { BmsCustomerFeatureGuard } from '../access/bms-customer-feature.guard.js';
import { BmsOpportunityFeatureGuard } from '../access/bms-opportunity-feature.guard.js';
import { RequireBmsCustomerFeature } from '../access/require-bms-customer-feature.decorator.js';
import {
  BmsCustomerActivityCreateDto,
  BmsCustomerAiIndexBackfillDto,
  BmsCustomerActivityListQueryDto,
  BmsCustomerListQueryDto,
  BmsCustomerUpsertDto,
} from './dto/customer.dto.js';
import { CustomerService } from './customer.service.js';

@ApiTags('bms-customers')
@ApiBearerAuth()
@Controller('bms/customers')
@UseGuards(RolesGuard, BmsOpportunityFeatureGuard, BmsCustomerFeatureGuard)
export class CustomerController {
  constructor(
    private readonly customerService: CustomerService,
    private readonly accessService: BmsAccessService,
    private readonly ownerLookup: BmsOwnerLookupService,
  ) {}

  @Get('owners/lookup')
  @RequireBmsCustomerFeature('canCreateCustomer')
  @ApiOperation({ summary: 'BMS 신규·복사 고객 담당자 후보 조회' })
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
  @RequireBmsCustomerFeature('canEditCustomer', { customerIdParam: 'id' })
  @ApiOperation({ summary: 'BMS 기존 고객 담당자 후보 조회' })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: '기본20, 최대50' })
  @ApiOkResponse({ description: '활성 사용자 담당자 후보 목록' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: '해당 업무 변경 권한 없음' })
  async updateOwnerCandidates(@Query() query: BmsOwnerLookupQuery) {
    return success(await this.ownerLookup.findCandidates(query));
  }

  @Get(':id/activities/owners/lookup')
  @ApiParam({ name: 'id', type: String, description: '활동을 등록할 고객 ID 또는 code' })
  @RequireBmsCustomerFeature('canCreateCustomerActivity', { customerIdParam: 'id' })
  @ApiOperation({ summary: 'BMS 고객 활동 담당자 후보 조회' })
  @ApiQuery({ name: 'search', required: false, type: String })
  @ApiQuery({ name: 'limit', required: false, type: Number, description: '기본20, 최대50' })
  @ApiOkResponse({ description: '활성 사용자 담당자 후보 목록' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: '해당 업무 변경 권한 없음' })
  async activityOwnerCandidates(@Query() query: BmsOwnerLookupQuery) {
    return success(await this.ownerLookup.findCandidates(query));
  }

  @Get()
  @RequireBmsCustomerFeature('canViewCustomer')
  @ApiOperation({ summary: 'BMS 고객 원장 목록' })
  @ApiOkObjectResponse({ description: 'BMS 고객 원장 목록과 요약' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: 'BMS 고객 조회 권한 없음' })
  async list(@Query() query: BmsCustomerListQueryDto, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.customerService.listResponse(query, currentUser));
  }

  @Get('access/me')
  @ApiOperation({ summary: 'BMS 고객/활동 전역 접근 스냅샷' })
  @ApiOkResponse({ description: 'BMS 고객/활동 전역 접근 스냅샷' })
  async myAccess(@CurrentUser() currentUser: TokenPayload) {
    return success(await this.accessService.getGlobalCustomerAccess(currentUser));
  }

  @Post('ai-index/backfill')
  @Roles('admin')
  @ApiOperation({ summary: 'BMS 고객/활동 AI 인덱스 backfill job 등록' })
  @ApiBody({ type: BmsCustomerAiIndexBackfillDto })
  @ApiOkResponse({ description: 'BMS customer/activity AI index backfill queue summary' })
  @ApiUnauthorizedResponse({ description: '인증 필요' })
  @ApiForbiddenResponse({ description: '시스템 override 권한 필요' })
  async queueAiIndexBackfill(
    @Body() body: BmsCustomerAiIndexBackfillDto | undefined,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.customerService.queueAiIndexBackfill(body ?? {}, currentUser));
  }

  @Get(':id/access')
  @RequireBmsCustomerFeature('canViewCustomer', { customerIdParam: 'id' })
  @ApiOperation({ summary: 'BMS 고객/활동 접근 스냅샷' })
  @ApiOkResponse({ description: 'BMS 고객/활동 접근 스냅샷' })
  async access(@Param('id') id: string, @CurrentUser() currentUser: TokenPayload) {
    return success(await this.accessService.getCustomerAccess(id, currentUser));
  }

  @Get(':id')
  @RequireBmsCustomerFeature('canViewCustomer', { customerIdParam: 'id' })
  @ApiOperation({ summary: 'BMS 고객 원장 상세' })
  @ApiOkResponse({ description: 'BMS 고객 원장 상세' })
  async detail(@Param('id') id: string) {
    return success(await this.customerService.getCustomer(id));
  }

  @Post()
  @RequireBmsCustomerFeature('canCreateCustomer')
  @ApiOperation({ summary: 'BMS 고객 원장 생성' })
  @ApiBody({ type: BmsCustomerUpsertDto })
  @ApiOkResponse({ description: '생성된 BMS 고객 원장' })
  async create(
    @Body() body: BmsCustomerUpsertDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.customerService.createCustomer(body, BigInt(currentUser.userId)));
  }

  @Put(':id')
  @RequireBmsCustomerFeature('canEditCustomer', { customerIdParam: 'id' })
  @ApiOperation({ summary: 'BMS 고객 원장 수정' })
  @ApiBody({ type: BmsCustomerUpsertDto })
  @ApiOkResponse({ description: '수정된 BMS 고객 원장' })
  async update(
    @Param('id') id: string,
    @Body() body: BmsCustomerUpsertDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.customerService.updateCustomer(id, body, BigInt(currentUser.userId)));
  }

  @Get(':id/activities')
  @RequireBmsCustomerFeature('canViewCustomerActivity', { customerIdParam: 'id' })
  @ApiOperation({ summary: 'BMS 고객 활동 원장 목록' })
  @ApiOkResponse({ description: 'BMS 고객 활동 원장 목록' })
  async activities(@Param('id') id: string, @Query() query: BmsCustomerActivityListQueryDto) {
    return success(await this.customerService.listActivities(id, query));
  }

  @Post(':id/activities')
  @RequireBmsCustomerFeature('canCreateCustomerActivity', { customerIdParam: 'id' })
  @ApiOperation({ summary: 'BMS 고객 활동 등록' })
  @ApiBody({ type: BmsCustomerActivityCreateDto })
  @ApiOkResponse({ description: '생성된 BMS 고객 활동' })
  async addActivity(
    @Param('id') id: string,
    @Body() body: BmsCustomerActivityCreateDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.customerService.addActivity(id, body, BigInt(currentUser.userId)));
  }
}
