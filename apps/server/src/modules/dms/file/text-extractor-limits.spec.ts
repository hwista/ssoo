import fs from 'node:fs';
import { createRequire } from 'node:module';
import JSZip from 'jszip';
import { extractTextFromFile, readZipUncompressedTotal } from './text-extractor.js';
import { MAX_ZIP_UNCOMPRESSED_BYTES } from './file.constants.js';

const nodeRequire = createRequire(import.meta.url);
const fixtureRoot = new URL('../../../../test/fixtures/office-zip/', import.meta.url);

function legacyXls(): Buffer {
  const XLSX = nodeRequire('xlsx');
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([['품목', '수량', '단가'], ['서버 라이선스', 2, 150000]]), '견적');
  return XLSX.write(workbook, { bookType: 'biff8', type: 'buffer' }) as Buffer;
}

/** 중앙 디렉터리의 해제 후 크기를 부풀린 zip(해제 폭탄 흉내). */
async function inflatedZip(): Promise<Buffer> {
  const zip = new JSZip();
  zip.file('xl/worksheets/sheet1.xml', 'x'.repeat(100));
  const buffer = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
  const central = buffer.indexOf(Buffer.from([0x50, 0x4b, 0x01, 0x02]));
  buffer.writeUInt32LE(MAX_ZIP_UNCOMPRESSED_BYTES + 1, central + 24);
  return buffer;
}

describe('R5-S1·R5-S4 text extraction limits', () => {
  it('reads legacy .xls (BIFF, not zip) text instead of failing on the zip image step', async () => {
    const result = await extractTextFromFile(legacyXls(), 'quote.xls');
    expect(result.unsupportedReason).toBeUndefined();
    expect(result.text).toContain('서버 라이선스');
    expect(result.images).toEqual([]);
  });

  it('skips images in text-only mode and keeps the same text', async () => {
    const buffer = fs.readFileSync(new URL('sheet.xlsx', fixtureRoot));
    const full = await extractTextFromFile(buffer, 'sheet.xlsx');
    const textOnly = await extractTextFromFile(buffer, 'sheet.xlsx', { textOnly: true });
    expect(full.images.length).toBeGreaterThan(0);
    expect(textOnly).toEqual({ text: full.text, images: [] });
  });

  it('reads the uncompressed total from the central directory before inflating', async () => {
    const buffer = fs.readFileSync(new URL('sheet.xlsx', fixtureRoot));
    const total = readZipUncompressedTotal(buffer);
    const zip = await JSZip.loadAsync(buffer);
    let inflated = 0;
    for (const entry of Object.values(zip.files)) if (!entry.dir) inflated += (await entry.async('nodebuffer')).length;
    expect(total).toBe(inflated);
    expect(readZipUncompressedTotal(Buffer.from('PK\u0003\u0004 not a real zip'))).toBe(Number.POSITIVE_INFINITY);
  });

  it('refuses zip documents whose declared uncompressed size exceeds the limit', async () => {
    const result = await extractTextFromFile(await inflatedZip(), 'bomb.xlsx');
    expect(result).toEqual({ text: '', images: [], unsupportedReason: 'too-large' });
  });
});
