/** CRM 내부인력 단가. 금액은 원/M·M(월 단가)이다. */
export interface CrmLaborUnitPrice {
  id: string;
  year: number;
  /** common `labor_grade` 업무 코드값 */
  laborGradeCode: string;
  standardCostAmount: number;
  siPriceAmount: number;
  memo: string | null;
  updatedAt: string;
}

export interface CrmLaborUnitPriceCreateInput {
  year: number;
  laborGradeCode: string;
  standardCostAmount: number;
  siPriceAmount: number;
  memo?: string;
}

export interface CrmLaborUnitPriceUpdateInput {
  standardCostAmount: number;
  siPriceAmount: number;
  memo?: string;
}
