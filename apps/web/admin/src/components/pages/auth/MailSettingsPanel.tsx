'use client';
import { SsooFormRegion } from '@ssoo/web-shell';
import { SsooWorkspaceDialogHeader as DialogHeader, SsooWorkspaceDialogBody as DialogBody, SsooWorkspaceDialogFooter as DialogFooter } from '@ssoo/web-shell';
import { useSsooUnsavedChanges, SsooContextHelp, SsooField } from '@ssoo/web-shell';
import { SsooSettingsFields, useSsooEditorDraft, useSsooWorkspaceConfirm } from '@ssoo/web-shell';
import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { SsooWorkspaceSection, SsooWorkspaceCollection } from '@ssoo/web-shell';
import { useState, type ReactNode } from 'react';
import type { IntegrationSettings, MailIntegrationConfig } from '@ssoo/types/common';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { Button, Checkbox, Dialog, DialogDescription, DialogTitle, Input, NativeSelect } from '@ssoo/web-ui';
import { useIntegration, useSaveIntegration, useProbeIntegration, useTestMail, useLocalMailbox, useLocalMail } from '@/hooks/queries/useIntegrations';

export function MailSettingsPanel({ footer }: { footer?: ReactNode }) {
  const query = useIntegration('mail');
  return <SsooWorkspaceSection layout="scroll" footer={footer} aria-label="메일 연결 설정" title="메일 연결 설정" actions={<SsooContextHelp label="메일 연결 설정 도움말">제공자를 선택하고 연결 확인 → 저장·적용 → 시험 발송 순서로 확인하세요. 로컬 수신함은 외부 주소에 전달하지 않습니다.</SsooContextHelp>}>
    {query.error ? <SsooErrorNotice error={query.error} actions={[{ label: '다시 조회', onClick: () => query.refetch() }]} /> : null}{query.data ? <MailSettingsForm initial={query.data} reload={() => query.refetch()} /> : query.isLoading ? <p role="status">연결 설정을 불러오는 중...</p> : null}
  </SsooWorkspaceSection>;
}

function MailSettingsForm({ initial, reload }: { initial: IntegrationSettings<'mail'>; reload: () => void }) {
  const draft = useSsooEditorDraft({ config: initial.config, updatedAt: initial.updatedAt, secret: '', clearSecret: false, reason: '' });
  const { config, secret, clearSecret, reason, updatedAt } = draft.value;
  const setConfig = (value: typeof config | ((previous: typeof config) => typeof config)) => draft.setField('config', value);
  const setSecret = (value: string) => draft.setField('secret', value);
  const setClearSecret = (value: boolean) => draft.setField('clearSecret', value);
  const setReason = (value: string) => draft.setField('reason', value);
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const [to, setTo] = useState('');
  const [testedTo, setTestedTo] = useState('');
  const [showInbox, setShowInbox] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const save = useSaveIntegration('mail');
  const probe = useProbeIntegration('mail');
  const test = useTestMail();
  useSsooUnsavedChanges(to.trim() !== testedTo, save.isPending || probe.isPending || test.isPending);
  const inbox = useLocalMailbox(showInbox);
  const message = useLocalMail(selected);
  const busy = save.isPending || probe.isPending || test.isPending;
  const dirty = JSON.stringify(config) !== JSON.stringify(initial.config) || Boolean(secret) || clearSecret;
  const body = { config, secret: clearSecret ? null : secret, expectedUpdatedAt: updatedAt, reason: reason.trim() };
  const change = <K extends keyof MailIntegrationConfig>(key: K, value: MailIntegrationConfig[K]) => { setConfig(previous => ({ ...previous, [key]: value })); probe.reset(); test.reset(); };
  return <fieldset disabled={busy} className="min-w-0 space-y-3">{dialog}{draft.dirty && <div role="status" className="flex flex-wrap items-center gap-2 text-sm"><span>저장하지 않은 변경이 있습니다.</span><Button variant="outline" disabled={busy} onClick={async () => { if (await confirm({ title: '설정 변경 취소', description: '입력한 변경을 버리고 마지막으로 조회한 설정으로 되돌릴까요?', confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true })) draft.reset(); }}>변경 취소</Button></div>}{draft.remoteChanged && <p role="status" className="text-sm">서버 설정이 갱신되었습니다. 입력은 보존했습니다. 변경 취소로 최신 설정을 불러오거나 차이를 확인해 주세요.</p>}
    <SsooSettingsFields size="standard">
      <SsooField label="메일 제공자" hint={config.provider === 'local' ? '로컬 보관만 하며 외부 주소로 전달하지 않습니다.' : undefined}><NativeSelect disabled={busy} value={config.provider} onChange={event => { change('provider', event.target.value as MailIntegrationConfig['provider']); setSecret(''); setClearSecret(false); }}><option value="environment">기존 서버 환경 설정</option><option value="local">로컬 수신함 (외부 전달 없음)</option><option value="smtp">회사 SMTP</option><option value="microsoft-graph">Microsoft 365 메일 (Graph)</option></NativeSelect></SsooField>
      {config.provider !== 'environment' && <SsooField label="연결 발신 주소"><Input type="email" value={config.fromAddress} onChange={event => change('fromAddress', event.target.value)} placeholder={config.provider === 'local' ? '비워 두면 ssoo@local.invalid' : '발신 사서함 주소'} /></SsooField>}
      {config.provider === 'smtp' && <>
        <SsooField label="SMTP 호스트"><Input value={config.host} onChange={event => change('host', event.target.value)} /></SsooField>
        <SsooField label="SMTP 포트"><Input type="number" min={1} max={65535} value={config.port} onChange={event => change('port', Number(event.target.value))} /></SsooField>
        <SsooField label="SMTP 연결 보안"><NativeSelect value={config.tls} onChange={event => change('tls', event.target.value as MailIntegrationConfig['tls'])}><option value="starttls">STARTTLS (보통 587)</option><option value="tls">TLS (보통 465)</option><option value="none">암호화 없음 (신뢰하는 내부 릴레이 전용)</option></NativeSelect></SsooField>
        <SsooField label="SMTP 계정 (인증 없는 내부 릴레이는 공백)"><Input id="smtp-account" name="smtp-account" autoComplete="off" data-ssoo-input-intent="noncredential-secret" value={config.username} onChange={event => change('username', event.target.value)} /></SsooField>
      </>}
      {config.provider === 'microsoft-graph' && <>
        <SsooField label="메일 Tenant ID"><Input value={config.tenantId} onChange={event => change('tenantId', event.target.value)} /></SsooField>
        <SsooField label="메일 Client ID"><Input value={config.clientId} onChange={event => change('clientId', event.target.value)} /></SsooField>
        <SsooFormRegion><p className="text-sm text-muted-foreground">Exchange Online 발신 사서함과 애플리케이션 Mail.Send 권한·관리자 동의가 필요합니다. 로그인용 Microsoft 설정과 별개입니다. 인증 성공만으로 수신 완료를 보장하지 않습니다.</p></SsooFormRegion>
      </>}
      {(config.provider === 'smtp' || config.provider === 'microsoft-graph') && <SsooField group label={config.provider === 'smtp' ? 'SMTP 비밀번호' : '메일 Client Secret'} htmlFor="mail-provider-secret"
        hint={<><label className="flex items-center gap-2 text-sm"><Checkbox checked={clearSecret} onCheckedChange={value => setClearSecret(value === true)} />이 제공자의 저장된 비밀값 삭제</label><span>현재 적용 제공자 비밀값: {initial.secretConfigured ? '저장됨 (조회 불가)' : '없음'}</span></>}>
        {control => <Input {...control} id="mail-provider-secret" name="mail-provider-secret" type="password" autoComplete="off" data-ssoo-input-intent="noncredential-secret" data-1p-ignore="true" data-lpignore="true" data-bwignore="true" value={secret} disabled={clearSecret} onChange={event => { setSecret(event.target.value); probe.reset(); }} placeholder="새 값 입력 · 공백은 해당 제공자의 기존 값 유지" />}</SsooField>}
    </SsooSettingsFields>
    {config.provider !== 'environment' && <label className="flex items-center gap-2 text-sm"><Checkbox checked={config.enabled} disabled={busy} onCheckedChange={value => change('enabled', value === true)} />메일 발송 활성화</label>}
    <p className="text-sm text-muted-foreground">켜기 이후 생성 건부터 자동 발송합니다. 기존 대기 건은 발송 현황에서 수동 처리합니다.</p>
    <SsooSettingsFields size="wide"><SsooField label="메일 설정 변경 사유" required hint="연결 확인·저장에 필요합니다."><Input required maxLength={500} value={reason} onChange={event => setReason(event.target.value)} /></SsooField></SsooSettingsFields>
    {(save.error || probe.error || test.error) && <SsooErrorNotice error={save.error || probe.error || test.error} />}
    {probe.data && (probe.data.ok ? <p role="status" className="text-sm">{probe.data.message}</p> : <SsooErrorNotice error={probe.data.message} />)}
    {test.data && <p role="status" className="text-sm">{test.data.message}</p>}
    <div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || !reason.trim()} onClick={() => probe.mutate(body)}>메일 연결 확인</Button><Button disabled={busy || !reason.trim()} onClick={() => save.mutate(body, { onSuccess: saved => draft.accept({ config: saved.config, updatedAt: saved.updatedAt, secret: '', clearSecret: false, reason: '' }) })}>메일 설정 저장·적용</Button><Button variant="outline" disabled={busy} onClick={reload}>메일 설정 다시 불러오기</Button></div>
    <SsooSettingsFields size="wide"><SsooField label="시험 메일 수신 주소" actions={<Button variant="outline" disabled={busy || dirty || !to.trim()} onClick={() => test.mutate(to.trim(), { onSuccess: () => setTestedTo(to.trim()) })}>시험 메일 보내기</Button>}><Input type="email" value={to} onChange={event => setTo(event.target.value)} /></SsooField></SsooSettingsFields>
    {dirty && <p className="text-xs text-muted-foreground">시험 메일은 설정을 저장한 후 보낼 수 있습니다.</p>}
    <Button variant="outline" onClick={() => { setShowInbox(true); if (showInbox) void inbox.refetch(); }}>로컬 수신함 조회</Button>
    {showInbox && <SsooWorkspaceCollection viewport="content" label="로컬 수신함" title="로컬 수신함"
      description="관리자 전용 · 최근 50건 표시 · 최대 100건/24시간 보관 · 비밀번호 복구 코드를 포함할 수 있습니다."
      items={inbox.data} itemKey={item => item.id} loading={inbox.isLoading} error={inbox.error}
      errorActions={[{ label: '수신함 다시 조회', onClick: () => inbox.refetch() }]}
      empty={{ message: '로컬 수신 메일이 없습니다.' }}
      renderItem={item => <><p>{item.subject}</p><p className="text-muted-foreground">{item.to.join(', ')} · {new Date(item.createdAt).toLocaleString('ko-KR')}</p><Button variant="outline" size="sm" onClick={() => setSelected(item.id)}>본문 보기</Button></>} />}
    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open) setSelected(null); }}><SsooWorkspaceDialogContent size="detail">
      <DialogHeader><DialogTitle>로컬 수신 메일</DialogTitle><DialogDescription>로컬에 보관된 내용입니다. 외부 수신자의 사서함에는 전달되지 않습니다.</DialogDescription></DialogHeader>

      <DialogBody>
        {!message.error && (message.data ? <div className="space-y-3 text-sm"><p>{message.data.subject}</p><p className="break-all">{message.data.to.join(', ')}</p><pre className="whitespace-pre-wrap break-words font-sans">{message.data.text}</pre></div> : <p role="status">메일을 불러오는 중...</p>)}
      </DialogBody>
      <DialogFooter feedback={message.error ? <SsooErrorNotice error={message.error} /> : null}><Button type="button" variant="outline" onClick={() => setSelected(null)}>닫기</Button>
      </DialogFooter>

    </SsooWorkspaceDialogContent></Dialog>
  </fieldset>;
}
