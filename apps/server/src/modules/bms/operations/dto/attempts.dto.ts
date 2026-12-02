import { ApiPropertyOptional } from '@nestjs/swagger';
import type {
  BmsOperationAttemptListQuery,
  BmsOperationAttemptStatus,
  BmsOperationAttemptTarget,
} from '@ssoo/types/bms';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class BmsOperationAttemptListQueryDto implements BmsOperationAttemptListQuery {
  @ApiPropertyOptional({ enum: ['dms', 'pms', 'accounting'] })
  @IsOptional()
  @IsIn(['dms', 'pms', 'accounting'])
  target?: BmsOperationAttemptTarget;

  @ApiPropertyOptional({ enum: ['queued', 'running', 'succeeded', 'failed', 'cancelled'] })
  @IsOptional()
  @IsIn(['queued', 'running', 'succeeded', 'failed', 'cancelled'])
  status?: BmsOperationAttemptStatus;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  sourceEntityId?: string;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}
