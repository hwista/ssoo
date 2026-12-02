import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/responses.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { DmsFeatureGuard } from '../access/dms-feature.guard.js';
import { RequireDmsFeature } from '../access/require-dms-feature.decorator.js';
import { DmsBmsContractLifecycleExecutionDto } from './dto/bms-contract-lifecycle.dto.js';
import { DmsBmsContractLifecycleService } from './bms-contract-lifecycle.service.js';

@ApiTags('dms')
@ApiBearerAuth()
@Controller('dms/bms-contract-lifecycle')
@UseGuards(DmsFeatureGuard)
@RequireDmsFeature('canWriteDocuments')
export class DmsBmsContractLifecycleController {
  constructor(private readonly lifecycleService: DmsBmsContractLifecycleService) {}

  @Post('executions')
  @ApiOperation({ summary: 'BMS 계약 handoff 기반 DMS lifecycle artifact 생성' })
  @ApiBody({ type: DmsBmsContractLifecycleExecutionDto })
  @ApiOkResponse({ description: 'DMS artifact와 BMS evidence step 반환' })
  async execute(
    @Body() body: DmsBmsContractLifecycleExecutionDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.lifecycleService.execute(body, currentUser));
  }
}
