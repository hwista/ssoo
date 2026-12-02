import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import type {
  DmsBmsContractLifecycleAttachment,
  DmsBmsContractLifecycleExecutionRequest,
  DmsBmsContractLifecycleStep,
  DmsBmsContractLifecycleVariable,
} from '@ssoo/types/dms';

const DMS_BMS_CONTRACT_LIFECYCLE_STEP_KEYS = [
  'markdown-draft',
  'template-review',
  'attachment-confirmation',
  'word-export',
  'pdf-export',
  'approval',
] as const;

const DMS_BMS_CONTRACT_LIFECYCLE_OWNERS = ['bms', 'dms'] as const;
const DMS_BMS_CONTRACT_LIFECYCLE_STATUSES = ['ready', 'pending', 'blocked', 'completed'] as const;

export class DmsBmsContractLifecycleVariableDto implements DmsBmsContractLifecycleVariable {
  @ApiProperty({ description: 'DMS 템플릿 변수 key' })
  @IsString()
  @MaxLength(120)
  key!: string;

  @ApiProperty({ description: '변수 표시명' })
  @IsString()
  @MaxLength(200)
  label!: string;

  @ApiProperty({ description: '변수 값' })
  @IsString()
  @MaxLength(2000)
  value!: string;

  @ApiProperty({ description: '필수 변수 여부' })
  @IsBoolean()
  required!: boolean;

  @ApiProperty({ description: '변수 출처' })
  @IsString()
  @MaxLength(80)
  source!: string;
}

export class DmsBmsContractLifecycleAttachmentDto implements DmsBmsContractLifecycleAttachment {
  @ApiProperty({ description: '첨부 key' })
  @IsString()
  @MaxLength(120)
  key!: string;

  @ApiProperty({ description: '첨부 표시명' })
  @IsString()
  @MaxLength(200)
  label!: string;

  @ApiProperty({ description: 'BMS handoff attachment 상태' })
  @IsString()
  @MaxLength(40)
  status!: string;

  @ApiPropertyOptional({ description: '첨부 evidence label' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  evidenceLabel?: string;

  @ApiPropertyOptional({ description: '첨부 evidence path' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  evidencePath?: string;

  @ApiProperty({ description: '첨부 메모' })
  @IsString()
  @MaxLength(2000)
  note!: string;
}

export class DmsBmsContractLifecycleStepDto implements DmsBmsContractLifecycleStep {
  @ApiProperty({ description: 'Lifecycle step key', enum: DMS_BMS_CONTRACT_LIFECYCLE_STEP_KEYS })
  @IsIn(DMS_BMS_CONTRACT_LIFECYCLE_STEP_KEYS)
  key!: DmsBmsContractLifecycleStep['key'];

  @ApiProperty({ description: 'Lifecycle step label' })
  @IsString()
  @MaxLength(200)
  label!: string;

  @ApiProperty({ description: 'Lifecycle owner', enum: DMS_BMS_CONTRACT_LIFECYCLE_OWNERS })
  @IsIn(DMS_BMS_CONTRACT_LIFECYCLE_OWNERS)
  owner!: DmsBmsContractLifecycleStep['owner'];

  @ApiProperty({ description: 'Lifecycle status', enum: DMS_BMS_CONTRACT_LIFECYCLE_STATUSES })
  @IsIn(DMS_BMS_CONTRACT_LIFECYCLE_STATUSES)
  status!: DmsBmsContractLifecycleStep['status'];

  @ApiProperty({ description: 'Evidence label' })
  @IsString()
  @MaxLength(200)
  evidenceLabel!: string;

  @ApiPropertyOptional({ description: 'Evidence path' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  evidencePath?: string;

  @ApiProperty({ description: 'Lifecycle note' })
  @IsString()
  @MaxLength(2000)
  note!: string;

  @ApiPropertyOptional({ description: 'Blocking reasons', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  blockingReasons?: string[];
}

export class DmsBmsContractLifecycleExecutionDto implements DmsBmsContractLifecycleExecutionRequest {
  @ApiProperty({ description: 'BMS 계약 ID' })
  @IsString()
  @MaxLength(80)
  contractId!: string;

  @ApiProperty({ description: 'BMS 계약 코드' })
  @IsString()
  @MaxLength(120)
  contractCode!: string;

  @ApiProperty({ description: '문서 제목' })
  @IsString()
  @MaxLength(240)
  documentTitle!: string;

  @ApiProperty({ description: 'DMS 템플릿 key' })
  @IsString()
  @MaxLength(120)
  templateKey!: string;

  @ApiProperty({ description: 'DMS markdown 초안 경로' })
  @IsString()
  @MaxLength(1000)
  draftPath!: string;

  @ApiProperty({ description: '문서 변수 snapshot', type: [DmsBmsContractLifecycleVariableDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DmsBmsContractLifecycleVariableDto)
  variables!: DmsBmsContractLifecycleVariableDto[];

  @ApiProperty({ description: '첨부 snapshot', type: [DmsBmsContractLifecycleAttachmentDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DmsBmsContractLifecycleAttachmentDto)
  attachments!: DmsBmsContractLifecycleAttachmentDto[];

  @ApiProperty({ description: 'BMS handoff lifecycle snapshot', type: [DmsBmsContractLifecycleStepDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => DmsBmsContractLifecycleStepDto)
  lifecycle!: DmsBmsContractLifecycleStepDto[];

  @ApiPropertyOptional({ description: '실행 메모' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  memo?: string;
}
