import { randomUUID } from 'crypto';
import { BadRequestException, ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import type {
  BmsBusinessPlan,
  BmsBusinessPlanCarryForwardRequest,
  BmsBusinessPlanLine,
  BmsBusinessPlanListQuery,
  BmsBusinessPlanListResponse,
  BmsBusinessPlanMonthlyPlanInputRequest,
  BmsBusinessPlanMonthlyPlanInputResult,
  BmsBusinessPlanDeleteResult,
  BmsBusinessPlanRow,
  BmsBusinessPlanRowMutationResult,
  BmsBusinessPlanRowUpsertRequest,
  BmsBusinessPlanPerformanceActualInput,
  BmsBusinessPlanPerformanceActualInputRequest,
  BmsBusinessPlanPerformanceActualInputResult,
  BmsBusinessPlanPerformanceMonth,
  BmsBusinessPlanPerformanceMode,
  BmsBusinessPlanPerformanceQuery,
  BmsBusinessPlanPerformanceResponse,
  BmsBusinessPlanPerformanceRow,
  BmsBusinessPlanPerformanceSource,
  BmsBusinessPlanPreviewQuery,
  BmsBusinessPlanPreviewRegion,
  BmsBusinessPlanPreviewResponse,
  BmsBusinessPlanPreviewRow,
  BmsBusinessPlanPreviewSummary,
  BmsBusinessPlanPreviewYear,
  BmsBusinessPlanSnapshotRequest,
  BmsBusinessPlanStatus,
  BmsContractPerformanceRow,
  BmsOpportunity,
} from '@ssoo/types/bms';
import { BmsAccessService, type BmsDomainAccessCapabilityKey } from '../access/access.service.js';
import type { TokenPayload } from '../../common/auth/interfaces/auth.interface.js';
import { DatabaseService } from '../../../database/database.service.js';
import { ContractService } from '../contract/contract.service.js';
import { OpportunityService } from '../opportunity/opportunity.service.js';

import { createPlanImportTemplate, parsePlanImport, summarizePlanImport, sumPlanWon, type PlanImportFile, type PlanImportTarget } from './business-plan-xlsx.js';

const BUSINESS_PLAN_PREVIEW_YEAR_COUNT = 3;
const BMS_BUSINESS_PLAN_PREVIEW_BOUNDARY_NOTICE = 'BMS 사업계획 preview는 영업기회 pipeline과 확정 계약 청구계획/실적을 조합한 계획 후보입니다. 현재 preview를 사업계획 차수 원장으로 저장하고 확정할 수 있습니다.';
const BMS_BUSINESS_PLAN_UNAVAILABLE_ACTIONS = [
  '내부원가/AMS 원가 저장',
];
const BMS_BUSINESS_PLAN_PERFORMANCE_FALLBACK_PLAN_BASIS_LABEL = 'Pipeline 후보 + 확정 계약 청구계획';
const BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_PLAN_BASIS_LABEL = '확정 사업계획 차수 매출·외부원가 기준';
const BMS_BUSINESS_PLAN_PERFORMANCE_SOURCE_MISSING_PLAN_BASIS_LABEL = '확정 사업계획 없음';
const BMS_BUSINESS_PLAN_PERFORMANCE_SOURCE_ACTUAL_BASIS_LABEL = '확정 계약 청구계획 매출·외부원가';
const BMS_BUSINESS_PLAN_PERFORMANCE_EXTENDED_ACTUAL_BASIS_LABEL = '계약 청구실적 + 직접실적 + 확정원가';
const BMS_BUSINESS_PLAN_PERFORMANCE_CONTRACT_COST_BASIS_LABEL = '계획·실적 계약 청구 외부원가';
const BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_PLAN_COST_BASIS_LABEL = '계획 사업계획 외부원가 · 실적 계약 청구 외부원가';
const BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_COST_BASIS_LABEL = '사업계획/계약 외부원가 + 확정 내부원가/AMS 원가';
const BMS_BUSINESS_PLAN_PERFORMANCE_ADJUSTED_COST_BASIS_LABEL = '사업계획 외부원가 + 계약 청구실적 + 확정 내부원가/AMS 원가(AMS WBS 계약 외부원가 제외)';
const BMS_BUSINESS_PLAN_PERFORMANCE_FALLBACK_BOUNDARY_NOTICE = '사업계획대비실적 Preview는 확정 사업계획 차수가 없을 때 영업기회 pipeline 후보와 확정 계약 월별 계획/실적을 비교하는 읽기용 화면입니다. 확정 AMS 정산 WBS는 계약 외부원가와 중복되지 않도록 계약 성과 외부원가를 제외하고, 확정 내부원가/AMS 원가는 별도 확정원가 행으로 합산합니다.';
const BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_BOUNDARY_NOTICE = '사업계획대비실적 Preview는 확정 사업계획 차수의 월별 매출·외부원가를 계획으로, 같은 WBS의 확정 계약 청구실적을 실적으로 비교합니다. 확정 AMS 정산 WBS는 계약 외부원가와 중복되지 않도록 계약 성과 외부원가를 제외하고, 확정 내부원가/AMS 원가는 별도 확정원가 행으로 합산합니다. manual-actual 입력은 계약 정본을 덮어쓰지 않으며 회계/지급 반영은 후속입니다.';
const BMS_BUSINESS_PLAN_PERFORMANCE_SOURCE_BOUNDARY_NOTICE = '원천 호환 모드는 원천 app.bp_rpt.js와 동일하게 확정 사업계획 차수의 월별 매출·외부원가를 계획으로, 확정 계약의 월별 청구계획을 실적으로 비교합니다. 계약 청구실적·manual-actual·확정 내부원가/AMS 원가는 SSOO 확장 모드에서만 합산합니다.';
const BMS_BUSINESS_PLAN_PERFORMANCE_FALLBACK_UNAVAILABLE_ACTIONS = [
  '확정 사업계획 차수 기준 비교',
  '확정 원가 회계/지급 반영',
];
const BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_UNAVAILABLE_ACTIONS = [
  '확정 원가 회계/지급 반영',
];
const BMS_BUSINESS_PLAN_LEDGER_BOUNDARY_NOTICE = 'BMS 사업계획 원장은 preview 후보 저장, 전년도 확정 차수 이월, 기준년도 월별 매출·외부원가, 이후 2개년도 연간 계획, 행 CRUD, 표 붙여넣기용 저장 API와 차수 확정·해제·삭제를 관리합니다.';
const BMS_BUSINESS_PLAN_LEDGER_UNAVAILABLE_ACTIONS = [
  '내부원가/AMS 원가 저장',
];
const BMS_BUSINESS_PLAN_MONTHLY_INPUT_BOUNDARY_NOTICE = 'BMS 사업계획 월별 직접 입력은 최신 draft 차수 line의 계획 매출과 외부원가를 함께 갱신합니다. 확정·이전 차수와 계약 실적은 여기서 직접 편집하지 않습니다.';
const BMS_BUSINESS_PLAN_PERFORMANCE_ACTUAL_INPUT_BOUNDARY_NOTICE = 'BMS 사업계획대비실적 직접 입력은 계약/원가/회계 정본을 덮어쓰지 않고 별도 manual-actual row로 합산합니다. 회계/지급 반영은 후속 slice입니다.';

interface NormalizedBusinessPlanPreviewQuery extends Required<BmsBusinessPlanPreviewQuery> {
  years: number[];
}

interface NormalizedBusinessPlanPerformanceQuery extends Required<BmsBusinessPlanPerformanceQuery> {}

interface NormalizedBusinessPlanPerformanceActualInput extends BmsBusinessPlanPerformanceActualInputRequest {
  year: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  wbsCode: string;
  monthlyRevenueAmounts: number[];
  monthlyCostAmounts: number[];
  memo?: string;
}

interface NormalizedBusinessPlanRowInput extends BmsBusinessPlanRowUpsertRequest {
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  businessName: string;
  customerName: string;
  wbsCode: string;
  monthlyRevenueAmounts: number[];
  monthlyExternalCostAmounts: number[];
  nextYearRevenueAmount: number;
  nextYearExternalCostAmount: number;
  followingYearRevenueAmount: number;
  followingYearExternalCostAmount: number;
  memo?: string;
}

interface BusinessPlanGroup {
  key: string;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: BmsBusinessPlanPreviewRegion;
  years: Map<number, BmsBusinessPlanPreviewYear>;
}

interface BusinessPlanPerformanceSlice {
  year: number;
  row: BmsContractPerformanceRow;
}

interface BusinessPlanPerformanceGroup {
  key: string;
  label: string;
  businessType: string;
  industryLine: string;
  ownerName: string;
  region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  source: BmsBusinessPlanPerformanceSource;
  wbsCode?: string;
  months: Map<number, BmsBusinessPlanPerformanceMonth>;
}

interface BusinessPlanPerformanceCostStats {
  total: number;
  internal: number;
  amsExternal: number;
}

interface BusinessPlanPerformanceCostAdjustmentStats {
  amsExternalCostAdjustedWbsCodes: Set<string>;
  amsExternalCostAdjustedPlanAmountTotal: number;
  amsExternalCostAdjustedActualAmountTotal: number;
}

interface BusinessPlanPerformanceDirectActualStats {
  total: number;
  revenueAmountTotal: number;
  costAmountTotal: number;
}

interface RawBusinessPlanWriter {
  $queryRaw<T = unknown>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T>;
  $executeRaw(strings: TemplateStringsArray, ...values: unknown[]): Promise<number>;
}

interface BmsBusinessPlanLedgerRow {
  ownerOrganizationId: bigint | null;
  id: bigint;
  code: string;
  planName: string;
  baseYear: number;
  versionNo: number;
  statusCode: string;
  confirmed: boolean;
  confirmedAt: Date | null;
  businessTypeFilter: string | null;
  industryLineFilter: string | null;
  regionFilter: string;
  searchFilter: string | null;
  pipelineAmountTotal: bigint;
  contractPlanAmountTotal: bigint;
  contractActualAmountTotal: bigint;
  planCandidateAmountTotal: bigint;
  actualGapAmountTotal: bigint;
  rowCount: number;
  memo: string | null;
  updatedAt: Date;
  isLatest?: boolean;
}

interface BmsBusinessPlanLineLedgerRow {
  businessPlanId: bigint;
  id: bigint;
  lineCode: string;
  rowCode?: string;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  regionCode: string;
  businessName?: string;
  customerName?: string;
  wbsCode?: string;
  pipelineAmount: bigint;
  contractPlanAmount: bigint;
  contractActualAmount: bigint;
  planCandidateAmount: bigint;
  planExternalCostAmount?: bigint;
  planMonthlyRevenueAmounts?: unknown;
  planMonthlyExternalCostAmounts?: unknown;
  actualGapAmount: bigint;
  sortOrder: number;
}

interface BmsBusinessPlanConfirmedCostLedgerRow {
  costSource: string;
  id: bigint;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  regionCode: string;
  wbsCode: string;
  vendorName: string | null;
  monthlyPlanAmounts: unknown;
  monthlyActualAmounts: unknown;
  planAmountTotal: bigint;
  actualAmountTotal: bigint;
  confirmedAt: Date | null;
}

interface BmsBusinessPlanPerformanceActualLedgerRow {
  ownerOrganizationId: bigint | null;
  id: bigint;
  targetYear: number;
  businessType: string;
  industryLine: string;
  ownerName: string;
  regionCode: string;
  wbsCode: string;
  monthlyRevenueAmounts: unknown;
  monthlyCostAmounts: unknown;
  revenueAmountTotal: bigint;
  costAmountTotal: bigint;
  memo: string | null;
  updatedAt: Date;
}

interface BmsBusinessPlanInsertedRow {
  id: bigint;
  code: string;
}

interface BmsBusinessPlanVersionRow {
  versionNo: number | bigint | null;
  latestConfirmed?: boolean | null;
}

interface BmsBusinessPlanLineCountRow {
  lineCount: number | bigint;
}

@Injectable()
export class BusinessPlanService {
  constructor(
    private readonly opportunityService: OpportunityService,
    private readonly contractService: ContractService,
    @Optional() private readonly db?: DatabaseService,
    private readonly bmsAccess?: BmsAccessService,
  ) {}

  async listPlans(query: BmsBusinessPlanListQuery = {}, currentUser?: TokenPayload, reader?: RawBusinessPlanWriter): Promise<BmsBusinessPlanListResponse> {
    const db = reader ?? this.requireDb();
    const organizationId = currentUser ? await this.bmsAccess!.resolveReadOrganization(currentUser, query.ownerOrganizationId) : query.ownerOrganizationId ? BigInt(query.ownerOrganizationId) : null;
    if (currentUser) await this.bmsAccess!.assertOrganizationCapability(currentUser, 'canReadBusinessPlan', organizationId);
    const normalized = this.normalizeListQuery({ ...query, ownerOrganizationId: organizationId?.toString() });
    const [rows, lineRows] = await Promise.all([
      db.$queryRaw<BmsBusinessPlanLedgerRow[]>`
        select business_plan_id as "id",
               owner_organization_id as "ownerOrganizationId",
               business_plan_code as "code",
               plan_name as "planName",
               base_year as "baseYear",
               version_no as "versionNo",
               status_code as "statusCode",
               confirmed,
               confirmed_at as "confirmedAt",
               business_type_filter as "businessTypeFilter",
               industry_line_filter as "industryLineFilter",
               region_filter as "regionFilter",
               search_filter as "searchFilter",
               pipeline_amount_total as "pipelineAmountTotal",
               contract_plan_amount_total as "contractPlanAmountTotal",
               contract_actual_amount_total as "contractActualAmountTotal",
               plan_candidate_amount_total as "planCandidateAmountTotal",
               actual_gap_amount_total as "actualGapAmountTotal",
               row_count as "rowCount",
               memo,
               updated_at as "updatedAt"
          from bms.bms_business_plan_m
         where owner_organization_id is not distinct from ${organizationId}
           and is_active = true
         order by base_year desc, version_no desc
      `,
      db.$queryRaw<BmsBusinessPlanLineLedgerRow[]>`
        select business_plan_id as "businessPlanId",
               business_plan_line_id as "id",
               line_code as "lineCode",
               row_code as "rowCode",
               target_year as "targetYear",
               business_type as "businessType",
               industry_line as "industryLine",
               owner_name as "ownerName",
               region_code as "regionCode",
               business_name as "businessName",
               customer_name as "customerName",
               wbs_code as "wbsCode",
               pipeline_amount as "pipelineAmount",
               contract_plan_amount as "contractPlanAmount",
               contract_actual_amount as "contractActualAmount",
               plan_candidate_amount as "planCandidateAmount",
               plan_external_cost_amount as "planExternalCostAmount",
               plan_monthly_revenue_amounts as "planMonthlyRevenueAmounts",
               plan_monthly_external_cost_amounts as "planMonthlyExternalCostAmounts",
               actual_gap_amount as "actualGapAmount",
               sort_order as "sortOrder"
          from bms.bms_business_plan_line_d
         where business_plan_id in (select business_plan_id from bms.bms_business_plan_m where is_active = true and owner_organization_id is not distinct from ${organizationId})
           and is_active = true
         order by business_plan_id, sort_order, target_year
      `,
    ]);
    const linesByPlan = this.groupPlanLines(lineRows);
    const plans = rows.map((row) => this.toBusinessPlan(row, linesByPlan.get(row.id.toString()) ?? []));
    const filtered = this.filterPlans(plans, normalized);

    return {
      summary: this.buildPlanListSummary(filtered, normalized),
      items: filtered,
    };
  }

  async createPlanSnapshot(
    dto: BmsBusinessPlanSnapshotRequest,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlan> {
    const db = this.requireDb();
    const { user, organizationId } = await this.bmsAccess!.resolveWriteOrganization(currentUserId, dto.ownerOrganizationId, 'canWriteBusinessPlan');
    const normalized = this.normalizeQuery({ ...dto, ownerOrganizationId: organizationId.toString() });
    const preview = dto.empty ? { rows: [] } : await this.getPreview({ ...dto, ownerOrganizationId: organizationId.toString() }, user);
    if (!dto.empty && preview.rows.length === 0) {
      throw new BadRequestException('저장할 사업계획 후보가 없습니다.');
    }

    const planName = this.normalizePlanName(dto.planName, normalized.baseYear);
    const memo = this.trimOptional(dto.memo, 1000);
    const inserted = await this.insertBusinessPlanDraft(
      db,
      normalized,
      preview.rows,
      planName,
      memo,
      currentUserId,
      'snapshot',
    );

    return this.getPlan(inserted.code, organizationId);
  }

  async createCarryForwardSnapshot(
    dto: BmsBusinessPlanCarryForwardRequest,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlan> {
    const db = this.requireDb();
    const { user, organizationId } = await this.bmsAccess!.resolveWriteOrganization(currentUserId, dto.ownerOrganizationId, 'canWriteBusinessPlan');
    const normalized = this.normalizeQuery({ ...dto, ownerOrganizationId: organizationId.toString() });
    const sourceBaseYear = this.normalizeCarryForwardSourceBaseYear(dto.sourceBaseYear, normalized.baseYear);
    const sourcePlan = await this.loadConfirmedPlan(sourceBaseYear, organizationId, user);
    if (!sourcePlan) {
      throw new BadRequestException(`${sourceBaseYear}년 확정 사업계획이 없어 전년 이월을 만들 수 없습니다.`);
    }

    const preview = await this.getPreview({ ...dto, ownerOrganizationId: organizationId.toString() }, user);
    const rows = this.buildCarryForwardRows(sourcePlan, preview.rows, normalized);
    if (rows.length === 0) {
      throw new BadRequestException('이월할 전년도 사업계획 상세가 없습니다.');
    }

    const planName = this.normalizePlanName(dto.planName, normalized.baseYear, '전년 이월');
    const memo = this.trimOptional(
      dto.memo ?? `${sourcePlan.code} 확정 차수에서 이월하고 현재 preview 신규 후보를 보강했습니다.`,
      1000,
    );
    const inserted = await this.insertBusinessPlanDraft(
      db,
      normalized,
      rows,
      planName,
      memo,
      currentUserId,
      'carry-forward',
    );

    return this.getPlan(inserted.code, organizationId);
  }

  async getCarryContracts(query: BmsBusinessPlanPreviewQuery & { method?: 'billing' | 'progress' }, currentUser: TokenPayload) {
    const organizationId = await this.bmsAccess!.resolveReadOrganization(currentUser, query.ownerOrganizationId);
    await this.bmsAccess!.assertOrganizationCapability(currentUser, 'canReadBusinessPlan', organizationId);
    const { baseYear } = this.normalizeQuery(query);
    const yearStart = `${baseYear}-01-01`;
    const contracts = await this.contractService.listContracts({}, currentUser, organizationId ?? undefined);
    return contracts.filter((contract) => contract.confirmed && contract.contractStartDate && contract.contractEndDate
      && contract.contractStartDate < yearStart && contract.contractEndDate >= yearStart).map((contract) => {
      const months = Math.ceil((Date.parse(contract.contractEndDate) - Date.parse(contract.contractStartDate)) / (86400000 * 30.4375));
      const monthly = Array.from({ length: 12 }, (_, index) => {
        const month = `${baseYear}-${String(index + 1).padStart(2, '0')}`;
        if (query.method === 'progress') {
          const active = `${month}-01` <= contract.contractEndDate && months > 0;
          return { revenue: active ? Math.round(contract.revenueTotal / months) : 0, cost: active ? Math.round(contract.externalCostTotal / months) : 0 };
        }
        const billing = contract.billingPlan.filter((line) => line.billingYm.replace('/', '-').slice(0, 7) === month);
        return { revenue: billing.reduce((sum, line) => sum + line.revenueAmount, 0), cost: billing.reduce((sum, line) => sum + line.externalCostAmount, 0) };
      });
      return {
        contractId: contract.id, startDate: contract.contractStartDate, endDate: contract.contractEndDate,
        row: {
          businessType: contract.businessType, industryLine: contract.industryLine, ownerName: contract.ownerName,
          region: contract.region, businessName: contract.contractName, customerName: contract.customerName, wbsCode: contract.wbsCode,
          monthlyRevenueAmounts: monthly.map((month) => month.revenue), monthlyExternalCostAmounts: monthly.map((month) => month.cost),
          nextYearRevenueAmount: 0, nextYearExternalCostAmount: 0, followingYearRevenueAmount: 0, followingYearExternalCostAmount: 0,
        } satisfies BmsBusinessPlanRowUpsertRequest,
      };
    });
  }

  async createPlanVersion(id: string, currentUserId?: bigint): Promise<BmsBusinessPlan> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId);
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    this.assertLatestPlanVersion(existing);
    const transactionId = randomUUID();
    const inserted = await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId);
      this.assertLatestPlanVersion(current);
      const source = await this.getPlan(current.code, current.ownerOrganizationId);
      if (source.lines.length === 0) throw new BadRequestException('복사할 사업계획 상세가 없습니다.');
      const nextVersion = await this.resolveNextVersion(writer, current.baseYear, current.ownerOrganizationId, true);
      const planCode = this.createBusinessPlanCode(current.baseYear, nextVersion);
      const createdRows = await writer.$queryRaw<BmsBusinessPlanInsertedRow[]>`
        insert into bms.bms_business_plan_m (
          owner_organization_id, business_plan_code, plan_name, base_year, version_no, status_code, confirmed,
          business_type_filter, industry_line_filter, region_filter, search_filter,
          pipeline_amount_total, contract_plan_amount_total, contract_actual_amount_total,
          plan_candidate_amount_total, actual_gap_amount_total, row_count,
          memo, created_by, updated_by, last_source, last_activity, transaction_id
        )
        values (
          ${current.ownerOrganizationId ?? null}, ${planCode}, ${`${current.baseYear} 사업계획 ${nextVersion}차`}, ${current.baseYear}, ${nextVersion}, 'draft', false,
          ${current.businessTypeFilter}, ${current.industryLineFilter}, ${current.regionFilter}, ${current.searchFilter},
          ${current.pipelineAmountTotal}, ${current.contractPlanAmountTotal}, ${current.contractActualAmountTotal},
          ${current.planCandidateAmountTotal}, ${current.actualGapAmountTotal}, ${source.rows.length},
          ${`${source.code}에서 복사한 ${nextVersion}차 사업계획`}, ${currentUserId ?? null}, ${currentUserId ?? null},
          'bms.business-plan', 'version-copy', ${transactionId}::uuid
        )
        returning business_plan_id as "id", business_plan_code as "code"
      `;
      const created = createdRows[0];
      if (!created) {
        throw new BadRequestException('사업계획 다음 차수 생성에 실패했습니다.');
      }
      let sortOrder = 0;
      for (const line of source.lines) {
        sortOrder += 10;
        const lineCode = this.createBusinessPlanLineCode(line.rowCode, line.targetYear);
        const monthlyRevenueJson = line.monthlyPlanInputMode === 'manual'
          ? JSON.stringify(line.monthlyPlanRevenueAmounts)
          : null;
        const monthlyExternalCostJson = line.monthlyPlanExternalCostInputMode === 'manual'
          ? JSON.stringify(line.monthlyPlanExternalCostAmounts)
          : null;
        await writer.$executeRaw`
          insert into bms.bms_business_plan_line_d (
            business_plan_id, line_code, row_code, target_year,
            business_type, industry_line, owner_name, region_code, business_name, customer_name, wbs_code,
            pipeline_amount, contract_plan_amount, contract_actual_amount,
            plan_candidate_amount, plan_external_cost_amount,
            plan_monthly_revenue_amounts, plan_monthly_external_cost_amounts,
            actual_gap_amount, sort_order, created_by, updated_by,
            last_source, last_activity, transaction_id
          )
          values (
            ${created.id}, ${lineCode}, ${line.rowCode}, ${line.targetYear},
            ${line.businessType}, ${line.industryLine}, ${line.ownerName}, ${line.region}, ${line.businessName}, ${line.customerName}, ${line.wbsCode ?? ''},
            ${BigInt(line.pipelineAmount)}, ${BigInt(line.contractPlanAmount)}, ${BigInt(line.contractActualAmount)},
            ${BigInt(line.planCandidateAmount)}, ${BigInt(line.planExternalCostAmount)},
            ${monthlyRevenueJson}::jsonb, ${monthlyExternalCostJson}::jsonb,
            ${BigInt(line.actualGapAmount)}, ${sortOrder}, ${currentUserId ?? null}, ${currentUserId ?? null},
            'bms.business-plan', 'version-copy', ${transactionId}::uuid
          )
        `;
      }
      return created;
    });
    return this.getPlan(inserted.code, existing.ownerOrganizationId);
  }

  async updateMonthlyPlanLine(
    id: string,
    lineId: string,
    dto: BmsBusinessPlanMonthlyPlanInputRequest,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlanMonthlyPlanInputResult> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId);
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    if (existing.confirmed) {
      throw new BadRequestException('확정된 사업계획 차수의 월별 계획은 직접 수정할 수 없습니다.');
    }
    this.assertLatestPlanVersion(existing);

    const line = await this.findPlanLineWriteRow(existing.id, lineId);
    if (!line) {
      throw new NotFoundException('BMS business plan line not found');
    }

    const monthlyRevenueAmounts = this.normalizeMonthlyRevenueAmounts(dto.monthlyRevenueAmounts);
    const planCandidateAmount = monthlyRevenueAmounts.reduce((sum, amount) => sum + amount, 0);
    const transactionId = randomUUID();
    const memo = this.trimOptional(dto.memo, 1000);

    await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId);
      this.assertPlanEditable(current);
      const currentLine = await this.findPlanLineWriteRow(current.id, lineId, writer);
      if (!currentLine) throw new NotFoundException('BMS business plan line not found');
      const monthlyExternalCostAmounts = dto.monthlyExternalCostAmounts === undefined
        ? this.resolveMonthlyPlanExternalCostAmounts(currentLine).amounts
        : this.normalizeMonthlyExternalCostAmounts(dto.monthlyExternalCostAmounts);
      const planExternalCostAmount = monthlyExternalCostAmounts.reduce((sum, amount) => sum + amount, 0);
      await writer.$executeRaw`
        update bms.bms_business_plan_line_d
           set plan_monthly_revenue_amounts = ${JSON.stringify(monthlyRevenueAmounts)}::jsonb,
               plan_monthly_external_cost_amounts = ${JSON.stringify(monthlyExternalCostAmounts)}::jsonb,
               plan_candidate_amount = ${BigInt(planCandidateAmount)},
               plan_external_cost_amount = ${BigInt(planExternalCostAmount)},
               actual_gap_amount = contract_actual_amount - ${BigInt(planCandidateAmount)},
               memo = coalesce(${memo}, memo),
               updated_by = ${currentUserId ?? null},
               updated_at = now(),
               last_source = 'bms.business-plan',
               last_activity = 'monthly-plan-input',
               transaction_id = ${transactionId}::uuid
         where business_plan_id = ${existing.id}
           and business_plan_line_id = ${line.id}
           and is_active = true
      `;
      await writer.$executeRaw`
        update bms.bms_business_plan_m target
           set plan_candidate_amount_total = totals.plan_candidate_amount_total,
               actual_gap_amount_total = totals.actual_gap_amount_total,
               row_count = totals.row_count,
               memo = coalesce(${memo}, target.memo),
               updated_by = ${currentUserId ?? null},
               updated_at = now(),
               last_source = 'bms.business-plan',
               last_activity = 'monthly-plan-input',
               transaction_id = ${transactionId}::uuid
          from (
            select coalesce(sum(plan_candidate_amount), 0)::bigint as plan_candidate_amount_total,
                   coalesce(sum(actual_gap_amount), 0)::bigint as actual_gap_amount_total,
                   count(distinct row_code)::int as row_count
              from bms.bms_business_plan_line_d
             where business_plan_id = ${existing.id}
               and is_active = true
          ) totals
         where target.business_plan_id = ${existing.id}
           and target.is_active = true
      `;
    });

    const plan = await this.getPlan(existing.code, existing.ownerOrganizationId);
    const updatedLine = plan.lines.find((candidate) => candidate.id === line.id.toString());
    if (!updatedLine) {
      throw new NotFoundException('BMS business plan line not found');
    }

    return {
      plan,
      line: updatedLine,
      boundaryNotice: BMS_BUSINESS_PLAN_MONTHLY_INPUT_BOUNDARY_NOTICE,
    };
  }

  async createPlanRow(
    id: string,
    dto: BmsBusinessPlanRowUpsertRequest,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlanRowMutationResult> {
    const rowCode = `ROW-${randomUUID().toUpperCase()}`.slice(0, 80);
    return this.savePlanRow(id, rowCode, dto, currentUserId, false);
  }

  async updatePlanRow(
    id: string,
    rowCode: string,
    dto: BmsBusinessPlanRowUpsertRequest,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlanRowMutationResult> {
    return this.savePlanRow(id, rowCode, dto, currentUserId, true);
  }

  async updatePlanRowWbs(
    id: string,
    rowCode: string,
    wbsCode: string | undefined,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlanRowMutationResult> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId);
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    await this.assertPlanRowExists(existing.id, rowCode);
    const normalizedWbsCode = this.trimOptional(wbsCode, 120) ?? '';
    const transactionId = randomUUID();
    await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId);
      await this.assertPlanRowExists(current.id, rowCode, writer);
      await writer.$executeRaw`
      update bms.bms_business_plan_line_d
         set wbs_code = ${normalizedWbsCode},
             updated_by = ${currentUserId ?? null},
             updated_at = now(),
             last_source = 'bms.business-plan',
             last_activity = 'wbs-update',
             transaction_id = ${transactionId}::uuid
       where business_plan_id = ${existing.id}
         and row_code = ${rowCode}
         and is_active = true
      `;
    });
    return { plan: await this.getPlan(existing.code, existing.ownerOrganizationId), rowCode };
  }

  async deletePlanRow(
    id: string,
    rowCode: string,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlanRowMutationResult> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId);
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    if (existing.confirmed) {
      throw new BadRequestException('확정된 사업계획 차수의 행은 삭제할 수 없습니다.');
    }
    this.assertLatestPlanVersion(existing);
    await this.assertPlanRowExists(existing.id, rowCode);
    const transactionId = randomUUID();
    await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId);
      this.assertPlanEditable(current);
      await this.assertPlanRowExists(current.id, rowCode, writer);
      await writer.$executeRaw`
        delete from bms.bms_business_plan_line_d
         where business_plan_id = ${existing.id}
           and row_code = ${rowCode}
           and is_active = true
      `;
      await this.recalculatePlanTotals(writer, existing.id, currentUserId, transactionId, 'row-delete');
    });
    return { plan: await this.getPlan(existing.code, existing.ownerOrganizationId), rowCode };
  }

  async deletePlan(id: string, currentUserId?: bigint): Promise<BmsBusinessPlanDeleteResult> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId, 'canDeleteBusinessPlan');
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    if (existing.confirmed) {
      throw new BadRequestException('확정된 사업계획 차수는 삭제할 수 없습니다. 먼저 확정을 해제해야 합니다.');
    }
    this.assertLatestPlanVersion(existing);
    await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId, 'canDeleteBusinessPlan');
      this.assertPlanEditable(current);
      await writer.$executeRaw`
        update bms.bms_business_plan_m
           set updated_by = ${currentUserId ?? null},
               updated_at = now(),
               last_source = 'bms.business-plan',
               last_activity = 'version-delete'
         where business_plan_id = ${existing.id}
      `;
      await writer.$executeRaw`
        delete from bms.bms_business_plan_m
         where business_plan_id = ${existing.id}
      `;
    });
    const previous = (await this.listPlans({ baseYear: existing.baseYear, ownerOrganizationId: existing.ownerOrganizationId?.toString() })).items[0];
    return {
      deletedPlanId: existing.id.toString(),
      deletedPlanCode: existing.code,
      baseYear: existing.baseYear,
      ...(previous ? { previousPlanId: previous.id, previousPlanCode: previous.code } : {}),
    };
  }

  private async savePlanRow(
    id: string,
    rowCode: string,
    dto: BmsBusinessPlanRowUpsertRequest,
    currentUserId: bigint | undefined,
    requireExisting: boolean,
  ): Promise<BmsBusinessPlanRowMutationResult> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId);
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    if (existing.confirmed) {
      throw new BadRequestException('확정된 사업계획 차수의 행은 수정할 수 없습니다.');
    }
    this.assertLatestPlanVersion(existing);
    if (requireExisting) {
      await this.assertPlanRowExists(existing.id, rowCode);
    }
    const input = this.normalizePlanRowInput(dto);
    const transactionId = randomUUID();
    await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId);
      this.assertPlanEditable(current);
      if (requireExisting) await this.assertPlanRowExists(current.id, rowCode, writer);
      await this.writePlanRow(writer, current, rowCode, input, currentUserId, transactionId);
      await this.recalculatePlanTotals(writer, existing.id, currentUserId, transactionId, 'row-upsert');
    });
    return { plan: await this.getPlan(existing.code, existing.ownerOrganizationId), rowCode };
  }

  async planImportTemplate(id: string, currentUserId: bigint): Promise<Buffer> {
    const plan = await this.requireImportPlan(id, currentUserId);
    return createPlanImportTemplate(this.importTarget(plan));
  }

  async validatePlanImport(id: string, file: PlanImportFile, currentUserId: bigint) {
    const plan = await this.requireImportPlan(id, currentUserId);
    const target = this.importTarget(plan);
    const rows = parsePlanImport(file, target);
    rows.forEach(row => this.normalizePlanRowInput(row));
    return summarizePlanImport(rows, target);
  }

  async importPlanRows(id: string, file: PlanImportFile, currentUserId: bigint): Promise<BmsBusinessPlan> {
    const plan = await this.requireImportPlan(id, currentUserId);
    const target = this.importTarget(plan);
    return this.persistPlanRows(id, parsePlanImport(file, target), currentUserId, target);
  }

  private importTarget(plan: BmsBusinessPlanLedgerRow): PlanImportTarget {
    return { planId: plan.id.toString(), organizationId: plan.ownerOrganizationId!.toString(), baseYear: plan.baseYear };
  }

  private async assertImportDivision(plan: BmsBusinessPlanLedgerRow, currentUserId?: bigint): Promise<void> {
    if (!this.bmsAccess) throw new ForbiddenException('사업부 확인이 필요합니다.');
    const actor = await this.bmsAccess.actorForUser(currentUserId);
    const divisions = await this.bmsAccess.myDivision(actor);
    if (divisions.length !== 1 || divisions[0].id !== plan.ownerOrganizationId?.toString()) {
      throw new ForbiddenException('로그인 계정의 사업부 사업계획에만 임포트할 수 있습니다.');
    }
    await this.bmsAccess.assertOrganizationCapability(actor, 'canWriteBusinessPlan', plan.ownerOrganizationId);
  }

  private async assertImportEmpty(plan: BmsBusinessPlanLedgerRow, writer: RawBusinessPlanWriter): Promise<void> {
    const rows = await writer.$queryRaw<{ count: bigint }[]>`
      select count(*)::bigint as count from bms.bms_business_plan_line_d where business_plan_id = ${plan.id} and is_active = true
    `;
    if (!rows.length || BigInt(rows[0].count) !== 0n) throw new BadRequestException('빈 사업계획에만 임포트할 수 있습니다. 현재 계획을 다시 조회해 주세요.');
  }

  private async requireImportPlan(id: string, currentUserId: bigint): Promise<BmsBusinessPlanLedgerRow> {
    const plan = await this.findPlanWriteRow(id, currentUserId);
    if (!plan) throw new NotFoundException('BMS business plan not found');
    this.assertPlanEditable(plan);
    await this.assertImportDivision(plan, currentUserId);
    await this.assertImportEmpty(plan, this.requireDb().client as unknown as RawBusinessPlanWriter);
    return plan;
  }

  async savePlanRows(id: string, rows: (BmsBusinessPlanRowUpsertRequest & { rowCode?: string })[], currentUserId?: bigint): Promise<BmsBusinessPlan> {
    return this.persistPlanRows(id, rows, currentUserId);
  }

  private async persistPlanRows(id: string, rows: (BmsBusinessPlanRowUpsertRequest & { rowCode?: string })[], currentUserId?: bigint, importTarget?: PlanImportTarget): Promise<BmsBusinessPlan> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId);
    if (!existing) throw new NotFoundException('BMS business plan not found');
    this.assertLatestPlanVersion(existing);
    if (existing.confirmed) throw new BadRequestException('확정된 사업계획 차수의 행은 수정할 수 없습니다.');
    const codes = rows.flatMap((row) => row.rowCode ? [row.rowCode] : []);
    if (new Set(codes).size !== codes.length) throw new BadRequestException('중복된 사업계획 행 코드입니다.');
    const inputs = rows.map((row) => ({ rowCode: row.rowCode ?? `ROW-${randomUUID().toUpperCase()}`, input: this.normalizePlanRowInput(row) }));
    for (const code of codes) await this.assertPlanRowExists(existing.id, code);
    const transactionId = randomUUID();
    const imported = await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId);
      this.assertPlanEditable(current);
      if (importTarget) {
        if (JSON.stringify(this.importTarget(current)) !== JSON.stringify(importTarget)) throw new BadRequestException('임포트 대상이 변경되었습니다.');
        await this.assertImportDivision(current, currentUserId);
        await this.assertImportEmpty(current, writer);
      }
      for (const code of codes) await this.assertPlanRowExists(current.id, code, writer);
      for (const row of inputs) await this.writePlanRow(writer, current, row.rowCode, row.input, currentUserId, transactionId);
      await this.recalculatePlanTotals(writer, existing.id, currentUserId, transactionId, 'row-upsert');
      if (importTarget) {
        await this.assertImportDivision(current, currentUserId);
        return this.getPlan(current.id.toString(), current.ownerOrganizationId, writer);
      }
      return undefined;
    }, importTarget ? { timeout: 60000 } : undefined);
    return imported ?? this.getPlan(existing.code, existing.ownerOrganizationId);
  }

  private async writePlanRow(writer: RawBusinessPlanWriter, existing: BmsBusinessPlanLedgerRow, rowCode: string, input: NormalizedBusinessPlanRowInput, currentUserId: bigint | undefined, transactionId: string): Promise<void> {
    const annualInputs = [
      {
        targetYear: existing.baseYear,
        revenueAmount: sumPlanWon(input.monthlyRevenueAmounts, '월별 매출'),
        externalCostAmount: sumPlanWon(input.monthlyExternalCostAmounts, '월별 외부원가'),
        monthlyRevenueAmounts: input.monthlyRevenueAmounts,
        monthlyExternalCostAmounts: input.monthlyExternalCostAmounts,
      },
      {
        targetYear: existing.baseYear + 1,
        revenueAmount: input.nextYearRevenueAmount,
        externalCostAmount: input.nextYearExternalCostAmount,
        monthlyRevenueAmounts: null,
        monthlyExternalCostAmounts: null,
      },
      {
        targetYear: existing.baseYear + 2,
        revenueAmount: input.followingYearRevenueAmount,
        externalCostAmount: input.followingYearExternalCostAmount,
        monthlyRevenueAmounts: null,
        monthlyExternalCostAmounts: null,
      },
    ];

    for (const yearInput of annualInputs) {
      const monthlyRevenueJson = yearInput.monthlyRevenueAmounts
        ? JSON.stringify(yearInput.monthlyRevenueAmounts)
        : null;
      const monthlyExternalCostJson = yearInput.monthlyExternalCostAmounts
        ? JSON.stringify(yearInput.monthlyExternalCostAmounts)
        : null;
      const updated = await writer.$executeRaw`
        update bms.bms_business_plan_line_d
           set business_type = ${input.businessType},
               industry_line = ${input.industryLine},
               owner_name = ${input.ownerName},
               region_code = ${input.region},
               business_name = ${input.businessName},
               customer_name = ${input.customerName},
               wbs_code = ${input.wbsCode},
               plan_candidate_amount = ${BigInt(yearInput.revenueAmount)},
               plan_external_cost_amount = ${BigInt(yearInput.externalCostAmount)},
               plan_monthly_revenue_amounts = ${monthlyRevenueJson}::jsonb,
               plan_monthly_external_cost_amounts = ${monthlyExternalCostJson}::jsonb,
               actual_gap_amount = contract_actual_amount - ${BigInt(yearInput.revenueAmount)},
               memo = coalesce(${input.memo ?? null}, memo),
               updated_by = ${currentUserId ?? null},
               updated_at = now(),
               last_source = 'bms.business-plan',
               last_activity = 'row-upsert',
               transaction_id = ${transactionId}::uuid
         where business_plan_id = ${existing.id}
           and row_code = ${rowCode}
           and target_year = ${yearInput.targetYear}
           and is_active = true
      `;
      if (updated === 0) {
        const lineCode = this.createBusinessPlanLineCode(rowCode, yearInput.targetYear);
        await writer.$executeRaw`
          insert into bms.bms_business_plan_line_d (
            business_plan_id, line_code, row_code, target_year,
            business_type, industry_line, owner_name, region_code, business_name, customer_name, wbs_code,
            pipeline_amount, contract_plan_amount, contract_actual_amount,
            plan_candidate_amount, plan_external_cost_amount,
            plan_monthly_revenue_amounts, plan_monthly_external_cost_amounts,
            actual_gap_amount, sort_order, memo, created_by, updated_by,
            last_source, last_activity, transaction_id
          )
          values (
            ${existing.id}, ${lineCode}, ${rowCode}, ${yearInput.targetYear},
            ${input.businessType}, ${input.industryLine}, ${input.ownerName}, ${input.region}, ${input.businessName}, ${input.customerName}, ${input.wbsCode},
            0, 0, 0,
            ${BigInt(yearInput.revenueAmount)}, ${BigInt(yearInput.externalCostAmount)},
            ${monthlyRevenueJson}::jsonb, ${monthlyExternalCostJson}::jsonb,
            ${BigInt(-yearInput.revenueAmount)},
            (select coalesce(max(sort_order), 0) + 10 from bms.bms_business_plan_line_d where business_plan_id = ${existing.id}),
            ${input.memo ?? null}, ${currentUserId ?? null}, ${currentUserId ?? null},
            'bms.business-plan', 'row-upsert', ${transactionId}::uuid
          )
        `;
      }
    }
  }

  async savePerformanceActualInput(
    dto: BmsBusinessPlanPerformanceActualInputRequest,
    currentUserId?: bigint,
  ): Promise<BmsBusinessPlanPerformanceActualInputResult> {
    const db = this.requireDb();
    const { organizationId } = await this.bmsAccess!.resolveWriteOrganization(currentUserId, dto.ownerOrganizationId, 'canWriteBusinessPlan');
    const normalized = this.normalizePerformanceActualInput(dto);
    const revenueAmountTotal = normalized.monthlyRevenueAmounts.reduce((sum, amount) => sum + amount, 0);
    const costAmountTotal = normalized.monthlyCostAmounts.reduce((sum, amount) => sum + amount, 0);
    const transactionId = randomUUID();
    const rows = await db.$queryRaw<BmsBusinessPlanPerformanceActualLedgerRow[]>`
      insert into bms.bms_business_plan_performance_actual_d (
        owner_organization_id, target_year, business_type, industry_line, owner_name, region_code, wbs_code,
        monthly_revenue_amounts, monthly_cost_amounts, revenue_amount_total, cost_amount_total,
        memo, created_by, updated_by, last_source, last_activity, transaction_id
      )
      values (
        ${organizationId}, ${normalized.year}, ${normalized.businessType}, ${normalized.industryLine}, ${normalized.ownerName},
        ${normalized.region}, ${normalized.wbsCode},
        ${JSON.stringify(normalized.monthlyRevenueAmounts)}::jsonb,
        ${JSON.stringify(normalized.monthlyCostAmounts)}::jsonb,
        ${BigInt(revenueAmountTotal)}, ${BigInt(costAmountTotal)},
        ${normalized.memo ?? null}, ${currentUserId ?? null}, ${currentUserId ?? null},
        'bms.business-plan-performance', 'performance-actual-input', ${transactionId}::uuid
      )
      on conflict (owner_organization_id, target_year, business_type, industry_line, owner_name, region_code, wbs_code)
      do update set
        monthly_revenue_amounts = excluded.monthly_revenue_amounts,
        monthly_cost_amounts = excluded.monthly_cost_amounts,
        revenue_amount_total = excluded.revenue_amount_total,
        cost_amount_total = excluded.cost_amount_total,
        memo = excluded.memo,
        is_active = true,
        updated_by = excluded.updated_by,
        updated_at = now(),
        last_source = excluded.last_source,
        last_activity = excluded.last_activity,
        transaction_id = excluded.transaction_id
      returning
        business_plan_performance_actual_id as "id",
        owner_organization_id as "ownerOrganizationId",
        target_year as "targetYear",
        business_type as "businessType",
        industry_line as "industryLine",
        owner_name as "ownerName",
        region_code as "regionCode",
        wbs_code as "wbsCode",
        monthly_revenue_amounts as "monthlyRevenueAmounts",
        monthly_cost_amounts as "monthlyCostAmounts",
        revenue_amount_total as "revenueAmountTotal",
        cost_amount_total as "costAmountTotal",
        memo,
        updated_at as "updatedAt"
    `;
    const row = rows[0];
    if (!row) {
      throw new BadRequestException('사업계획대비실적 직접 입력 저장에 실패했습니다.');
    }
    return {
      input: this.toPerformanceActualInput(row),
      boundaryNotice: BMS_BUSINESS_PLAN_PERFORMANCE_ACTUAL_INPUT_BOUNDARY_NOTICE,
    };
  }

  async confirmPlan(id: string, currentUserId?: bigint): Promise<BmsBusinessPlan> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId, 'canConfirmBusinessPlan');
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId, 'canConfirmBusinessPlan');
      if (current.confirmed) return;
      this.assertLatestPlanVersion(current);
      await this.assertPlanHasLines(current.id, writer);
      await writer.$executeRaw`
      update bms.bms_business_plan_m
         set confirmed = true,
             status_code = 'confirmed',
             confirmed_at = now(),
             updated_by = ${currentUserId ?? null},
             updated_at = now(),
             last_source = 'bms.business-plan',
             last_activity = 'confirm'
       where business_plan_id = ${existing.id}
         and is_active = true and confirmed = false
      `;
    });

    return this.getPlan(existing.code, existing.ownerOrganizationId);
  }

  async reopenPlan(id: string, currentUserId?: bigint): Promise<BmsBusinessPlan> {
    const db = this.requireDb();
    const existing = await this.findPlanWriteRow(id, currentUserId, 'canConfirmBusinessPlan');
    if (!existing) {
      throw new NotFoundException('BMS business plan not found');
    }
    if (!existing.confirmed) {
      throw new BadRequestException('미확정 사업계획은 확정 해제할 수 없습니다.');
    }
    this.assertLatestPlanVersion(existing);

    await db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const current = await this.lockPlanWriteRow(writer, existing, currentUserId, 'canConfirmBusinessPlan');
      this.assertLatestPlanVersion(current);
      if (!current.confirmed) throw new BadRequestException('미확정 사업계획은 확정 해제할 수 없습니다.');
      await writer.$executeRaw`
      update bms.bms_business_plan_m
         set confirmed = false,
             status_code = 'draft',
             confirmed_at = null,
             updated_by = ${currentUserId ?? null},
             updated_at = now(),
             last_source = 'bms.business-plan',
             last_activity = 'reopen'
       where business_plan_id = ${existing.id}
         and is_active = true and confirmed = true
      `;
    });

    return this.getPlan(existing.code, existing.ownerOrganizationId);
  }

  async getPlan(id: string, organizationId?: bigint | null, reader?: RawBusinessPlanWriter): Promise<BmsBusinessPlan> {
    const response = await this.listPlans({ ownerOrganizationId: organizationId?.toString() }, undefined, reader);
    const plan = response.items.find((candidate) => candidate.id === id || candidate.code === id);
    if (!plan) {
      throw new NotFoundException('BMS business plan not found');
    }
    return plan;
  }

  async getPreview(query: BmsBusinessPlanPreviewQuery = {}, currentUser?: TokenPayload): Promise<BmsBusinessPlanPreviewResponse> {
    const organizationId = currentUser ? await this.bmsAccess!.resolveReadOrganization(currentUser, query.ownerOrganizationId) : query.ownerOrganizationId ? BigInt(query.ownerOrganizationId) : null;
    if (currentUser) await this.bmsAccess!.assertOrganizationCapability(currentUser, 'canReadBusinessPlan', organizationId);
    const normalized = this.normalizeQuery({ ...query, ownerOrganizationId: organizationId?.toString() });
    const [opportunityResponse, performanceResponses] = await Promise.all([
      this.opportunityService.listResponse({ sort: 'updated-desc' }, currentUser, organizationId ?? undefined),
      Promise.all(normalized.years.map((year) => this.contractService.getMonthlyPerformance({
        year,
        businessType: normalized.businessType || undefined,
        industryLine: normalized.industryLine || undefined,
        region: normalized.region,
        search: normalized.search || undefined,
      }, currentUser, organizationId ?? undefined))),
    ]);
    const opportunities = this.filterOpportunities(opportunityResponse.items, normalized);
    const performanceRows = performanceResponses.flatMap((response, index) => (
      response.items.map((row): BusinessPlanPerformanceSlice => ({
        year: normalized.years[index] ?? normalized.baseYear,
        row,
      }))
    ));
    const businessTypeOptions = this.toSortedUniqueOptions([
      ...opportunityResponse.items.map((item) => item.businessType),
      ...performanceRows.map((item) => item.row.businessType),
    ]);
    const industryLineOptions = this.toSortedUniqueOptions([
      ...opportunityResponse.items.map((item) => item.industryLine),
      ...performanceRows.map((item) => item.row.industryLine),
    ]);
    const groups = new Map<string, BusinessPlanGroup>();

    opportunities.forEach((opportunity) => {
      const year = this.toYear(opportunity.expectedStartDate);
      if (!year || !normalized.years.includes(year)) {
        return;
      }
      const group = this.getOrCreateGroup(groups, {
        businessType: opportunity.businessType,
        industryLine: opportunity.industryLine,
        ownerName: opportunity.ownerName,
        region: opportunity.region,
      }, normalized.years);
      const yearItem = group.years.get(year);
      if (!yearItem) {
        return;
      }
      yearItem.pipelineAmount += opportunity.revenueTotal;
      yearItem.planCandidateAmount += opportunity.revenueTotal;
      yearItem.actualGapAmount = yearItem.contractActualAmount - yearItem.planCandidateAmount;
    });

    performanceRows.forEach(({ year, row: performanceRow }) => {
      if (!normalized.years.includes(year)) {
        return;
      }
      const group = this.getOrCreateGroup(groups, {
        businessType: performanceRow.businessType,
        industryLine: performanceRow.industryLine,
        ownerName: performanceRow.ownerName,
        region: performanceRow.region,
      }, normalized.years);
      const yearItem = group.years.get(year);
      if (!yearItem) {
        return;
      }
      yearItem.contractPlanAmount += performanceRow.total.planRevenueAmount;
      yearItem.contractActualAmount += performanceRow.total.actualRevenueAmount;
      yearItem.planCandidateAmount += performanceRow.total.planRevenueAmount;
      yearItem.actualGapAmount = yearItem.contractActualAmount - yearItem.planCandidateAmount;
    });

    const rows = [...groups.values()]
      .map((group) => this.toResponseRow(group, normalized.years))
      .filter((row) => row.planCandidateAmount > 0 || row.contractActualAmount > 0)
      .sort((left, right) => right.planCandidateAmount - left.planCandidateAmount);
    const years = normalized.years.map((year) => this.sumYear(rows, year));

    return {
      summary: this.buildSummary(rows, years, normalized, businessTypeOptions, industryLineOptions),
      years,
      rows,
    };
  }

  async getPerformancePreview(query: BmsBusinessPlanPerformanceQuery = {}, currentUser?: TokenPayload): Promise<BmsBusinessPlanPerformanceResponse> {
    const organizationId = currentUser ? await this.bmsAccess!.resolveReadOrganization(currentUser, query.ownerOrganizationId) : query.ownerOrganizationId ? BigInt(query.ownerOrganizationId) : null;
    if (currentUser) await this.bmsAccess!.assertOrganizationCapability(currentUser, 'canReadBusinessPlan', organizationId);
    const normalized = this.normalizePerformanceQuery({ ...query, ownerOrganizationId: organizationId?.toString() });
    const sourceCompatible = normalized.mode === 'source-compatible';
    const [opportunityResponse, performanceResponse, confirmedPlan] = await Promise.all([
      sourceCompatible ? Promise.resolve({ items: [] as BmsOpportunity[] }) : this.opportunityService.listResponse({ sort: 'updated-desc' }, currentUser, organizationId ?? undefined),
      this.contractService.getMonthlyPerformance({
        year: normalized.year,
        businessType: normalized.businessType || undefined,
        industryLine: normalized.industryLine || undefined,
        region: normalized.region,
        search: normalized.search || undefined,
      }, currentUser, organizationId ?? undefined),
      this.loadConfirmedPlan(normalized.year, organizationId, currentUser),
    ]);
    const groups = new Map<string, BusinessPlanPerformanceGroup>();
    const opportunities = this.filterPerformanceOpportunities(opportunityResponse.items, normalized);
    const confirmedPlanLines = confirmedPlan
      ? this.filterConfirmedPlanPerformanceLines(confirmedPlan.lines, normalized)
      : [];
    const contractRows = performanceResponse.items.filter((row) => !sourceCompatible || row.hasBillingPlanInYear !== false);
    const [confirmedCostRows, directActualRows]: [
      BmsBusinessPlanConfirmedCostLedgerRow[],
      BmsBusinessPlanPerformanceActualLedgerRow[],
    ] = sourceCompatible
      ? [[], []]
      : await Promise.all([
        this.loadConfirmedCostPerformanceRows(normalized),
        this.loadPerformanceActualRows(normalized),
      ]);
    const confirmedCostStats = this.countConfirmedCostRows(confirmedCostRows);
    const directActualStats = this.countDirectActualRows(directActualRows);
    const confirmedAmsExternalWbsCodes = this.toConfirmedAmsExternalWbsCodes(confirmedCostRows);
    const costAdjustmentStats = this.createCostAdjustmentStats();
    const businessTypeOptions = this.toSortedUniqueOptions([
      ...opportunityResponse.items.map((item) => item.businessType),
      ...performanceResponse.summary.businessTypeOptions,
      ...confirmedPlanLines.map((line) => line.businessType),
      ...confirmedCostRows.map((row) => row.businessType),
      ...directActualRows.map((row) => row.businessType),
    ]);
    const industryLineOptions = this.toSortedUniqueOptions([
      ...opportunityResponse.items.map((item) => item.industryLine),
      ...performanceResponse.summary.industryLineOptions,
      ...confirmedPlanLines.map((line) => line.industryLine),
      ...confirmedCostRows.map((row) => row.industryLine),
      ...directActualRows.map((row) => row.industryLine),
    ]);

    if (confirmedPlan) {
      confirmedPlanLines.forEach((line) => this.addConfirmedPlanPerformanceGroup(groups, confirmedPlan, line));
      contractRows.forEach((row) => this.addContractPerformanceGroup(groups, row, {
        includePlan: false,
        actualBasis: normalized.mode,
        confirmedAmsExternalWbsCodes,
        costAdjustmentStats,
      }));
    } else {
      contractRows.forEach((row) => this.addContractPerformanceGroup(groups, row, {
        includePlan: !sourceCompatible,
        actualBasis: normalized.mode,
        confirmedAmsExternalWbsCodes,
        costAdjustmentStats,
      }));
      if (!sourceCompatible) {
        opportunities.forEach((opportunity) => this.addPipelinePerformanceGroup(groups, opportunity, normalized.year));
      }
    }
    if (!sourceCompatible) {
      confirmedCostRows.forEach((row) => this.addConfirmedCostPerformanceGroup(groups, row));
      directActualRows.forEach((row) => this.addManualActualPerformanceGroup(groups, row));
    }

    const rows = [...groups.values()]
      .map((group) => this.toPerformanceRow(group))
      .filter((row) => sourceCompatible || row.months.some((month) => this.hasPerformanceAmount(month)))
      .sort((left, right) => sourceCompatible ? 0 : right.total.planRevenueAmount - left.total.planRevenueAmount);
    const months = this.sumPerformanceMonths(rows);

    return {
      summary: this.buildPerformanceSummary(
        rows,
        months,
        normalized,
        businessTypeOptions,
        industryLineOptions,
        confirmedPlan,
        confirmedCostStats,
        directActualStats,
        costAdjustmentStats,
      ),
      months,
      rows,
    };
  }

  private filterOpportunities(
    opportunities: BmsOpportunity[],
    query: NormalizedBusinessPlanPreviewQuery,
  ): BmsOpportunity[] {
    const search = query.search.toLowerCase();
    return opportunities.filter((opportunity) => {
      if (opportunity.status === 'lost' || opportunity.status === 'hold') {
        return false;
      }
      if (query.businessType && opportunity.businessType !== query.businessType) {
        return false;
      }
      if (query.industryLine && opportunity.industryLine !== query.industryLine) {
        return false;
      }
      if (query.region !== 'all' && opportunity.region !== query.region) {
        return false;
      }
      if (!search) {
        return true;
      }
      return [
        opportunity.customerName,
        opportunity.opportunityName,
        opportunity.ownerName,
        opportunity.businessType,
        opportunity.industryLine,
        opportunity.contractCode ?? '',
      ].some((value) => value.toLowerCase().includes(search));
    });
  }

  private filterPerformanceOpportunities(
    opportunities: BmsOpportunity[],
    query: NormalizedBusinessPlanPerformanceQuery,
  ): BmsOpportunity[] {
    const search = query.search.toLowerCase();
    return opportunities.filter((opportunity) => {
      if (opportunity.status === 'lost' || opportunity.status === 'hold') {
        return false;
      }
      if (query.businessType && opportunity.businessType !== query.businessType) {
        return false;
      }
      if (query.industryLine && opportunity.industryLine !== query.industryLine) {
        return false;
      }
      if (query.region !== 'all' && opportunity.region !== query.region) {
        return false;
      }
      if (this.toYear(opportunity.expectedStartDate) !== query.year) {
        return false;
      }
      if (!search) {
        return true;
      }
      return [
        opportunity.customerName,
        opportunity.opportunityName,
        opportunity.ownerName,
        opportunity.businessType,
        opportunity.industryLine,
        opportunity.contractCode ?? '',
      ].some((value) => value.toLowerCase().includes(search));
    });
  }

  private filterConfirmedPlanPerformanceLines(
    lines: BmsBusinessPlanLine[],
    query: NormalizedBusinessPlanPerformanceQuery,
  ): BmsBusinessPlanLine[] {
    const search = query.search.toLowerCase();
    return lines.filter((line) => {
      if (line.targetYear !== query.year) {
        return false;
      }
      if (query.businessType && line.businessType !== query.businessType) {
        return false;
      }
      if (query.industryLine && line.industryLine !== query.industryLine) {
        return false;
      }
      if (query.region !== 'all' && line.region !== query.region) {
        return false;
      }
      if (!search) {
        return true;
      }
      return [
        line.lineCode,
        line.businessType,
        line.industryLine,
        line.ownerName,
        line.businessName,
        line.wbsCode ?? '',
      ].some((value) => value.toLowerCase().includes(search));
    });
  }

  private getOrCreateGroup(
    groups: Map<string, BusinessPlanGroup>,
    seed: {
      businessType: string;
      industryLine: string;
      ownerName: string;
      region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
    },
    years: number[],
  ): BusinessPlanGroup {
    const key = this.createBusinessPlanGroupKey(seed);
    const existing = groups.get(key);
    if (existing) {
      return existing;
    }
    const group: BusinessPlanGroup = {
      key,
      businessType: seed.businessType.trim() || '미분류 사업',
      industryLine: seed.industryLine.trim() || '미분류 계열',
      ownerName: seed.ownerName.trim() || '담당 미지정',
      region: seed.region,
      years: new Map(years.map((year) => [year, this.createEmptyYear(year)])),
    };
    groups.set(key, group);
    return group;
  }

  private toResponseRow(group: BusinessPlanGroup, years: number[]): BmsBusinessPlanPreviewRow {
    const yearItems = years.map((year) => group.years.get(year) ?? this.createEmptyYear(year));
    const totals = yearItems.reduce((sum, item) => ({
      pipelineAmount: sum.pipelineAmount + item.pipelineAmount,
      contractPlanAmount: sum.contractPlanAmount + item.contractPlanAmount,
      contractActualAmount: sum.contractActualAmount + item.contractActualAmount,
      planCandidateAmount: sum.planCandidateAmount + item.planCandidateAmount,
      actualGapAmount: sum.actualGapAmount + item.actualGapAmount,
    }), {
      pipelineAmount: 0,
      contractPlanAmount: 0,
      contractActualAmount: 0,
      planCandidateAmount: 0,
      actualGapAmount: 0,
    });

    return {
      key: group.key,
      businessType: group.businessType,
      industryLine: group.industryLine,
      ownerName: group.ownerName,
      region: group.region,
      ...totals,
      years: yearItems,
    };
  }

  private sumYear(rows: BmsBusinessPlanPreviewRow[], year: number): BmsBusinessPlanPreviewYear {
    const totals = rows
      .map((row) => row.years.find((item) => item.year === year) ?? this.createEmptyYear(year))
      .reduce((sum, item) => ({
        pipelineAmount: sum.pipelineAmount + item.pipelineAmount,
        contractPlanAmount: sum.contractPlanAmount + item.contractPlanAmount,
        contractActualAmount: sum.contractActualAmount + item.contractActualAmount,
        planCandidateAmount: sum.planCandidateAmount + item.planCandidateAmount,
        actualGapAmount: sum.actualGapAmount + item.actualGapAmount,
      }), {
        pipelineAmount: 0,
        contractPlanAmount: 0,
        contractActualAmount: 0,
        planCandidateAmount: 0,
        actualGapAmount: 0,
      });
    return { year, ...totals };
  }

  private addContractPerformanceGroup(
    groups: Map<string, BusinessPlanPerformanceGroup>,
    row: BmsContractPerformanceRow,
    options: {
      includePlan: boolean;
      actualBasis: BmsBusinessPlanPerformanceMode;
      confirmedAmsExternalWbsCodes: Set<string>;
      costAdjustmentStats: BusinessPlanPerformanceCostAdjustmentStats;
    },
  ): void {
    const wbsKey = this.toWbsKey(row.wbsCode);
    const excludeExternalCost = wbsKey ? options.confirmedAmsExternalWbsCodes.has(wbsKey) : false;
    const group = this.getOrCreatePerformanceGroup(groups, {
      key: wbsKey ? `wbs:${wbsKey}` : `contract:${row.contractId}`,
      label: row.contractName,
      businessType: row.businessType,
      industryLine: row.industryLine,
      ownerName: row.ownerName,
      region: row.region,
      source: 'contract',
      wbsCode: row.wbsCode,
    });
    row.months.forEach((month) => {
      const target = group.months.get(month.month);
      if (!target) {
        return;
      }
      if (options.includePlan) {
        target.planRevenueAmount += month.planRevenueAmount;
        if (excludeExternalCost) {
          options.costAdjustmentStats.amsExternalCostAdjustedPlanAmountTotal += month.planExternalCostAmount;
        } else {
          target.planCostAmount += month.planExternalCostAmount;
        }
      }
      const actualRevenueAmount = options.actualBasis === 'source-compatible'
        ? month.planRevenueAmount
        : month.actualRevenueAmount;
      const actualExternalCostAmount = options.actualBasis === 'source-compatible'
        ? month.planExternalCostAmount
        : month.actualExternalCostAmount;
      target.actualRevenueAmount += actualRevenueAmount;
      if (excludeExternalCost) {
        options.costAdjustmentStats.amsExternalCostAdjustedActualAmountTotal += actualExternalCostAmount;
        if ((options.includePlan && month.planExternalCostAmount > 0) || actualExternalCostAmount > 0) {
          options.costAdjustmentStats.amsExternalCostAdjustedWbsCodes.add(wbsKey);
        }
      } else {
        target.actualCostAmount += actualExternalCostAmount;
      }
    });
  }

  private addConfirmedPlanPerformanceGroup(
    groups: Map<string, BusinessPlanPerformanceGroup>,
    plan: BmsBusinessPlan,
    line: BmsBusinessPlanLine,
  ): void {
    const wbsCode = line.wbsCode?.trim();
    const group = this.getOrCreatePerformanceGroup(groups, {
      key: wbsCode ? `wbs:${this.toWbsKey(wbsCode)}` : `confirmed-plan:${line.businessName}`,
      label: line.businessName || `${plan.code} · ${line.businessType} · ${line.ownerName}`,
      businessType: line.businessType,
      industryLine: line.industryLine,
      ownerName: line.ownerName,
      region: line.region,
      source: 'confirmed-plan',
      wbsCode,
    });
    const monthlyRevenueAmounts = line.monthlyPlanRevenueAmounts.length === 12
      ? line.monthlyPlanRevenueAmounts
      : this.distributeAnnualAmount(line.planCandidateAmount);
    monthlyRevenueAmounts.forEach((amount, index) => {
      const target = group.months.get(index + 1);
      if (!target) {
        return;
      }
      target.planRevenueAmount += amount;
    });
    const monthlyExternalCostAmounts = line.monthlyPlanExternalCostAmounts.length === 12
      ? line.monthlyPlanExternalCostAmounts
      : this.distributeAnnualAmount(line.planExternalCostAmount);
    monthlyExternalCostAmounts.forEach((amount, index) => {
      const target = group.months.get(index + 1);
      if (!target) {
        return;
      }
      target.planCostAmount += amount;
    });
  }

  private addConfirmedCostPerformanceGroup(
    groups: Map<string, BusinessPlanPerformanceGroup>,
    row: BmsBusinessPlanConfirmedCostLedgerRow,
  ): void {
    const isAms = row.costSource === 'ams-external';
    const vendorName = row.vendorName?.trim();
    const wbsCode = row.wbsCode.trim();
    const sourceLabel = isAms ? 'AMS 정산 확정' : '내부원가 확정';
    const label = vendorName
      ? `${sourceLabel} · ${vendorName}`
      : `${sourceLabel} · ${wbsCode || row.businessType}`;
    const group = this.getOrCreatePerformanceGroup(groups, {
      key: `confirmed-cost:${row.costSource}:${row.id.toString()}`,
      label,
      businessType: row.businessType,
      industryLine: row.industryLine,
      ownerName: row.ownerName,
      region: this.toLineRegion(row.regionCode),
      source: 'confirmed-cost',
      wbsCode: wbsCode || undefined,
    });
    const monthlyPlanAmounts = this.normalizeMonthlyAmounts(row.monthlyPlanAmounts, row.planAmountTotal);
    const monthlyActualAmounts = this.normalizeMonthlyAmounts(row.monthlyActualAmounts, row.actualAmountTotal);
    monthlyPlanAmounts.forEach((amount, index) => {
      const target = group.months.get(index + 1);
      if (!target) {
        return;
      }
      target.planCostAmount += amount;
    });
    monthlyActualAmounts.forEach((amount, index) => {
      const target = group.months.get(index + 1);
      if (!target) {
        return;
      }
      target.actualCostAmount += amount;
    });
  }

  private addManualActualPerformanceGroup(
    groups: Map<string, BusinessPlanPerformanceGroup>,
    row: BmsBusinessPlanPerformanceActualLedgerRow,
  ): void {
    const wbsCode = row.wbsCode.trim();
    const group = this.getOrCreatePerformanceGroup(groups, {
      key: `manual-actual:${row.id.toString()}`,
      label: wbsCode ? `직접 실적 입력 · ${wbsCode}` : `직접 실적 입력 · ${row.businessType}`,
      businessType: row.businessType,
      industryLine: row.industryLine,
      ownerName: row.ownerName,
      region: this.toLineRegion(row.regionCode),
      source: 'manual-actual',
      wbsCode: wbsCode || undefined,
    });
    const monthlyRevenueAmounts = this.normalizeMonthlyAmounts(row.monthlyRevenueAmounts, row.revenueAmountTotal);
    const monthlyCostAmounts = this.normalizeMonthlyAmounts(row.monthlyCostAmounts, row.costAmountTotal);
    monthlyRevenueAmounts.forEach((amount, index) => {
      const target = group.months.get(index + 1);
      if (!target) {
        return;
      }
      target.actualRevenueAmount += amount;
    });
    monthlyCostAmounts.forEach((amount, index) => {
      const target = group.months.get(index + 1);
      if (!target) {
        return;
      }
      target.actualCostAmount += amount;
    });
  }

  private addPipelinePerformanceGroup(
    groups: Map<string, BusinessPlanPerformanceGroup>,
    opportunity: BmsOpportunity,
    year: number,
  ): void {
    const month = this.toMonthInYear(opportunity.expectedStartDate, year);
    if (!month) {
      return;
    }
    const group = this.getOrCreatePerformanceGroup(groups, {
      key: `pipeline:${opportunity.id}`,
      label: opportunity.opportunityName,
      businessType: opportunity.businessType,
      industryLine: opportunity.industryLine,
      ownerName: opportunity.ownerName,
      region: opportunity.region,
      source: 'pipeline',
    });
    const target = group.months.get(month);
    if (!target) {
      return;
    }
    target.planRevenueAmount += opportunity.revenueTotal;
    target.planCostAmount += opportunity.costTotal;
  }

  private getOrCreatePerformanceGroup(
    groups: Map<string, BusinessPlanPerformanceGroup>,
    seed: {
      key: string;
      label: string;
      businessType: string;
      industryLine: string;
      ownerName: string;
      region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
      source: BmsBusinessPlanPerformanceSource;
      wbsCode?: string;
    },
  ): BusinessPlanPerformanceGroup {
    const existing = groups.get(seed.key);
    if (existing) {
      existing.source = existing.source === seed.source ? existing.source : 'mixed';
      return existing;
    }
    const group: BusinessPlanPerformanceGroup = {
      key: seed.key,
      label: seed.label.trim() || '사업계획 후보',
      businessType: seed.businessType.trim() || '미분류 사업',
      industryLine: seed.industryLine.trim() || '미분류 계열',
      ownerName: seed.ownerName.trim() || '담당 미지정',
      region: seed.region,
      source: seed.source,
      wbsCode: seed.wbsCode?.trim() || undefined,
      months: new Map(Array.from({ length: 12 }, (_, index) => [index + 1, this.createPerformanceMonth(index + 1)])),
    };
    groups.set(seed.key, group);
    return group;
  }

  private toPerformanceRow(group: BusinessPlanPerformanceGroup): BmsBusinessPlanPerformanceRow {
    const months = Array.from({ length: 12 }, (_, index) => (
      this.finalizePerformanceMonth(group.months.get(index + 1) ?? this.createPerformanceMonth(index + 1))
    ));
    const total = this.finalizePerformanceMonth(months.reduce((sum, month) => {
      sum.planRevenueAmount += month.planRevenueAmount;
      sum.planCostAmount += month.planCostAmount;
      sum.actualRevenueAmount += month.actualRevenueAmount;
      sum.actualCostAmount += month.actualCostAmount;
      return sum;
    }, this.createPerformanceMonth(0)));

    return {
      key: group.key,
      label: group.label,
      businessType: group.businessType,
      industryLine: group.industryLine,
      ownerName: group.ownerName,
      region: group.region,
      source: group.source,
      wbsCode: group.wbsCode,
      months,
      total,
    };
  }

  private sumPerformanceMonths(rows: BmsBusinessPlanPerformanceRow[]): BmsBusinessPlanPerformanceMonth[] {
    const months = Array.from({ length: 12 }, (_, index) => this.createPerformanceMonth(index + 1));
    rows.forEach((row) => {
      row.months.forEach((month) => {
        const target = months[month.month - 1];
        if (!target) {
          return;
        }
        target.planRevenueAmount += month.planRevenueAmount;
        target.planCostAmount += month.planCostAmount;
        target.actualRevenueAmount += month.actualRevenueAmount;
        target.actualCostAmount += month.actualCostAmount;
      });
    });
    return months.map((month) => this.finalizePerformanceMonth(month));
  }

  private groupPlanLines(rows: BmsBusinessPlanLineLedgerRow[]): Map<string, BmsBusinessPlanLineLedgerRow[]> {
    const map = new Map<string, BmsBusinessPlanLineLedgerRow[]>();
    rows.forEach((row) => {
      const key = row.businessPlanId.toString();
      const current = map.get(key) ?? [];
      current.push(row);
      map.set(key, current);
    });
    return map;
  }

  private filterPlans(
    plans: BmsBusinessPlan[],
    query: Required<BmsBusinessPlanListQuery>,
  ): BmsBusinessPlan[] {
    const search = query.search.toLowerCase();
    return plans.filter((plan) => {
      if (query.baseYear > 0 && plan.baseYear !== query.baseYear) {
        return false;
      }
      if (query.status !== 'all' && plan.status !== query.status) {
        return false;
      }
      if (!search) {
        return true;
      }
      return [
        plan.code,
        plan.planName,
        plan.memo ?? '',
        plan.filters.businessType,
        plan.filters.industryLine,
        plan.filters.search,
      ].some((value) => value.toLowerCase().includes(search));
    });
  }

  private buildPlanListSummary(
    plans: BmsBusinessPlan[],
    query: Required<BmsBusinessPlanListQuery>,
  ): BmsBusinessPlanListResponse['summary'] {
    const confirmedPlan = plans.find((plan) => plan.confirmed);
    const latestVersion = plans.reduce<number | undefined>((latest, plan) => (
      latest === undefined || plan.version > latest ? plan.version : latest
    ), undefined);
    return {
      baseYear: query.baseYear > 0 ? query.baseYear : undefined,
      rowCount: plans.length,
      draftCount: plans.filter((plan) => plan.status === 'draft').length,
      confirmedCount: plans.filter((plan) => plan.status === 'confirmed').length,
      latestVersion,
      confirmedPlanId: confirmedPlan?.id,
      activeFilters: query,
      boundaryNotice: BMS_BUSINESS_PLAN_LEDGER_BOUNDARY_NOTICE,
      unavailableActions: BMS_BUSINESS_PLAN_LEDGER_UNAVAILABLE_ACTIONS,
    };
  }

  private toBusinessPlan(
    row: BmsBusinessPlanLedgerRow,
    lineRows: BmsBusinessPlanLineLedgerRow[],
  ): BmsBusinessPlan {
    const lines = lineRows.map((line) => this.toBusinessPlanLine(line));
    const externalCostTotal = lineRows.reduce((sum, line) => sum + BigInt(line.planExternalCostAmount ?? 0), 0n);
    const planExternalCostAmountTotal = Number(externalCostTotal);
    return {
      id: row.id.toString(),
      ownerOrganizationId: row.ownerOrganizationId?.toString(),
      code: row.code,
      planName: row.planName,
      baseYear: row.baseYear,
      version: row.versionNo,
      status: this.toBusinessPlanStatus(row.statusCode, row.confirmed),
      confirmed: row.confirmed,
      confirmedAt: row.confirmedAt?.toISOString(),
      filters: {
        baseYear: row.baseYear,
        businessType: row.businessTypeFilter ?? '',
        industryLine: row.industryLineFilter ?? '',
        region: this.toPreviewRegion(row.regionFilter),
        search: row.searchFilter ?? '',
      },
      pipelineAmountTotal: this.toNumber(row.pipelineAmountTotal),
      contractPlanAmountTotal: this.toNumber(row.contractPlanAmountTotal),
      contractActualAmountTotal: this.toNumber(row.contractActualAmountTotal),
      planCandidateAmountTotal: this.toNumber(row.planCandidateAmountTotal),
      planExternalCostAmountTotal,
      planMarginAmountTotal: Number(BigInt(row.planCandidateAmountTotal ?? 0) - externalCostTotal),
      actualGapAmountTotal: this.toNumber(row.actualGapAmountTotal),
      rowCount: row.rowCount,
      lines,
      rows: this.toBusinessPlanRows(lines),
      memo: row.memo ?? undefined,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private toBusinessPlanLine(row: BmsBusinessPlanLineLedgerRow): BmsBusinessPlanLine {
    const monthlyPlanRevenueAmounts = this.resolveMonthlyPlanRevenueAmounts(row);
    const monthlyPlanExternalCostAmounts = this.resolveMonthlyPlanExternalCostAmounts(row);
    const planCandidateAmount = this.toNumber(row.planCandidateAmount);
    const planExternalCostAmount = this.toNumber(row.planExternalCostAmount);
    return {
      id: row.id.toString(),
      lineCode: row.lineCode,
      rowCode: row.rowCode?.trim() || this.createBusinessPlanGroupKey({
        businessType: row.businessType,
        industryLine: row.industryLine,
        ownerName: row.ownerName,
        region: this.toLineRegion(row.regionCode),
      }),
      targetYear: row.targetYear,
      businessType: row.businessType,
      industryLine: row.industryLine,
      ownerName: row.ownerName,
      region: this.toLineRegion(row.regionCode),
      businessName: row.businessName?.trim() || row.industryLine,
      customerName: row.customerName?.trim() ?? '',
      ...(row.wbsCode?.trim() ? { wbsCode: row.wbsCode.trim() } : {}),
      pipelineAmount: this.toNumber(row.pipelineAmount),
      contractPlanAmount: this.toNumber(row.contractPlanAmount),
      contractActualAmount: this.toNumber(row.contractActualAmount),
      planCandidateAmount,
      planExternalCostAmount,
      planMarginAmount: planCandidateAmount - planExternalCostAmount,
      monthlyPlanRevenueAmounts: monthlyPlanRevenueAmounts.amounts,
      monthlyPlanExternalCostAmounts: monthlyPlanExternalCostAmounts.amounts,
      monthlyPlanInputMode: monthlyPlanRevenueAmounts.mode,
      monthlyPlanExternalCostInputMode: monthlyPlanExternalCostAmounts.mode,
      actualGapAmount: this.toNumber(row.actualGapAmount),
    };
  }

  private toBusinessPlanRows(lines: BmsBusinessPlanLine[]): BmsBusinessPlanRow[] {
    const grouped = new Map<string, BmsBusinessPlanLine[]>();
    lines.forEach((line) => {
      const current = grouped.get(line.rowCode) ?? [];
      current.push(line);
      grouped.set(line.rowCode, current);
    });
    return [...grouped.entries()].map(([rowCode, rowLines]) => {
      const first = rowLines[0]!;
      return {
        rowCode,
        businessType: first.businessType,
        industryLine: first.industryLine,
        ownerName: first.ownerName,
        region: first.region,
        businessName: first.businessName,
        customerName: first.customerName,
        ...(first.wbsCode ? { wbsCode: first.wbsCode } : {}),
        years: [...rowLines]
          .sort((left, right) => left.targetYear - right.targetYear)
          .map((line) => ({
            lineId: line.id,
            targetYear: line.targetYear,
            revenueAmount: line.planCandidateAmount,
            externalCostAmount: line.planExternalCostAmount,
            marginAmount: line.planMarginAmount,
            monthlyRevenueAmounts: line.monthlyPlanRevenueAmounts,
            monthlyExternalCostAmounts: line.monthlyPlanExternalCostAmounts,
            monthlyRevenueInputMode: line.monthlyPlanInputMode,
            monthlyExternalCostInputMode: line.monthlyPlanExternalCostInputMode,
          })),
      };
    });
  }

  private toPerformanceActualInput(row: BmsBusinessPlanPerformanceActualLedgerRow): BmsBusinessPlanPerformanceActualInput {
    const monthlyRevenueAmounts = this.normalizeMonthlyAmounts(row.monthlyRevenueAmounts, row.revenueAmountTotal);
    const monthlyCostAmounts = this.normalizeMonthlyAmounts(row.monthlyCostAmounts, row.costAmountTotal);
    return {
      id: row.id.toString(),
      ownerOrganizationId: row.ownerOrganizationId?.toString(),
      year: row.targetYear,
      businessType: row.businessType,
      industryLine: row.industryLine,
      ownerName: row.ownerName,
      region: this.toLineRegion(row.regionCode),
      ...(row.wbsCode.trim() ? { wbsCode: row.wbsCode.trim() } : {}),
      monthlyRevenueAmounts,
      monthlyCostAmounts,
      revenueAmountTotal: monthlyRevenueAmounts.reduce((sum, amount) => sum + amount, 0),
      costAmountTotal: monthlyCostAmounts.reduce((sum, amount) => sum + amount, 0),
      ...(row.memo?.trim() ? { memo: row.memo.trim() } : {}),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private async findPlanWriteRow(id: string, currentUserId?: bigint, capability: BmsDomainAccessCapabilityKey = 'canWriteBusinessPlan', reader: RawBusinessPlanWriter = this.requireDb()): Promise<BmsBusinessPlanLedgerRow | null> {
    const db = reader;
    const rows = await db.$queryRaw<BmsBusinessPlanLedgerRow[]>`
      select business_plan_id as "id",
               owner_organization_id as "ownerOrganizationId",
             business_plan_code as "code",
             plan_name as "planName",
             base_year as "baseYear",
             version_no as "versionNo",
             status_code as "statusCode",
             confirmed,
             confirmed_at as "confirmedAt",
             business_type_filter as "businessTypeFilter",
             industry_line_filter as "industryLineFilter",
             region_filter as "regionFilter",
             search_filter as "searchFilter",
             pipeline_amount_total as "pipelineAmountTotal",
             contract_plan_amount_total as "contractPlanAmountTotal",
             contract_actual_amount_total as "contractActualAmountTotal",
             plan_candidate_amount_total as "planCandidateAmountTotal",
             actual_gap_amount_total as "actualGapAmountTotal",
             row_count as "rowCount",
             memo,
             updated_at as "updatedAt",
             not exists (
               select 1
                 from bms.bms_business_plan_m newer
                where newer.base_year = current_plan.base_year
                  and newer.owner_organization_id is not distinct from current_plan.owner_organization_id
                  and newer.version_no > current_plan.version_no
                  and newer.is_active = true
             ) as "isLatest"
        from bms.bms_business_plan_m current_plan
       where current_plan.is_active = true
         and (current_plan.business_plan_code = ${id} or current_plan.business_plan_id::text = ${id})
       limit 1
    `;
    const row = rows[0];
    if (row) await this.bmsAccess!.assertOrganizationCapability(await this.bmsAccess!.actorForUser(currentUserId), capability, row.ownerOrganizationId ?? null);
    return row ?? null;
  }

  private async lockPlanPeriod(writer: RawBusinessPlanWriter, baseYear: number, organizationId: bigint | null | undefined): Promise<void> {
    // The same period lock is used by initial snapshots, revisions and every plan write.
    // Other organizations/years can proceed independently; legacy unowned plans have their own scope.
    const key = `bms.business-plan:${organizationId?.toString() ?? 'legacy'}:${baseYear}`;
    await writer.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  private async lockPlanWriteRow(
    writer: RawBusinessPlanWriter,
    existing: BmsBusinessPlanLedgerRow,
    currentUserId: bigint | undefined,
    capability: BmsDomainAccessCapabilityKey = 'canWriteBusinessPlan',
  ): Promise<BmsBusinessPlanLedgerRow> {
    await this.lockPlanPeriod(writer, existing.baseYear, existing.ownerOrganizationId);
    const locked = await writer.$queryRaw<{ id: bigint }[]>`
      SELECT business_plan_id AS "id" FROM bms.bms_business_plan_m
       WHERE business_plan_id = ${existing.id} AND is_active = true FOR UPDATE
    `;
    if (!locked[0]) throw new NotFoundException('사업계획 차수가 삭제되었거나 더 이상 사용할 수 없습니다.');
    // A separate statement after waiting is required to see a newly committed latest version.
    const current = await this.findPlanWriteRow(existing.id.toString(), currentUserId, capability, writer);
    if (!current) throw new NotFoundException('사업계획 차수가 삭제되었거나 더 이상 사용할 수 없습니다.');
    if (current.baseYear !== existing.baseYear || current.ownerOrganizationId !== existing.ownerOrganizationId) {
      throw new BadRequestException('사업계획 소유 범위가 변경되었습니다. 다시 조회해 주세요.');
    }
    return current;
  }

  private assertPlanEditable(plan: BmsBusinessPlanLedgerRow): void {
    this.assertLatestPlanVersion(plan);
    if (plan.confirmed) throw new BadRequestException('확정된 사업계획 차수는 수정하거나 삭제할 수 없습니다. 다시 조회해 주세요.');
  }

  private async loadConfirmedPlan(baseYear: number, organizationId?: bigint | null, currentUser?: TokenPayload): Promise<BmsBusinessPlan | null> {
    if (!this.db) {
      return null;
    }
    const response = await this.listPlans({ baseYear, status: 'confirmed', ownerOrganizationId: organizationId?.toString() }, currentUser);
    return response.items.find((plan) => plan.baseYear === baseYear && plan.confirmed) ?? null;
  }

  private assertLatestPlanVersion(plan: BmsBusinessPlanLedgerRow): void {
    if (plan.isLatest === false) {
      throw new BadRequestException('이전 사업계획 차수는 읽기 전용입니다. 최신 차수에서만 수정할 수 있습니다.');
    }
  }

  private async loadConfirmedCostPerformanceRows(
    query: NormalizedBusinessPlanPerformanceQuery,
  ): Promise<BmsBusinessPlanConfirmedCostLedgerRow[]> {
    if (!this.db) {
      return [];
    }
    const rows = await this.db.$queryRaw<BmsBusinessPlanConfirmedCostLedgerRow[]>`
      select 'internal' as "costSource",
             cost_plan_internal_monthly_id as "id",
             target_year as "targetYear",
             business_type as "businessType",
             industry_line as "industryLine",
             owner_name as "ownerName",
             region_code as "regionCode",
             wbs_code as "wbsCode",
             null::text as "vendorName",
             monthly_plan_amounts as "monthlyPlanAmounts",
             monthly_actual_amounts as "monthlyActualAmounts",
             plan_amount_total as "planAmountTotal",
             actual_amount_total as "actualAmountTotal",
             confirmed_at as "confirmedAt"
        from bms.bms_cost_plan_internal_monthly_d
       where target_year = ${query.year}
         and owner_organization_id is not distinct from ${query.ownerOrganizationId ? BigInt(query.ownerOrganizationId) : null}
         and is_active = true
         and confirmed = true
         and status_code = 'confirmed'
      union all
      select 'ams-external' as "costSource",
             cost_plan_ams_external_monthly_id as "id",
             target_year as "targetYear",
             business_type as "businessType",
             industry_line as "industryLine",
             owner_name as "ownerName",
             region_code as "regionCode",
             wbs_code as "wbsCode",
             vendor_name as "vendorName",
             monthly_plan_amounts as "monthlyPlanAmounts",
             monthly_actual_amounts as "monthlyActualAmounts",
             plan_amount_total as "planAmountTotal",
             actual_amount_total as "actualAmountTotal",
             confirmed_at as "confirmedAt"
        from bms.bms_cost_plan_ams_external_monthly_d
       where target_year = ${query.year}
         and owner_organization_id is not distinct from ${query.ownerOrganizationId ? BigInt(query.ownerOrganizationId) : null}
         and is_active = true
         and confirmed = true
         and status_code = 'confirmed'
       order by "costSource", "businessType", "industryLine", "ownerName", "wbsCode", "vendorName"
    `;
    return (rows ?? []).filter((row) => this.matchesConfirmedCostPerformanceRow(row, query));
  }

  private async loadPerformanceActualRows(
    query: NormalizedBusinessPlanPerformanceQuery,
  ): Promise<BmsBusinessPlanPerformanceActualLedgerRow[]> {
    if (!this.db) {
      return [];
    }
    const rows = await this.db.$queryRaw<BmsBusinessPlanPerformanceActualLedgerRow[]>`
      select business_plan_performance_actual_id as "id",
        owner_organization_id as "ownerOrganizationId",
             target_year as "targetYear",
             business_type as "businessType",
             industry_line as "industryLine",
             owner_name as "ownerName",
             region_code as "regionCode",
             wbs_code as "wbsCode",
             monthly_revenue_amounts as "monthlyRevenueAmounts",
             monthly_cost_amounts as "monthlyCostAmounts",
             revenue_amount_total as "revenueAmountTotal",
             cost_amount_total as "costAmountTotal",
             memo,
             updated_at as "updatedAt"
        from bms.bms_business_plan_performance_actual_d
       where target_year = ${query.year}
         and owner_organization_id is not distinct from ${query.ownerOrganizationId ? BigInt(query.ownerOrganizationId) : null}
         and is_active = true
       order by business_type, industry_line, owner_name, wbs_code, business_plan_performance_actual_id
    `;
    return (rows ?? []).filter((row) => this.matchesPerformanceActualRow(row, query));
  }

  private matchesConfirmedCostPerformanceRow(
    row: BmsBusinessPlanConfirmedCostLedgerRow,
    query: NormalizedBusinessPlanPerformanceQuery,
  ): boolean {
    if (query.businessType && row.businessType !== query.businessType) {
      return false;
    }
    if (query.industryLine && row.industryLine !== query.industryLine) {
      return false;
    }
    if (query.region !== 'all' && this.toLineRegion(row.regionCode) !== query.region) {
      return false;
    }
    if (!query.search) {
      return true;
    }
    const search = query.search.toLowerCase();
    return [
      row.businessType,
      row.industryLine,
      row.ownerName,
      row.wbsCode,
      row.vendorName ?? '',
      row.costSource === 'ams-external' ? 'AMS 정산 확정' : '내부원가 확정',
    ].some((value) => value.toLowerCase().includes(search));
  }

  private matchesPerformanceActualRow(
    row: BmsBusinessPlanPerformanceActualLedgerRow,
    query: NormalizedBusinessPlanPerformanceQuery,
  ): boolean {
    if (query.businessType && row.businessType !== query.businessType) {
      return false;
    }
    if (query.industryLine && row.industryLine !== query.industryLine) {
      return false;
    }
    if (query.region !== 'all' && this.toLineRegion(row.regionCode) !== query.region) {
      return false;
    }
    if (!query.search) {
      return true;
    }
    const search = query.search.toLowerCase();
    return [
      row.businessType,
      row.industryLine,
      row.ownerName,
      row.wbsCode,
      row.memo ?? '',
      '직접 실적 입력',
    ].some((value) => value.toLowerCase().includes(search));
  }

  private countConfirmedCostRows(rows: BmsBusinessPlanConfirmedCostLedgerRow[]): BusinessPlanPerformanceCostStats {
    return {
      total: rows.length,
      internal: rows.filter((row) => row.costSource === 'internal').length,
      amsExternal: rows.filter((row) => row.costSource === 'ams-external').length,
    };
  }

  private countDirectActualRows(rows: BmsBusinessPlanPerformanceActualLedgerRow[]): BusinessPlanPerformanceDirectActualStats {
    return {
      total: rows.length,
      revenueAmountTotal: rows.reduce((sum, row) => sum + this.toNumber(row.revenueAmountTotal), 0),
      costAmountTotal: rows.reduce((sum, row) => sum + this.toNumber(row.costAmountTotal), 0),
    };
  }

  private toConfirmedAmsExternalWbsCodes(rows: BmsBusinessPlanConfirmedCostLedgerRow[]): Set<string> {
    return new Set(rows
      .filter((row) => row.costSource === 'ams-external')
      .map((row) => this.toWbsKey(row.wbsCode))
      .filter((value) => value.length > 0));
  }

  private createCostAdjustmentStats(): BusinessPlanPerformanceCostAdjustmentStats {
    return {
      amsExternalCostAdjustedWbsCodes: new Set<string>(),
      amsExternalCostAdjustedPlanAmountTotal: 0,
      amsExternalCostAdjustedActualAmountTotal: 0,
    };
  }

  private toWbsKey(value: string | null | undefined): string {
    return value?.trim().toUpperCase() ?? '';
  }

  private async findPlanLineWriteRow(planId: bigint, lineId: string, db: RawBusinessPlanWriter = this.requireDb()): Promise<BmsBusinessPlanLineLedgerRow | null> {
    const rows = await db.$queryRaw<BmsBusinessPlanLineLedgerRow[]>`
      select business_plan_id as "businessPlanId",
             business_plan_line_id as "id",
             line_code as "lineCode",
             row_code as "rowCode",
             target_year as "targetYear",
             business_type as "businessType",
             industry_line as "industryLine",
             owner_name as "ownerName",
             region_code as "regionCode",
             business_name as "businessName",
             customer_name as "customerName",
             wbs_code as "wbsCode",
             pipeline_amount as "pipelineAmount",
             contract_plan_amount as "contractPlanAmount",
             contract_actual_amount as "contractActualAmount",
             plan_candidate_amount as "planCandidateAmount",
             plan_external_cost_amount as "planExternalCostAmount",
             plan_monthly_revenue_amounts as "planMonthlyRevenueAmounts",
             plan_monthly_external_cost_amounts as "planMonthlyExternalCostAmounts",
             actual_gap_amount as "actualGapAmount",
             sort_order as "sortOrder"
        from bms.bms_business_plan_line_d
       where business_plan_id = ${planId}
         and is_active = true
         and (business_plan_line_id::text = ${lineId} or line_code = ${lineId})
       limit 1
    `;
    return rows[0] ?? null;
  }

  private async assertPlanRowExists(planId: bigint, rowCode: string, db: RawBusinessPlanWriter = this.requireDb()): Promise<void> {
    const rows = await db.$queryRaw<BmsBusinessPlanLineCountRow[]>`
      select count(*) as "lineCount"
        from bms.bms_business_plan_line_d
       where business_plan_id = ${planId}
         and row_code = ${rowCode}
         and is_active = true
    `;
    if (this.toNumber(rows[0]?.lineCount ?? 0) === 0) {
      throw new NotFoundException('BMS business plan row not found');
    }
  }

  private async recalculatePlanTotals(
    writer: RawBusinessPlanWriter,
    planId: bigint,
    currentUserId: bigint | undefined,
    transactionId: string,
    activity: string,
  ): Promise<void> {
    await writer.$executeRaw`
      update bms.bms_business_plan_m target
         set plan_candidate_amount_total = totals.plan_candidate_amount_total,
             actual_gap_amount_total = totals.actual_gap_amount_total,
             row_count = totals.row_count,
             updated_by = ${currentUserId ?? null},
             updated_at = now(),
             last_source = 'bms.business-plan',
             last_activity = ${activity},
             transaction_id = ${transactionId}::uuid
        from (
          select coalesce(sum(plan_candidate_amount), 0)::bigint as plan_candidate_amount_total,
                 coalesce(sum(actual_gap_amount), 0)::bigint as actual_gap_amount_total,
                 count(distinct row_code)::int as row_count
            from bms.bms_business_plan_line_d
           where business_plan_id = ${planId}
             and is_active = true
        ) totals
       where target.business_plan_id = ${planId}
         and target.is_active = true
    `;
  }

  private async assertPlanHasLines(planId: bigint, db: RawBusinessPlanWriter = this.requireDb()): Promise<void> {
    const rows = await db.$queryRaw<BmsBusinessPlanLineCountRow[]>`
      select count(*) as "lineCount"
        from bms.bms_business_plan_line_d
       where business_plan_id = ${planId}
         and is_active = true
    `;
    if (this.toNumber(rows[0]?.lineCount ?? 0) === 0) {
      throw new BadRequestException('사업계획 상세가 없는 차수는 확정할 수 없습니다.');
    }
  }

  private async resolveNextVersion(writer: RawBusinessPlanWriter, baseYear: number, organizationId?: bigint | null, allowDraft = false): Promise<number> {
    await this.lockPlanPeriod(writer, baseYear, organizationId);
    const rows = await writer.$queryRaw<BmsBusinessPlanVersionRow[]>`
      select version_no + 1 as "versionNo",
             confirmed as "latestConfirmed"
        from bms.bms_business_plan_m
       where base_year = ${baseYear}
         and owner_organization_id is not distinct from ${organizationId ?? null}
         and is_active = true
       order by version_no desc
       limit 1
    `;
    const latest = rows[0];
    const versionNo = this.toNumber(latest?.versionNo ?? 1);
    if (!allowDraft && versionNo > 1 && latest?.latestConfirmed === false) {
      throw new BadRequestException(`${baseYear}년 최신 사업계획 차수를 확정한 뒤 새 차수를 만들 수 있습니다. (next v${versionNo})`);
    }
    return versionNo;
  }

  private async insertBusinessPlanDraft(
    db: DatabaseService,
    normalized: NormalizedBusinessPlanPreviewQuery,
    rows: BmsBusinessPlanPreviewRow[],
    planName: string,
    memo: string | null,
    currentUserId: bigint | undefined,
    activity: 'snapshot' | 'carry-forward',
  ): Promise<BmsBusinessPlanInsertedRow> {
    const years = normalized.years.map((year) => this.sumYear(rows, year));
    const totals = years.reduce((sum, year) => ({
      pipelineAmount: sum.pipelineAmount + year.pipelineAmount,
      contractPlanAmount: sum.contractPlanAmount + year.contractPlanAmount,
      contractActualAmount: sum.contractActualAmount + year.contractActualAmount,
      planCandidateAmount: sum.planCandidateAmount + year.planCandidateAmount,
      actualGapAmount: sum.actualGapAmount + year.actualGapAmount,
    }), {
      pipelineAmount: 0,
      contractPlanAmount: 0,
      contractActualAmount: 0,
      planCandidateAmount: 0,
      actualGapAmount: 0,
    });
    const transactionId = randomUUID();
    return db.client.$transaction(async (tx) => {
      const writer = tx as unknown as RawBusinessPlanWriter;
      const nextVersion = await this.resolveNextVersion(writer, normalized.baseYear, BigInt(normalized.ownerOrganizationId));
      const planCode = this.createBusinessPlanCode(normalized.baseYear, nextVersion);
      const insertedRows = await writer.$queryRaw<BmsBusinessPlanInsertedRow[]>`
        insert into bms.bms_business_plan_m (
          owner_organization_id, business_plan_code, plan_name, base_year, version_no, status_code, confirmed,
          business_type_filter, industry_line_filter, region_filter, search_filter,
          pipeline_amount_total, contract_plan_amount_total, contract_actual_amount_total,
          plan_candidate_amount_total, actual_gap_amount_total, row_count,
          memo, created_by, updated_by, last_source, last_activity, transaction_id
        )
        values (
          ${BigInt(normalized.ownerOrganizationId)}, ${planCode}, ${planName}, ${normalized.baseYear}, ${nextVersion}, 'draft', false,
          ${normalized.businessType || null}, ${normalized.industryLine || null}, ${normalized.region}, ${normalized.search || null},
          ${BigInt(Math.round(totals.pipelineAmount))},
          ${BigInt(Math.round(totals.contractPlanAmount))},
          ${BigInt(Math.round(totals.contractActualAmount))},
          ${BigInt(Math.round(totals.planCandidateAmount))},
          ${BigInt(Math.round(totals.actualGapAmount))},
          ${rows.length},
          ${memo}, ${currentUserId ?? null}, ${currentUserId ?? null}, 'bms.business-plan', ${activity}, ${transactionId}::uuid
        )
        returning business_plan_id as "id", business_plan_code as "code"
      `;
      const created = insertedRows[0];
      if (!created) {
        throw new BadRequestException('사업계획 원장 생성에 실패했습니다.');
      }
      await this.insertPlanLines(writer, created.id, rows, currentUserId, transactionId, activity);
      return created;
    });
  }

  private buildCarryForwardRows(
    sourcePlan: BmsBusinessPlan,
    previewRows: BmsBusinessPlanPreviewRow[],
    query: NormalizedBusinessPlanPreviewQuery,
  ): BmsBusinessPlanPreviewRow[] {
    const rowsByKey = new Map<string, BmsBusinessPlanPreviewRow>();
    previewRows.forEach((row) => {
      rowsByKey.set(row.key, this.cloneBusinessPlanPreviewRow(row, query.years));
    });

    let carriedLineCount = 0;
    this.filterCarryForwardSourceLines(sourcePlan.lines, query).forEach((line) => {
      const row = this.getOrCreateCarryForwardRow(rowsByKey, line, query.years);
      const yearItem = row.years.find((item) => item.year === line.targetYear);
      if (!yearItem) {
        return;
      }
      yearItem.pipelineAmount = line.pipelineAmount;
      yearItem.contractPlanAmount = line.contractPlanAmount;
      yearItem.contractActualAmount = line.contractActualAmount;
      yearItem.planCandidateAmount = line.planCandidateAmount;
      yearItem.planExternalCostAmount = line.planExternalCostAmount;
      yearItem.monthlyPlanRevenueAmounts = line.monthlyPlanRevenueAmounts;
      yearItem.monthlyPlanExternalCostAmounts = line.monthlyPlanExternalCostAmounts;
      yearItem.actualGapAmount = line.actualGapAmount;
      carriedLineCount += 1;
    });

    if (carriedLineCount === 0) {
      return [];
    }

    return [...rowsByKey.values()]
      .map((row) => this.finalizeBusinessPlanPreviewRow(row, query.years))
      .filter((row) => row.planCandidateAmount > 0 || row.contractActualAmount > 0)
      .sort((left, right) => right.planCandidateAmount - left.planCandidateAmount);
  }

  private filterCarryForwardSourceLines(
    lines: BmsBusinessPlanLine[],
    query: NormalizedBusinessPlanPreviewQuery,
  ): BmsBusinessPlanLine[] {
    const search = query.search.toLowerCase();
    return lines.filter((line) => {
      if (!query.years.includes(line.targetYear)) {
        return false;
      }
      if (query.businessType && line.businessType !== query.businessType) {
        return false;
      }
      if (query.industryLine && line.industryLine !== query.industryLine) {
        return false;
      }
      if (query.region !== 'all' && line.region !== query.region) {
        return false;
      }
      if (!search) {
        return true;
      }
      return [
        line.lineCode,
        line.businessType,
        line.industryLine,
        line.ownerName,
      ].some((value) => value.toLowerCase().includes(search));
    });
  }

  private cloneBusinessPlanPreviewRow(
    row: BmsBusinessPlanPreviewRow,
    years: number[],
  ): BmsBusinessPlanPreviewRow {
    const yearsByValue = new Map(row.years.map((year) => [year.year, { ...year }]));
    return {
      ...row,
      years: years.map((year) => yearsByValue.get(year) ?? this.createEmptyYear(year)),
    };
  }

  private getOrCreateCarryForwardRow(
    rowsByKey: Map<string, BmsBusinessPlanPreviewRow>,
    line: BmsBusinessPlanLine,
    years: number[],
  ): BmsBusinessPlanPreviewRow {
    const key = line.rowCode || this.createBusinessPlanGroupKey(line);
    const existing = rowsByKey.get(key);
    if (existing) {
      return existing;
    }
    const row: BmsBusinessPlanPreviewRow = {
      key,
      businessType: line.businessType.trim() || '미분류 사업',
      industryLine: line.industryLine.trim() || '미분류 계열',
      ownerName: line.ownerName.trim() || '담당 미지정',
      region: line.region,
      businessName: line.businessName,
      customerName: line.customerName,
      ...(line.wbsCode ? { wbsCode: line.wbsCode } : {}),
      pipelineAmount: 0,
      contractPlanAmount: 0,
      contractActualAmount: 0,
      planCandidateAmount: 0,
      actualGapAmount: 0,
      years: years.map((year) => this.createEmptyYear(year)),
    };
    rowsByKey.set(key, row);
    return row;
  }

  private finalizeBusinessPlanPreviewRow(
    row: BmsBusinessPlanPreviewRow,
    years: number[],
  ): BmsBusinessPlanPreviewRow {
    const yearItems = years.map((year) => (
      row.years.find((item) => item.year === year) ?? this.createEmptyYear(year)
    ));
    const totals = yearItems.reduce((sum, item) => ({
      pipelineAmount: sum.pipelineAmount + item.pipelineAmount,
      contractPlanAmount: sum.contractPlanAmount + item.contractPlanAmount,
      contractActualAmount: sum.contractActualAmount + item.contractActualAmount,
      planCandidateAmount: sum.planCandidateAmount + item.planCandidateAmount,
      actualGapAmount: sum.actualGapAmount + item.actualGapAmount,
    }), {
      pipelineAmount: 0,
      contractPlanAmount: 0,
      contractActualAmount: 0,
      planCandidateAmount: 0,
      actualGapAmount: 0,
    });
    return {
      ...row,
      ...totals,
      years: yearItems,
    };
  }

  private async insertPlanLines(
    writer: RawBusinessPlanWriter,
    planId: bigint,
    rows: BmsBusinessPlanPreviewRow[],
    currentUserId: bigint | undefined,
    transactionId: string,
    activity: 'snapshot' | 'carry-forward' = 'snapshot',
  ): Promise<void> {
    let sortOrder = 0;
    for (const row of rows) {
      const rowCode = `ROW-${randomUUID().toUpperCase()}`.slice(0, 80);
      for (const year of row.years) {
        sortOrder += 10;
        const lineCode = this.createBusinessPlanLineCode(row.key, year.year);
        const planExternalCostAmount = Math.round(year.planExternalCostAmount ?? 0);
        const monthlyRevenueJson = year.monthlyPlanRevenueAmounts
          ? JSON.stringify(year.monthlyPlanRevenueAmounts)
          : null;
        const monthlyExternalCostJson = year.monthlyPlanExternalCostAmounts
          ? JSON.stringify(year.monthlyPlanExternalCostAmounts)
          : null;
        await writer.$executeRaw`
          insert into bms.bms_business_plan_line_d (
            business_plan_id, line_code, row_code, target_year,
            business_type, industry_line, owner_name, region_code, business_name, customer_name, wbs_code,
            pipeline_amount, contract_plan_amount, contract_actual_amount,
            plan_candidate_amount, plan_external_cost_amount,
            plan_monthly_revenue_amounts, plan_monthly_external_cost_amounts, actual_gap_amount,
            sort_order, created_by, updated_by, last_source, last_activity, transaction_id
          )
          values (
            ${planId}, ${lineCode}, ${rowCode}, ${year.year},
            ${row.businessType}, ${row.industryLine}, ${row.ownerName}, ${row.region},
            ${row.businessName?.trim() || row.industryLine}, ${row.customerName?.trim() || ''}, ${row.wbsCode?.trim() || ''},
            ${BigInt(Math.round(year.pipelineAmount))},
            ${BigInt(Math.round(year.contractPlanAmount))},
            ${BigInt(Math.round(year.contractActualAmount))},
            ${BigInt(Math.round(year.planCandidateAmount))},
            ${BigInt(planExternalCostAmount)},
            ${monthlyRevenueJson}::jsonb,
            ${monthlyExternalCostJson}::jsonb,
            ${BigInt(Math.round(year.actualGapAmount))},
            ${sortOrder}, ${currentUserId ?? null}, ${currentUserId ?? null}, 'bms.business-plan', ${activity}, ${transactionId}::uuid
          )
        `;
      }
    }
  }

  private requireDb(): DatabaseService {
    if (!this.db) {
      throw new BadRequestException('BMS business plan ledger is not available in this runtime.');
    }
    return this.db;
  }

  private buildPerformanceSummary(
    rows: BmsBusinessPlanPerformanceRow[],
    months: BmsBusinessPlanPerformanceMonth[],
    query: NormalizedBusinessPlanPerformanceQuery,
    businessTypeOptions: string[],
    industryLineOptions: string[],
    confirmedPlan: BmsBusinessPlan | null,
    confirmedCostStats: BusinessPlanPerformanceCostStats,
    directActualStats: BusinessPlanPerformanceDirectActualStats,
    costAdjustmentStats: BusinessPlanPerformanceCostAdjustmentStats,
  ): BmsBusinessPlanPerformanceResponse['summary'] {
    const total = this.finalizePerformanceMonth(months.reduce((sum, month) => {
      sum.planRevenueAmount += month.planRevenueAmount;
      sum.planCostAmount += month.planCostAmount;
      sum.actualRevenueAmount += month.actualRevenueAmount;
      sum.actualCostAmount += month.actualCostAmount;
      return sum;
    }, this.createPerformanceMonth(0)));

    return {
      year: query.year,
      mode: query.mode,
      rowCount: rows.length,
      planRevenueTotal: total.planRevenueAmount,
      planCostTotal: total.planCostAmount,
      planMarginTotal: total.planMarginAmount,
      actualRevenueTotal: total.actualRevenueAmount,
      actualCostTotal: total.actualCostAmount,
      actualMarginTotal: total.actualMarginAmount,
      revenueGapTotal: total.revenueGapAmount,
      costGapTotal: total.costGapAmount,
      marginGapTotal: total.marginGapAmount,
      activeFilters: {
        ownerOrganizationId: query.ownerOrganizationId,
        year: query.year,
        mode: query.mode,
        businessType: query.businessType,
        industryLine: query.industryLine,
        region: query.region,
        search: query.search,
      },
      businessTypeOptions,
      industryLineOptions,
      planBasisLabel: confirmedPlan
        ? BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_PLAN_BASIS_LABEL
        : query.mode === 'source-compatible'
        ? BMS_BUSINESS_PLAN_PERFORMANCE_SOURCE_MISSING_PLAN_BASIS_LABEL
        : BMS_BUSINESS_PLAN_PERFORMANCE_FALLBACK_PLAN_BASIS_LABEL,
      actualBasisLabel: query.mode === 'source-compatible'
        ? BMS_BUSINESS_PLAN_PERFORMANCE_SOURCE_ACTUAL_BASIS_LABEL
        : BMS_BUSINESS_PLAN_PERFORMANCE_EXTENDED_ACTUAL_BASIS_LABEL,
      costBasisLabel: query.mode === 'source-compatible'
        ? '계획 사업계획 외부원가 · 실적 확정 계약 청구계획 외부원가'
        : costAdjustmentStats.amsExternalCostAdjustedWbsCodes.size > 0
        ? BMS_BUSINESS_PLAN_PERFORMANCE_ADJUSTED_COST_BASIS_LABEL
        : confirmedCostStats.total > 0
        ? BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_COST_BASIS_LABEL
        : confirmedPlan
        ? BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_PLAN_COST_BASIS_LABEL
        : BMS_BUSINESS_PLAN_PERFORMANCE_CONTRACT_COST_BASIS_LABEL,
      confirmedCostInputCount: confirmedCostStats.total,
      confirmedInternalCostInputCount: confirmedCostStats.internal,
      confirmedAmsExternalCostInputCount: confirmedCostStats.amsExternal,
      directActualInputCount: directActualStats.total,
      directActualRevenueTotal: directActualStats.revenueAmountTotal,
      directActualCostTotal: directActualStats.costAmountTotal,
      amsExternalCostAdjustedWbsCount: costAdjustmentStats.amsExternalCostAdjustedWbsCodes.size,
      amsExternalCostAdjustedPlanAmountTotal: costAdjustmentStats.amsExternalCostAdjustedPlanAmountTotal,
      amsExternalCostAdjustedActualAmountTotal: costAdjustmentStats.amsExternalCostAdjustedActualAmountTotal,
      confirmedPlanAvailable: Boolean(confirmedPlan),
      confirmedPlanId: confirmedPlan?.id,
      confirmedPlanCode: confirmedPlan?.code,
      confirmedPlanName: confirmedPlan?.planName,
      confirmedPlanVersion: confirmedPlan?.version,
      boundaryNotice: query.mode === 'source-compatible'
        ? BMS_BUSINESS_PLAN_PERFORMANCE_SOURCE_BOUNDARY_NOTICE
        : confirmedPlan
        ? BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_BOUNDARY_NOTICE
        : BMS_BUSINESS_PLAN_PERFORMANCE_FALLBACK_BOUNDARY_NOTICE,
      unavailableActions: confirmedPlan
        ? BMS_BUSINESS_PLAN_PERFORMANCE_CONFIRMED_UNAVAILABLE_ACTIONS
        : BMS_BUSINESS_PLAN_PERFORMANCE_FALLBACK_UNAVAILABLE_ACTIONS,
    };
  }

  private hasPerformanceAmount(month: BmsBusinessPlanPerformanceMonth): boolean {
    return month.planRevenueAmount !== 0
      || month.planCostAmount !== 0
      || month.actualRevenueAmount !== 0
      || month.actualCostAmount !== 0;
  }

  private buildSummary(
    rows: BmsBusinessPlanPreviewRow[],
    years: BmsBusinessPlanPreviewYear[],
    query: NormalizedBusinessPlanPreviewQuery,
    businessTypeOptions: string[],
    industryLineOptions: string[],
  ): BmsBusinessPlanPreviewSummary {
    return {
      baseYear: query.baseYear,
      yearCount: query.years.length,
      rowCount: rows.length,
      pipelineAmountTotal: years.reduce((sum, item) => sum + item.pipelineAmount, 0),
      contractPlanAmountTotal: years.reduce((sum, item) => sum + item.contractPlanAmount, 0),
      contractActualAmountTotal: years.reduce((sum, item) => sum + item.contractActualAmount, 0),
      planCandidateAmountTotal: years.reduce((sum, item) => sum + item.planCandidateAmount, 0),
      actualGapAmountTotal: years.reduce((sum, item) => sum + item.actualGapAmount, 0),
      activeFilters: {
        ownerOrganizationId: query.ownerOrganizationId,
        baseYear: query.baseYear,
        businessType: query.businessType,
        industryLine: query.industryLine,
        region: query.region,
        search: query.search,
      },
      businessTypeOptions,
      industryLineOptions,
      sourceTypes: ['pipeline', 'contract-plan', 'contract-actual'],
      boundaryNotice: BMS_BUSINESS_PLAN_PREVIEW_BOUNDARY_NOTICE,
      unavailableActions: BMS_BUSINESS_PLAN_UNAVAILABLE_ACTIONS,
    };
  }

  private normalizeQuery(query: BmsBusinessPlanPreviewQuery): NormalizedBusinessPlanPreviewQuery {
    const rawYear = Number(query.baseYear ?? new Date().getFullYear());
    const baseYear = Number.isFinite(rawYear) && rawYear >= 2000 ? Math.trunc(rawYear) : new Date().getFullYear();
    const region = query.region && ['all', 'domestic', 'overseas', 'unspecified'].includes(query.region) ? query.region : 'all';
    return {
      ownerOrganizationId: query.ownerOrganizationId ?? '',
      baseYear,
      businessType: query.businessType?.trim() ?? '',
      industryLine: query.industryLine?.trim() ?? '',
      region,
      search: query.search?.trim() ?? '',
      years: Array.from({ length: BUSINESS_PLAN_PREVIEW_YEAR_COUNT }, (_, index) => baseYear + index),
    };
  }

  private normalizePerformanceQuery(query: BmsBusinessPlanPerformanceQuery): NormalizedBusinessPlanPerformanceQuery {
    const rawYear = Number(query.year ?? new Date().getFullYear());
    const year = Number.isFinite(rawYear) && rawYear >= 2000 ? Math.trunc(rawYear) : new Date().getFullYear();
    const mode = query.mode === 'source-compatible' ? 'source-compatible' : 'extended-actual';
    const region = query.region && ['all', 'domestic', 'overseas', 'unspecified'].includes(query.region) ? query.region : 'all';
    return {
      ownerOrganizationId: query.ownerOrganizationId ?? '',
      year,
      mode,
      businessType: query.businessType?.trim() ?? '',
      industryLine: query.industryLine?.trim() ?? '',
      region,
      search: query.search?.trim() ?? '',
    };
  }

  private normalizePerformanceActualInput(
    dto: BmsBusinessPlanPerformanceActualInputRequest,
  ): NormalizedBusinessPlanPerformanceActualInput {
    const rawYear = Number(dto.year);
    const year = Number.isFinite(rawYear) && rawYear >= 2000 ? Math.trunc(rawYear) : new Date().getFullYear();
    const businessType = this.normalizeRequiredText(dto.businessType, '사업구분', 120);
    const industryLine = this.normalizeRequiredText(dto.industryLine, '계열/산업', 120);
    const ownerName = this.normalizeRequiredText(dto.ownerName, '담당자', 120);
    const region = dto.region === 'unspecified' ? 'unspecified' : dto.region === 'overseas' ? 'overseas' : 'domestic';
    const wbsCode = this.trimOptional(dto.wbsCode, 120) ?? '';
    return {
      year,
      businessType,
      industryLine,
      ownerName,
      region,
      wbsCode,
      monthlyRevenueAmounts: this.normalizeMonthlyInputAmounts(dto.monthlyRevenueAmounts, '월별 실적 매출'),
      monthlyCostAmounts: this.normalizeMonthlyInputAmounts(dto.monthlyCostAmounts, '월별 실적 원가'),
      memo: this.trimOptional(dto.memo, 1000) ?? undefined,
    };
  }

  private normalizePlanRowInput(dto: BmsBusinessPlanRowUpsertRequest): NormalizedBusinessPlanRowInput {
    const amount = (value: unknown, label: string) => {
      const normalized = Number(value);
      if (!Number.isSafeInteger(Math.round(normalized))) {
        throw new BadRequestException(`${label}은 안전한 원 단위 금액으로 입력해야 합니다.`);
      }
      return Math.round(normalized);
    };
    return {
      businessType: this.normalizeRequiredText(dto.businessType, '사업구분', 120),
      industryLine: this.normalizeRequiredText(dto.industryLine, '계열/산업', 120),
      ownerName: this.normalizeRequiredText(dto.ownerName, '담당자', 100),
      region: dto.region === 'unspecified' ? 'unspecified' : dto.region === 'overseas' ? 'overseas' : 'domestic',
      businessName: this.normalizeRequiredText(dto.businessName, '사업명', 200),
      customerName: this.trimOptional(dto.customerName, 200) ?? '',
      wbsCode: this.trimOptional(dto.wbsCode, 120) ?? '',
      monthlyRevenueAmounts: this.normalizeSignedMonthlyPlanAmounts(dto.monthlyRevenueAmounts, '월별 계획 매출'),
      monthlyExternalCostAmounts: this.normalizeSignedMonthlyPlanAmounts(dto.monthlyExternalCostAmounts, '월별 계획 외부원가'),
      nextYearRevenueAmount: amount(dto.nextYearRevenueAmount, '차년도 계획 매출'),
      nextYearExternalCostAmount: amount(dto.nextYearExternalCostAmount, '차년도 계획 외부원가'),
      followingYearRevenueAmount: amount(dto.followingYearRevenueAmount, '차차년도 계획 매출'),
      followingYearExternalCostAmount: amount(dto.followingYearExternalCostAmount, '차차년도 계획 외부원가'),
      memo: this.trimOptional(dto.memo, 1000) ?? undefined,
    };
  }

  private normalizeListQuery(query: BmsBusinessPlanListQuery): Required<BmsBusinessPlanListQuery> {
    const rawYear = Number(query.baseYear ?? 0);
    const baseYear = Number.isFinite(rawYear) && rawYear >= 2000 ? Math.trunc(rawYear) : 0;
    const rawStatus = query.status ?? 'all';
    const status = rawStatus === 'draft' || rawStatus === 'confirmed' ? rawStatus : 'all';
    return {
      ownerOrganizationId: query.ownerOrganizationId ?? '',
      baseYear,
      status,
      search: query.search?.trim() ?? '',
    };
  }

  private normalizeCarryForwardSourceBaseYear(value: number | undefined, targetBaseYear: number): number {
    const fallback = targetBaseYear - 1;
    const rawYear = Number(value ?? fallback);
    const sourceBaseYear = Number.isFinite(rawYear) && rawYear >= 2000 ? Math.trunc(rawYear) : fallback;
    if (sourceBaseYear >= targetBaseYear) {
      throw new BadRequestException('전년 이월 원천 기준년도는 새 기준년도보다 이전이어야 합니다.');
    }
    return sourceBaseYear;
  }

  private normalizePlanName(value: string | undefined, baseYear: number, suffix = 'Snapshot'): string {
    const normalized = value?.trim();
    if (normalized) {
      return normalized.slice(0, 200);
    }
    return `${baseYear} BMS 사업계획 ${suffix}`;
  }

  private trimOptional(value: string | undefined, maxLength: number): string | null {
    const normalized = value?.trim();
    return normalized ? normalized.slice(0, maxLength) : null;
  }

  private normalizeRequiredText(value: string | undefined, label: string, maxLength: number): string {
    const normalized = value?.trim();
    if (!normalized) {
      throw new BadRequestException(`${label}을 입력해야 합니다.`);
    }
    return normalized.slice(0, maxLength);
  }

  private createBusinessPlanCode(baseYear: number, version: number): string {
    const suffix = randomUUID().slice(0, 8).toUpperCase();
    return `BP-${baseYear}-V${String(version).padStart(3, '0')}-${suffix}`;
  }

  private createBusinessPlanLineCode(key: string, year: number): string {
    const normalized = key
      .replace(/[^a-zA-Z0-9가-힣]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 44);
    return `${normalized || 'line'}-${year}-${randomUUID().slice(0, 8)}`;
  }

  private createBusinessPlanGroupKey(seed: {
    businessType: string;
    industryLine: string;
    ownerName: string;
    region: Exclude<BmsBusinessPlanPreviewRegion, 'all'>;
  }): string {
    return [
      seed.businessType.trim() || '미분류 사업',
      seed.industryLine.trim() || '미분류 계열',
      seed.ownerName.trim() || '담당 미지정',
      seed.region,
    ].join('::');
  }

  private toBusinessPlanStatus(value: string, confirmed: boolean): BmsBusinessPlanStatus {
    if (confirmed || value === 'confirmed') {
      return 'confirmed';
    }
    return 'draft';
  }

  private toPreviewRegion(value: string): BmsBusinessPlanPreviewRegion {
    return value === 'domestic' || value === 'overseas' || value === 'unspecified' ? value : 'all';
  }

  private toLineRegion(value: string): Exclude<BmsBusinessPlanPreviewRegion, 'all'> {
    return value === 'unspecified' ? 'unspecified' : value === 'overseas' ? 'overseas' : 'domestic';
  }

  private toNumber(value: bigint | number | null | undefined): number {
    if (typeof value === 'bigint') {
      return Number(value);
    }
    return Number(value ?? 0);
  }

  private normalizeMonthlyRevenueAmounts(value: unknown): number[] {
    return this.normalizeSignedMonthlyPlanAmounts(value, '월별 계획 매출');
  }

  private normalizeMonthlyExternalCostAmounts(value: unknown): number[] {
    return this.normalizeSignedMonthlyPlanAmounts(value, '월별 계획 외부원가');
  }

  private normalizeSignedMonthlyPlanAmounts(value: unknown, label: string): number[] {
    if (!Array.isArray(value) || value.length !== 12) {
      throw new BadRequestException(`${label}은 1월부터 12월까지 12개 숫자로 입력해야 합니다.`);
    }
    const amounts = value.map((item) => {
      const amount = Number(item);
      if (!Number.isSafeInteger(Math.round(amount))) {
        throw new BadRequestException(`${label}은 숫자만 입력할 수 있습니다.`);
      }
      return Math.round(amount);
    });
    sumPlanWon(amounts, label);
    return amounts;
  }

  private normalizeMonthlyInputAmounts(value: unknown, label: string): number[] {
    if (!Array.isArray(value) || value.length !== 12) {
      throw new BadRequestException(`${label}은 1월부터 12월까지 12개 숫자로 입력해야 합니다.`);
    }
    return value.map((item) => {
      const amount = Number(item);
      if (!Number.isFinite(amount) || amount < 0) {
        throw new BadRequestException(`${label}은 0 이상의 숫자만 입력할 수 있습니다.`);
      }
      return Math.round(amount);
    });
  }

  private normalizeMonthlyAmounts(value: unknown, fallbackTotal: bigint | number): number[] {
    const amounts = this.tryParseMonthlyAmounts(value);
    return amounts ?? this.distributeAnnualAmount(this.toNumber(fallbackTotal));
  }

  private resolveMonthlyPlanRevenueAmounts(row: BmsBusinessPlanLineLedgerRow): {
    amounts: number[];
    mode: BmsBusinessPlanLine['monthlyPlanInputMode'];
  } {
    const manual = this.tryParseMonthlyRevenueAmounts(row.planMonthlyRevenueAmounts);
    if (manual) {
      return {
        amounts: manual,
        mode: 'manual',
      };
    }
    return {
      amounts: this.distributeAnnualAmount(this.toNumber(row.planCandidateAmount)),
      mode: 'distributed',
    };
  }

  private resolveMonthlyPlanExternalCostAmounts(row: BmsBusinessPlanLineLedgerRow): {
    amounts: number[];
    mode: BmsBusinessPlanLine['monthlyPlanExternalCostInputMode'];
  } {
    const manual = this.tryParseMonthlyAmounts(row.planMonthlyExternalCostAmounts);
    if (manual) {
      return { amounts: manual, mode: 'manual' };
    }
    return {
      amounts: this.distributeAnnualAmount(this.toNumber(row.planExternalCostAmount)),
      mode: 'distributed',
    };
  }

  private tryParseMonthlyRevenueAmounts(value: unknown): number[] | null {
    return this.tryParseMonthlyAmounts(value);
  }

  private tryParseMonthlyAmounts(value: unknown): number[] | null {
    if (!Array.isArray(value) || value.length !== 12) {
      return null;
    }
    const amounts = value.map((item) => Number(item));
    if (amounts.some((amount) => !Number.isFinite(amount))) {
      return null;
    }
    return amounts.map((amount) => Math.round(amount));
  }

  private createEmptyYear(year: number): BmsBusinessPlanPreviewYear {
    return {
      year,
      pipelineAmount: 0,
      contractPlanAmount: 0,
      contractActualAmount: 0,
      planCandidateAmount: 0,
      actualGapAmount: 0,
    };
  }

  private createPerformanceMonth(month: number): BmsBusinessPlanPerformanceMonth {
    return {
      month,
      planRevenueAmount: 0,
      planCostAmount: 0,
      planMarginAmount: 0,
      actualRevenueAmount: 0,
      actualCostAmount: 0,
      actualMarginAmount: 0,
      revenueGapAmount: 0,
      costGapAmount: 0,
      marginGapAmount: 0,
    };
  }

  private finalizePerformanceMonth(month: BmsBusinessPlanPerformanceMonth): BmsBusinessPlanPerformanceMonth {
    const planMarginAmount = month.planRevenueAmount - month.planCostAmount;
    const actualMarginAmount = month.actualRevenueAmount - month.actualCostAmount;
    return {
      ...month,
      planMarginAmount,
      actualMarginAmount,
      revenueGapAmount: month.actualRevenueAmount - month.planRevenueAmount,
      costGapAmount: month.actualCostAmount - month.planCostAmount,
      marginGapAmount: actualMarginAmount - planMarginAmount,
    };
  }

  private distributeAnnualAmount(amount: number): number[] {
    const roundedAmount = Math.round(amount);
    const baseAmount = Math.trunc(roundedAmount / 12);
    let remainder = roundedAmount - (baseAmount * 12);

    return Array.from({ length: 12 }, () => {
      const adjustment = remainder > 0 ? 1 : remainder < 0 ? -1 : 0;
      remainder -= adjustment;
      return baseAmount + adjustment;
    });
  }

  private toYear(value: string): number | null {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return null;
    }
    return date.getFullYear();
  }

  private toMonthInYear(value: string, year: number): number | null {
    const date = new Date(value);
    if (Number.isNaN(date.getTime()) || date.getFullYear() !== year) {
      return null;
    }
    return date.getMonth() + 1;
  }

  private toSortedUniqueOptions(values: string[]): string[] {
    return [...new Set(values.map((value) => value.trim()).filter(Boolean))]
      .sort((left, right) => left.localeCompare(right, 'ko-KR'));
  }
}
