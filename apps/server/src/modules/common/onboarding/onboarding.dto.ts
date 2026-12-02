import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, Matches, MaxLength, MinLength, IsInt, Min, Max, IsISO8601 } from 'class-validator';
import type { OnboardingRequestKind, OnboardingRoleCode, OnboardingServiceCode } from '@ssoo/types/common';

export class ApprovalCandidatesQueryDto {
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(100)
  search?: string;

  @ApiPropertyOptional() @IsOptional() @Matches(/^[1-9]\d{0,18}$/)
  organizationId?: string;

  @ApiPropertyOptional({ default: 1 }) @IsInt() @Min(1) @Max(100000)
  page: number = 1;
}

export class ApprovalReviewsQueryDto {
  @ApiPropertyOptional({ description: '이력에서 전달된 신청 대상. 상태에 관계없이 현재 기록을 조회합니다.' })
  @IsOptional() @Matches(/^[1-9]\d{0,18}$/)
  requestId?: string;

  @ApiPropertyOptional({ enum: ['pending', 'approved', 'rejected', 'cancelled'] })
  @IsIn(['pending', 'approved', 'rejected', 'cancelled'])
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' = 'pending';

  @ApiPropertyOptional({ enum: ['membership', 'organization', 'service'] })
  @IsOptional() @IsIn(['membership', 'organization', 'service'])
  kind?: OnboardingRequestKind;

  @ApiPropertyOptional({ default: 1 }) @IsInt() @Min(1) @Max(100000)
  page: number = 1;
}

export class CreateOnboardingRequestDto {
  @ApiProperty({ enum: ['membership', 'organization', 'service'] })
  @IsIn(['membership', 'organization', 'service'])
  kind!: OnboardingRequestKind;

  @ApiPropertyOptional() @IsOptional() @Matches(/^[1-9]\d{0,18}$/)
  organizationId?: string;

  @ApiPropertyOptional() @IsOptional() @Matches(/^[1-9]\d{0,18}$/)
  parentOrganizationId?: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MinLength(1) @MaxLength(120)
  organizationName?: string;

  @ApiPropertyOptional({ enum: ['bms', 'pms', 'dms', 'sns'] })
  @IsOptional() @IsIn(['bms', 'pms', 'dms', 'sns'])
  serviceCode?: OnboardingServiceCode;

  @ApiProperty() @IsString() @MinLength(1) @MaxLength(2000)
  message!: string;
}

export class DecideOnboardingRequestDto {
  @ApiProperty({ enum: ['approve', 'reject'] }) @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';

  @ApiProperty() @IsString() @MinLength(1) @MaxLength(2000)
  message!: string;

  @ApiPropertyOptional({ enum: ['viewer', 'user', 'manager'] })
  @IsOptional() @IsIn(['viewer', 'user', 'manager'])
  roleCode?: OnboardingRoleCode;
}

export class SetApprovalAuthorityDto {
  @ApiProperty() @IsString() @MinLength(1) @MaxLength(2000)
  reason!: string;

  @ApiPropertyOptional() @IsOptional() @IsISO8601({ strict: true })
  expiresAt?: string | null;

  @ApiPropertyOptional() @IsOptional() @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;

  @ApiProperty() @Matches(/^[1-9]\d{0,18}$/)
  userId!: string;

  @ApiProperty({ enum: ['organization', 'service'] }) @IsIn(['organization', 'service'])
  authorityKind!: 'organization' | 'service';

  @ApiPropertyOptional() @IsOptional() @Matches(/^[1-9]\d{0,18}$/)
  organizationId?: string;

  @ApiPropertyOptional({ enum: ['bms', 'pms', 'dms', 'sns'] })
  @IsOptional() @IsIn(['bms', 'pms', 'dms', 'sns'])
  serviceCode?: OnboardingServiceCode;

  @ApiProperty({ enum: ['viewer', 'user', 'manager'] }) @IsIn(['viewer', 'user', 'manager'])
  maxRoleCode!: OnboardingRoleCode;
}
