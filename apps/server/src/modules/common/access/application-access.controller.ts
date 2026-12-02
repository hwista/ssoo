import { ApplicationAccessHistoryService } from './application-access-history.service.js';
import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../auth/interfaces/auth.interface.js';
import { success } from '../../../common/index.js';
import { ApplicationAccessService } from './application-access.service.js';
import { AccessHistoryQueryDto, AccessSubjectQueryDto, AccessObjectQueryDto, CreateAccessRoleDto, SaveAccessAssignmentDto, SaveAccessRoleDto } from './dto/scoped-access.dto.js';

@ApiTags('Platform application access')
@ApiBearerAuth()
@Controller('access/applications/:application')
export class ApplicationAccessController {
  constructor(private readonly service: ApplicationAccessService, private readonly history: ApplicationAccessHistoryService) {}
  @Get('history/:kind/:id')
  async records(@Param('application') app: string, @Param('kind') kind: string, @Param('id') id: string, @CurrentUser() actor: TokenPayload, @Query() query: AccessHistoryQueryDto) { return success(await this.history.list(app, kind, id, query.page, actor)); }
  @Get('subjects') @ApiOperation({ summary: '역할을 부여할 사용자·조직 검색' })
  async subjects(@Param('application') application: string, @CurrentUser() actor: TokenPayload, @Query() query: AccessSubjectQueryDto) { return success(await this.service.subjects(application, actor, query.kind, query.q)); }
  @Get('objects') @ApiOperation({ summary: '역할 적용 대상 검색' })
  async objects(@Param('application') application: string, @CurrentUser() actor: TokenPayload, @Query() query: AccessObjectQueryDto) { return success(await this.service.objectOptions(application, actor, query.type, query.q)); }
  @Get('catalog') @ApiOperation({ summary: '앱 기능 권한 목록' })
  async catalog(@Param('application') application: string, @CurrentUser() actor: TokenPayload) { return success(await this.service.catalog(application, actor)); }
  @Get('roles') @ApiOperation({ summary: '앱 역할과 기능 연결 조회' })
  async roles(@Param('application') application: string, @CurrentUser() actor: TokenPayload) { return success(await this.service.roles(application, actor)); }
  @Post('roles') @ApiOperation({ summary: '앱 역할 등록' })
  async createRole(@Param('application') application: string, @CurrentUser() actor: TokenPayload, @Body() dto: CreateAccessRoleDto) { return success(await this.service.createRole(application, actor, dto)); }
  @Put('roles/:id') @ApiOperation({ summary: '앱 역할 기능 변경' })
  async saveRole(@Param('application') application: string, @Param('id') id: string, @CurrentUser() actor: TokenPayload, @Body() dto: SaveAccessRoleDto) { return success(await this.service.saveRole(application, id, actor, dto)); }
  @Get('assignments') @ApiOperation({ summary: '앱 역할 범위 할당 조회' })
  async assignments(@Param('application') application: string, @CurrentUser() actor: TokenPayload) { return success(await this.service.assignments(application, actor)); }
  @Post('assignments') @ApiOperation({ summary: '앱 역할 범위 할당' })
  async createAssignment(@Param('application') application: string, @CurrentUser() actor: TokenPayload, @Body() dto: SaveAccessAssignmentDto) { return success(await this.service.saveAssignment(application, null, actor, dto)); }
  @Put('assignments/:id') @ApiOperation({ summary: '앱 역할 기간 변경·회수·재부여' })
  async saveAssignment(@Param('application') application: string, @Param('id') id: string, @CurrentUser() actor: TokenPayload, @Body() dto: SaveAccessAssignmentDto) { return success(await this.service.saveAssignment(application, id, actor, dto)); }
}
