/** 업체 견적서 품목을 옮길 수 있는 원가 구분 */
export type BmsVendorQuoteCostCategory = 'product' | 'external-cost';

/** 업체 견적서에서 뽑은 품목 한 줄 (저장 전 미리보기용) */
export interface BmsVendorQuoteItem {
  label: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  category: BmsVendorQuoteCostCategory;
}

/** 업체 견적서 불러오기 결과. 서버는 저장하지 않고, 사용자가 확인한 품목만 원가 라인으로 옮긴다. */
export interface BmsVendorQuoteExtractResult {
  fileName: string;
  vendorName?: string;
  quoteDate?: string;
  /** 견적서에 적힌 VAT 별도 합계 */
  totalAmount?: number;
  /** 뽑은 품목 금액 합계 */
  itemsAmount: number;
  items: BmsVendorQuoteItem[];
  warnings: string[];
}
