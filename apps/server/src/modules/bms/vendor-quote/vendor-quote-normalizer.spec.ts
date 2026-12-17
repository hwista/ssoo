import { normalizeVendorQuoteResponse, parseVendorQuoteJson, VENDOR_QUOTE_MAX_ITEMS } from './vendor-quote-normalizer.js';

describe('vendor quote normalizer', () => {
  it('reads JSON wrapped in code fences or prose', () => {
    expect(parseVendorQuoteJson('```json\n{"items":[]}\n```')).toEqual({ items: [] });
    expect(parseVendorQuoteJson('결과입니다: {"vendorName":"A"} 끝')).toEqual({ vendorName: 'A' });
    expect(() => parseVendorQuoteJson('품목 없음')).toThrow();
  });

  it('normalizes amounts, categories and totals', () => {
    const result = normalizeVendorQuoteResponse({
      vendorName: ' (주)공급사 ',
      quoteDate: '2026-12-01',
      totalAmount: '3,500,000',
      items: [
        { label: '서버 장비', quantity: 2, unitPrice: '1,000,000원', amount: null, category: 'product' },
        { label: '설치 용역', quantity: null, unitPrice: null, amount: 1500000, category: 'service' },
      ],
    }, '견적서.pdf');

    expect(result).toEqual({
      fileName: '견적서.pdf',
      vendorName: '(주)공급사',
      quoteDate: '2026-12-01',
      totalAmount: 3500000,
      itemsAmount: 3500000,
      items: [
        { label: '서버 장비', quantity: 2, unitPrice: 1000000, amount: 2000000, category: 'product' },
        { label: '설치 용역', quantity: undefined, unitPrice: undefined, amount: 1500000, category: 'external-cost' },
      ],
      warnings: [],
    });
  });

  it('drops negative and empty rows and warns about total mismatch', () => {
    const result = normalizeVendorQuoteResponse({
      totalAmount: 1000000,
      quoteDate: '12/01',
      items: [
        { label: '라이선스', amount: 900000, category: 'product' },
        { label: '특별 할인', amount: -100000 },
        { label: '', amount: 5000 },
        { label: '비고', amount: null },
        'invalid',
      ],
    }, 'quote.xlsx');

    expect(result.items).toEqual([{ label: '라이선스', quantity: undefined, unitPrice: undefined, amount: 900000, category: 'product' }]);
    expect(result.quoteDate).toBeUndefined();
    expect(result.warnings).toHaveLength(2);
    expect(result.warnings[0]).toContain('음수 금액 1건');
    expect(result.warnings[1]).toContain('900,000원');
  });

  it('caps the number of items', () => {
    const items = Array.from({ length: VENDOR_QUOTE_MAX_ITEMS + 5 }, (_, index) => ({ label: `품목 ${index}`, amount: 1000 }));
    const result = normalizeVendorQuoteResponse({ items }, 'many.csv');
    expect(result.items).toHaveLength(VENDOR_QUOTE_MAX_ITEMS);
    expect(result.itemsAmount).toBe(VENDOR_QUOTE_MAX_ITEMS * 1000);
    expect(result.warnings[0]).toContain(`${VENDOR_QUOTE_MAX_ITEMS}건`);
  });

  it('tolerates a non-object response', () => {
    expect(normalizeVendorQuoteResponse(null, 'x.pdf')).toEqual({ fileName: 'x.pdf', vendorName: undefined, quoteDate: undefined, totalAmount: undefined, itemsAmount: 0, items: [], warnings: [] });
  });
});
