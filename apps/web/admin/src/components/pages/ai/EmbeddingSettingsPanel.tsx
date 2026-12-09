'use client';
import { SsooContextHelp, SsooField } from '@ssoo/web-shell';
import { useSsooUnsavedChanges, SsooSettingsFields, useSsooEditorDraft, useSsooWorkspaceConfirm } from '@ssoo/web-shell';
import { SsooWorkspaceSection } from '@ssoo/web-shell';
import { useState } from 'react';
import type { EmbeddingIntegrationConfig, IntegrationSettings } from '@ssoo/types/common';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { Button, Checkbox, Input, NativeSelect } from '@ssoo/web-ui';
import { useIntegration, useProbeIntegration, useSaveIntegration, useEmbeddingReindex } from '@/hooks/queries/useIntegrations';

export function EmbeddingSettingsPanel() {
  const query = useIntegration('embedding');
  return <SsooWorkspaceSection layout="scroll" aria-label="임베딩 연결 설정" title="임베딩 연결 설정" actions={<SsooContextHelp label="임베딩 연결 설정 도움말">로컬 모델은 서버 CPU를 사용하며 첫 연결 확인 때 모델을 다운로드합니다. 한국어를 포함한 다국어 검색을 지원합니다. 채팅 생성 모델과 자동 실행 설정은 별도입니다.</SsooContextHelp>}>{query.error ? <SsooErrorNotice error={query.error} actions={[{ label: '다시 조회', onClick: () => query.refetch() }]} /> : null}{query.data ? <EmbeddingSettingsForm initial={query.data} reload={() => query.refetch()} /> : query.isLoading ? <p role="status">임베딩 설정을 불러오는 중...</p> : null}</SsooWorkspaceSection>;
}

function EmbeddingSettingsForm({ initial, reload }: { initial: IntegrationSettings<'embedding'>; reload: () => void }) {
  const draft = useSsooEditorDraft({ config: initial.config, updatedAt: initial.updatedAt, secret: '', clearSecret: false, reason: '' });
  const { config, secret, clearSecret, reason, updatedAt } = draft.value;
  const setConfig = (value: typeof config | ((previous: typeof config) => typeof config)) => draft.setField('config', value);
  const setSecret = (value: string) => draft.setField('secret', value);
  const setClearSecret = (value: boolean) => draft.setField('clearSecret', value);
  const setReason = (value: string) => draft.setField('reason', value);
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const [sourceApp, setSourceApp] = useState('dms');
  const reindex = useEmbeddingReindex();
  const probe = useProbeIntegration('embedding');
  const save = useSaveIntegration('embedding');
  const busy = probe.isPending || save.isPending;
  useSsooUnsavedChanges(false, busy || reindex.isPending);
  const change = <K extends keyof EmbeddingIntegrationConfig>(key: K, value: EmbeddingIntegrationConfig[K]) => { setConfig(previous => ({ ...previous, [key]: value })); probe.reset(); };
  const body = { config, secret: clearSecret ? null : secret, expectedUpdatedAt: updatedAt, reason: reason.trim() };
  return <fieldset disabled={busy} className="min-w-0 space-y-3">{dialog}{draft.dirty && <div role="status" className="flex flex-wrap items-center gap-2 text-sm"><span>저장하지 않은 변경이 있습니다.</span><Button variant="outline" disabled={busy} onClick={async () => { if (await confirm({ title: '설정 변경 취소', description: '입력한 변경을 버리고 마지막으로 조회한 설정으로 되돌릴까요?', confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true })) draft.reset(); }}>변경 취소</Button></div>}{draft.remoteChanged && <p role="status" className="text-sm">서버 설정이 갱신되었습니다. 입력은 보존했습니다. 변경 취소로 최신 설정을 불러오거나 차이를 확인해 주세요.</p>}<SsooSettingsFields size="standard">
    <SsooField group label={<span className="inline-flex items-center gap-1">임베딩 제공자{config.provider === 'local' && <SsooContextHelp label="로컬 모델 실행 정보">multilingual-e5-small · CPU 2개 스레드 · 순차 처리 · 5분간 사용하지 않으면 모델 메모리를 해제합니다.</SsooContextHelp>}</span>}><NativeSelect aria-label="임베딩 제공자" disabled={busy} value={config.provider} onChange={event => { change('provider', event.target.value as EmbeddingIntegrationConfig['provider']); setSecret(''); setClearSecret(false); }}><option value="environment">기존 서버 환경 설정</option><option value="local">로컬 다국어 E5 small (384차원)</option><option value="azure-openai">Azure OpenAI</option></NativeSelect></SsooField>
    {config.provider === 'azure-openai' && <>
      <SsooField label="임베딩 Endpoint"><Input type="url" value={config.endpoint} onChange={event => change('endpoint', event.target.value)} placeholder="https://리소스.openai.azure.com" /></SsooField>
      <SsooField label="임베딩 배포 이름"><Input value={config.deployment} onChange={event => change('deployment', event.target.value)} /></SsooField>
      <SsooField label="임베딩 차원"><Input type="number" min={1} max={2000} value={config.dimension} onChange={event => change('dimension', Number(event.target.value))} /></SsooField>
      <SsooField label="임베딩 API 버전"><Input value={config.apiVersion} onChange={event => change('apiVersion', event.target.value)} /></SsooField>
      <SsooField group label="임베딩 API Key" htmlFor="embedding-api-key"
        hint={<><label className="flex items-center gap-2 text-sm"><Checkbox checked={clearSecret} onCheckedChange={value => setClearSecret(value === true)} />저장된 API Key 삭제</label><span>현재 제공자 비밀값: {initial.secretConfigured ? '저장됨 (조회 불가)' : '없음'}</span></>}>
        {control => <Input {...control} id="embedding-api-key" name="embedding-api-key" type="password" autoComplete="off" data-ssoo-input-intent="noncredential-secret" data-1p-ignore="true" data-lpignore="true" data-bwignore="true" value={secret} disabled={clearSecret} onChange={event => { setSecret(event.target.value); probe.reset(); }} placeholder="공백은 저장된 키 유지" />}</SsooField>
    </>}
  </SsooSettingsFields>
  {config.provider !== 'environment' && <label className="flex items-center gap-2 text-sm"><Checkbox checked={config.enabled} disabled={busy} onCheckedChange={value => change('enabled', value === true)} />임베딩 활성화</label>}
  <p className="text-sm text-muted-foreground">모델·배포·차원 변경 후에는 재색인이 필요합니다. 기존 키워드 검색은 유지됩니다.</p>
  <SsooSettingsFields size="wide"><SsooField label="임베딩 설정 변경 사유" required hint="연결 확인·저장·재색인에 필요합니다."><Input required value={reason} maxLength={500} onChange={event => setReason(event.target.value)} /></SsooField></SsooSettingsFields>
  {(probe.error || save.error) && <SsooErrorNotice error={probe.error || save.error} />}
  {probe.data && (probe.data.ok ? <p role="status" className="text-sm">{probe.data.message}</p> : <SsooErrorNotice error={probe.data.message} />)}
  {busy && <p role="status" className="text-sm">{save.isPending ? '설정을 저장하고 있습니다.' : '연결을 확인하고 있습니다. 최초 로컬 모델 준비에는 시간이 걸릴 수 있습니다.'}</p>}
  <p className="text-xs text-muted-foreground">연결 확인은 임베딩을 생성합니다. 로컬은 외부 호출료가 없으며 Azure는 제공자 요금이 적용됩니다.</p><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={busy || !reason.trim()} onClick={() => probe.mutate(body)}>임베딩 생성 확인</Button><Button disabled={busy || !reason.trim()} onClick={() => save.mutate(body, { onSuccess: saved => draft.accept({ config: saved.config, updatedAt: saved.updatedAt, secret: '', clearSecret: false, reason: '' }) })}>임베딩 설정 저장·적용</Button><Button variant="outline" disabled={busy} onClick={reload}>임베딩 설정 다시 불러오기</Button></div>
  <SsooSettingsFields size="wide"><SsooField label="재색인 애플리케이션" actions={<Button variant="outline" disabled={busy || reindex.isPending || !reason.trim() || JSON.stringify(config) !== JSON.stringify(initial.config) || Boolean(secret) || clearSecret} onClick={() => reindex.mutate({ sourceApp, reason: reason.trim() })}>등록 문서 재색인 (최대 20건)</Button>}><NativeSelect value={sourceApp} onChange={event => setSourceApp(event.target.value)}><option value="dms">DMS</option><option value="sns">SNS</option><option value="pms">PMS</option><option value="bms">BMS</option></NativeSelect></SsooField></SsooSettingsFields>
  <p className="text-xs text-muted-foreground">현재 모델의 벡터가 없거나 오래된 등록 문서만 선택합니다. 이미 대기·실행 중인 대상은 중복 등록하지 않습니다. 위 변경 사유를 재색인 사유로 기록합니다.</p>
  {reindex.error && <SsooErrorNotice error={reindex.error} />}{reindex.data && <p role="status" className="text-sm">{reindex.data.message}</p>}
  </fieldset>;
}
