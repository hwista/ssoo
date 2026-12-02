'use client';
import { SsooProgramLink, SsooWorkspaceSection } from '@ssoo/web-shell';
import { Badge, Button } from '@ssoo/web-ui';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { usePlatformAccessDiagnosis } from '@/hooks/queries/useParticipationManagement';
import { programPath } from '../access/program-context';
import { ACCOUNT_STATUS_LABELS, PARTICIPATION_STATUS_LABELS } from '../access/operating-labels';
import { ROLE_LABELS } from '../access/RequestHistory';
import { useTabStore } from '@/stores/tab.store';
import { getAdminTabOptions } from '@/components/layout/navigation';

export function PlatformAccessDiagnosisPanel({ user }: { user: { id: string; userName: string; loginId: string } }) {
  const query = usePlatformAccessDiagnosis(user.id);
  const openTab = useTabStore(state => state.openTab);
  const result = query.data;
  const accountNeedsAttention = result && (result.accountStatus !== 'active' || result.participationStatus !== 'active');
  const repairPath = (serviceCode: string) => accountNeedsAttention
    ? `/accounts?search=${encodeURIComponent(user.loginId)}&userId=${encodeURIComponent(user.id)}`
    : programPath(result?.effectiveMembershipCount === 0 ? '/memberships' : '/service-grants', { userId: user.id, ...(result?.effectiveMembershipCount ? { serviceCode } : {}) });
  return <SsooWorkspaceSection aria-label="플랫폼 이용 자격 진단" surface="panel">
    <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">플랫폼 이용 자격 진단</h3><div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => query.refetch()} disabled={query.isFetching}>진단 새로고침</Button><SsooProgramLink href={programPath('/memberships', { userId: user.id })} onNavigate={() => openTab(getAdminTabOptions(programPath('/memberships', { userId: user.id })))}>소속 관리 열기</SsooProgramLink><SsooProgramLink href={programPath('/service-grants', { userId: user.id })} onNavigate={() => openTab(getAdminTabOptions(programPath('/service-grants', { userId: user.id })))}>이용권 관리 열기</SsooProgramLink></div></div>
    {query.isError ? <SsooErrorNotice error={query.error} /> : query.isLoading ? <p>이용 자격을 확인하는 중...</p> : result ? <>
      <div className="flex flex-wrap items-center gap-2 text-sm"><strong>{user.userName}</strong><span className="text-muted-foreground">{user.loginId}</span><Badge variant="outline">계정 {ACCOUNT_STATUS_LABELS[result.accountStatus] ?? result.accountStatus}</Badge><Badge variant="outline">{PARTICIPATION_STATUS_LABELS[result.participationStatus]}</Badge><span>유효 소속 {result.effectiveMembershipCount}개</span></div>
      <p className="text-xs text-muted-foreground">{new Date(result.generatedAt).toLocaleString('ko-KR')} 기준. 앱 진입 자격이며 개별 업무 자료의 권한은 해당 앱에서 추가 검사합니다. 회수·만료·소속 상세는 소속·이용권 관리에서 확인합니다.</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {result.services.map(item => <SsooWorkspaceSection key={item.serviceCode} surface="panel" as="article" aria-label={`${item.serviceCode.toUpperCase()} 접근 결과`}>
          <div className="flex items-center justify-between gap-2"><h4 className="text-sm font-semibold">{item.serviceCode.toUpperCase()}</h4><Badge variant={item.allowed ? 'outline' : 'destructive'}>{item.allowed ? '접근 가능' : '접근 불가'}</Badge></div>
          <p className="text-sm">{item.reason}</p>
          {item.allowed ? <p className="text-xs text-muted-foreground">적용 역할: {item.roleCodes.map(role => role === 'admin' ? '플랫폼 관리자' : ROLE_LABELS[role as keyof typeof ROLE_LABELS] ?? role).join(', ') || '내 업무 이용'}. 업무 기능의 허용 여부는 아래 기능 권한 판정에서 확인합니다.</p>
            : <div className="space-y-2"><p className="text-sm">{result.accountStatus !== 'active' ? '계정 상태와 잠금 여부를 먼저 확인하세요.' : result.participationStatus !== 'active' ? '플랫폼 참여 승인·중지 상태를 먼저 확인하세요.' : '이 사용자의 소속과 이용권 만료·회수 여부를 확인하세요.'}</p>
              <SsooProgramLink size="sm" href={repairPath(item.serviceCode)} onNavigate={() => openTab(getAdminTabOptions(repairPath(item.serviceCode)))}>{accountNeedsAttention ? '계정 상태·복구 열기' : result.effectiveMembershipCount === 0 ? '소속 관리 열기' : '이용권 관리 열기'}</SsooProgramLink>
            </div>}
          <details className="text-xs text-muted-foreground"><summary className="cursor-pointer py-1">판정 근거 식별자</summary><p className="mt-2 break-all">조직: {item.organizationIds.join(', ') || '없음'}<br />이용권: {item.grantIds.join(', ') || '없음'}</p></details>
        </SsooWorkspaceSection>)}
      </div>
    </> : null}
  </SsooWorkspaceSection>;
}
