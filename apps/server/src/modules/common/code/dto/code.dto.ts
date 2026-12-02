import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, IsOptional, IsInt, IsBoolean, MaxLength, IsISO8601, Matches } from 'class-validator';

export class CodeMutationDto {
  @ApiPropertyOptional({ description: '변경 사유', maxLength: 2000 })
  @IsOptional() @IsString() @Matches(/\S/) @MaxLength(2000)
  reason?: string;

  @ApiPropertyOptional({ description: '조회 시점의 수정 시각', format: 'date-time' })
  @IsOptional() @IsISO8601({ strict: true })
  expectedUpdatedAt?: string;
}

export class CreateCodeDto extends CodeMutationDto {
  @ApiProperty({ description: '코드 그룹' })
  @IsString()
  @MaxLength(100)
  codeGroup!: string;

  @ApiProperty({ description: '코드 값' })
  @IsString()
  @MaxLength(100)
  codeValue!: string;

  @ApiPropertyOptional({ description: '상위 코드' })
  @IsString()
  @IsOptional()
  parentCode?: string;

  @ApiProperty({ description: '한국어 표시명' })
  @IsString()
  displayNameKo!: string;

  @ApiPropertyOptional({ description: '영어 표시명' })
  @IsString()
  @IsOptional()
  displayNameEn?: string;

  @ApiPropertyOptional({ description: '설명' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: '정렬 순서', default: 0 })
  @IsInt()
  @IsOptional()
  sortOrder?: number;
}

export class UpdateCodeDto extends CodeMutationDto {
  @ApiPropertyOptional({ description: '코드 그룹' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  codeGroup?: string;

  @ApiPropertyOptional({ description: '코드 값' })
  @IsString()
  @IsOptional()
  @MaxLength(100)
  codeValue?: string;

  @ApiPropertyOptional({ description: '상위 코드' })
  @IsString()
  @IsOptional()
  parentCode?: string;

  @ApiPropertyOptional({ description: '한국어 표시명' })
  @IsString()
  @IsOptional()
  displayNameKo?: string;

  @ApiPropertyOptional({ description: '영어 표시명' })
  @IsString()
  @IsOptional()
  displayNameEn?: string;

  @ApiPropertyOptional({ description: '설명' })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiPropertyOptional({ description: '정렬 순서' })
  @IsInt()
  @IsOptional()
  sortOrder?: number;

  @ApiPropertyOptional({ description: '활성 상태' })
  @IsBoolean()
  @IsOptional()
  isActive?: boolean;
}
