import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ORGANIZATION_TYPES, type OrganizationType } from '@ssoo/types';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  IsInt,
  Min,
  Max,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class FindParentOrganizationsDto {
  @ApiProperty({ enum: ['internal', 'external'], description: '먼저 선택한 조직 범위. 같은 범위의 상위 조직만 조회합니다.' })
  @IsIn(['internal', 'external'])
  scope!: 'internal' | 'external';

  @ApiPropertyOptional({ description: '조직명 또는 코드 검색어', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  query?: string;

  @ApiPropertyOptional({ description: '수정 중인 조직 ID. 자신과 모든 하위 조직을 제외합니다.' })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9]\d{0,18}$/)
  excludeId?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1, maximum: 1000000, description: '페이지 번호. 페이지당 20개입니다.' })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000000)
  page: number = 1;
}

export class CreateOrganizationDto {
  @ApiProperty({ example: '플랫폼개발팀' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  orgName!: string;

  @ApiProperty({ enum: ORGANIZATION_TYPES.map(({ value }) => value) })
  @IsIn(ORGANIZATION_TYPES.map(({ value }) => value))
  orgType!: OrganizationType;

  @ApiPropertyOptional({ enum: ['internal', 'external'], default: 'internal', description: '조직 범위. 명시한 범위와 상위 조직의 범위는 같아야 합니다. 생략하면 상위 조직의 범위를 따르며, 부모도 없으면 내부입니다.' })
  @IsOptional()
  @IsIn(['internal', 'external'])
  scope?: string;

  @ApiPropertyOptional({ description: '상위 조직 ID' })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  parentOrgId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  memo?: string;
}

export class UpdateOrganizationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  orgName?: string;

  @ApiPropertyOptional({ enum: ORGANIZATION_TYPES.map(({ value }) => value) })
  @IsOptional()
  @IsIn(ORGANIZATION_TYPES.map(({ value }) => value))
  orgType?: OrganizationType;

  @ApiPropertyOptional({ enum: ['internal', 'external'], description: '조직 범위. 상위 조직이 있으면 같은 범위만 허용합니다. 생략하면 기존 부모 상속을 유지하며, 변경된 범위는 하위 조직에도 적용됩니다.' })
  @IsOptional()
  @IsIn(['internal', 'external'])
  scope?: string;

  @ApiPropertyOptional({ description: '상위 조직 ID. null이면 최상위로 이동' })
  @IsOptional()
  @IsString()
  @Matches(/^\d+$/)
  parentOrgId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  memo?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
