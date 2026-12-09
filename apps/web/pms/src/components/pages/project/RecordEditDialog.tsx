'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';
import {
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogForm,
  SsooWorkspaceDialogFooter,
  resolveSsooError,
  SsooField,
  SsooFormGrid,
  SsooWorkspaceDialogContent,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooErrorNotice,
} from '@ssoo/web-shell';


import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { PmsProjectAccessFeatures } from '@ssoo/types/pms';
import { useProjectAccess } from '@/hooks/queries';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { ProjectRecordResource } from '@/lib/record-edit-resource';
import { Button, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { Dialog, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { ProjectMemberOwnerSelect } from './tabs/ProjectMemberOwnerSelect';
export { editDate, savedDate } from '@/lib/project-record-edit';

export interface ProjectEditField {
  key: string;
  label: string;
  value: string | number | null | undefined;
  type?: 'text' | 'textarea' | 'date' | 'datetime-local' | 'number' | 'member' | 'entity';
  required?: boolean;
  min?: number;
  max?: number;
  options?: Record<string, string>;
}

interface RecordEditorRequest {
  projectId: number;
  recordKey: string;
  capability: keyof PmsProjectAccessFeatures;
  title: string;
  target: string;
  fields: ProjectEditField[];
  resource: ProjectRecordResource;
  disabled?: boolean;
  onSave: (values: Record<string, string>) => Promise<unknown>;
}
interface RecordEditorSource { read: () => RecordEditorRequest; trigger: () => HTMLButtonElement | null }
interface RecordEditorScope {
  sources: Map<string, Set<RecordEditorSource>>;
  open: (key: string, source: RecordEditorSource) => void;
}
const EditorContext = createContext<RecordEditorScope | null>(null);
const requestKey = (request: RecordEditorRequest) => `${request.projectId}:${request.recordKey}`;

/** The PMS pane owns its editor; virtualized rows only request editing. */
export function ProjectRecordEditorScope({ children }: { children: ReactNode }) {
  const sources = useRef(new Map<string, Set<RecordEditorSource>>());
  const occupied = useRef(false);
  const sequence = useRef(0);
  const [request, setRequest] = useState<{ key: string; source: RecordEditorSource; initial: RecordEditorRequest; sequence: number } | null>(null);
  const scope = useMemo<RecordEditorScope>(() => ({ sources: sources.current, open: (key, source) => {
    if (occupied.current || source.read().disabled) return;
    occupied.current = true;
    setRequest({ key, source, initial: source.read(), sequence: ++sequence.current });
  } }), []);
  return <EditorContext.Provider value={scope}>
    {children}
    {request && <RecordEditor key={request.sequence} initial={request.initial}
      read={() => ([...(sources.current.get(request.key) ?? [])].at(-1) ?? request.source).read()}
      trigger={() => [...(sources.current.get(request.key) ?? []), request.source].map(source => source.trigger()).find(button => button?.isConnected && button.getClientRects().length && !button.disabled) ?? null}
      onClosed={() => { occupied.current = false; }} />}
  </EditorContext.Provider>;
}

export function ProjectRecordEditDialog(props: RecordEditorRequest) {
  const scope = useContext(EditorContext);
  const latest = useRef(props);
  latest.current = props;
  const trigger = useRef<HTMLButtonElement>(null);
  const source = useMemo<RecordEditorSource>(() => ({ read: () => latest.current, trigger: () => trigger.current }), []);
  const key = requestKey(props);
  useEffect(() => {
    if (!scope) return;
    const entries = scope.sources.get(key) ?? new Set<RecordEditorSource>();
    entries.add(source); scope.sources.set(key, entries);
    return () => { entries.delete(source); if (!entries.size && scope.sources.get(key) === entries) scope.sources.delete(key); };
  }, [scope, key, source]);
  if (!scope) throw new Error('Project record editors require a PMS editor scope.');
  return <Button ref={trigger} size="sm" variant="outline" disabled={props.disabled}
    onClick={() => scope.open(key, source)}>{props.title}</Button>;
}

function RecordEditor({ initial, read, trigger, onClosed }: {
  initial: RecordEditorRequest; read: () => RecordEditorRequest;
  trigger: () => HTMLButtonElement | null; onClosed: () => void;
}) {
  const { projectId, title, target, fields } = initial;
  const [open, setOpen] = useState(true);
  const [baseline] = useState(() => Object.fromEntries(fields.map(field => [field.key, String(field.value ?? '')])));
  const [values, setValues] = useState(baseline);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [requiredEntityError, setRequiredEntityError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const access = useProjectAccess(projectId);
  const queryClient = useQueryClient();
  const resourceKey = initial.resource.queryKey;
  // Retain the owner's query and queryFn while its virtualized source row is absent.
  // The disabled observer subscribes without starting a second automatic request.
  const [resourceOptions] = useState(() => queryClient.getQueryCache().find({ queryKey: resourceKey, exact: true })?.options);
  const resourceQuery = useQuery({ ...resourceOptions, queryKey: resourceKey, enabled: false });
  const resourceState = resourceQuery;
  const getResourceState = () => queryClient.getQueryState(resourceKey);
  const resourceReady = resourceState?.status === 'success' && resourceState.fetchStatus === 'idle';
  const recordEditable = resourceReady && initial.resource.isEditable(resourceState.data);
  const requiresRefresh = error != null && ['not-found', 'conflict'].includes(resolveSsooError(error).kind);
  const disabled = !recordEditable || requiresRefresh || access.isError || !access.data?.data?.features[initial.capability] || read().disabled;
  const refreshResource = async () => {
    await resourceQuery.refetch({ throwOnError: true });
    const state = getResourceState();
    if (state?.status !== 'success' || state.fetchStatus !== 'idle') throw state?.error ?? new Error('목록을 확인하지 못했습니다. 다시 조회해 주세요.');
  };
  const retryRead = async () => { await refreshResource(); setError(null); };
  const identity = requestKey(initial);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const dirty = open && JSON.stringify(values) !== JSON.stringify(baseline);
  useSsooUnsavedChanges(dirty, saving);
  const exit = useSsooEditorExit({ scopeKey: open ? identity : null, dirty, busy: saving });
  const finish = () => { setOpen(false); onClosed(); };
  const close = () => { void exit.requestExit(finish); };
  return <>
    <Dialog open={open} onOpenChange={next => { if (!next) close(); }}>
      <SsooWorkspaceDialogContent size="detail" returnFocus={trigger}>
        <SsooWorkspaceDialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{target}</DialogDescription></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogForm onSubmit={async event => {
          event.preventDefault(); if (disabled || inFlight.current) return;
          const missingEntity = fields.find(field => field.type === 'entity' && field.required && !values[field.key]);
          if (missingEntity) { setRequiredEntityError(missingEntity.key); return; }
          setRequiredEntityError(null);
          inFlight.current = true;
          setSaving(true); setError(null);
          try {
            const [latestAccess] = await Promise.all([access.refetch(), refreshResource()]);
            const current = read();
            if (!mounted.current) return;
            if (latestAccess.isError || !latestAccess.data?.data?.features[initial.capability]) throw new Error('편집 권한을 확인하지 못했습니다. 입력을 유지했으니 권한을 확인한 뒤 다시 저장해 주세요.');
            if (!initial.resource.isEditable(getResourceState()?.data)) throw new Error('대상이 삭제되었거나 처리 상태가 바뀌어 저장할 수 없습니다. 입력은 유지됩니다.');
            if (requestKey(current) !== identity || current.disabled) throw new Error('대상 상태가 변경되어 저장할 수 없습니다. 입력을 확인한 뒤 다시 시도해 주세요.');
            await current.onSave(values);
            if (mounted.current) finish();
          } catch (failure) { if (mounted.current) setError(failure); }
          finally { inFlight.current = false; if (mounted.current) setSaving(false); }
        }}>
          <SsooWorkspaceDialogBody>
            <SsooFormGrid>
              {fields.map(field => field.type === 'entity' ? <PmsEntityPicker key={field.key} label={field.label} scopeKey={`${projectId}:${initial.recordKey}:${field.key}`} value={values[field.key]}
                options={Object.entries(field.options ?? {}).map(([value, label]) => ({ value, label }))} disabled={disabled || saving} required={field.required} fieldError={requiredEntityError === field.key ? `${field.label} 항목을 선택해 주세요.` : undefined}
                onChange={value => { setValues(previous => ({ ...previous, [field.key]: value })); if (requiredEntityError === field.key) setRequiredEntityError(null); }} />
                : field.type === 'member' ? <ProjectMemberOwnerSelect key={field.key} presentation="picker" scopeKey={`${initial.recordKey}:${field.key}`} ariaLabel={field.label} projectId={projectId} value={values[field.key]} disabled={disabled || saving}
                  onChange={value => setValues(previous => ({ ...previous, [field.key]: value ?? '' }))} />
                  : <SsooField key={field.key} label={field.label} required={field.required} span={field.type === 'textarea' ? 'full' : 1}>
                    {controlProps => field.options ? <NativeSelect {...controlProps} value={values[field.key] ?? ''} disabled={disabled || saving} onChange={event => setValues(previous => ({ ...previous, [field.key]: event.target.value }))}>
                      {values[field.key] && !(values[field.key] in field.options) && <option value={values[field.key]}>{values[field.key]} (현재 값)</option>}
                      {Object.entries(field.options).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </NativeSelect> : field.type === 'textarea' ? <Textarea {...controlProps} value={values[field.key] ?? ''} disabled={disabled || saving} onChange={event => setValues(previous => ({ ...previous, [field.key]: event.target.value }))} />
                      : <Input {...controlProps} type={field.type ?? 'text'} value={values[field.key] ?? ''} min={field.min} max={field.max} step={field.type === 'number' ? 'any' : undefined} disabled={disabled || saving} onChange={event => setValues(previous => ({ ...previous, [field.key]: event.target.value }))} />}
                  </SsooField>)}
            </SsooFormGrid>
          </SsooWorkspaceDialogBody>
          <SsooWorkspaceDialogFooter feedback={<>
            {access.isError && <SsooErrorNotice error={access.error} actions={[{ label: '권한 다시 확인', onClick: () => access.refetch(), intent: 'retry' }]} />}
            {resourceState?.fetchStatus === 'fetching' && <p role="status" className="text-sm text-muted-foreground">현재 목록을 확인하고 있습니다.</p>}
            {resourceState?.status === 'error' && <SsooErrorNotice error={resourceState.error} actions={[{ label: '목록 다시 조회', onClick: retryRead, intent: 'retry', disabled: saving }]} />}
            {resourceReady && !recordEditable && <SsooErrorNotice message="대상이 삭제되었거나 처리 상태가 바뀌어 저장할 수 없습니다. 입력은 유지됩니다." actions={[{ label: '목록 다시 조회', onClick: retryRead, intent: 'retry', disabled: saving }]} />}
            {!access.isError && !access.isLoading && !access.data?.data?.features[initial.capability] && <SsooErrorNotice compact>현재 편집 권한이 없습니다. 입력은 유지됩니다.</SsooErrorNotice>}
            {error != null && resourceState?.status !== 'error' && recordEditable && <SsooErrorNotice error={error} actions={[{
              label: '목록 다시 조회', intent: 'retry', disabled: saving,
              onClick: retryRead,
            }]} />}
          </>}><Button type="button" variant="outline" onClick={close}>취소</Button><Button type="submit" disabled={disabled || saving}>{saving ? '저장 중…' : '변경 저장'}</Button></SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogForm>
      </SsooWorkspaceDialogContent>
    </Dialog>
    {exit.dialog}
  </>;
}
