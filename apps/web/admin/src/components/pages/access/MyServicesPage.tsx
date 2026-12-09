'use client';
import { SsooFormGrid, SsooFormRegion, SsooEntityPickerField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter, SsooWorkspaceDialogForm as DialogForm } from '@ssoo/web-shell';
import { SsooField } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { OnboardingServiceCode, OnboardingSnapshot } from '@ssoo/types/common';
import { usePlatformAccess, resolveCommonSearchResultHref } from '@ssoo/web-auth';
import { Button, Textarea, Checkbox, Dialog, DialogTitle, DialogDescription } from '@ssoo/web-ui';
import { SsooProgramLink, useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooErrorNotice, SsooWorkspacePage, SsooWorkspaceCollection } from '@ssoo/web-shell';
import { useCreateParticipationRequest } from '@/hooks/queries/useParticipation';
import { useAuthStore } from '@/stores/auth.store';
import { RequestHistory, ROLE_LABELS, SERVICE_LABELS } from './RequestHistory';

function hasServiceRequest(snapshot: OnboardingSnapshot, organizationId: string, serviceCode: OnboardingServiceCode) {
  return snapshot.grants.some(grant => grant.organizationId === organizationId && grant.serviceCode === serviceCode)
    || snapshot.requests.some(request => request.organizationId === organizationId && request.serviceCode === serviceCode && request.status === 'pending');
}

export function MyServicesPage() {
  const access = usePlatformAccess();
  const actor = useAuthStore(state => state.user?.userId);
  const [organizationPickerOpen, setOrganizationPickerOpen] = useState(false);
  const [organizationSearch, setOrganizationSearch] = useState('');
  const [organizationQuery, setOrganizationQuery] = useState('');
  const create = useCreateParticipationRequest();
  const [open, setOpen] = useState(false);
  const [organizationId, setOrganizationId] = useState('');
  const initialOrganizationId = useRef('');
  const [services, setServices] = useState<OnboardingServiceCode[]>([]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [submittedServices, setSubmittedServices] = useState<Array<{ serviceCode: OnboardingServiceCode; organizationId: string; organizationName: string }>>([]);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    const current = access?.snapshot;
    if (!open || !current || !organizationId) return;
    const unavailable = services.filter(code => hasServiceRequest(current, organizationId, code));
    if (!unavailable.length) return;
    setServices(previous => previous.filter(code => !unavailable.includes(code)));
    setNotice(`이미 승인되었거나 신청 대기 중인 ${unavailable.map(code => SERVICE_LABELS[code]).join(', ')}을 선택에서 제외했습니다.`);
  }, [access?.snapshot, open, organizationId, services]);
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const dirty = open && (services.length > 0 || message.length > 0 || organizationId !== initialOrganizationId.current);
  useSsooUnsavedChanges(dirty, submitting);
  const close = async () => {
    if (submitting) return;
    if (dirty && !await confirm({ title: '서비스 신청을 닫을까요?', description: '접수하지 않은 선택과 사유를 버립니다. 이미 접수된 신청은 유지됩니다.', confirmLabel: '입력 버리고 닫기', cancelLabel: '계속 작성', destructive: true })) return;
    setServices([]); setMessage(''); setOrganizationId(''); setOpen(false);
  };
  if (!access) return null;
  const { snapshot, refresh, refreshing } = access;
  const members = snapshot.organizations.filter((organization) => organization.member);
  const target = organizationId;
  const targetValid = members.some(member => member.id === target);
  const suspended = snapshot.status === 'suspended';
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!targetValid || suspended || submitting || !services.length) return;
    setSubmitting(true);
    try {
      let currentSnapshot = snapshot;
      for (const serviceCode of services) {
        if (!mounted.current) return;
        if (hasServiceRequest(currentSnapshot, target, serviceCode)) {
          setServices(previous => previous.filter(code => code !== serviceCode));
          setNotice(`${SERVICE_LABELS[serviceCode]}은 이미 승인되었거나 신청 대기 중이어서 중복 접수하지 않았습니다.`);
          continue;
        }
        await create.mutateAsync({ kind: 'service', organizationId: target, serviceCode, message });
        if (!mounted.current) return;
        setServices((previous) => previous.filter((entry) => entry !== serviceCode));
        setSubmittedServices(previous => [...previous, { serviceCode, organizationId: target, organizationName: snapshot.organizations.find(item => item.id === target)?.path ?? snapshot.organizations.find(item => item.id === target)?.name ?? target }]);
        const outcome = await refresh();
        if (!mounted.current) return;
        if (!outcome.ok || outcome.snapshot.status === 'suspended' || !outcome.snapshot.organizations.some(member => member.member && member.id === target)) {
          setNotice(`${SERVICE_LABELS[serviceCode]} 신청은 접수됐습니다. 접근 상태를 다시 확인한 뒤 남은 서비스를 신청해 주세요.`);
          return;
        }
        currentSnapshot = outcome.snapshot;
      }
      setOpen(false); setMessage(''); setOrganizationId(''); setNotice('서비스 이용을 신청했습니다. 서비스별 승인 결과를 내 신청 내역에서 확인하세요.');
    } catch { /* Completed requests remain visible; only unsent services stay selected. */ }
    finally { if (mounted.current) setSubmitting(false); }
  };
  return <SsooWorkspacePage compact scrollBody breadcrumb={["내 업무", "서비스 이용"]} title="서비스 이용" description="조직별 서비스 이용 권한과 역할을 확인하고 필요한 서비스를 신청합니다."
    headerActions={{ extraActions: [
      { label: '상태 새로고침', variant: 'outline', onClick: () => { void refresh(); }, disabled: refreshing },
      { label: '서비스 신청', variant: 'default', onClick: () => { create.reset(); setNotice(''); setSubmittedServices([]); initialOrganizationId.current = members[0]?.id ?? ''; setOrganizationId(initialOrganizationId.current); setOrganizationPickerOpen(false); setOpen(true); }, disabled: suspended || !members.length },
    ] }}>
    {suspended ? <SsooErrorNotice message="플랫폼 이용이 정지된 계정입니다. 플랫폼 관리자에게 문의해 주세요." /> : null}
    {notice ? <p role="status" className="rounded-lg bg-muted p-3 text-sm">{notice}</p> : null}
    <SsooWorkspaceCollection viewport="content" title="현재 이용 권한" label="현재 이용 권한"
      description={<>
      {!members.length ? <p className="text-sm text-muted-foreground">서비스를 신청하려면 승인된 소속이 필요합니다. ‘내 소속’ 메뉴에서 소속을 신청하고 승인 상태를 확인하세요.</p> : null}
      {snapshot.isPlatformAdmin ? <p className="text-sm">플랫폼 관리자 권한으로 전체 서비스에 접근할 수 있습니다.</p> : null}
      </>}
      items={snapshot.grants} itemKey={grant => grant.id} renderItem={grant => <>
        <p className="font-medium">{SERVICE_LABELS[grant.serviceCode]} · {ROLE_LABELS[grant.roleCode]}</p>
        <p>{grant.organizationId ? snapshot.organizations.find((organization) => organization.id === grant.organizationId)?.path ?? '조직' : '플랫폼 전체'}</p>
        {snapshot.availableServices.includes(grant.serviceCode) ? <SsooProgramLink external href={resolveCommonSearchResultHref({ sourceApp: grant.serviceCode, target: { sourceApp: grant.serviceCode, path: '/' } }) ?? '/'}>{SERVICE_LABELS[grant.serviceCode]} 열기</SsooProgramLink> : null}
        {grant.expiresAt ? <p>이용 기한: {new Date(grant.expiresAt).toLocaleString('ko-KR')}</p> : null}
      </>}
      empty={{ message: '조직별로 승인된 서비스 이용권이 없습니다.' }}
      footer={<div className="flex flex-wrap gap-2">{snapshot.availableServices.filter(code => !snapshot.grants.some(grant => grant.serviceCode === code)).map(code => <SsooProgramLink key={code} external href={resolveCommonSearchResultHref({ sourceApp: code, target: { sourceApp: code, path: '/' } }) ?? '/'}>{SERVICE_LABELS[code]} 열기</SsooProgramLink>)}</div>}
    />
    <RequestHistory snapshot={snapshot} scope="service" />
    <Dialog open={open} onOpenChange={value => { if (!value) void close(); }}><SsooWorkspaceDialogContent>
      <DialogHeader><DialogTitle>서비스 신청</DialogTitle><DialogDescription>승인된 소속에서 사용할 서비스를 선택하세요. 서비스별로 각각 승인받습니다.</DialogDescription></DialogHeader>

      <DialogForm onSubmit={(event) => { void submit(event); }}><DialogBody><SsooFormGrid>
        {notice ? <SsooFormRegion><p role="status" className="text-sm">{notice}</p></SsooFormRegion> : null}
        {submittedServices.length > 0 ? <SsooFormRegion><p role="status" className="text-sm">접수 완료: {submittedServices.map(item => `${item.organizationName} · ${SERVICE_LABELS[item.serviceCode]}`).join(', ')}. 남은 서비스만 다시 신청할 수 있습니다.</p></SsooFormRegion> : null}
        <SsooEntityPickerField
          label="서비스를 사용할 조직" required allowClearWhenRequired emptyText="승인된 조직을 선택하세요"
          scopeKey={`service-request:${actor ?? ''}:${open}`} disabled={!open || submitting || suspended}
          open={open && organizationPickerOpen} onOpenChange={value => { setOrganizationPickerOpen(value); if (value) { setOrganizationSearch(''); setOrganizationQuery(''); } }}
          selection={target ? { key: target, title: members.find(item => item.id === target)?.path ?? members.find(item => item.id === target)?.name ?? '이전 선택 조직 · 소속 변경됨' } : null}
          query={organizationSearch} onQueryChange={setOrganizationSearch} onSearch={setOrganizationQuery} placeholder="조직 이름 또는 경로"
          onSelect={organization => {
            if (!open || submitting || suspended || !members.some(item => item.id === organization.id)) return false;
            if (organization.id === target) return;
            setOrganizationId(organization.id); setServices([]);
          }}
          onClear={() => { setOrganizationId(''); setServices([]); }}
          picker={{
            items: members.filter(item => `${item.name} ${item.path ?? ''}`.toLocaleLowerCase().includes(organizationQuery.toLocaleLowerCase())),
            itemKey: item => item.id, columnLabels: { title: '조직', detail: '조직 경로' },
            describe: organization => ({ title: organization.name, detail: organization.path, selectLabel: `${organization.name} 선택` }),
            empty: { message: '검색 조건에 맞는 승인된 조직이 없습니다.' },
          }}
        />
        {target && !targetValid ? <SsooFormRegion><SsooErrorNotice message="선택한 조직의 소속이 변경됐습니다. 신청할 조직을 다시 선택해 주세요." /></SsooFormRegion> : null}
        <SsooFormRegion><fieldset className="space-y-2"><legend className="mb-2 text-sm">이용할 서비스</legend>{(Object.keys(SERVICE_LABELS) as OnboardingServiceCode[]).map((code) => {
          const granted = snapshot.grants.some((grant) => grant.serviceCode === code && grant.organizationId === target);
          const pending = snapshot.requests.some((request) => request.serviceCode === code && request.organizationId === target && request.status === 'pending');
          return <label key={code} className="flex items-center gap-2 text-sm"><Checkbox checked={services.includes(code)} disabled={submitting || !targetValid || granted || pending} onCheckedChange={(checked) => setServices((previous) => checked === true ? [...previous, code] : previous.filter((entry) => entry !== code))} />{SERVICE_LABELS[code]}{granted ? ' · 승인됨' : pending ? ' · 승인 대기' : ''}</label>;
        })}</fieldset></SsooFormRegion><SsooField span="full" label="신청 사유"><Textarea required disabled={submitting} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} /></SsooField>
      </SsooFormGrid></DialogBody>
        <DialogFooter feedback={create.error ? <SsooErrorNotice error={create.error}>접수된 항목은 내 신청 내역에 유지됩니다. 남은 항목을 확인하고 다시 신청해 주세요.</SsooErrorNotice> : null}><Button type="button" variant="outline" disabled={submitting} onClick={() => { void close(); }}>닫기</Button><Button type="submit" disabled={submitting || !targetValid || !services.length || !message.trim() || suspended}>{submitting ? '신청 중…' : '신청'}</Button>
        </DialogFooter>
      </DialogForm>

    </SsooWorkspaceDialogContent></Dialog>
    {dialog}
  </SsooWorkspacePage>;
}
