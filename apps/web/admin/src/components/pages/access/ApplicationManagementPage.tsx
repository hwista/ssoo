'use client';
import { useAuthStore } from '@/stores/auth.store';

import { useState } from 'react';
import { resolveCommonSearchResultHref } from '@ssoo/web-auth';
import { SsooProgramLink, SsooGridLink, SsooDataWorkspacePage, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { NativeSelect } from '@ssoo/web-ui';
import { getAdminTabOptions, getAdminBreadcrumb } from '@/components/layout/navigation';
import { useTabStore } from '@/stores/tab.store';
import { readProgramContext, programPath } from './program-context';
import { ServiceGrantManagementPanel } from './ServiceGrantManagementPanel';

const applications = [
  { code: 'admin', name: '플랫폼 관리', responsibility: '공통 마스터·권한·계정·운영', policy: '공통 관리: 플랫폼 관리자. 신청·위임 승인: 허용 범위.' },
  { code: 'bms', name: '사업관리 시스템', responsibility: '고객·영업 업무와 도메인 설정' },
  { code: 'pms', name: '프로젝트 관리', responsibility: '프로젝트 업무와 도메인 설정' },
  { code: 'dms', name: '문서 관리', responsibility: '문서·지식 업무와 도메인 설정' },
  { code: 'sns', name: '협업', responsibility: '협업 업무와 도메인 설정' },
] as const;

export function ApplicationManagementPage({ view = 'catalog', path = '' }: { view?: 'grants' | 'catalog'; path?: string }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const openTab = useTabStore(state => state.openTab);
  const context = readProgramContext(path);
  const [service, setService] = useState(context.serviceCode ?? '');
  const openRelated = () => openTab(getAdminTabOptions(view === 'grants' ? '/applications' : '/service-grants'));
  if (view === 'grants') return <ServiceGrantManagementPanel key={service} standalone userId={context.userId} organizationId={context.organizationId} serviceCode={service || undefined}
    relatedAction={{ label: '애플리케이션 기준 열기', href: '/applications', variant: 'link', onClick: openRelated }}
    serviceFilterSlot={<NativeSelect aria-label="애플리케이션" value={service} onChange={event => setService(event.target.value)}><option value="">전체 업무 앱</option>{applications.filter(app => app.code !== 'admin').map(app => <option key={app.code} value={app.code}>{app.code.toUpperCase()} · {app.name}</option>)}</NativeSelect>} />;
  const columns: SsooDataGridColumnDef<(typeof applications)[number]>[] = [
    { id: 'actions', actions: 'single', header: '이용권', cell: ({ row: { original: app } }) => app.code === 'admin' ? '플랫폼 관리 권한' : <SsooProgramLink size="gridLink" href={programPath('/service-grants', { serviceCode: app.code })} onNavigate={() => openTab(getAdminTabOptions(programPath('/service-grants', { serviceCode: app.code })))}>{app.code.toUpperCase()} 이용권 관리</SsooProgramLink> },
    { id: 'name', accessorFn: app => `${app.code.toUpperCase()} · ${app.name}`, dataType: 'text', header: '식별자·이름', size: 200, minSize: 160, flex: 1, cell: ({ row: { original: app } }) => `${app.code.toUpperCase()} · ${app.name}` },
    { accessorKey: 'responsibility', header: '관리 책임', size: 180, minSize: 140, flex: 1, dataType: 'text', wrapText: true },
    { id: 'policy', accessorFn: app => 'policy' in app ? app.policy : '계정 활성 · 참여 승인 · 유효 이용권. 플랫폼 관리자는 관리 권한 적용.', dataType: 'text', header: '이용 정책', size: 280, minSize: 240, flex: 2, cell: ({ row: { original: app } }) => 'policy' in app ? app.policy : '계정 활성 · 참여 승인 · 유효 이용권. 플랫폼 관리자는 관리 권한 적용.' },
    { id: 'url', enableSorting: false, enableColumnFilter: false, header: '접속 경로', size: 180, minSize: 160, flex: 1, cell: ({ row: { original: app } }) => {
      const href = resolveCommonSearchResultHref({ sourceApp: app.code, target: { sourceApp: app.code, path: '/' } });
      return href ? <SsooGridLink asChild><a href={href} target="_blank" rel="noreferrer">{href}</a></SsooGridLink> : '접속 경로 설정 확인 필요';
    } },
  ];
  return <SsooDataWorkspacePage compact title="애플리케이션 기준" description="플랫폼 5개 앱의 관리 책임, 이용 정책과 접속 경로를 확인합니다. 앱 목록·접속 경로는 배포 설정을 따릅니다. 조직별 이용권 외에 남아 있는 플랫폼 전체 이용권도 확인해야 합니다."
    breadcrumbItems={getAdminBreadcrumb('/applications')}
    toolbar={{ actions: [{ label: '서비스 이용권 관리 열기', href: '/service-grants', variant: 'link', onClick: openRelated }] }}
    table={{ gridId: "admin.applications", preferenceScope: gridUserId, getRowId: (row) => row.code, enableColumnFilters: true, columns, data: [...applications], fitViewport: true, heightMode: 'fill' as const, density: 'comfortable' as const, mobileSummaryColumns: ['name', 'responsibility', 'actions', 'url'], enableSorting: true }} />;
}
