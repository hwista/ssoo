'use client';

import { useId, type Ref } from 'react';
import { useAuthStore } from '@/stores/auth.store';
import { CompleteTargetPicker } from './CompleteTargetPicker';
import { useUserList } from '@/hooks/queries/useUsers';
import { useOrganizationList } from '@/hooks/queries/useOrganizations';

export function ParticipationTargets({ userId, organizationId, onUser, onOrganization, lockUser = false, lockOrganization = false, disabled = false, userError, organizationError, userTriggerRef, organizationTriggerRef }: {
  userId: string; organizationId: string; onUser: (value: string) => void; onOrganization: (value: string) => void;
  userError?: string; organizationError?: string; userTriggerRef?: Ref<HTMLButtonElement>; organizationTriggerRef?: Ref<HTMLButtonElement>;
  lockUser?: boolean; lockOrganization?: boolean; disabled?: boolean;
}) {
  const users = useUserList({ page: 1, limit: 100 }, true);
  const organizations = useOrganizationList(true);
  const actor = useAuthStore(state => state.user?.userId ?? 'anonymous');
  const id = useId();
  const userOptions = (users.data?.data ?? []).map(user => ({ id: user.id, title: `${user.userName} · ${user.loginId}`, detail: user.email,
    searchText: `${user.userName} ${user.loginId} ${user.email ?? ''}`, disabled: !user.isActive, status: user.isActive ? '활성' : '중지' }));
  const organizationOptions = (organizations.data?.data ?? []).filter(org => org.orgClass === 'permanent').map(org => ({ id: org.orgId,
    title: `${org.orgName} · ${org.orgCode}`, detail: org.parent?.orgName, searchText: `${org.orgName} ${org.orgCode} ${org.parent?.orgName ?? ''}`,
    disabled: !org.isActive, status: org.isActive ? '활성' : '중지' }));
  return <>
    <CompleteTargetPicker label="사용자" validationError={userError} triggerRef={userTriggerRef} scopeKey={`${actor}:${id}:user`} value={userId} options={userOptions}
      fallback={`선택한 사용자 #${userId}`} onChange={onUser} disabled={disabled || lockUser} required
      loading={users.isFetching} error={users.error} onRetry={() => users.refetch()} />
    <CompleteTargetPicker label="조직" validationError={organizationError} triggerRef={organizationTriggerRef} scopeKey={`${actor}:${id}:organization`} value={organizationId} options={organizationOptions}
      fallback={`선택한 조직 #${organizationId}`} onChange={onOrganization} disabled={disabled || lockOrganization} required
      loading={organizations.isFetching} error={organizations.error} onRetry={() => organizations.refetch()} />
  </>;

}

export function toLocalInput(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
export function toIsoInput(value: string) { return value ? new Date(value).toISOString() : null; }
