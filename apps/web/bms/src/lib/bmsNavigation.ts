import { defineSsooHomeEntry } from '@ssoo/web-shell';

export const BMS_HOME_ENTRY = defineSsooHomeEntry({ path: '/', pageTitle: '대시보드' });
export const BMS_OPPORTUNITY_WORKSPACE_PATH = '/opportunities';
export const BMS_OPPORTUNITY_WORKSPACE_TITLE = '영업기회 작업공간';

/** Legacy root queries are domain routes, except the explicit dashboard alias. */
export function normalizeBmsNavigationPath(path: string): string {
  const [withoutHash, hash] = path.split('#', 2);
  const [pathname = '/', search = ''] = withoutHash.split('?', 2);
  const params = new URLSearchParams(search);
  if (pathname !== '/' && pathname !== BMS_OPPORTUNITY_WORKSPACE_PATH) return path;
  if (params.get('sourceSurface') === 'dashboard') return BMS_HOME_ENTRY.path;
  if (pathname === '/' && params.size === 0) return BMS_HOME_ENTRY.path;
  return `${BMS_OPPORTUNITY_WORKSPACE_PATH}${search ? `?${search}` : ''}${hash ? `#${hash}` : ''}`;
}
