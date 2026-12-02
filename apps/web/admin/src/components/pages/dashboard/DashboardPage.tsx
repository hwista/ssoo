'use client';

import { SsooWorkspaceSection, SsooProgramLink, SsooContextHelp } from '@ssoo/web-shell';
import { SsooErrorNotice, SsooWorkspacePage, SsooWorkspaceSummary } from '@ssoo/web-shell';
import { useAdminStats } from '@/hooks/queries/useStats';
import { Button } from '@ssoo/web-ui';
import { ADMIN_NAV_GROUPS, getAdminTabOptions, getAdminBreadcrumb } from '@/components/layout/navigation';
import { useTabStore } from '@/stores/tab.store';
import { LaunchReadinessPanel } from './LaunchReadinessPanel';

export default function DashboardPage() {
  const openTab = useTabStore(state => state.openTab);
  const { data: statsResponse, isLoading, error, refetch } = useAdminStats();
  const stats = statsResponse?.data;

  return (
    <SsooWorkspacePage compact title="대시보드" description="시스템 관리 현황" breadcrumbItems={getAdminBreadcrumb('/')} scrollBody>
      {error && (
        <SsooErrorNotice className="p-4">
          통계를 불러오지 못했습니다.
          <Button variant="plain" size="plain" onClick={() => refetch()} className="ml-2 underline">다시 시도</Button>
        </SsooErrorNotice>
      )}

      <SsooWorkspaceSummary compactOnMobile label="플랫폼 현황" items={[
        { id: 'users', label: '사용자', value: isLoading ? '…' : stats?.activeUsers ?? '—', description: '활성 사용자' },
        { id: 'roles', label: '역할', value: isLoading ? '…' : stats?.roles ?? '—', description: '등록된 역할' },
        { id: 'organizations', label: '조직', value: isLoading ? '…' : stats?.organizations ?? '—', description: '등록된 조직' },
        { id: 'permissions', label: '권한', value: isLoading ? '…' : stats?.permissions ?? '—', description: '등록된 권한' },
      ]} />

      <LaunchReadinessPanel />
      <SsooWorkspaceSection aria-label="공통 관리 프로그램" >
        <h2 className="text-lg font-semibold">공통 관리</h2>
        <div className="grid gap-4 md:grid-cols-2">{ADMIN_NAV_GROUPS.map(group => <SsooWorkspaceSection key={group.id} surface="panel" aria-label={group.title}>
          <h3 className="mb-2 font-semibold">{group.title}</h3>
          <ul className="space-y-3">{group.items.map(item => <li key={item.href} className="flex items-center justify-between gap-2">
            <SsooProgramLink href={item.href} onNavigate={() => openTab(getAdminTabOptions(item.href))}>{item.label}</SsooProgramLink>
            <SsooContextHelp label={`${item.label} 안내`}>{item.description}</SsooContextHelp>
          </li>)}</ul>
        </SsooWorkspaceSection>)}</div>
      </SsooWorkspaceSection>
    </SsooWorkspacePage>
  );
}
