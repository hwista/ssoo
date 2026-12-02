import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsNumber, IsOptional, IsString, MaxLength, Min, ValidateNested } from 'class-validator';
import type {
  BmsCostPlanAccountingPaymentExecutionEvidenceRequest,
  BmsCostPlanAccountingPaymentExecutionEvidenceStep,
  BmsCostPlanAccountingPaymentExecutionMode,
  BmsCostPlanAccountingPaymentExecutionRequest,
  BmsCostPlanAccountingPaymentExecutionStepKey,
  BmsCostPlanAccountingPaymentHandoffRequest,
  BmsCostPlanAmsExternalMonthlyInputRequest,
  BmsCostPlanAmsVendorWbsMappingRequest,
  BmsCostPlanAmsSourceExternalCostRequest,
  BmsCostPlanAmsSourceExternalCostRowInput,
  BmsCostPlanAmsSourceVendorCreateRequest,
  BmsCostPlanAmsSourceVendorWbsRequest,
  BmsCostPlanInternalMonthlyInputRequest,
  BmsCostPlanInternalSourceGridRequest,
  BmsCostPlanInternalSourceItemCode,
  BmsCostPlanInternalSourceItemInput,
  BmsCostPlanPreviewQuery,
  BmsCostPlanPreviewRegion,
} from '@ssoo/types/bms';

const BMS_COST_PLAN_PREVIEW_REGIONS = ['all', 'domestic', 'overseas', 'unspecified'] as const;
const BMS_COST_PLAN_INTERNAL_SOURCE_ITEM_CODES = ['labor', 'other', 'dept_adj', 'svc', 'dept_common'] as const;
const BMS_COST_PLAN_ACCOUNTING_PAYMENT_EXECUTION_STEP_KEYS = [
  'accounting-voucher',
  'payment-request',
  'payment-execution',
  'external-system-sync',
] as const satisfies readonly BmsCostPlanAccountingPaymentExecutionStepKey[];

export class BmsCostPlanPreviewQueryDto implements BmsCostPlanPreviewQuery {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiPropertyOptional({ description: '사업년도', default: new Date().getFullYear() })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  @IsOptional()
  year?: number;

  @ApiPropertyOptional({ description: '사업구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  businessType?: string;

  @ApiPropertyOptional({ description: '계열/산업 구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  industryLine?: string;

  @ApiPropertyOptional({ description: '국내/해외', enum: BMS_COST_PLAN_PREVIEW_REGIONS, default: 'all' })
  @IsString()
  @IsIn(BMS_COST_PLAN_PREVIEW_REGIONS)
  @IsOptional()
  region?: BmsCostPlanPreviewRegion;

  @ApiPropertyOptional({ description: '고객/건명/담당자/WBS 검색어', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  @IsOptional()
  search?: string;
}

export class BmsCostPlanAccountingPaymentHandoffDto
  extends BmsCostPlanPreviewQueryDto
  implements BmsCostPlanAccountingPaymentHandoffRequest {
  @ApiPropertyOptional({ description: '회계·지급 handoff snapshot 메모', maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  memo?: string;
}

export class BmsCostPlanAccountingPaymentExecutionEvidenceStepDto
  implements BmsCostPlanAccountingPaymentExecutionEvidenceStep {
  @ApiProperty({ description: '외부 회계·지급 실행 evidence 단계', enum: BMS_COST_PLAN_ACCOUNTING_PAYMENT_EXECUTION_STEP_KEYS })
  @IsString()
  @IsIn(BMS_COST_PLAN_ACCOUNTING_PAYMENT_EXECUTION_STEP_KEYS)
  key!: BmsCostPlanAccountingPaymentExecutionStepKey;

  @ApiProperty({ description: '외부 회계·지급 시스템 산출물 경로 또는 참조 키', maxLength: 500 })
  @IsString()
  @MaxLength(500)
  evidencePath!: string;

  @ApiPropertyOptional({ description: 'evidence 표시명', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  evidenceLabel?: string;

  @ApiPropertyOptional({ description: 'evidence 메모', maxLength: 500 })
  @IsString()
  @MaxLength(500)
  @IsOptional()
  note?: string;
}

export class BmsCostPlanAccountingPaymentExecutionEvidenceDto
  implements BmsCostPlanAccountingPaymentExecutionEvidenceRequest {
  @ApiProperty({ description: '외부 회계·지급 시스템에서 완료한 실행 evidence 목록', type: [BmsCostPlanAccountingPaymentExecutionEvidenceStepDto], minItems: 1 })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => BmsCostPlanAccountingPaymentExecutionEvidenceStepDto)
  steps!: BmsCostPlanAccountingPaymentExecutionEvidenceStepDto[];

  @ApiPropertyOptional({ description: '회계·지급 실행 evidence 수신 메모', maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  memo?: string;
}

export class BmsCostPlanAccountingPaymentExecutionDto
  implements BmsCostPlanAccountingPaymentExecutionRequest {
  @ApiPropertyOptional({ description: '회계·지급 실행 모드. 기본값은 BMS demo evidence 생성이며, external-api는 provider 환경 설정 시 외부 ERP/API로 전송한다.', enum: ['demo', 'external-api'], default: 'demo' })
  @IsString()
  @IsIn(['demo', 'external-api'])
  @IsOptional()
  mode?: BmsCostPlanAccountingPaymentExecutionMode;

  @ApiPropertyOptional({ description: '회계·지급 실행 메모', maxLength: 1000 })
  @IsString()
  @MaxLength(1000)
  @IsOptional()
  memo?: string;
}

export class BmsCostPlanInternalMonthlyInputDto implements BmsCostPlanInternalMonthlyInputRequest {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiProperty({ description: '입력 대상 사업년도', minimum: 2000 })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  targetYear!: number;

  @ApiProperty({ description: '사업구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  businessType!: string;

  @ApiProperty({ description: '계열/산업 구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  industryLine!: string;

  @ApiProperty({ description: '담당자', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  ownerName!: string;

  @ApiProperty({ description: '국내/해외', enum: ['domestic', 'overseas', 'unspecified'] })
  @IsString()
  @IsIn(['domestic', 'overseas', 'unspecified'])
  region!: Exclude<BmsCostPlanPreviewRegion, 'all'>;

  @ApiPropertyOptional({ description: 'WBS 코드', maxLength: 80 })
  @IsString()
  @MaxLength(80)
  @IsOptional()
  wbsCode?: string;

  @ApiProperty({ description: '12개월 내부원가 계획 입력 금액', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  @Min(0, { each: true })
  monthlyPlanAmounts!: number[];

  @ApiProperty({ description: '12개월 내부원가 실적 입력 금액', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  @Min(0, { each: true })
  monthlyActualAmounts!: number[];

  @ApiPropertyOptional({ description: '메모', maxLength: 300 })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  memo?: string;
}

export class BmsCostPlanInternalSourceItemInputDto implements BmsCostPlanInternalSourceItemInput {
  @ApiProperty({ description: '원본 내부원가 고정 항목 코드', enum: BMS_COST_PLAN_INTERNAL_SOURCE_ITEM_CODES })
  @IsString()
  @IsIn(BMS_COST_PLAN_INTERNAL_SOURCE_ITEM_CODES)
  itemCode!: BmsCostPlanInternalSourceItemCode;

  @ApiProperty({ description: '12개월 내부원가 항목 계획 금액(음수 허용)', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  monthlyPlanAmounts!: number[];

  @ApiProperty({ description: '12개월 내부원가 항목 실적 금액(음수 허용)', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  monthlyActualAmounts!: number[];
}

export class BmsCostPlanInternalSourceGridDto implements BmsCostPlanInternalSourceGridRequest {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiProperty({ description: '입력 대상 사업년도', minimum: 2000 })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  targetYear!: number;

  @ApiProperty({ description: '원본 고정 순서의 내부원가 5개 항목', type: [BmsCostPlanInternalSourceItemInputDto], minItems: 5, maxItems: 5 })
  @IsArray()
  @ArrayMinSize(5)
  @ArrayMaxSize(5)
  @ValidateNested({ each: true })
  @Type(() => BmsCostPlanInternalSourceItemInputDto)
  items!: BmsCostPlanInternalSourceItemInputDto[];
}

export class BmsCostPlanAmsSourceVendorCreateDto implements BmsCostPlanAmsSourceVendorCreateRequest {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiProperty({ description: '공급업체 대상 사업년도', minimum: 2000 })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  targetYear!: number;

  @ApiProperty({ description: '공급업체명', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  vendorName!: string;
}

export class BmsCostPlanAmsSourceVendorWbsDto implements BmsCostPlanAmsSourceVendorWbsRequest {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiProperty({ description: '공급업체 대상 사업년도', minimum: 2000 })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  targetYear!: number;

  @ApiProperty({ description: '확정 AMS 계약 WBS 코드 목록', type: [String] })
  @IsArray()
  @IsString({ each: true })
  @MaxLength(80, { each: true })
  wbsCodes!: string[];
}

export class BmsCostPlanAmsSourceExternalCostRowDto implements BmsCostPlanAmsSourceExternalCostRowInput {
  @ApiProperty({ description: 'AMS 공급업체 ID' })
  @IsString()
  vendorId!: string;

  @ApiProperty({ description: 'WBS 코드', maxLength: 80 })
  @IsString()
  @MaxLength(80)
  wbsCode!: string;

  @ApiProperty({ description: '12개월 계획 금액(음수 허용)', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  monthlyPlanAmounts!: number[];

  @ApiProperty({ description: '12개월 실적 금액(음수 허용)', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  monthlyActualAmounts!: number[];
}

export class BmsCostPlanAmsSourceExternalCostDto implements BmsCostPlanAmsSourceExternalCostRequest {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiProperty({ description: '외부원가 대상 사업년도', minimum: 2000 })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  targetYear!: number;

  @ApiProperty({ description: '현재 업체-WBS 매핑 전체의 외부원가 행', type: [BmsCostPlanAmsSourceExternalCostRowDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BmsCostPlanAmsSourceExternalCostRowDto)
  rows!: BmsCostPlanAmsSourceExternalCostRowDto[];
}

export class BmsCostPlanAmsVendorWbsMappingDto implements BmsCostPlanAmsVendorWbsMappingRequest {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiProperty({ description: '매핑 대상 사업년도', minimum: 2000 })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  targetYear!: number;

  @ApiProperty({ description: '사업구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  businessType!: string;

  @ApiProperty({ description: '계열/산업 구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  industryLine!: string;

  @ApiProperty({ description: '담당자', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  ownerName!: string;

  @ApiProperty({ description: '국내/해외', enum: ['domestic', 'overseas', 'unspecified'] })
  @IsString()
  @IsIn(['domestic', 'overseas', 'unspecified'])
  region!: Exclude<BmsCostPlanPreviewRegion, 'all'>;

  @ApiProperty({ description: 'WBS 코드', maxLength: 80 })
  @IsString()
  @MaxLength(80)
  wbsCode!: string;

  @ApiProperty({ description: 'AMS 업체명', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  vendorName!: string;

  @ApiPropertyOptional({ description: '업체 계약/발주 번호', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  vendorContractNo?: string;

  @ApiPropertyOptional({ description: '메모', maxLength: 300 })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  memo?: string;
}

export class BmsCostPlanAmsExternalMonthlyInputDto implements BmsCostPlanAmsExternalMonthlyInputRequest {
  @ApiPropertyOptional({ description: '업무 조직 ID', maxLength: 19 })
  @IsString()
  @MaxLength(19)
  @IsOptional()
  ownerOrganizationId?: string;

  @ApiProperty({ description: '입력 대상 사업년도', minimum: 2000 })
  @Type(() => Number)
  @IsNumber()
  @Min(2000)
  targetYear!: number;

  @ApiProperty({ description: '사업구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  businessType!: string;

  @ApiProperty({ description: '계열/산업 구분', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  industryLine!: string;

  @ApiProperty({ description: '담당자', maxLength: 100 })
  @IsString()
  @MaxLength(100)
  ownerName!: string;

  @ApiProperty({ description: '국내/해외', enum: ['domestic', 'overseas', 'unspecified'] })
  @IsString()
  @IsIn(['domestic', 'overseas', 'unspecified'])
  region!: Exclude<BmsCostPlanPreviewRegion, 'all'>;

  @ApiProperty({ description: 'WBS 코드', maxLength: 80 })
  @IsString()
  @MaxLength(80)
  wbsCode!: string;

  @ApiProperty({ description: 'AMS 업체명', maxLength: 200 })
  @IsString()
  @MaxLength(200)
  vendorName!: string;

  @ApiPropertyOptional({ description: '업체 계약/발주 번호', maxLength: 120 })
  @IsString()
  @MaxLength(120)
  @IsOptional()
  vendorContractNo?: string;

  @ApiProperty({ description: '12개월 AMS 외부원가 계획 입력 금액', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  @Min(0, { each: true })
  monthlyPlanAmounts!: number[];

  @ApiProperty({ description: '12개월 AMS 외부원가 실적 입력 금액', type: [Number], minItems: 12, maxItems: 12 })
  @IsArray()
  @ArrayMinSize(12)
  @ArrayMaxSize(12)
  @Type(() => Number)
  @IsNumber({}, { each: true })
  @Min(0, { each: true })
  monthlyActualAmounts!: number[];

  @ApiPropertyOptional({ description: '메모', maxLength: 300 })
  @IsString()
  @MaxLength(300)
  @IsOptional()
  memo?: string;
}
