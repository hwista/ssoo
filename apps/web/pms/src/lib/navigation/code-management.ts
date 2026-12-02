import type { CodeGroup } from '@ssoo/types/common';
import { PMS_CODE_MANAGEMENT_PATH } from '@/lib/constants/routes';

export function getPmsCodeGroup(path: string): string {
  return new URLSearchParams(path.split('?')[1] ?? '').get('codeGroup')?.trim() ?? '';
}

export function getPmsCodeManagementPath(codeGroup: string): string {
  const query = new URLSearchParams();
  if (codeGroup) query.set('codeGroup', codeGroup);
  return `${PMS_CODE_MANAGEMENT_PATH}${query.size ? `?${query}` : ''}`;
}

export function getPmsCodeRouteEntry(path: string) {
  if (path.split('?')[0] !== PMS_CODE_MANAGEMENT_PATH) return null;
  return {
    menuCode: 'admin.code', menuId: 'admin.code', title: 'PMS 코드 관리',
    path: getPmsCodeManagementPath(getPmsCodeGroup(path)),
    icon: 'Database', closable: true, activate: true,
  };
}

export function canManagePmsCodeGroup(groups: readonly CodeGroup[], codeGroup: string): boolean {
  return groups.some(group => group.codeGroup === codeGroup && group.owner === 'pms');
}

export function getCodeOwnerDestination(codeGroup: string, owner: string | undefined) {
  const query = new URLSearchParams({ codeGroup });
  if (owner === 'pms') return null;
  if (owner === 'bms') return { sourceApp: 'bms' as const, path: `/operations/settings?view=codes&${query}`, label: 'BMS 업무 코드 관리' };
  return { sourceApp: 'admin' as const, path: `/codes?${query}`, label: owner === 'platform' ? 'Admin 공통 코드 관리' : 'Admin 코드 소유 확인' };
}
