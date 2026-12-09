'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, NativeSelect } from '@ssoo/web-ui';
import { useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooDataGrid, SsooEntityPickerField, SsooErrorNotice, SsooWorkspaceFilters, SsooWorkspaceSection } from '@ssoo/web-shell';
import { createSharedAxiosApiClient } from './axios-api-client';
import { getCommonSearchApiBaseUrl } from './search-routing';
import { notifyApplicationAccessChanged } from './application-navigation';

interface MenuPermission { menuId:string; menuName:string; menuPath:string|null; menuLevel:number; accessType:string; baselineAccessType:string; isEditable:boolean; }
interface NavigationRole { codeValue:string; displayNameKo:string; }
const api = () => createSharedAxiosApiClient({ baseURL:getCommonSearchApiBaseUrl() });

export function SharedApplicationMenuRoles({ application, onDirtyChange, onBusyChange, onCreateRole }: { application:'admin'|'pms'|'bms'; onCreateRole?: () => void; onDirtyChange?: (dirty:boolean)=>void; onBusyChange?: (busy:boolean)=>void }) {
  const { confirm, dialog: confirmationDialog } = useSsooWorkspaceConfirm();
  const [roles,setRoles] = useState<NavigationRole[]>([]);
  const [role,setRole] = useState('');
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [roleQuery, setRoleQuery] = useState('');
  const [rows,setRows] = useState<MenuPermission[]>([]);
  const [edits,setEdits] = useState<Record<string,string>>({});
  const [loading,setLoading] = useState(false);
  const [saving,setSaving] = useState(false);
  useEffect(() => { onBusyChange?.(saving); return () => onBusyChange?.(false); }, [saving, onBusyChange]);
  const [error,setError] = useState<unknown>(null);
  const [message,setMessage] = useState('');
  const base=`/navigation/${application}/roles`;
  const dirty=Object.keys(edits).length>0;
  useSsooUnsavedChanges(dirty, saving);
  useEffect(()=>{onDirtyChange?.(dirty);return()=>onDirtyChange?.(false);},[dirty,onDirtyChange]);
  const loadRoles=useCallback(async () => {
    setLoading(true);setError(null);
    try { setRoles((await api().get<{data:NavigationRole[]}>(base)).data.data); }
    catch(cause){setError(cause);}finally{setLoading(false);}
  },[base]);
  useEffect(()=>{setRole('');setRows([]);setEdits({});setRolePickerOpen(false);setRoleQuery('');void loadRoles();},[loadRoles]);
  const load=useCallback(async (code:string,keepInput=false)=>{
    if(!code)return;
    setLoading(true);setError(null);setMessage('');
    try{const next=(await api().get<{data:MenuPermission[]}>(`${base}/${encodeURIComponent(code)}/menus`)).data.data;setRows(next);if(!keepInput)setEdits({});else setMessage('최신 권한을 읽었습니다. 유지된 입력과 비교한 뒤 저장하세요.');}
    catch(cause){setError(cause);}finally{setLoading(false);}
  },[base]);
  const choiceOwner = useMemo(() => ({ application, role, roles, edits, loading, saving, rolePickerOpen }), [application, role, roles, edits, loading, saving, rolePickerOpen]);
  const currentChoiceOwner = useRef<typeof choiceOwner | null>(choiceOwner);
  currentChoiceOwner.current = choiceOwner;
  useEffect(() => () => { currentChoiceOwner.current = null; }, []);
  const chooseRole = async (candidate: NavigationRole | null) => {
    const owner = choiceOwner;
    if (currentChoiceOwner.current !== owner || !owner.rolePickerOpen || owner.loading || owner.saving) return false;
    const nextRole = candidate ? owner.roles.find(item => item.codeValue === candidate.codeValue) : null;
    if (candidate && !nextRole) return false;
    const value = nextRole?.codeValue ?? '';
    if (value === owner.role) return true;
    if (dirty && !await confirm('저장하지 않은 메뉴 변경을 버리고 역할을 바꿀까요?')) return false;
    if (currentChoiceOwner.current !== owner) return false;
    setRole(value); setRows([]); setEdits({}); void load(value);
    return true;
  };
  const save=async()=>{
    if(!role||!dirty||!await confirm('이 역할의 메뉴 접근 설정을 저장할까요? 업무 실행 권한은 바뀌지 않습니다.'))return;
    setSaving(true);setError(null);
    try{await api().put(`${base}/${encodeURIComponent(role)}/menus`,{permissions:Object.entries(edits).map(([menuId,accessType])=>({menuId,accessType,expectedAccessType:rows.find(row=>row.menuId===menuId)?.accessType}))});await load(role);setMessage('메뉴 접근 설정을 저장했습니다.');notifyApplicationAccessChanged();}
    catch(cause){setError(cause);}finally{setSaving(false);}
  };
  return <SsooWorkspaceSection layout="workspace" aria-label="공통 역할별 메뉴 접근">
    {confirmationDialog}
    <SsooWorkspaceFilters label="메뉴 접근 편집 대상">
      <SsooEntityPickerField<NavigationRole> label="역할" layout="filter" scopeKey={`${application}:menu-role`}
        open={rolePickerOpen} onOpenChange={value => { setRolePickerOpen(value); if (value) setRoleQuery(''); }} query={roleQuery} onQueryChange={setRoleQuery} onSearch={setRoleQuery}
        disabled={loading || saving} selection={role ? { key: role, title: roles.find(item => item.codeValue === role)?.displayNameKo ?? '이름 확인 필요' } : null}
        onSelect={chooseRole} onClear={() => chooseRole(null)} picker={{ items: roles.filter(item => `${item.displayNameKo} ${item.codeValue}`.toLocaleLowerCase().includes(roleQuery.trim().toLocaleLowerCase())), itemKey: item => item.codeValue,
          loading, columnLabels: { title: '역할', detail: '역할 코드' }, empty: { message: '조건에 맞는 역할이 없습니다.' },
          describe: item => ({ title: item.displayNameKo, detail: item.codeValue, selectLabel: `${item.displayNameKo} 선택` }) }} />
      <Button variant="outline" disabled={loading||saving} onClick={async ()=>{if(!dirty||await confirm('저장하지 않은 변경을 버리고 새로 조회할까요?'))void(role?load(role):loadRoles());}}>메뉴 권한 새로고침</Button>
      <Button disabled={!dirty||loading||saving} onClick={()=>void save()}>메뉴 권한 저장{dirty?` (${Object.keys(edits).length})`:''}</Button>
    </SsooWorkspaceFilters>
    {error?<SsooErrorNotice error={error}><Button variant="outline" disabled={loading||saving} onClick={()=>void(role?load(role,true):loadRoles())}>최신 권한과 입력 비교</Button></SsooErrorNotice>:null}
    {message?<p role="status">{message}</p>:null}
    {!loading && !error && !roles.length && onCreateRole ? <Button className="self-start" onClick={onCreateRole}>역할 등록</Button> : null}
    <SsooDataGrid<MenuPermission> gridId={`platform.navigation.${application}.role-menus`} data={rows} heightMode="fill" getRowId={row=>row.menuId} loading={loading} emptyState={!roles.length ? '메뉴 접근을 설정할 앱 역할이 없습니다. 역할을 먼저 등록하세요.' : role?'등록된 메뉴가 없습니다.':'역할을 선택해 메뉴 접근 설정을 확인하세요.'} mobileSummaryColumns={['name','path','access']} columns={[
      {id:'name',header:'메뉴',accessorKey:'menuName',flex:1,minSize:180},
      {id:'path',header:'접속 경로',accessorKey:'menuPath',flex:1,minSize:200},
      {id:'access',header:'메뉴 접근',size:200,cell:({row:{original}})=>original.isEditable?<NativeSelect aria-label={`${original.menuName} 메뉴 접근`} value={edits[original.menuId]??original.accessType} disabled={saving||loading} onChange={event=>setEdits(current=>{const next={...current};if(event.target.value===original.accessType)delete next[original.menuId];else next[original.menuId]=event.target.value;return next;})}><option value="full">전체 메뉴 접근</option><option value="read">조회 진입</option><option value="none">접근 안 함</option></NativeSelect>:<span>기능 권한에 따라 결정</span>},
    ]}/>
  </SsooWorkspaceSection>;
}
