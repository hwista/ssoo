'use client';
import { SharedApplicationAccess } from '@ssoo/web-auth';
import { SsooWorkspacePage } from '@ssoo/web-shell';
export function RoleManagementPage() {
  return <SsooWorkspacePage title="PMS 역할·권한" scrollBody><SharedApplicationAccess application="pms" /></SsooWorkspacePage>;
}
