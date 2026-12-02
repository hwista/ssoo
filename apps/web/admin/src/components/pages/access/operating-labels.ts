/** Operator-facing names; persisted/API codes remain unchanged. */
export const ACCOUNT_STATUS_LABELS: Record<string, string> = {
  active: '정상', suspended: '이용 정지', locked: '잠김', disabled: '비활성', inactive: '비활성', pending: '승인 대기', missing: '로그인 계정 없음',
};
export const PARTICIPATION_STATUS_LABELS: Record<string, string> = {
  active: '참여 승인', pending: '참여 승인 대기', suspended: '참여 중지',
};

export const SESSION_REVOKE_REASON_LABELS: Record<string, string> = {
  logout: '로그아웃', 'logout-all': '모든 기기 로그아웃',
  'password-changed-by-user': '본인 비밀번호 변경', 'password-reset': '비밀번호 복구',
  'idle-timeout': '장시간 미사용', 'operator-force-logout': '운영자 세션 회수',
  'account-deactivated': '계정 비활성화',
};
