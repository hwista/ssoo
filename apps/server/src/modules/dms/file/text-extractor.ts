import JSZip from 'jszip';
import { createRequire } from 'node:module';
import { extname } from 'node:path';
import { configService } from '../runtime/dms-config.service.js';
import { createDmsLogger } from '../runtime/dms-logger.js';
import {
  MAX_EXTRACTED_TEXT_LENGTH,
  MAX_EXTRACTED_IMAGES,
  MAX_EXTRACTED_IMAGE_SIZE,
  EXTRACTABLE_IMAGE_MIMES,
  PDF_MAX_RENDER_PAGES,
  PDF_RENDER_SCALE,
  MAX_ZIP_UNCOMPRESSED_BYTES,
  PDF_MAX_RENDER_PIXELS,
} from './file.constants.js';

const logger = createDmsLogger('DmsTextExtractor');
const nodeRequire = createRequire(import.meta.url);

export interface ExtractedImage {
  base64: string;
  mimeType: string;
  name: string;
  size: number;
}

export interface ExtractionResult {
  text: string;
  images: ExtractedImage[];
  warningReason?: string;
  unsupportedReason?: string;
  protectedMarkerDetected?: boolean;
}

export interface ExtractionOptions {
  /** 이미지(문서 안 그림·PDF 페이지 렌더)를 만들지 않고 글자만 뽑는다. 견적서처럼 글자만 쓰는 호출용. */
  textOnly?: boolean;
}

const MIN_USABLE_TEXT_LENGTH = 50;
const PROTECTED_PDF_MARKERS = [
  'MicrosoftIRMServices',
  'EncryptedPayload',
  'Protected PDF',
  'Microsoft Information Rights Management',
  'Information Rights Management',
  'MSIP_Label',
  'mip_label',
];

const IRM_WRAPPER_TEXT_PATTERNS = [
  /Microsoft\s+Information\s+Rights\s+Management/i,
  /Information\s+Rights\s+Management/i,
  /MicrosoftIRMServices/i,
  /EncryptedPayload/i,
  /Protected\s+PDF/i,
  /보호된?\s*(PDF|문서)/i,
  /권한\s*관리/i,
];

function getExtractionConfig() {
  try {
    const cfg = configService.getConfig().extraction;
    if (cfg) {
      return {
        maxTextLength: cfg.maxTextLength ?? MAX_EXTRACTED_TEXT_LENGTH,
        maxImages: cfg.maxImages ?? MAX_EXTRACTED_IMAGES,
        maxImageSize: (cfg.maxImageSizeMb ?? 1) * 1024 * 1024,
        pdfMaxRenderPages: cfg.pdfMaxRenderPages ?? PDF_MAX_RENDER_PAGES,
        pdfRenderScale: cfg.pdfRenderScale ?? PDF_RENDER_SCALE,
      };
    }
  } catch {
    // ConfigService 미초기화 시 폴백
  }

  return {
    maxTextLength: MAX_EXTRACTED_TEXT_LENGTH,
    maxImages: MAX_EXTRACTED_IMAGES,
    maxImageSize: MAX_EXTRACTED_IMAGE_SIZE,
    pdfMaxRenderPages: PDF_MAX_RENDER_PAGES,
    pdfRenderScale: PDF_RENDER_SCALE,
  };
}

const ZIP_LOCAL_HEADER = 0x04034b50;
const ZIP_END_OF_CENTRAL_DIRECTORY = 0x06054b50;
const ZIP_CENTRAL_FILE_HEADER = 0x02014b50;

function isZipBuffer(buffer: Buffer): boolean {
  return buffer.length >= 4 && buffer.readUInt32LE(0) === ZIP_LOCAL_HEADER;
}

/**
 * zip 중앙 디렉터리에 적힌 항목별 해제 후 크기의 합. 해제하기 전에 읽는다.
 * 중앙 디렉터리를 찾지 못하거나 zip64(크기 0xFFFFFFFF)이면 Infinity를 돌려 상한 초과로 다룬다.
 */
export function readZipUncompressedTotal(buffer: Buffer): number {
  const searchStart = Math.max(0, buffer.length - 22 - 0xffff);
  for (let offset = buffer.length - 22; offset >= searchStart; offset -= 1) {
    if (buffer.readUInt32LE(offset) !== ZIP_END_OF_CENTRAL_DIRECTORY) continue;
    const entryCount = buffer.readUInt16LE(offset + 10);
    let cursor = buffer.readUInt32LE(offset + 16);
    let total = 0;
    for (let index = 0; index < entryCount; index += 1) {
      if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== ZIP_CENTRAL_FILE_HEADER) return Number.POSITIVE_INFINITY;
      const size = buffer.readUInt32LE(cursor + 24);
      if (size === 0xffffffff) return Number.POSITIVE_INFINITY;
      total += size;
      cursor += 46 + buffer.readUInt16LE(cursor + 28) + buffer.readUInt16LE(cursor + 30) + buffer.readUInt16LE(cursor + 32);
    }
    return total;
  }
  return Number.POSITIVE_INFINITY;
}

export async function extractTextFromFile(
  buffer: Buffer,
  fileName: string,
  options: ExtractionOptions = {},
): Promise<ExtractionResult> {
  const ext = extname(fileName).toLowerCase();
  const cfg = { ...getExtractionConfig(), textOnly: options.textOnly === true };
  const protectedMarkerDetected = ext === '.pdf' && hasProtectedPdfMarker(buffer);

  if (isZipBuffer(buffer) && readZipUncompressedTotal(buffer) > MAX_ZIP_UNCOMPRESSED_BYTES) {
    logger.warn('압축 해제 크기 상한 초과로 추출하지 않음', { fileName, ext, size: buffer.length });
    return { text: '', images: [], unsupportedReason: 'too-large' };
  }

  try {
    switch (ext) {
      case '.pdf':
        return await extractPdf(buffer, cfg);
      case '.doc':
      case '.docx':
        return await extractDocx(buffer, cfg);
      case '.ppt':
      case '.pptx':
        return await extractOfficeZip(buffer, 'ppt/media/', extractPptxText, cfg);
      case '.xls':
        // 옛 엑셀(BIFF)은 zip이 아니라 그림을 꺼낼 수 없다. 글자는 SheetJS가 읽는다. 확장자만 .xls인 zip은 xlsx처럼 다룬다.
        if (!isZipBuffer(buffer)) {
          return { text: extractXlsxText(buffer, cfg), images: [] };
        }
        return await extractOfficeZip(buffer, 'xl/media/', extractXlsxText, cfg);
      case '.xlsx':
        return await extractOfficeZip(buffer, 'xl/media/', extractXlsxText, cfg);
      case '.txt':
      case '.md':
      case '.json':
      case '.csv':
      case '.xml':
      case '.yaml':
      case '.yml':
      case '.log':
      case '.html':
      case '.htm':
        return { text: buffer.toString('utf-8').slice(0, cfg.maxTextLength), images: [] };
      default:
        return { text: '', images: [], unsupportedReason: 'unsupported-file-type' };
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const unsupportedReason = protectedMarkerDetected ? 'protected-pdf' : 'extraction-error';
    logger.error('텍스트 추출 실패', undefined, {
      fileName,
      ext,
      error: message,
      unsupportedReason,
      protectedMarkerDetected,
    });
    return { text: '', images: [], unsupportedReason, protectedMarkerDetected };
  }
}

interface ExtractionCfg {
  maxTextLength: number;
  maxImages: number;
  maxImageSize: number;
  pdfMaxRenderPages: number;
  pdfRenderScale: number;
  textOnly: boolean;
}

interface PdfRuntimeGlobals {
  DOMMatrix?: unknown;
  DOMPoint?: unknown;
  Path2D?: unknown;
  ImageData?: unknown;
}

async function extractImagesFromZip(buffer: Buffer, mediaPrefix: string, cfg: ExtractionCfg): Promise<ExtractedImage[]> {
  if (cfg.textOnly) {
    return [];
  }
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files);
  const images: ExtractedImage[] = [];

  const mediaEntries = entries
    .filter((entry) => entry.name.startsWith(mediaPrefix))
    .sort((left, right) => left.name.localeCompare(right.name));

  for (const entry of mediaEntries) {
    if (images.length >= cfg.maxImages) {
      break;
    }

    const ext = extname(entry.name).toLowerCase();
    const mimeMap: Record<string, string> = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
    };
    const mimeType = mimeMap[ext];
    if (!mimeType || !EXTRACTABLE_IMAGE_MIMES.has(mimeType)) {
      continue;
    }

    const data = await entry.async('nodebuffer');
    if (data.length > cfg.maxImageSize) {
      continue;
    }

    images.push({
      base64: data.toString('base64'),
      mimeType,
      name: entry.name.split('/').pop() ?? entry.name,
      size: data.length,
    });
  }

  return images;
}

async function extractOfficeZip(
  buffer: Buffer,
  mediaPrefix: string,
  textFn: (buffer: Buffer, cfg: ExtractionCfg) => string | Promise<string>,
  cfg: ExtractionCfg,
): Promise<ExtractionResult> {
  return {
    text: await textFn(buffer, cfg),
    images: await extractImagesFromZip(buffer, mediaPrefix, cfg),
  };
}

function hasProtectedPdfMarker(buffer: Buffer, text = ''): boolean {
  const raw = `${buffer.toString('latin1', 0, Math.min(buffer.length, 1024 * 1024))}\n${text}`;
  const normalizedRaw = raw.toLowerCase();
  return PROTECTED_PDF_MARKERS.some((marker) => normalizedRaw.includes(marker.toLowerCase()));
}

function isIrmWrapperOnlyText(text: string): boolean {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) {
    return false;
  }

  const hasWrapperPattern = IRM_WRAPPER_TEXT_PATTERNS.some((pattern) => pattern.test(normalized));
  if (!hasWrapperPattern) {
    return false;
  }

  const textWithoutKnownWrapperWords = normalized
    .replace(/Microsoft/gi, ' ')
    .replace(/Information/gi, ' ')
    .replace(/Rights/gi, ' ')
    .replace(/Management/gi, ' ')
    .replace(/Services/gi, ' ')
    .replace(/EncryptedPayload/gi, ' ')
    .replace(/Protected/gi, ' ')
    .replace(/PDF/gi, ' ')
    .replace(/보호된?|문서|권한|관리|열람|암호화/gi, ' ')
    .replace(/[^a-z0-9가-힣]+/gi, ' ')
    .trim();

  return textWithoutKnownWrapperWords.length < MIN_USABLE_TEXT_LENGTH;
}

function isUsableExtraction(text: string, images: ExtractedImage[], protectedMarkerDetected: boolean): boolean {
  const trimmedText = text.trim();
  const hasUsableText = trimmedText.length >= MIN_USABLE_TEXT_LENGTH && !isIrmWrapperOnlyText(trimmedText);
  if (hasUsableText) {
    return true;
  }

  if (images.length > 0 && !isIrmWrapperOnlyText(trimmedText)) {
    return true;
  }

  return !protectedMarkerDetected && trimmedText.length > 0;
}

function finalizePdfExtraction(
  buffer: Buffer,
  text: string,
  images: ExtractedImage[],
): ExtractionResult {
  const protectedMarkerDetected = hasProtectedPdfMarker(buffer, text);
  const wrapperOnlyText = isIrmWrapperOnlyText(text);
  const usable = isUsableExtraction(text, images, protectedMarkerDetected);

  if (!usable) {
    return {
      text,
      images,
      unsupportedReason: protectedMarkerDetected || wrapperOnlyText ? 'protected-pdf' : 'empty-content',
      protectedMarkerDetected,
    };
  }

  return {
    text,
    images,
    warningReason: protectedMarkerDetected ? 'protected-pdf-detected' : undefined,
    protectedMarkerDetected,
  };
}

let pdfjsModuleDefined = false;

async function ensurePdfJsModule() {
  if (pdfjsModuleDefined) {
    return;
  }

  const runtimeGlobals = globalThis as typeof globalThis & PdfRuntimeGlobals;
  const canvas = await import('@napi-rs/canvas');
  if (!runtimeGlobals.DOMMatrix) runtimeGlobals.DOMMatrix = canvas.DOMMatrix;
  if (!runtimeGlobals.DOMPoint) runtimeGlobals.DOMPoint = canvas.DOMPoint;
  if (!runtimeGlobals.Path2D) runtimeGlobals.Path2D = canvas.Path2D;
  if (!runtimeGlobals.ImageData) runtimeGlobals.ImageData = canvas.ImageData;

  const { definePDFJSModule } = await import('unpdf');
  await definePDFJSModule(() => import('pdfjs-dist/legacy/build/pdf.mjs'));
  pdfjsModuleDefined = true;
}

async function extractPdf(buffer: Buffer, cfg: ExtractionCfg): Promise<ExtractionResult> {
  await ensurePdfJsModule();

  const { getDocumentProxy, extractText, renderPageAsImage } = await import('unpdf');
  const pdf = await getDocumentProxy(new Uint8Array(buffer));

  const { text: rawText } = await extractText(pdf, { mergePages: true });
  const text = (typeof rawText === 'string' ? rawText : '').slice(0, cfg.maxTextLength);

  const images: ExtractedImage[] = [];
  const maxPages = cfg.textOnly ? 0 : Math.min(pdf.numPages, cfg.pdfMaxRenderPages, cfg.maxImages);
  for (let index = 1; index <= maxPages; index += 1) {
    try {
      const viewport = (await pdf.getPage(index)).getViewport({ scale: cfg.pdfRenderScale });
      if (viewport.width * viewport.height > PDF_MAX_RENDER_PIXELS) {
        logger.warn(`PDF 페이지 ${index} 크기 상한 초과로 렌더링하지 않음`, { width: viewport.width, height: viewport.height });
        continue;
      }
      const pngArrayBuffer = await renderPageAsImage(pdf, index, {
        canvasImport: () => import('@napi-rs/canvas'),
        scale: cfg.pdfRenderScale,
      });
      const imageBuffer = Buffer.from(pngArrayBuffer);
      if (imageBuffer.length <= cfg.maxImageSize) {
        images.push({
          base64: imageBuffer.toString('base64'),
          mimeType: 'image/png',
          name: `page-${index}.png`,
          size: imageBuffer.length,
        });
      }
    } catch (pageError) {
      logger.warn(`PDF 페이지 ${index} 렌더링 실패`, {
        error: pageError instanceof Error ? pageError.message : String(pageError),
      });
    }
  }

  return finalizePdfExtraction(buffer, text, images);
}

async function extractDocx(buffer: Buffer, cfg: ExtractionCfg): Promise<ExtractionResult> {
  const mammoth = nodeRequire('mammoth') as {
    extractRawText: (options: { buffer: Buffer }) => Promise<{ value: string }>;
  };
  const result = await mammoth.extractRawText({ buffer });
  return {
    text: (result.value ?? '').slice(0, cfg.maxTextLength),
    images: await extractImagesFromZip(buffer, 'word/media/', cfg),
  };
}

function extractXlsxText(buffer: Buffer, cfg: ExtractionCfg): string {
  const XLSX = nodeRequire('xlsx');
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const parts: string[] = [];

  for (const sheetName of workbook.SheetNames as string[]) {
    const csv: string = XLSX.utils.sheet_to_csv(workbook.Sheets[sheetName]);
    if (csv.trim()) {
      parts.push(`[${sheetName}]\n${csv}`);
    }
  }

  return parts.join('\n---\n').slice(0, cfg.maxTextLength);
}

async function extractPptxText(buffer: Buffer, cfg: ExtractionCfg): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files);

  const slideEntries = entries
    .filter((entry) => /^ppt\/slides\/slide\d+\.xml$/i.test(entry.name))
    .sort((left, right) => {
      const leftValue = parseInt(left.name.match(/slide(\d+)/)?.[1] ?? '0', 10);
      const rightValue = parseInt(right.name.match(/slide(\d+)/)?.[1] ?? '0', 10);
      return leftValue - rightValue;
    });

  const parts: string[] = [];
  for (const entry of slideEntries) {
    const xml = await entry.async('string');
    const texts: string[] = [];
    const regex = /<a:t[^>]*>([\s\S]*?)<\/a:t>/g;
    let match: RegExpExecArray | null;
    match = regex.exec(xml);
    while (match !== null) {
      const value = match[1].trim();
      if (value) {
        texts.push(value);
      }
      match = regex.exec(xml);
    }

    if (texts.length > 0) {
      const slideNumber = entry.name.match(/slide(\d+)/)?.[1] ?? '?';
      parts.push(`[슬라이드 ${slideNumber}]\n${texts.join(' ')}`);
    }
  }

  return parts.join('\n\n').slice(0, cfg.maxTextLength);
}
