'use client';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter } from '@ssoo/web-shell';
import { SsooProgramLink, SsooWorkspaceSection, SsooErrorNotice, SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { useManagedMemberships, usePlatformAccessDiagnosis } from '@/hooks/queries/useParticipationManagement';
import { ACCOUNT_STATUS_LABELS, PARTICIPATION_STATUS_LABELS } from './operating-labels';

import { Button, Dialog, DialogDescription, DialogTitle } from '@ssoo/web-ui';
import { useTabStore } from '@/stores/tab.store';
import { getAdminTabOptions } from '@/components/layout/navigation';
import { programPath } from './program-context';

export function UserParticipationDialog({ user, onClose }: { user: { id: string; userName: string; loginId: string; email?: string; roleCode?: string; isActive?: boolean }; onClose: () => void }) {
  const requestOpenTab = useTabStore(state => state.requestOpenTab);
  const diagnosis = usePlatformAccessDiagnosis(user.id);
  const memberships = useManagedMemberships({ userId: user.id, status: 'active', page: 1, pageSize: 20 });
  const links = [
    ['/accounts', '계정 상태·복구', '계정·잠금·세션'],
    ['/memberships', '소속 관리', '배치·겸직·이동·종료와 유효기간'],
    ['/service-grants', '서비스 이용권 관리', '앱별 역할·만료·회수'],
    ['/user-permissions', '사용자 권한 예외', '공통 기능의 허용·차단 예외'],
    ['/operation-history', '변경 이력', '이 사용자의 변경 사유와 전후 값'],
    ['/access-diagnosis', '접근 진단', '5개 앱 이용 자격과 기능 권한 판정'],
  ];
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}><SsooWorkspaceDialogContent size="detail">
    <DialogHeader><DialogTitle>사용자 상세</DialogTitle><DialogDescription>{user.userName} · {user.loginId}</DialogDescription></DialogHeader>

    <DialogBody>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">{user.email && <><dt>이메일</dt><dd className="break-all">{user.email}</dd></>}{user.roleCode && <><dt>기본 역할</dt><dd>{({ admin: '플랫폼 관리자', manager: '매니저', user: '사용자', viewer: '조회자' } as Record<string, string>)[user.roleCode] ?? user.roleCode}</dd></>}{user.isActive !== undefined && <><dt>계정</dt><dd>{user.isActive ? '활성' : '중지'}</dd></>}</dl>
      {!diagnosis.error && !memberships.error && (diagnosis.data ? <SsooWorkspaceSection aria-label="사용자 현재 상태">
        <p>계정 {ACCOUNT_STATUS_LABELS[diagnosis.data.accountStatus] ?? diagnosis.data.accountStatus} · {PARTICIPATION_STATUS_LABELS[diagnosis.data.participationStatus]}</p>
        <p>유효 소속 {diagnosis.data.effectiveMembershipCount}개 · 이용 가능한 앱 {diagnosis.data.services.filter(item => item.allowed).map(item => item.serviceCode.toUpperCase()).join(', ') || '없음'}</p>
        {memberships.data ? <p className="text-sm text-muted-foreground">조회한 소속: {memberships.data.items.filter(item => item.effective).map(item => item.organizationName).join(', ') || '현재 페이지에 유효 소속 없음'}{memberships.data.total > 20 ? ' · 전체는 소속 관리에서 확인' : ''}</p> : <p role="status">소속을 확인하고 있습니다…</p>}
      </SsooWorkspaceSection> : <p role="status">현재 상태를 확인하고 있습니다…</p>)}
      <ul className="grid gap-x-4 sm:grid-cols-2">{links.map(([path, label]) => <li key={path} className="py-1">
        <SsooProgramLink href={programPath(path, { userId: user.id, ...(path === '/accounts' ? { search: user.loginId } : {}) })} onNavigate={async () => { const opened = await requestOpenTab(getAdminTabOptions(programPath(path, { userId: user.id, ...(path === '/accounts' ? { search: user.loginId } : {}) }))); if (opened) onClose(); }}>{label}</SsooProgramLink>
      </li>)}</ul>
    </DialogBody>
    <DialogFooter feedback={diagnosis.error || memberships.error ? <SsooErrorNotice message="현재 상태 요약을 불러오지 못했습니다." actions={[{ label: '상태 다시 조회', onClick: () => Promise.all([diagnosis.refetch(), memberships.refetch()]) }]} /> : null}><Button type="button" variant="outline" onClick={onClose}>닫기</Button>
    </DialogFooter>

  </SsooWorkspaceDialogContent></Dialog>;
}
