export type AttachmentCategory = 'document' | 'office' | 'text' | 'image' | 'web';

export interface AttachmentTypeInfo {
  ext: string;
  mime: string;
  category: AttachmentCategory;
}

export const ATTACHMENT_TYPES: AttachmentTypeInfo[] = [
  { ext: '.pdf', mime: 'application/pdf', category: 'document' },
  { ext: '.doc', mime: 'application/msword', category: 'office' },
  { ext: '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', category: 'office' },
  { ext: '.xls', mime: 'application/vnd.ms-excel', category: 'office' },
  { ext: '.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', category: 'office' },
  { ext: '.ppt', mime: 'application/vnd.ms-powerpoint', category: 'office' },
  { ext: '.pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', category: 'office' },
  { ext: '.txt', mime: 'text/plain', category: 'text' },
  { ext: '.md', mime: 'text/markdown', category: 'text' },
  { ext: '.csv', mime: 'text/csv', category: 'text' },
  { ext: '.json', mime: 'application/json', category: 'text' },
  { ext: '.xml', mime: 'application/xml', category: 'text' },
  { ext: '.yaml', mime: 'application/x-yaml', category: 'text' },
  { ext: '.yml', mime: 'application/x-yaml', category: 'text' },
  { ext: '.log', mime: 'text/plain', category: 'text' },
  { ext: '.png', mime: 'image/png', category: 'image' },
  { ext: '.jpg', mime: 'image/jpeg', category: 'image' },
  { ext: '.jpeg', mime: 'image/jpeg', category: 'image' },
  { ext: '.gif', mime: 'image/gif', category: 'image' },
  { ext: '.webp', mime: 'image/webp', category: 'image' },
  { ext: '.svg', mime: 'image/svg+xml', category: 'web' },
  { ext: '.html', mime: 'text/html', category: 'web' },
  { ext: '.htm', mime: 'text/html', category: 'web' },
];

export const ATTACHMENT_ALLOWED_EXTENSIONS = new Set(ATTACHMENT_TYPES.map((item) => item.ext));
// 브라우저가 스크립트를 실행할 수 있는 형식은 항상 다운로드로 제공한다(.xml은 XHTML 네임스페이스로 스크립트 실행 가능).
export const ACTIVE_CONTENT_ATTACHMENT_EXTENSIONS = new Set(['.html', '.htm', '.svg', '.xml']);
// 첨부 응답 CSP. PDF는 sandbox가 있으면 Chrome 내장 뷰어가 열리지 않아 제외하고 기존 동작(CSP 없음)을 유지한다.
export const ATTACHMENT_SANDBOX_CSP = "sandbox; default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'";
export const ATTACHMENT_STORAGE_DIR = '_assets/attachments';
export const IMAGE_STORAGE_DIR = '_assets/images';
export const REFERENCE_STORAGE_DIR = '_assets/references';
export const IMAGE_ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

export const MAX_EXTRACTED_TEXT_LENGTH = 12_000;
export const MAX_EXTRACTED_IMAGES = 5;
export const MAX_EXTRACTED_IMAGE_SIZE = 1 * 1024 * 1024;
export const PDF_MAX_RENDER_PAGES = 3;
export const PDF_RENDER_SCALE = 1.0;
// 압축 해제 폭탄 방지: zip 기반 문서(docx·xlsx·pptx)의 중앙 디렉터리에 적힌 해제 후 합계 상한.
export const MAX_ZIP_UNCOMPRESSED_BYTES = 100 * 1024 * 1024;
// 렌더링할 PDF 페이지 한 장의 픽셀 상한(기본 배율 기준 A4 약 50만 픽셀의 수십 배).
export const PDF_MAX_RENDER_PIXELS = 25_000_000;
export const EXTRACTABLE_IMAGE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
]);

export function getMimeType(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf('.');
  const ext = lastDotIndex >= 0 ? fileName.slice(lastDotIndex).toLowerCase() : '';
  const info = ATTACHMENT_TYPES.find((item) => item.ext === ext);
  return info?.mime ?? 'application/octet-stream';
}

export function getFileExtension(fileName: string): string {
  const lastDotIndex = fileName.lastIndexOf('.');
  return lastDotIndex >= 0 ? fileName.slice(lastDotIndex).toLowerCase() : '';
}

export function isActiveContentAttachment(fileName: string): boolean {
  return ACTIVE_CONTENT_ATTACHMENT_EXTENSIONS.has(getFileExtension(fileName));
}

export function resolveAttachmentContentSecurityPolicy(contentType: string): string | null {
  return contentType === 'application/pdf' ? null : ATTACHMENT_SANDBOX_CSP;
}

export function resolveAttachmentDisposition(fileName: string, download?: string): 'attachment' | 'inline' {
  return download === '1' || isActiveContentAttachment(fileName) ? 'attachment' : 'inline';
}

export function formatContentDisposition(disposition: 'attachment' | 'inline', fileName: string): string {
  const fallbackName = fileName
    .normalize('NFKD')
    .replace(/[^\x20-\x7E]/g, '_')
    .replace(/["\\/;]/g, '_')
    .trim() || 'download.bin';
  const encodedFileName = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename="${fallbackName}"; filename*=UTF-8''${encodedFileName}`;
}
