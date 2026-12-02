import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { success } from '../../../common/responses.js';
import { CurrentUser } from '../../common/auth/decorators/current-user.decorator.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { DmsFeatureGuard } from '../access/dms-feature.guard.js';
import { RequireDmsFeature } from '../access/require-dms-feature.decorator.js';
import { DmsBmsQuoteLifecycleService } from './bms-quote-lifecycle.service.js';
import { DmsBmsQuoteLifecycleExecutionDto } from './dto/bms-quote-lifecycle.dto.js';

@ApiTags('dms')
@ApiBearerAuth()
@Controller('dms/bms-quote-lifecycle')
@UseGuards(DmsFeatureGuard)
@RequireDmsFeature('canWriteDocuments')
export class DmsBmsQuoteLifecycleController {
  constructor(private readonly lifecycleService: DmsBmsQuoteLifecycleService) {}

  @Post('executions')
  @ApiOperation({ summary: 'BMS 견적 handoff 기반 DMS lifecycle artifact 생성' })
  @ApiBody({ type: DmsBmsQuoteLifecycleExecutionDto })
  @ApiOkResponse({ description: 'DMS 견적 artifact와 BMS evidence step 반환' })
  async execute(
    @Body() body: DmsBmsQuoteLifecycleExecutionDto,
    @CurrentUser() currentUser: TokenPayload,
  ) {
    return success(await this.lifecycleService.execute(body, currentUser));
  }
}
