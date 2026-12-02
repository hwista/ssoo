'use client';
import { SsooField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { usePlatformAccess } from '@ssoo/web-auth';
import { Button, Input, NativeSelect, Textarea, Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@ssoo/web-ui';
import { useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooErrorNotice, SsooWorkspacePage, SsooWorkspaceCollection } from '@ssoo/web-shell';
import { useCreateParticipationRequest } from '@/hooks/queries/useParticipation';
import { RequestHistory } from './RequestHistory';

export function MyOrganizationsPage() {
  const access = usePlatformAccess();
  const create = useCreateParticipationRequest();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<'membership' | 'organization'>('membership');
  const [organizationId, setOrganizationId] = useState('');
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const dirty = open && (organizationId.length > 0 || name.length > 0 || message.length > 0);
  useSsooUnsavedChanges(dirty, submitting);
  const close = async () => {
    if (submitting) return;
    if (dirty && !await confirm({ title: '소속 신청을 닫을까요?', description: '접수하지 않은 조직 선택과 신청 사유를 버립니다.', confirmLabel: '입력 버리고 닫기', cancelLabel: '계속 작성', destructive: true })) return;
    setOrganizationId(''); setName(''); setMessage(''); setOpen(false);
  };
  if (!access) return null;
  const { snapshot, refresh, refreshing } = access;
  const members = snapshot.organizations.filter((organization) => organization.member);
  const suspended = snapshot.status === 'suspended';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (submitting || suspended) return;
    setSubmitting(true);
    try {
      await create.mutateAsync(kind === 'membership' ? { kind, organizationId, message } : { kind, organizationName: name, parentOrganizationId: organizationId || undefined, message });
      if (!mounted.current) return;
      setOpen(false); setMessage(''); setName(''); setOrganizationId(''); setNotice('신청을 접수했습니다. 내 신청 내역에서 처리 상태를 확인하세요.');
      await refresh();
    } catch { /* The mutation error remains in the dialog for retry. */ }
    finally { if (mounted.current) setSubmitting(false); }
  };
  return <SsooWorkspacePage compact scrollBody breadcrumb={["내 업무", "내 소속"]} title="내 소속" description="승인된 소속을 확인하고 조직 소속·생성을 신청합니다."
    headerActions={{ extraActions: [
      { label: '상태 새로고침', variant: 'outline', onClick: () => { void refresh(); }, disabled: refreshing },
      { label: '소속 신청', variant: 'default', onClick: () => { create.reset(); setOpen(true); }, disabled: suspended },
    ] }}>
    {suspended ? <SsooErrorNotice message="플랫폼 이용이 정지된 계정입니다. 플랫폼 관리자에게 문의해 주세요." /> : null}
    {notice ? <p role="status" className="rounded-lg bg-muted p-3 text-sm">{notice}</p> : null}
    <SsooWorkspaceCollection viewport="content" title="현재 소속" label="현재 소속"
      description={<>플랫폼 참여: {snapshot.status === 'active' ? '승인됨' : suspended ? '정지' : '소속 승인 대기'}</>}
      items={members} itemKey={organization => organization.id} renderItem={organization => organization.path ?? organization.name}
      empty={{ message: '아직 승인된 소속이 없습니다. 소속 신청 후 담당자의 승인을 기다려 주세요.' }}
      footer={<p className="text-sm text-muted-foreground">소속 승인과 서비스 이용 승인은 별개입니다. 사용할 서비스는 ‘서비스 이용’ 메뉴에서 신청하세요.</p>}
    />
    <RequestHistory snapshot={snapshot} scope="organization" />
    <Dialog open={open} onOpenChange={value => { if (!value) void close(); }}><SsooWorkspaceDialogContent>
      <DialogHeader><DialogTitle>소속 신청</DialogTitle><DialogDescription>소속할 조직을 선택하세요. 필요한 조직이 없으면 생성을 신청할 수 있습니다.</DialogDescription></DialogHeader>
      <form onSubmit={(event) => { void submit(event); }} className="space-y-4">
        <fieldset disabled={submitting} className="space-y-4">
        <SsooField label="신청 방법"><NativeSelect value={kind} onChange={(event) => { setKind(event.target.value as typeof kind); setOrganizationId(''); create.reset(); }}><option value="membership">기존 조직에 소속 신청</option><option value="organization">새 조직 생성 신청</option></NativeSelect></SsooField>
        {kind === 'organization' ? <SsooField label="새 조직 이름"><Input name="participation-organization-name" autoComplete="off" required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} /></SsooField> : null}
        <SsooField label={kind === 'membership' ? '소속할 조직' : '상위 조직'} required={kind === 'membership'}><NativeSelect required={kind === 'membership'} value={organizationId} onChange={(event) => setOrganizationId(event.target.value)}>
          <option value="">{kind === 'membership' ? '조직을 선택하세요' : '없음 · 플랫폼 관리자에게 신청'}</option>
          {snapshot.organizations.map((organization) => <option key={organization.id} value={organization.id} disabled={kind === 'membership' && (organization.member || snapshot.requests.some((request) => request.kind === 'membership' && request.organizationId === organization.id && request.status === 'pending'))}>{organization.path ?? organization.name}{organization.member ? ' (소속됨)' : ''}</option>)}
        </NativeSelect></SsooField>
        <SsooField label="신청 사유"><Textarea required maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} /></SsooField>
        {create.error ? <SsooErrorNotice error={create.error} /> : null}
        <DialogFooter><Button type="button" variant="outline" disabled={submitting} onClick={() => { void close(); }}>닫기</Button><Button type="submit" disabled={submitting || !message.trim() || suspended}>{submitting ? '신청 중…' : '신청'}</Button></DialogFooter>
        </fieldset>
      </form>
    </SsooWorkspaceDialogContent></Dialog>
    {dialog}
  </SsooWorkspacePage>;
}
