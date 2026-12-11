import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import type { BmsExecutionTeamRequest, BmsOrganizationUnitRequest, BmsRecordShareRequest } from '@ssoo/types/bms';

export class BmsRecordShareDto implements BmsRecordShareRequest {
  @ApiProperty({ enum: ['participant_org', 'assigned_user'], description: '참여 조직(그 조직의 AM이 봄) 또는 할당 직원' })
  @IsIn(['participant_org', 'assigned_user'])
  kind!: 'participant_org' | 'assigned_user';

  @ApiPropertyOptional({ description: '참여 조직 ID', maxLength: 19 })
  @IsOptional() @IsString() @MaxLength(19)
  orgId?: string;

  @ApiPropertyOptional({ description: '할당 직원 ID', maxLength: 19 })
  @IsOptional() @IsString() @MaxLength(19)
  userId?: string;

  @ApiProperty({ enum: ['read', 'write'], description: '조회 또는 수정' })
  @IsIn(['read', 'write'])
  accessLevel!: 'read' | 'write';
}

export class BmsExecutionTeamDto implements BmsExecutionTeamRequest {
  @ApiProperty({ nullable: true, description: '실행 팀 조직 ID. null 이면 실행 팀 없음', maxLength: 19 })
  @ValidateIf((_, value) => value !== null) @IsString() @MaxLength(19)
  orgId!: string | null;
}

export class BmsOrganizationUnitDto implements BmsOrganizationUnitRequest {
  @ApiProperty({ nullable: true, description: 'BMS 사업부 조직 ID. 자기 자신이면 사업부, null 이면 BMS 미사용', maxLength: 19 })
  @ValidateIf((_, value) => value !== null) @IsString() @MaxLength(19)
  divisionOrgId!: string | null;
}
