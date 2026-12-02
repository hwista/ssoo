import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, ValidateNested, IsBoolean, IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateNavigationDto {
  @ApiProperty({ type: String, maxLength: 100 })
  @IsString() @MaxLength(100) menuCode!: string;
  @ApiProperty({ type: String, maxLength: 120 })
  @IsString() @MaxLength(120) menuName!: string;
  @ApiPropertyOptional({ type: String, maxLength: 120, nullable: true })
  @IsOptional() @IsString() @MaxLength(120) menuNameEn?: string | null;
  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional() @IsString() @MaxLength(1000) searchKeywords?: string | null;
  @ApiPropertyOptional({ type: String, enum: ['group', 'menu', 'action'] })
  @IsOptional() @IsIn(['group', 'menu', 'action']) menuType?: string;
  @ApiPropertyOptional({ type: String, maxLength: 20, nullable: true })
  @IsOptional() @IsString() @MaxLength(20) parentMenuId?: string | null;
  @ApiPropertyOptional({ type: String, maxLength: 1000, nullable: true })
  @IsOptional() @IsString() @MaxLength(1000) menuPath?: string | null;
  @ApiPropertyOptional({ type: String, enum: ['tab', 'modal', 'external'] })
  @IsOptional() @IsIn(['tab', 'modal', 'external']) openType?: string;
  @ApiPropertyOptional({ type: String, maxLength: 80 })
  @IsOptional() @IsString() @MaxLength(80) icon?: string;
  @ApiPropertyOptional({ type: Number, minimum: 0, maximum: 100000 })
  @IsOptional() @IsInt() @Min(0) @Max(100000) sortOrder?: number;
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional() @IsBoolean() isVisible?: boolean;
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional() @IsBoolean() isEnabled?: boolean;
  @ApiPropertyOptional({ type: Boolean })
  @IsOptional() @IsBoolean() isAdminMenu?: boolean;
  @ApiPropertyOptional({ type: String, maxLength: 2000, nullable: true })
  @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @ApiPropertyOptional({ type: String, enum: ['full', 'read', 'none'] })
  @IsOptional() @IsIn(['full', 'read', 'none']) defaultAccessType?: string;
  @ApiPropertyOptional({ type: String, maxLength: 150, nullable: true })
  @IsOptional() @IsString() @MaxLength(150) requiredPermissionCode?: string | null;
  @ApiProperty({ type: String, maxLength: 2000 })
  @IsString() @MaxLength(2000) reason!: string;
  @ApiPropertyOptional({ type: String, maxLength: 128 })
  @IsOptional() @IsString() @MaxLength(128) expectedRevision?: string;
}
export class UpdateNavigationDto extends PartialType(CreateNavigationDto) {
  @ApiProperty({ type: String, maxLength: 2000 })
  @IsString() @MaxLength(2000) override reason!: string;
  @ApiProperty({ type: String, maxLength: 128 })
  @IsString() @MaxLength(128) override expectedRevision!: string;
}
export class NavigationActiveDto {
  @ApiProperty({ type: Boolean })
  @IsBoolean() active!: boolean;
  @ApiProperty({ type: String, maxLength: 2000 })
  @IsString() @MaxLength(2000) reason!: string;
  @ApiProperty({ type: String, maxLength: 128 })
  @IsString() @MaxLength(128) expectedRevision!: string;
}
export class NavigationFavoriteDto {
  @ApiProperty({ type: String, maxLength: 20 })
  @IsString() @MaxLength(20) menuId!: string;
}

class NavigationRoleChangeDto {
  @ApiProperty({ type: String, maxLength: 20 })
  @IsString() @MaxLength(20) menuId!: string;
  @ApiProperty({ type: String, enum: ['full','read','none'] })
  @IsIn(['full','read','none']) accessType!: string;
  @ApiProperty({ type: String, enum: ['full','read','none'] })
  @IsIn(['full','read','none']) expectedAccessType!: string;
}
export class NavigationRolePermissionsDto {
  @ApiProperty({ type: () => [NavigationRoleChangeDto], maxItems: 1000 })
  @IsArray() @ArrayMaxSize(1000) @ValidateNested({ each: true }) @Type(() => NavigationRoleChangeDto)
  permissions!: NavigationRoleChangeDto[];
}
