'use client';
import {
  SsooWorkspaceDialogHeader as DialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter as DialogFooter,
  SsooToggleField,
  SsooField,
  SsooEntityPickerField,
  SsooFormGrid,
  SsooGridText,
  useSsooUnsavedChanges,
  useSsooWorkspaceConfirm,
  SsooDataGrid,
  SsooErrorNotice,
  SsooWorkspaceDialogContent,
  SsooWorkspaceFilterField,
  SsooWorkspaceFilters,
  SsooWorkspaceResults,
  SsooWorkspaceSection,
} from '@ssoo/web-shell';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Dialog, DialogDescription, DialogTitle, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import type { ApplicationPermissionCatalog } from '@ssoo/types/common';
import { createSharedAxiosApiClient } from './axios-api-client';
import { getCommonSearchApiBaseUrl } from './search-routing';
import { ApplicationAccessHistory } from './application-access-history';
import { notifyApplicationAccessChanged } from './application-navigation';

type ManagedApp = 'admin' | 'pms' | 'bms';
const client = () => createSharedAxiosApiClient({ baseURL: getCommonSearchApiBaseUrl() });
async function read<T>(path: string) { return (await client().get<{ data: T }>(path)).data.data; }
interface MenuRecord {
  id: string; menuCode: string; menuName: string; menuNameEn: string | null; menuType: string;
  openType: string; menuPath: string | null; parentMenuId: string | null; parentMenuName: string | null; menuLevel: number;
  icon: string | null; sortOrder: number; isVisible: boolean; isEnabled: boolean; isAdminMenu: boolean; isActive: boolean;
  defaultAccessType: string; requiredPermissionCode: string | null; description: string | null; revision: string;
  searchKeywords: string | null;
}
type MenuDraft = { menuCode: string; menuName: string; menuNameEn: string; searchKeywords: string; menuType: string; openType: string; menuPath: string; parentMenuId: string; icon: string; sortOrder: number; isVisible: boolean; isEnabled: boolean; isAdminMenu: boolean; defaultAccessType: string; requiredPermissionCode: string; description: string; reason: string; };
const blank = (): MenuDraft => ({ menuCode: '', menuName: '', menuNameEn: '', searchKeywords: '', menuType: 'menu', openType: 'tab', menuPath: '', parentMenuId: '', icon: '', sortOrder: 0, isVisible: true, isEnabled: true, isAdminMenu: false, defaultAccessType: 'read', requiredPermissionCode: '', description: '', reason: '' });

export function SharedApplicationNavigationManagement({ application, onDirtyChange, onBusyChange }: { application: ManagedApp; onDirtyChange?: (dirty:boolean)=>void; onBusyChange?: (busy:boolean)=>void }) {
  const { confirm, dialog: confirmationDialog } = useSsooWorkspaceConfirm();
  const [menus, setMenus] = useState<MenuRecord[]>([]);
  const [catalog, setCatalog] = useState<ApplicationPermissionCatalog | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [editing, setEditing] = useState<MenuRecord | null>(null);
  const [draft, setDraft] = useState<MenuDraft>(blank);
  const [open, setOpen] = useState(false);
  const [parentPickerOpen, setParentPickerOpen] = useState(false);
  const [parentQuery, setParentQuery] = useState('');
  const [permissionPickerOpen, setPermissionPickerOpen] = useState(false);
  const [permissionQuery, setPermissionQuery] = useState('');
  const [baseline, setBaseline] = useState(() => JSON.stringify(blank()));
  const dirty = open && JSON.stringify(draft) !== baseline;
  useEffect(() => { onDirtyChange?.(dirty); return () => onDirtyChange?.(false); }, [dirty, onDirtyChange]);
  const [saving, setSaving] = useState(false);
  useSsooUnsavedChanges(dirty, saving);
  useEffect(() => { onBusyChange?.(saving); return () => onBusyChange?.(false); }, [saving, onBusyChange]);
  const [includeInactive, setIncludeInactive] = useState(false);
  const base = `/navigation/${application}/menus`;
  const reload = useCallback(async () => {
    setLoading(true); setError(null);
    try { const [rows, capabilities] = await Promise.all([read<MenuRecord[]>(base), read<ApplicationPermissionCatalog>(`/access/applications/${application}/catalog`)]); setMenus(rows); setCatalog(capabilities); }
    catch (cause) { setError(cause); } finally { setLoading(false); }
  }, [base, application]);
  useEffect(() => { setMenus([]); setCatalog(null); setOpen(false); void reload(); }, [reload]);
  const edit = (menu?: MenuRecord) => {
    setEditing(menu ?? null); setError(null);
    const nextDraft: MenuDraft = menu ? {
      menuCode: menu.menuCode, menuName: menu.menuName, menuNameEn: menu.menuNameEn ?? '',
      searchKeywords: menu.searchKeywords ?? '',
      menuType: menu.menuType, openType: menu.openType, menuPath: menu.menuPath ?? '',
      parentMenuId: menu.parentMenuId ?? '', icon: menu.icon ?? '', sortOrder: menu.sortOrder,
      isVisible: menu.isVisible, isEnabled: menu.isEnabled, isAdminMenu: menu.isAdminMenu,
      defaultAccessType: menu.defaultAccessType, requiredPermissionCode: menu.requiredPermissionCode ?? '',
      description: menu.description ?? '', reason: '',
    } : blank();
    setDraft(nextDraft); setBaseline(JSON.stringify(nextDraft));
    setOpen(true);
  };
  const close = async () => { if (!saving && (!dirty || await confirm({ title: '메뉴 편집 취소', description: '입력한 메뉴 변경을 버릴까요?', confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true }))) setOpen(false); };
  const save = async (active?: boolean) => {
    if (!draft.reason.trim() || !await confirm(active === undefined ? '메뉴 구성을 저장할까요? 업무 실행 권한은 변경되지 않습니다.' : active ? '이 메뉴를 복구할까요?' : '이 메뉴와 모든 하위 메뉴를 비활성화할까요?')) return;
    setSaving(true); setError(null);
    try {
      if (active !== undefined && editing) await client().put(`${base}/${editing.id}/active`, { active, reason: draft.reason, expectedRevision: editing.revision });
      else {
        const { menuCode, ...fields } = draft;
        const body = { ...fields, parentMenuId: draft.parentMenuId || null, requiredPermissionCode: draft.requiredPermissionCode || null, ...(editing ? { expectedRevision: editing.revision } : { menuCode }) };
        if (editing) await client().put(`${base}/${editing.id}`, body); else await client().post(base, body);
      }
      setOpen(false); await reload(); notifyApplicationAccessChanged();
    } catch (cause) { setError(cause); } finally { setSaving(false); }
  };
  const orderedMenus = useMemo(() => {
    const ordered: Array<MenuRecord & { ancestorPath: string }> = [];
    const visited = new Set<string>();
    const visit = (parentId: string | null, ancestors: string[]) => {
      menus.filter(menu => menu.parentMenuId === parentId).sort((a, b) => a.sortOrder - b.sortOrder || a.menuName.localeCompare(b.menuName)).forEach(menu => {
        if (visited.has(menu.id)) return;
        visited.add(menu.id); ordered.push({ ...menu, ancestorPath: ancestors.join(' › ') });
        visit(menu.id, [...ancestors, menu.menuName]);
      });
    };
    visit(null, []);
    menus.filter(menu => !visited.has(menu.id)).forEach(menu => ordered.push({ ...menu, ancestorPath: menu.parentMenuName ?? '' }));
    return ordered;
  }, [menus]);
  useEffect(() => { setParentPickerOpen(false); setParentQuery(''); setPermissionPickerOpen(false); setPermissionQuery(''); }, [application, open, editing]);
  const parentChoiceOwner = useMemo(() => ({ application, open, editing, saving, loading, menus, parentPickerOpen, permissionPickerOpen, catalog, requiredPermissionCode: draft.requiredPermissionCode }), [application, open, editing, saving, loading, menus, parentPickerOpen, permissionPickerOpen, catalog, draft.requiredPermissionCode]);
  const currentParentChoiceOwner = useRef<typeof parentChoiceOwner | null>(parentChoiceOwner);
  currentParentChoiceOwner.current = parentChoiceOwner;
  useEffect(() => () => { currentParentChoiceOwner.current = null; }, []);
  const chooseParent = (candidate: MenuRecord | null) => {
    const owner = parentChoiceOwner;
    if (currentParentChoiceOwner.current !== owner || !owner.open || !owner.parentPickerOpen || owner.saving || owner.loading) return false;
    const parent = candidate ? owner.menus.find(menu => menu.id === candidate.id && menu.id !== owner.editing?.id && menu.isActive && menu.menuType === 'group') : null;
    if (candidate && !parent) return false;
    setDraft(current => ({ ...current, parentMenuId: parent?.id ?? '' }));
    return true;
  };
  type PermissionChoice = { permissionCode: string; permissionName: string };
  const permissionChoices: PermissionChoice[] = [
    { permissionCode: 'system.override', permissionName: '플랫폼 관리자' },
    ...(draft.requiredPermissionCode.startsWith('common.') ? [{ permissionCode: draft.requiredPermissionCode, permissionName: '공통 담당 권한 유지' }] : []),
    ...(catalog?.permissions ?? []),
  ].filter((permission, index, all) => all.findIndex(item => item.permissionCode === permission.permissionCode) === index);
  const choosePermission = (candidate: PermissionChoice | null) => {
    const owner = parentChoiceOwner;
    if (currentParentChoiceOwner.current !== owner || !owner.open || !owner.permissionPickerOpen || owner.saving || owner.loading) return false;
    const code = candidate?.permissionCode ?? '';
    if (code && code !== 'system.override' && !(code === owner.requiredPermissionCode && code.startsWith('common.')) && !owner.catalog?.permissions.some(permission => permission.permissionCode === code)) return false;
    setDraft(current => ({ ...current, requiredPermissionCode: code }));
    return true;
  };
  const selectedParent = menus.find(menu => menu.id === draft.parentMenuId);
  const field = <K extends keyof MenuDraft>(name: K, value: MenuDraft[K]) => setDraft(current => ({ ...current, [name]: value }));
  return <SsooWorkspaceSection layout="workspace" aria-label="공통 메뉴 구성">
    {confirmationDialog}
    <SsooWorkspaceFilters label="메뉴 조회 조건">
      <SsooWorkspaceFilterField label="운영 상태"><NativeSelect value={includeInactive ? 'all' : 'active'} onChange={event => setIncludeInactive(event.target.value === 'all')}><option value="active">활성 메뉴</option><option value="all">비활성 포함</option></NativeSelect></SsooWorkspaceFilterField>
      <Button variant="outline" disabled={loading} onClick={() => void reload()}>메뉴 새로고침</Button><Button disabled={loading} onClick={() => edit()}>메뉴 추가</Button>
    </SsooWorkspaceFilters>
    <SsooWorkspaceResults><SsooDataGrid<MenuRecord> gridId={`platform.navigation.${application}`} data={orderedMenus.filter(menu => includeInactive || menu.isActive)} enableSorting={false} heightMode="fill" getRowId={row => row.id} loading={loading}
      error={!open && error ? error instanceof Error ? error : String(error) : null} onRetry={() => void reload()} emptyState="등록된 메뉴가 없습니다." mobileSummaryColumns={['name','status','actions']} columns={[
        { id: 'name', header: '메뉴 계층', accessorKey: 'menuName', flex: 1, minSize: 220, cell: ({ row: { original } }) => <div style={{ paddingInlineStart: Math.max(0, Math.min(original.menuLevel - 1, 2)) * 16 }}><SsooGridText primary={<>{original.menuType === 'group' ? '▸ ' : ''}{original.menuName}</>} secondary={`${original.menuLevel}단계 · ${original.menuType === 'group' ? '분류' : '프로그램'}`} /></div> },
        { id: 'parent', header: '상위 분류 경로', accessorFn: menu => orderedMenus.find(item => item.id === menu.id)?.ancestorPath ?? '', size: 220, wrapText: true },
        { id: 'path', header: '접속 경로', accessorKey: 'menuPath', flex: 1, minSize: 200 },
        { id: 'status', header: '운영 상태', size: 120, cell: ({ row: { original } }) => !original.isActive ? '비활성' : !original.isVisible ? '메뉴 숨김' : !original.isEnabled ? '사용 중지' : '활성' },
        { id: 'actions', header: '관리', actions: 'single', cell: ({ row: { original } }) => <Button variant="outline" size="gridAction" onClick={() => edit(original)}>메뉴 편집</Button> },
      ]} /></SsooWorkspaceResults>
    <Dialog open={open} onOpenChange={value => { if (!value) close(); }}><SsooWorkspaceDialogContent size="detail"><DialogHeader><DialogTitle>{editing ? '메뉴 편집' : '메뉴 추가'}</DialogTitle><DialogDescription>분류·목적지·표시 조건을 관리합니다. 업무 데이터와 실행 권한은 담당 프로그램에서 확인합니다.</DialogDescription></DialogHeader>
      <SsooWorkspaceDialogBody>
      {editing && <ApplicationAccessHistory embedded application={application} kind="menu" id={editing.id} />}
      <SsooFormGrid>
        <SsooField label="메뉴 이름" required><Input value={draft.menuName} disabled={saving} onChange={event => field('menuName', event.target.value)} maxLength={120} /></SsooField>
        {!editing && <SsooField label="메뉴 코드" required><Input value={draft.menuCode} disabled={saving} onChange={event => field('menuCode', event.target.value)} maxLength={100} /></SsooField>}
        <SsooField label="영문 이름"><Input value={draft.menuNameEn} disabled={saving} onChange={event => field('menuNameEn', event.target.value)} /></SsooField>
        <SsooField label="메뉴 검색어"><Input value={draft.searchKeywords} disabled={saving} onChange={event => field('searchKeywords', event.target.value)} maxLength={1000} /></SsooField>
        <SsooField label="메뉴 유형"><NativeSelect value={draft.menuType} disabled={saving} onChange={event => field('menuType', event.target.value)}><option value="group">분류</option><option value="menu">프로그램</option><option value="action">작업 진입점</option></NativeSelect></SsooField>
        <SsooEntityPickerField<MenuRecord> label="상위 분류" emptyText="없음" scopeKey={`${application}:parent-menu:${editing?.id ?? 'new'}:${open}`}
          open={parentPickerOpen} onOpenChange={value => { setParentPickerOpen(value); if (value) setParentQuery(''); }} query={parentQuery} onQueryChange={setParentQuery} onSearch={setParentQuery}
          disabled={saving || loading} selection={draft.parentMenuId ? { key: draft.parentMenuId, title: selectedParent?.menuName ?? (draft.parentMenuId === editing?.parentMenuId ? editing.parentMenuName : null) ?? '이름 확인 필요' } : null}
          onSelect={chooseParent} onClear={() => chooseParent(null)}
          picker={{ items: menus.filter(menu => menu.id !== editing?.id && menu.isActive && menu.menuType === 'group' && `${menu.menuName} ${menu.menuCode} ${orderedMenus.find(item => item.id === menu.id)?.ancestorPath ?? ''}`.toLocaleLowerCase().includes(parentQuery.trim().toLocaleLowerCase())),
            itemKey: menu => menu.id, loading, columnLabels: { title: '분류', detail: '상위 분류 경로', status: '단계' }, empty: { message: '조건에 맞는 상위 분류가 없습니다.' },
            describe: menu => ({ title: menu.menuName, detail: orderedMenus.find(item => item.id === menu.id)?.ancestorPath || '없음', status: `${menu.menuLevel}단계`, selectLabel: `${menu.menuName} 선택` }) }} />
        {draft.menuType !== 'group' && <SsooField label="앱 내 경로"><Input value={draft.menuPath} disabled={saving} onChange={event => field('menuPath', event.target.value)} placeholder="/program" /></SsooField>}
        <SsooField label="정렬 순서"><Input type="number" min={0} max={100000} value={draft.sortOrder} disabled={saving} onChange={event => field('sortOrder', Number(event.target.value))} /></SsooField>
        <SsooField label="열기 방식"><NativeSelect value={draft.openType} disabled={saving} onChange={event => field('openType', event.target.value)}><option value="tab">탭</option><option value="modal">모달</option><option value="external">외부</option></NativeSelect></SsooField>
        <SsooField label="아이콘 이름"><Input value={draft.icon} disabled={saving} onChange={event => field('icon', event.target.value)} /></SsooField>
        <SsooEntityPickerField<PermissionChoice> label="표시 조건" emptyText="앱 이용·메뉴 역할 기준" scopeKey={`${application}:menu-permission:${editing?.id ?? 'new'}:${open}`}
          open={permissionPickerOpen} onOpenChange={value => { setPermissionPickerOpen(value); if (value) setPermissionQuery(''); }} query={permissionQuery} onQueryChange={setPermissionQuery} onSearch={setPermissionQuery}
          disabled={saving || loading} selection={draft.requiredPermissionCode ? { key: draft.requiredPermissionCode, title: permissionChoices.find(permission => permission.permissionCode === draft.requiredPermissionCode)?.permissionName ?? '이름 확인 필요' } : null}
          onSelect={choosePermission} onClear={() => choosePermission(null)}
          picker={{ items: permissionChoices.filter(permission => `${permission.permissionName} ${permission.permissionCode}`.toLocaleLowerCase().includes(permissionQuery.trim().toLocaleLowerCase())), itemKey: permission => permission.permissionCode,
            loading, columnLabels: { title: '표시 조건', detail: '권한 코드' }, empty: { message: '조건에 맞는 표시 조건이 없습니다.' },
            describe: permission => ({ title: permission.permissionName, detail: permission.permissionCode, selectLabel: `${permission.permissionName} 선택` }) }} />
        {!draft.requiredPermissionCode && <SsooField label="역할별 설정이 없는 경우"><NativeSelect value={draft.defaultAccessType} disabled={saving} onChange={event => field('defaultAccessType', event.target.value)}><option value="none">표시 안 함</option><option value="read">조회 진입 허용</option><option value="full">전체 메뉴 접근</option></NativeSelect></SsooField>}
        <SsooToggleField label="메뉴에 표시" checked={draft.isVisible} disabled={saving} onChange={checked => field('isVisible', checked)} />
        <SsooToggleField label="메뉴 사용" checked={draft.isEnabled} disabled={saving} onChange={checked => field('isEnabled', checked)} />
        <SsooToggleField label="관리 메뉴 분류" checked={draft.isAdminMenu} disabled={saving || !!draft.parentMenuId} onChange={checked => field('isAdminMenu', checked)} />
      <SsooField label="설명" span="full"><Textarea value={draft.description} disabled={saving} onChange={event => field('description', event.target.value)} maxLength={2000} /></SsooField>
      <SsooField label="변경 사유" required span="full"><Textarea value={draft.reason} disabled={saving} onChange={event => field('reason', event.target.value)} maxLength={2000} /></SsooField>
      </SsooFormGrid>
      </SsooWorkspaceDialogBody>

      <DialogFooter feedback={<>{error ? <SsooErrorNotice error={error}><Button variant="outline" disabled={saving} onClick={async () => { const rows = await read<MenuRecord[]>(base).catch(() => null); const latest = rows?.find(row => row.id === editing?.id); if (latest && await confirm('최신 메뉴를 읽었습니다. 입력을 버리고 최신 내용으로 교체할까요?')) edit(latest); }}>최신 내용 조회</Button></SsooErrorNotice> : null}</>}><Button variant="outline" disabled={saving} onClick={close}>취소</Button>{editing && <Button variant={editing.isActive ? 'destructive' : 'outline'} disabled={saving || !draft.reason.trim()} onClick={() => void save(!editing.isActive)}>{editing.isActive ? '하위 포함 비활성화' : '메뉴 복구'}</Button>}<Button disabled={saving || !draft.menuName.trim() || !draft.reason.trim()} onClick={() => void save()}>메뉴 저장</Button></DialogFooter>
    </SsooWorkspaceDialogContent></Dialog>
  </SsooWorkspaceSection>;
}
