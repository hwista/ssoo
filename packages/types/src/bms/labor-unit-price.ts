/** BMS 내부인력 단가. 금액은 원/M·M(월 단가)이다. */
export interface BmsLaborUnitPrice {
  id: string;
  year: number;
  /** common `labor_grade` 업무 코드값 */
  laborGradeCode: string;
  standardCostAmount: number;
  siPriceAmount: number;
  memo: string | null;
  updatedAt: string;
}

export interface BmsLaborUnitPriceCreateInput {
  year: number;
  laborGradeCode: string;
  standardCostAmount: number;
  siPriceAmount: number;
  memo?: string;
}

export interface BmsLaborUnitPriceUpdateInput {
  standardCostAmount: number;
  siPriceAmount: number;
  memo?: string;
}
