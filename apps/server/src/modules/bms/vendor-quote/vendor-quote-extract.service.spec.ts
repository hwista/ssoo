import { jest } from '@jest/globals';
import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { UnprocessableEntityException } from '@nestjs/common';
import { VendorQuoteExtractService } from './vendor-quote-extract.service.js';
import type { AiModelGatewayService, AiModelGatewayGenerateResult } from '../../common/ai-index/ai-model-gateway.service.js';

const nodeRequire = createRequire(import.meta.url);

function legacyXls(): Buffer {
  const XLSX = nodeRequire('xlsx');
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['품목', '수량', '단가'], ['서버 라이선스', 2, 150000]]), '견적');
  return XLSX.write(workbook, { bookType: 'biff8', type: 'buffer' }) as Buffer;
}

async function inflatedZip(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('xl/worksheets/sheet1.xml', 'x'.repeat(100));
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  buffer.writeUInt32LE(200 * 1024 * 1024, buffer.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02])) + 24);
  return buffer;
}

describe('R5-S1·R5-S4 vendor quote extraction uses text-only parsing', () => {
  const generateText = jest.fn<AiModelGatewayService['generateText']>();
  const gateway = { getStatus: () => ({ ready: true }), generateText } as unknown as AiModelGatewayService;
  const service = new VendorQuoteExtractService(gateway);

  beforeEach(() => generateText.mockReset());

  it('sends legacy .xls text to the AI step', async () => {
    generateText.mockResolvedValue({
      text: '{"vendorName":null,"quoteDate":null,"totalAmount":300000,"items":[{"label":"서버 라이선스","quantity":2,"unitPrice":150000,"amount":300000,"category":"product"}]}',
    } as AiModelGatewayGenerateResult);
    const buffer = legacyXls();
    const result = await service.extract({ buffer, originalname: 'quote.xls', size: buffer.length }, '7');
    expect(generateText).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(generateText.mock.calls[0][0])).toContain('서버 라이선스');
    expect(result.items).toHaveLength(1);
  });

  it('R5-S5 limits AI calls per user and does not count other users', async () => {
    generateText.mockResolvedValue({
      text: '{"vendorName":null,"quoteDate":null,"totalAmount":1,"items":[{"label":"a","quantity":null,"unitPrice":null,"amount":1,"category":"product"}]}',
    } as AiModelGatewayGenerateResult);
    const limited = new VendorQuoteExtractService(gateway);
    const buffer = legacyXls();
    for (let index = 0; index < 10; index += 1) await limited.extract({ buffer, originalname: 'quote.xls', size: buffer.length }, '41');
    await expect(limited.extract({ buffer, originalname: 'quote.xls', size: buffer.length }, '41'))
      .rejects.toMatchObject({ status: 429 });
    await expect(limited.extract({ buffer, originalname: 'quote.xls', size: buffer.length }, '42')).resolves.toBeDefined();
    expect(generateText).toHaveBeenCalledTimes(11);
  });

  it('rejects an inflated zip before calling the AI', async () => {
    const buffer = await inflatedZip();
    await expect(service.extract({ buffer, originalname: 'bomb.xlsx', size: buffer.length }, '7'))
      .rejects.toThrow(new UnprocessableEntityException('견적서 파일의 내용이 너무 커서 읽을 수 없습니다. 견적 품목이 있는 시트만 남긴 파일로 다시 올려 주세요.'));
    expect(generateText).not.toHaveBeenCalled();
  });
});
