/** Public search/notification entry; the document view still owns data access. */
export function parseDmsDocumentEntryPath(pathname: string): string | null {
  if (!pathname.startsWith('/doc/')) return null;
  let documentPath: string;
  try {
    documentPath = decodeURIComponent(pathname.slice('/doc/'.length));
  } catch {
    return null;
  }
  if (!documentPath || ['new', 'new-doc', 'new-template', 'new-ai-summary'].includes(documentPath) || /[\\\u0000-\u001f\u007f]/.test(documentPath)) return null;
  const segments = documentPath.split('/');
  if (segments.some((segment) => !segment || segment === '.' || segment === '..')) return null;
  return documentPath;
}
