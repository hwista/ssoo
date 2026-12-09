'use client';
import { SharedApplicationNavigationManagement } from '@ssoo/web-auth';
import { SsooWorkspacePage } from '@ssoo/web-shell';
export function MenuManagementPage() {
  return <SsooWorkspacePage title="PMS 메뉴 관리" scrollBody><SharedApplicationNavigationManagement application="pms" /></SsooWorkspacePage>;
}
