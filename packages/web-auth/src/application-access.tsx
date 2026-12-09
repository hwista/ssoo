'use client';
import {
  SsooWorkspaceDialogHeader as DialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter as DialogFooter,
  SsooField,
  SsooFormGrid,
  SsooFormRegion,
  SsooReadonlyField,
  SsooEntityPickerField,
  SsooWorkspaceDisclosure,
  SsooViewTabs,
  useSsooWorkspaceView,
  useSsooWorkspaceQueryValue,
  useSsooWorkspaceQueryUpdate,
  useSsooUnsavedChanges,
  useSsooWorkspaceConfirm,
  SsooDataGrid,
  SsooErrorNotice,
  SsooSearchInput,
  SsooWorkspaceDialogContent,
  SsooWorkspaceFilterField,
  SsooWorkspaceFilters,
  SsooWorkspacePicker,
  SsooWorkspaceSection,
} from '@ssoo/web-shell';

import { useId, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AccessScope, AccessSubjectOption, ApplicationAccessAssignment, ApplicationAccessRole, ApplicationPermissionCatalog } from '@ssoo/types/common';
import { Badge, Button, Checkbox, Dialog, DialogDescription, DialogTitle, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { createSharedAxiosApiClient } from './axios-api-client';
import { getCommonSearchApiBaseUrl } from './search-routing';
import { ApplicationAccessHistory } from './application-access-history';
import { SharedApplicationNavigationManagement } from './application-navigation-management';
import { SharedApplicationMenuRoles } from './application-menu-roles';
import { notifyApplicationAccessChanged, useApplicationNavigation } from './application-navigation';

type ManagedApplication = 'admin' | 'pms' | 'bms';
const APP_LABELS: Record<ManagedApplication, string> = { admin: '플랫폼 관리', pms: '프로젝트 관리', bms: '사업관리 시스템' };
const client = () => createSharedAxiosApiClient({ baseURL: getCommonSearchApiBaseUrl() });
async function read<T>(path: string): Promise<T> {
  const response = await client().get<{ success: boolean; data: T }>(path);
  if (!response.data.success) throw new Error('권한 정보를 조회하지 못했습니다.');
  return response.data.data;
}
async function write<T>(path: string, body: unknown, method: 'post' | 'put'): Promise<T> {
  const response = await client()[method]<{ success: boolean; data: T }>(path, body);
  if (!response.data.success) throw new Error('권한 변경을 저장하지 못했습니다.');
  return response.data.data;
}

interface AssignmentDraft {
  roleId: string; principalKind: 'user' | 'organization'; principalId: string;
  scopeKind: 'application' | 'organization' | 'object'; organizationId: string;
  objectType: string; objectId: string; effectiveFrom: string; effectiveTo: string; reason: string;
}
const emptyAssignment = (): AssignmentDraft => ({ roleId: '', principalKind: 'user', principalId: '', scopeKind: 'application', organizationId: '', objectType: '', objectId: '', effectiveFrom: '', effectiveTo: '', reason: '' });
const localDate = (value: string | null) => {
  if (!value) return '';
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function SharedAccessChoice({ label, endpoint, selected, onSelect, disabled }: {
  label: string; endpoint: string; selected: string; onSelect: (id: string) => void; disabled?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState(!selected);
  const [chosen, setChosen] = useState<{ endpoint: string; item: AccessSubjectOption } | null>(null);
  const opener = useRef<HTMLElement>(null);
  const [items, setItems] = useState<AccessSubjectOption[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setItems([]); setError(null); setLoading(true);
    const timer = setTimeout(() => {
      void read<AccessSubjectOption[]>(`${endpoint}&q=${encodeURIComponent(query)}`)
        .then(value => { if (current) setItems(value); })
        .catch(cause => { if (current) setError(cause); })
        .finally(() => { if (current) setLoading(false); });
    }, 150);
    return () => { current = false; clearTimeout(timer); };
  }, [endpoint, query, retry]);
  const currentChoice = items.find(item => item.id === selected)
    ?? (chosen?.endpoint === endpoint && chosen.item.id === selected ? chosen.item : null);
  return <>
    <SsooReadonlyField label={label} value={selected ? currentChoice?.label ?? (loading ? '이름 확인 중…' : '이름 확인 필요') : null}
      hint={!expanded && error ? <SsooErrorNotice as="span" error={error} actions={[{ label: '다시 조회', onClick: () => setRetry(value => value + 1) }]} /> : undefined} />
    <SsooFormRegion><SsooWorkspaceDisclosure layout="inline" summary={`${label} 찾기`} open={expanded} disabled={disabled}
      summaryRef={opener} onToggle={event => setExpanded(event.currentTarget.open)}>
    <SsooWorkspacePicker<AccessSubjectOption> viewport="choices" label={label} columnLabels={{ title: label }} items={items} itemKey={item => item.id}
    selectedKey={selected} onSelect={item => { onSelect(item.id); setChosen({ endpoint, item }); setExpanded(false); requestAnimationFrame(() => opener.current?.focus()); }} disabled={disabled} loading={loading} error={error}
    errorActions={[{ label: "다시 조회", onClick: () => setRetry(value => value + 1) }]} empty={{ message: "조건에 맞는 대상이 없습니다." }}
    filters={<SsooWorkspaceFilterField label={`${label} 검색`}><SsooSearchInput id={`platform-access-${label}-input`} name={`platform-access-${label}-query`} ariaLabel={`${label} 검색`} intent="entity-lookup" value={query} onChange={event => setQuery(event.target.value)} /></SsooWorkspaceFilterField>}
    describe={item => ({ title: item.label, selectLabel: `${item.label} 선택` })} />
    </SsooWorkspaceDisclosure></SsooFormRegion>
  </>;
}

/** One management surface for all applications; application changes data and authorization only. */
export function SharedApplicationAccess({ application: fixedApplication, preferenceScope }: { application?: ManagedApplication; preferenceScope?: string }) {
  const { confirm, dialog: confirmationDialog } = useSsooWorkspaceConfirm();
  const navigation = useApplicationNavigation(fixedApplication ?? 'admin');
  const allowedApplications = navigation.snapshot?.manageableApplications.filter((app): app is ManagedApplication => app in APP_LABELS) ?? [];
  const panelId = useId();
  const explicitApplication = useSsooWorkspaceQueryValue('accessApp');
  const requestedRoleId = useSsooWorkspaceQueryValue('roleId');
  const updateQuery = useSsooWorkspaceQueryUpdate();
  const initializedRole = useRef<string | null>(null);
  const loadedApplication = useRef<string | null>(null);
  const [requestedApplication, setApplication] = useSsooWorkspaceView<ManagedApplication>('accessApp', fixedApplication ?? 'admin', ['admin', 'pms', 'bms'], { preservesDraft: true, resetParameters: ['roleId'] });
  // Keep saved application links and their role target valid after the product rename.
  const application = fixedApplication ?? (explicitApplication === 'crm' ? 'bms' : requestedApplication);
  useEffect(() => { if (!fixedApplication && !explicitApplication && allowedApplications.length && !allowedApplications.includes(application)) setApplication(allowedApplications[0]); }, [fixedApplication, explicitApplication, application, allowedApplications.join('|')]);
  const [childDirty, setChildDirty] = useState(false);
  const [childSaving, setChildSaving] = useState(false);
  const [view, setView] = useSsooWorkspaceView('accessView', 'roles', ['roles', 'assignments', 'menus', 'menu-roles'], { preservesDraft: true });
  const [roles, setRoles] = useState<ApplicationAccessRole[]>([]);
  const [catalog, setCatalog] = useState<ApplicationPermissionCatalog | null>(null);
  const [assignmentStatus, setAssignmentStatus] = useState('current');
  const [assignments, setAssignments] = useState<ApplicationAccessAssignment[]>([]);
  const [roleId, setRoleId] = useState('');
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [roleQuery, setRoleQuery] = useState('');
  const [assignmentRolePickerOpen, setAssignmentRolePickerOpen] = useState(false);
  const [assignmentRoleQuery, setAssignmentRoleQuery] = useState('');
  const [codes, setCodes] = useState<string[]>([]);
  const [baseCodes, setBaseCodes] = useState<string[]>([]);
  const [roleRevision, setRoleRevision] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [newRole, setNewRole] = useState({ code: '', name: '', reason: '' });
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [editing, setEditing] = useState<ApplicationAccessAssignment | null>(null);
  const [draft, setDraft] = useState<AssignmentDraft>(emptyAssignment);
  const [assignmentBaseline, setAssignmentBaseline] = useState(() => JSON.stringify(emptyAssignment()));
  const generation = useRef(0);
  const base = `/access/applications/${application}`;
  const selectedRole = roles.find(role => role.id === roleId);
  const assignmentRole = roles.find(role => role.id === draft.roleId);
  const restrictedObjectType = assignmentRole?.scopeType.startsWith('object:') ? assignmentRole.scopeType.slice(7) : null;
  const dirty = [...codes].sort().join('|') !== [...baseCodes].sort().join('|');
  const roleDirty = dirty || Boolean(reason.trim());
  const createDirty = createOpen && Object.values(newRole).some(Boolean);
  const assignmentDirty = assignmentOpen && JSON.stringify(draft) !== assignmentBaseline;
  useSsooUnsavedChanges(roleDirty || childDirty || createDirty || assignmentDirty, saving || childSaving);
  useEffect(() => {
    initializedRole.current = null; loadedApplication.current = null;
    setRolePickerOpen(false); setRoleQuery(''); setAssignmentRolePickerOpen(false); setAssignmentRoleQuery('');
    setRoleId(''); setCodes([]); setBaseCodes([]); setReason(''); setMessage(''); setRoles([]); setCatalog(null); setAssignments([]);
    setCreateOpen(false); setNewRole({ code: '', name: '', reason: '' });
    setAssignmentOpen(false); setEditing(null); setDraft(emptyAssignment()); setAssignmentBaseline(JSON.stringify(emptyAssignment()));
  }, [application]);
  const allowedApplicationKey = allowedApplications.join('|');
  const roleChoiceOwner = useMemo(() => ({ application, view, roleId, codes, reason, loading, saving, roles, rolePickerOpen, assignmentOpen, editing, assignmentRolePickerOpen, draft, catalog, allowed: allowedApplicationKey }),
    [application, view, roleId, codes, reason, loading, saving, roles, rolePickerOpen, assignmentOpen, editing, assignmentRolePickerOpen, draft, catalog, allowedApplicationKey]);
  const currentRoleChoiceOwner = useRef<typeof roleChoiceOwner | null>(roleChoiceOwner);
  currentRoleChoiceOwner.current = roleChoiceOwner;
  useEffect(() => () => { currentRoleChoiceOwner.current = null; }, []);
  useEffect(() => { setRolePickerOpen(false); setRoleQuery(''); }, [view]);
  useEffect(() => { setAssignmentRolePickerOpen(false); setAssignmentRoleQuery(''); }, [assignmentOpen, editing]);
  const chooseEditingRole = async (candidate: ApplicationAccessRole) => {
    const owner = roleChoiceOwner;
    if (currentRoleChoiceOwner.current !== owner || !owner.rolePickerOpen || owner.view !== 'roles' || owner.loading || owner.saving || !allowedApplications.includes(owner.application)) return false;
    if (loadedApplication.current !== owner.application) return false;
    const role = owner.roles.find(item => item.id === candidate.id && item.active);
    if (!role) return false;
    if (role.id === owner.roleId) return true;
    if (roleDirty && !await confirm('저장하지 않은 변경을 버리고 다른 역할을 선택할까요?')) return false;
    if (currentRoleChoiceOwner.current !== owner || loadedApplication.current !== owner.application) return false;
    selectRole(role); initializedRole.current = `${owner.application}:${role.id}`; updateQuery({ roleId: role.id });
    return true;
  };
  const chooseAssignmentRole = (candidate: ApplicationAccessRole | null) => {
    const owner = roleChoiceOwner;
    if (currentRoleChoiceOwner.current !== owner || !owner.assignmentOpen || owner.editing || !owner.assignmentRolePickerOpen || owner.loading || owner.saving || loadedApplication.current !== owner.application || !allowedApplications.includes(owner.application)) return false;
    const role = candidate ? owner.roles.find(item => item.id === candidate.id && item.active) : null;
    if (candidate && !role) return false;
    if ((role?.id ?? '') === owner.draft.roleId) return true;
    const type = role?.scopeType.startsWith('object:') ? role.scopeType.slice(7) : null;
    setDraft(current => ({ ...current, roleId: role?.id ?? '', scopeKind: type ? 'object' : 'application', objectType: type ?? owner.catalog?.objectTypes[0]?.type ?? '', objectId: '', organizationId: '' }));
    return true;
  };
  const matchesRole = (role: ApplicationAccessRole, query: string) => `${role.name} ${role.code}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
  const openCreateRole = async () => {
    if (roleDirty && !await confirm({ title: '다른 역할 등록', description: '현재 역할의 저장하지 않은 기능 변경과 사유를 버리고 새 역할을 등록할까요?', confirmLabel: '변경 버리고 역할 등록', cancelLabel: '계속 편집', destructive: true })) return;
    setCodes(baseCodes); setReason(''); setError(null); setNewRole({ code: '', name: '', reason: '' }); setCreateOpen(true);
  };
  const closeCreateRole = async () => {
    if (saving || (createDirty && !await confirm({ title: '역할 등록 취소', description: '작성한 역할 이름·코드·사유를 버릴까요?', confirmLabel: '입력 버리기', cancelLabel: '계속 작성', destructive: true }))) return;
    setCreateOpen(false); setNewRole({ code: '', name: '', reason: '' });
  };
  const reload = useCallback(async () => {
    if (!allowedApplications.includes(application)) {
      setLoading(false);
      return;
    }
    const version = ++generation.current; setLoading(true); setError(null);
    try {
      const [nextRoles, nextCatalog, nextAssignments] = await Promise.all([
        read<ApplicationAccessRole[]>(`${base}/roles`), read<ApplicationPermissionCatalog>(`${base}/catalog`), read<ApplicationAccessAssignment[]>(`${base}/assignments`),
      ]);
      if (version !== generation.current) return;
      loadedApplication.current = application;
      setRoles(nextRoles); setCatalog(nextCatalog); setAssignments(nextAssignments);
    } catch (cause) { if (version === generation.current) setError(cause); }
    finally { if (version === generation.current) setLoading(false); }
  }, [base, fixedApplication, allowedApplications.join('|')]);
  useEffect(() => {
    void reload(); return () => { generation.current++; };
  }, [reload]);
  const selectRole = (role: ApplicationAccessRole) => {
    setRoleId(role.id); setCodes(role.permissionCodes); setBaseCodes(role.permissionCodes); setRoleRevision(role.revision); setReason(''); setMessage(''); setError(null);
  };
  useEffect(() => {
    const context = `${application}:${requestedRoleId ?? ''}`;
    if (loading || error || loadedApplication.current !== application || initializedRole.current === context) return;
    initializedRole.current = context;
    const role = roles.find(item => item.id === requestedRoleId);
    if (role) selectRole(role);
    else { setRoleId(requestedRoleId ?? ''); setCodes([]); setBaseCodes([]); setReason(''); }
  }, [application, requestedRoleId, roles, loading, error]);
  const run = async (operation: () => Promise<void>) => {
    setSaving(true); setError(null); setMessage('');
    try { await operation(); notifyApplicationAccessChanged(); } catch (cause) { setError(cause); } finally { setSaving(false); }
  };
  const saveRole = () => run(async () => {
    if (!selectedRole?.active || !reason.trim() || !dirty) return;
    if (!await confirm(`${selectedRole.name} 역할의 기능 권한을 변경할까요? 기존 할당에도 반영됩니다.`)) return;
    const saved = await write<ApplicationAccessRole>(`${base}/roles/${roleId}`, { permissionCodes: codes, expectedRevision: roleRevision, reason }, 'put');
    selectRole(saved); await reload(); setMessage('역할의 기능 권한을 저장했습니다.');
  });
  const compareLatestRole = async () => {
    setSaving(true); setError(null);
    try {
      const next = await read<ApplicationAccessRole[]>(`${base}/roles`);
      const latest = next.find(role => role.id === roleId && role.active);
      if (!latest) throw new Error('현재 역할을 편집할 수 없습니다. 역할 목록을 다시 조회해 주세요.');
      setRoles(next); setBaseCodes(latest.permissionCodes); setRoleRevision(latest.revision);
      setMessage('최신 기능 권한을 읽었습니다. 유지된 입력과 차이를 확인한 뒤 저장하세요.');
    } catch (cause) { setError(cause); } finally { setSaving(false); }
  };
  const createRole = () => run(async () => {
    const saved = await write<ApplicationAccessRole>(`${base}/roles`, newRole, 'post');
    setCreateOpen(false); setNewRole({ code: '', name: '', reason: '' }); await reload(); selectRole(saved); initializedRole.current = `${application}:${saved.id}`; updateQuery({ roleId: saved.id, accessView: 'roles' }); setMessage('역할을 등록했습니다. 기능 권한을 선택해 주세요.');
  });
  const openAssignment = (item?: ApplicationAccessAssignment) => {
    setEditing(item ?? null); setError(null);
    const nextDraft: AssignmentDraft = item ? {
      roleId: item.roleId, principalKind: item.principal.kind, principalId: item.principal.id,
      scopeKind: item.scope.kind === 'platform' ? 'application' : item.scope.kind,
      organizationId: item.scope.kind === 'organization' ? item.scope.organizationId : '',
      objectType: item.scope.kind === 'object' ? item.scope.objectType : '', objectId: item.scope.kind === 'object' ? item.scope.objectId : '',
      effectiveFrom: localDate(item.effectiveFrom), effectiveTo: localDate(item.effectiveTo), reason: '',
    } : { ...emptyAssignment(), roleId, scopeKind: selectedRole?.scopeType.startsWith('object:') ? 'object' : 'application', objectType: selectedRole?.scopeType.startsWith('object:') ? selectedRole.scopeType.slice(7) : catalog?.objectTypes[0]?.type ?? '' };
    setDraft(nextDraft); setAssignmentBaseline(JSON.stringify(nextDraft));
    setAssignmentOpen(true);
  };
  const saveAssignment = (active: boolean) => run(async () => {
    const scope: AccessScope = draft.scopeKind === 'application' ? { kind: 'application', application }
      : draft.scopeKind === 'organization' ? { kind: 'organization', application, organizationId: draft.organizationId }
        : { kind: 'object', application, objectType: draft.objectType, objectId: draft.objectId };
    if (!await confirm(`${active ? '역할을 부여하거나 기간을 변경' : '역할 할당을 회수'}할까요?`)) return;
    await write(`${base}/assignments${editing ? `/${editing.id}` : ''}`, {
      roleId: draft.roleId, principalKind: draft.principalKind, principalId: draft.principalId, scope,
      effectiveFrom: draft.effectiveFrom ? new Date(draft.effectiveFrom).toISOString() : null,
      effectiveTo: draft.effectiveTo ? new Date(draft.effectiveTo).toISOString() : null,
      active, reason: draft.reason, expectedRevision: editing?.revision,
    }, editing ? 'put' : 'post');
    setAssignmentOpen(false); await reload(); setMessage(active ? '역할 할당을 저장했습니다.' : '역할 할당을 회수했습니다.');
  });
  const rows = useMemo(() => assignments.map(item => ({ ...item, status: !item.active ? '회수됨'
    : item.effectiveTo && Date.parse(item.effectiveTo) <= Date.now() ? '만료'
      : item.effectiveFrom && Date.parse(item.effectiveFrom) > Date.now() ? '예정' : '유효 기간 중' })), [assignments]);
  const canSubmitAssignment = Boolean(draft.roleId && draft.principalId && draft.reason.trim()
    && (draft.scopeKind !== 'organization' || draft.organizationId) && (draft.scopeKind !== 'object' || (draft.objectType && draft.objectId)));

  if (!allowedApplications.includes(application)) return <SsooWorkspaceSection layout="workspace" aria-label="앱 공통 역할·범위 관리">
    {navigation.loading ? <p role="status">관리 가능한 앱을 확인하는 중…</p> : navigation.error ? <SsooErrorNotice error={navigation.error} /> : <p role="status">{explicitApplication ? '요청한 앱의 관리 권한이 없습니다.' : '현재 관리 권한이 있는 앱이 없습니다.'}</p>}
    <Button variant="outline" disabled={navigation.loading} onClick={() => void navigation.refresh()}>관리 권한 다시 확인</Button>
  </SsooWorkspaceSection>;

  return <SsooWorkspaceSection layout="workspace" aria-label="앱 공통 역할·범위 관리">
    {confirmationDialog}
    {navigation.error ? <SsooErrorNotice error={navigation.error}><Button variant="outline" disabled={navigation.loading} onClick={() => void navigation.refresh()}>관리 권한 다시 확인</Button></SsooErrorNotice> : null}
    <SsooViewTabs panelId={panelId} ariaLabel="앱 권한 관리 보기" items={[{ id: 'roles', label: '역할·기능 연결' }, { id: 'assignments', label: '대상·범위 할당' }, { id: 'menus', label: '메뉴 구성' }, { id: 'menu-roles', label: '역할별 메뉴 접근' }].map(item => ({ ...item, disabled: saving || childSaving }))} activeItemId={view}
      onItemSelect={async item => { if (!childDirty || await confirm('저장하지 않은 메뉴 변경을 버리고 보기를 전환할까요?')) { setView(item.id as typeof view); setMessage(''); } }} />
    <div id={panelId} role="tabpanel" aria-label={{ roles: "역할·기능 연결", assignments: "대상·범위 할당", menus: "메뉴 구성", "menu-roles": "역할별 메뉴 접근" }[view]} className="flex min-h-0 flex-1 flex-col gap-3">
    <SsooWorkspaceFilters label="권한 관리 대상">
      {!fixedApplication && <SsooWorkspaceFilterField label="대상 앱"><NativeSelect value={application} disabled={saving || childSaving} onChange={async event => { const value = event.target.value; if (!(roleDirty || childDirty) || await confirm('저장하지 않은 변경을 버리고 앱을 전환할까요?')) setApplication(value as ManagedApplication); }}>{allowedApplications.map(code => <option key={code} value={code}>{APP_LABELS[code]}</option>)}</NativeSelect></SsooWorkspaceFilterField>}
      <Button variant="outline" disabled={loading || saving || childSaving} onClick={async () => { if (!(roleDirty || childDirty) || await confirm('저장하지 않은 변경을 버리고 다시 조회할까요?')) { initializedRole.current = null; setCodes([]); setBaseCodes([]); setReason(''); void reload(); } }}>권한 새로고침</Button>
      {view === 'assignments' && <SsooWorkspaceFilterField label="할당 조회 범위"><NativeSelect value={assignmentStatus} onChange={event => setAssignmentStatus(event.target.value)}><option value="current">현재 유효 기간 중</option><option value="all">예정·만료·회수 포함</option></NativeSelect></SsooWorkspaceFilterField>}
      {view === 'roles' || (view === 'assignments' && !roles.some(role => role.active)) ? <Button disabled={loading || saving || !catalog} onClick={() => { void openCreateRole(); }}>역할 등록</Button> : view === 'assignments' ? <Button disabled={loading || saving || !roles.some(role => role.active)} onClick={() => openAssignment()}>역할 부여</Button> : null}
    </SsooWorkspaceFilters>
    {error && !createOpen && !assignmentOpen ? <SsooErrorNotice error={error}>{view === 'roles' && selectedRole ? <Button variant="outline" disabled={saving} onClick={() => void compareLatestRole()}>최신 권한과 입력 비교</Button> : <Button variant="outline" onClick={() => void reload()}>다시 조회</Button>}</SsooErrorNotice> : null}
    {message ? <p role="status">{message}</p> : null}
    {view === 'assignments' && !loading && !error && !roles.some(role => role.active) ? <p role="status" className="text-sm">부여할 활성 앱 역할이 없습니다. 역할 등록 후 대상과 범위를 지정하세요.</p> : null}
    {view === 'menus' ? <SharedApplicationNavigationManagement key={application} application={application} onDirtyChange={setChildDirty} onBusyChange={setChildSaving} /> : view === 'menu-roles' ? <SharedApplicationMenuRoles key={application} application={application} onCreateRole={() => { void openCreateRole(); }} onDirtyChange={setChildDirty} onBusyChange={setChildSaving} /> : view === 'roles' ? <SsooWorkspaceSection layout="scroll" aria-label="공통 역할 편집">
      <SsooEntityPickerField<ApplicationAccessRole> label="편집할 역할" layout="filter" scopeKey={`${application}:editing-role`}
        open={rolePickerOpen} onOpenChange={value => { setRolePickerOpen(value); if (value) setRoleQuery(''); }} query={roleQuery} onQueryChange={setRoleQuery} onSearch={setRoleQuery}
        disabled={loading || saving} selection={roleId ? { key: roleId, title: selectedRole?.name ?? '이름 확인 필요' } : null} onSelect={chooseEditingRole}
        picker={{ items: roles.filter(role => matchesRole(role, roleQuery)), itemKey: role => role.id, loading,
          columnLabels: { title: '역할', detail: '역할 코드', status: '운영 상태' }, empty: { message: '조건에 맞는 역할이 없습니다.' },
          describe: role => ({ title: role.name, detail: role.code, status: role.active ? '활성' : '비활성', disabled: !role.active, selectLabel: `${role.name} 선택` }) }} />
      {loading ? <p role="status">권한 정보를 불러오는 중…</p> : roleId && !selectedRole ? <p role="status">요청한 역할 #{roleId}을 이 앱에서 찾을 수 없습니다. 다른 역할을 선택하거나 이력으로 돌아가 확인하세요.</p> : !roles.length ? <p>등록된 앱 역할이 없습니다. 역할을 등록한 뒤 기능과 적용 범위를 지정하세요.</p> : !selectedRole ? <p>편집할 역할을 선택하세요.</p> : <>
        {!selectedRole.active ? <p role="status">비활성 역할입니다. 기능 연결과 이력을 조회할 수 있으며 변경할 수 없습니다.</p> : null}
        <p>{selectedRole.name} · 등록된 직접 할당 {selectedRole.assignmentCount}건</p>
        <ApplicationAccessHistory application={application} kind="role" id={selectedRole.id} label="기능 연결 변경 이력" />
        <div className="grid gap-2 md:grid-cols-2">{catalog?.permissions.map(permission => <label key={permission.permissionCode} className="flex items-start gap-3 rounded-md border p-3"><Checkbox aria-label={permission.permissionName} checked={codes.includes(permission.permissionCode)} disabled={saving || !selectedRole.active} onCheckedChange={checked => setCodes(current => checked === true ? [...new Set([...current, permission.permissionCode])] : current.filter(code => code !== permission.permissionCode))} /><span>{permission.permissionName}</span></label>)}</div>
        {dirty ? <p role="status">추가 {codes.filter(code => !baseCodes.includes(code)).length}개 · 제거 {baseCodes.filter(code => !codes.includes(code)).length}개</p> : null}
        <SsooField label="기능 권한 변경 사유" required><Textarea value={reason} onChange={event => setReason(event.target.value)} disabled={saving || !selectedRole.active} maxLength={2000} /></SsooField>
        <Button disabled={!selectedRole.active || !dirty || !reason.trim() || saving} onClick={() => void saveRole()}>{saving ? '저장 중…' : '기능 권한 저장'}</Button>
      </>}
    </SsooWorkspaceSection> : <SsooDataGrid gridId={`platform.access.${application}.assignments`} preferenceScope={preferenceScope} data={rows.filter(row => assignmentStatus === 'all' || row.status === '유효 기간 중')} heightMode="fill" getRowId={row => row.id} loading={loading} error={error instanceof Error ? error : error ? String(error) : null} onRetry={() => void reload()} emptyState="등록된 직접 역할 할당이 없습니다." mobileSummaryColumns={['subject', 'role', 'scope', 'state', 'actions']} columns={[
      { id: 'subject', header: '부여 대상', accessorKey: 'principalName', flex: 1, minSize: 180 },
      { id: 'role', header: '역할', accessorKey: 'roleName', size: 180 },
      { id: 'scope', header: '적용 범위', accessorKey: 'scopeName', flex: 1, minSize: 160 },
      { id: 'state', header: '할당 상태', accessorKey: 'status', size: 120, cell: ({ row: { original } }) => <Badge variant={original.status === '유효 기간 중' ? 'success' : 'muted'}>{original.status}</Badge> },
      { id: 'actions', header: '관리', actions: 'single', cell: ({ row: { original } }) => <Button variant="outline" size="gridAction" onClick={() => openAssignment(original)}>기간·회수 관리</Button> },
    ]} />}

    </div>
    <Dialog open={createOpen} onOpenChange={open => { if (!open) void closeCreateRole(); }}><SsooWorkspaceDialogContent><DialogHeader><DialogTitle>역할 등록</DialogTitle><DialogDescription>{APP_LABELS[application]}에서 사용할 역할을 등록합니다.</DialogDescription></DialogHeader>
      <SsooWorkspaceDialogBody>
      <SsooFormGrid>
      <SsooField label="역할 이름" required><Input disabled={saving} name="access-role-name" value={newRole.name} onChange={event => setNewRole(current => ({ ...current, name: event.target.value }))} maxLength={120} /></SsooField>
      <SsooField label="역할 코드" required hint="영문 소문자로 시작하며 숫자·점·밑줄·하이픈을 사용할 수 있습니다."><Input disabled={saving} name="access-role-code" value={newRole.code} onChange={event => setNewRole(current => ({ ...current, code: event.target.value }))} maxLength={80} /></SsooField>
      <SsooField label="등록 사유" required span="full"><Textarea disabled={saving} value={newRole.reason} onChange={event => setNewRole(current => ({ ...current, reason: event.target.value }))} maxLength={2000} /></SsooField>
      </SsooFormGrid>
      </SsooWorkspaceDialogBody>
      <DialogFooter feedback={<>{error ? <SsooErrorNotice error={error} /> : null}</>}><Button variant="outline" disabled={saving} onClick={() => { void closeCreateRole(); }}>취소</Button><Button disabled={saving || !newRole.name.trim() || !newRole.code.trim() || !newRole.reason.trim()} onClick={() => void createRole()}>역할 등록</Button></DialogFooter>
    </SsooWorkspaceDialogContent></Dialog>
    <Dialog open={assignmentOpen} onOpenChange={async open => { if (!saving && (open || !assignmentDirty || await confirm('저장하지 않은 할당 입력을 닫을까요?'))) setAssignmentOpen(open); }}><SsooWorkspaceDialogContent size="detail"><DialogHeader><DialogTitle>{editing ? '역할 할당 관리' : '역할 부여'}</DialogTitle><DialogDescription>{editing ? `${editing.principalName} · ${editing.roleName} · ${editing.scopeName}` : '역할을 받을 대상과 적용할 업무 범위를 선택하세요.'}</DialogDescription></DialogHeader>
      <SsooWorkspaceDialogBody>
      <SsooFormGrid>
      {editing && <SsooFormRegion><ApplicationAccessHistory embedded application={application} kind="assignment" id={editing.id} /></SsooFormRegion>}
      {!editing && <>
        <SsooEntityPickerField<ApplicationAccessRole> label="부여할 역할" required allowClearWhenRequired scopeKey={`${application}:assignment-role:${assignmentOpen}`}
          open={assignmentRolePickerOpen} onOpenChange={value => { setAssignmentRolePickerOpen(value); if (value) setAssignmentRoleQuery(''); }} query={assignmentRoleQuery} onQueryChange={setAssignmentRoleQuery} onSearch={setAssignmentRoleQuery}
          disabled={saving || loading} selection={draft.roleId ? { key: draft.roleId, title: assignmentRole?.name ?? '이름 확인 필요' } : null}
          onSelect={chooseAssignmentRole} onClear={() => chooseAssignmentRole(null)}
          picker={{ items: roles.filter(role => role.active && matchesRole(role, assignmentRoleQuery)), itemKey: role => role.id, loading,
            columnLabels: { title: '역할', detail: '역할 코드' }, empty: { message: '조건에 맞는 활성 역할이 없습니다.' },
            describe: role => ({ title: role.name, detail: role.code, selectLabel: `${role.name} 선택` }) }} />
        <SsooField label="부여 대상 유형"><NativeSelect disabled={saving} value={draft.principalKind} onChange={event => setDraft(current => ({ ...current, principalKind: event.target.value as 'user' | 'organization', principalId: '' }))}><option value="user">사용자</option><option value="organization">조직 구성원</option></NativeSelect></SsooField>
        <SharedAccessChoice disabled={saving} label="부여 대상" endpoint={`${base}/subjects?kind=${draft.principalKind}`} selected={draft.principalId} onSelect={principalId => setDraft(current => ({ ...current, principalId }))} />
        <SsooField label="적용 범위"><NativeSelect disabled={saving || !!restrictedObjectType} value={draft.scopeKind} onChange={event => setDraft(current => ({ ...current, scopeKind: event.target.value as AssignmentDraft['scopeKind'], organizationId: '', objectId: '' }))}><option value="application">앱 전체</option><option value="organization">특정 조직의 업무</option>{catalog?.objectTypes.length ? <option value="object">특정 업무 대상</option> : null}</NativeSelect></SsooField>
        {draft.scopeKind === 'organization' ? <SharedAccessChoice disabled={saving} label="적용 조직" endpoint={`${base}/subjects?kind=organization`} selected={draft.organizationId} onSelect={organizationId => setDraft(current => ({ ...current, organizationId }))} /> : null}
        {draft.scopeKind === 'object' ? <><SsooField label="업무 대상 유형"><NativeSelect disabled={saving || !!restrictedObjectType} value={draft.objectType} onChange={event => setDraft(current => ({ ...current, objectType: event.target.value, objectId: '' }))}>{catalog?.objectTypes.map(type => <option key={type.type} value={type.type}>{type.label}</option>)}</NativeSelect></SsooField><SharedAccessChoice disabled={saving} label="적용 업무 대상" endpoint={`${base}/objects?type=${encodeURIComponent(draft.objectType)}`} selected={draft.objectId} onSelect={objectId => setDraft(current => ({ ...current, objectId }))} /></> : null}
      </>}
      <SsooField label="적용 시작"><Input disabled={saving} name="access-effective-from" type="datetime-local" value={draft.effectiveFrom} onChange={event => setDraft(current => ({ ...current, effectiveFrom: event.target.value }))} /></SsooField>
      <SsooField label="적용 종료"><Input disabled={saving} name="access-effective-to" type="datetime-local" value={draft.effectiveTo} onChange={event => setDraft(current => ({ ...current, effectiveTo: event.target.value }))} /></SsooField>
      <SsooField label="할당 변경 사유" required span="full"><Textarea disabled={saving} value={draft.reason} onChange={event => setDraft(current => ({ ...current, reason: event.target.value }))} maxLength={2000} /></SsooField>
      </SsooFormGrid>
      </SsooWorkspaceDialogBody>
      <DialogFooter feedback={<>{error ? <SsooErrorNotice error={error}>{editing ? <Button variant="outline" disabled={saving} onClick={async () => {
        if (!await confirm('저장하지 않은 할당 입력을 버리고 최신 상태를 조회할까요?')) return;
        setSaving(true);
        try {
          const next = await read<ApplicationAccessAssignment[]>(`${base}/assignments`);
          const latest = next.find(item => item.id === editing.id);
          if (!latest) throw new Error('현재 할당을 찾을 수 없습니다. 목록을 다시 조회해 주세요.');
          setAssignments(next); openAssignment(latest);
        } catch (cause) { setError(cause); } finally { setSaving(false); }
      }}>최신 할당 조회</Button> : null}</SsooErrorNotice> : null}</>}><Button variant="outline" disabled={saving} onClick={async () => { if (!assignmentDirty || await confirm('저장하지 않은 할당 입력을 닫을까요?')) setAssignmentOpen(false); }}>취소</Button>{editing?.active ? <Button variant="destructive" disabled={saving || !draft.reason.trim()} onClick={() => void saveAssignment(false)}>할당 회수</Button> : null}<Button disabled={saving || !canSubmitAssignment} onClick={() => void saveAssignment(true)}>{editing ? editing.active ? '기간 변경 저장' : '역할 재부여' : '역할 부여'}</Button></DialogFooter>
    </SsooWorkspaceDialogContent></Dialog>
  </SsooWorkspaceSection>;
}
