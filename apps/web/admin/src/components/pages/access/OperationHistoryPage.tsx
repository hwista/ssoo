'use client';
import { SsooWorkspacePage, useSsooWorkspaceView } from '@ssoo/web-shell';
import { getAdminBreadcrumb } from '@/components/layout/navigation';
import type { CommonOperationHistoryFilter } from '@ssoo/types/common';
import { OperationHistoryPanel } from './OperationHistoryButton';
import { AuditTab } from '../roles/AccessManagementPage';
export function OperationHistoryPage({ path = '' }: { path?: string }) {
  const params = new URLSearchParams(path.split('?')[1]);
  const initialFilter: CommonOperationHistoryFilter = {};
  for (const key of ['category', 'subjectId', 'userId', 'organizationId', 'roleId'] as const) { const value = params.get(key); if (value) initialFilter[key] = value; }
  const requestedEvents = new URLSearchParams(path.split('?')[1]).get('view') === 'events';
  const [view, setView] = useSsooWorkspaceView('view', requestedEvents ? 'events' : 'changes', ['changes', 'events']);
  const events = view === 'events';
  const index = { ariaLabel: '이력 보기', items: [{ id: 'changes', label: '변경 이력 조회' }, { id: 'events', label: '최근 감사 이벤트' }],
    activeItemId: events ? 'events' : 'changes', onItemSelect: (item: { id: string }) => setView(item.id === 'events' ? 'events' : 'changes') };
  if (!events) return <OperationHistoryPanel key={path} initialFilter={initialFilter} onNavigate={() => {}} standalone index={index} />;
  return <SsooWorkspacePage compact title="공통 변경 이력" description="최근 감사 이벤트를 확인합니다. 변경 이력 조회에서는 기간·대상·처리자별 전후 값을 비교할 수 있습니다."
    breadcrumbItems={getAdminBreadcrumb('/operation-history')} scrollBody viewTabs={index}>
    <AuditTab />
  </SsooWorkspacePage>;
}
