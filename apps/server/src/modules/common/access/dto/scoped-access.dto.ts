import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsIn, IsISO8601, IsObject, IsOptional, IsString, MaxLength, ArrayMaxSize, IsInt, Min, Max } from 'class-validator';
import type { AccessScope } from '@ssoo/types/common';

export class AccessSubjectQueryDto {
  @IsOptional() @IsIn(['user', 'organization']) kind: 'user' | 'organization' = 'user';
  @IsOptional() @IsString() @MaxLength(100) q = '';
}

export class AccessObjectQueryDto {
  @IsString() @MaxLength(100) type!: string;
  @IsOptional() @IsString() @MaxLength(100) q = '';
}

export class CreateAccessRoleDto {
  @ApiProperty() @IsString() @MaxLength(100) code!: string;
  @ApiProperty() @IsString() @MaxLength(120) name!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000) description?: string;
  @ApiProperty() @IsString() @MaxLength(2000) reason!: string;
}

export class SaveAccessRoleDto {
  @ApiProperty({ type: [String] }) @IsArray() @ArrayMaxSize(1000) @IsString({ each: true }) permissionCodes!: string[];
  @ApiProperty() @IsString() @MaxLength(128) expectedRevision!: string;
  @ApiProperty() @IsString() @MaxLength(2000) reason!: string;
}

export class SaveAccessAssignmentDto {
  @ApiProperty() @IsString() @MaxLength(20) roleId!: string;
  @ApiProperty({ enum: ['user', 'organization'] }) @IsIn(['user', 'organization']) principalKind!: 'user' | 'organization';
  @ApiProperty() @IsString() @MaxLength(20) principalId!: string;
  @ApiProperty({ type: Object }) @IsObject() scope!: AccessScope;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() effectiveFrom?: string | null;
  @ApiPropertyOptional() @IsOptional() @IsISO8601() effectiveTo?: string | null;
  @ApiProperty() @IsBoolean() active!: boolean;
  @ApiProperty() @IsString() @MaxLength(2000) reason!: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(128) expectedRevision?: string;
}

export class AccessHistoryQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100000) page = 1;
}
