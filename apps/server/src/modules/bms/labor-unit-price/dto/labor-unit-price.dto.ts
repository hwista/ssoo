import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min, MinLength } from 'class-validator';

export const LABOR_UNIT_PRICE_MAX_AMOUNT = 100_000_000_000;
const YEAR_MESSAGE = '2000년부터 2100년 사이의 4자리 연도를 입력하세요.';
const AMOUNT_MESSAGE = '표준원가와 SI판가는 0 이상 1,000억 원 이하의 정수(원/M·M)로 입력하세요.';

export class UpdateLaborUnitPriceDto {
  @ApiProperty({ description: '표준원가(원/M·M)', minimum: 0, maximum: LABOR_UNIT_PRICE_MAX_AMOUNT })
  @IsInt({ message: AMOUNT_MESSAGE })
  @Transform(({ obj, key }) => obj[key])
  @Min(0, { message: AMOUNT_MESSAGE })
  @Max(LABOR_UNIT_PRICE_MAX_AMOUNT, { message: AMOUNT_MESSAGE })
  standardCostAmount!: number;

  @ApiProperty({ description: 'SI판가(원/M·M)', minimum: 0, maximum: LABOR_UNIT_PRICE_MAX_AMOUNT })
  @IsInt({ message: AMOUNT_MESSAGE })
  @Transform(({ obj, key }) => obj[key])
  @Min(0, { message: AMOUNT_MESSAGE })
  @Max(LABOR_UNIT_PRICE_MAX_AMOUNT, { message: AMOUNT_MESSAGE })
  siPriceAmount!: number;

  @ApiPropertyOptional({ description: '메모' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  memo?: string;
}

export class CreateLaborUnitPriceDto extends UpdateLaborUnitPriceDto {
  @ApiProperty({ description: '사업연도', minimum: 2000, maximum: 2100 })
  @IsInt({ message: YEAR_MESSAGE })
  @Transform(({ obj, key }) => obj[key])
  @Min(2000, { message: YEAR_MESSAGE })
  @Max(2100, { message: YEAR_MESSAGE })
  year!: number;

  @ApiProperty({ description: '인력등급 업무 코드값(labor_grade)' })
  @IsString()
  @Transform(({ obj, key }) => obj[key])
  @MinLength(1)
  @MaxLength(80)
  laborGradeCode!: string;
}
