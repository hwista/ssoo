'use client';
import { useAuthStore } from '@/stores/auth.store';
import type { ProjectMemberUserLookupItem } from '@/lib/api/endpoints/projects';
import {
  SsooFormGrid,
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogFooter,
  SsooField,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooWorkspaceResults,
  SsooWorkspaceDialogContent,
  SsooErrorNotice,
  SsooEntityPickerField,
} from '@ssoo/web-shell';
import { useId } from 'react';

import { MemberRecordEditor } from './MemberRecordEditor';
import { resolveCommonSearchResultHref } from '@ssoo/web-auth';
import { useTabValue } from '@/hooks/useTabValue';
import { NativeSelect } from '@ssoo/web-ui';
import { useProjectMemberRecords, useUpdateMember } from '@/hooks/queries/useProjects';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { Badge } from '@ssoo/web-ui';

import { DataGrid } from '@/components/common/datagrid';

import { useMemo, useRef, useState } from 'react';
import { Users, Plus, X } from 'lucide-react';
import {
  useAddMember,
  useProjectAccess,
  useProjectMemberUserLookup,
  useRemoveMember,
} from '@/hooks/queries/useProjects';
import { useCodesByGroup } from '@/hooks/queries/useCodes';
import type { CodeItem } from '@/lib/api/endpoints/codes';
import { formatPmsDate } from '@/lib/pms-format';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Dialog, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';


const PROJECT_MEMBER_ROLE_GROUP = 'PROJECT_MEMBER_ROLE';

const ACCESS_LEVEL_OPTIONS = [
  { value: 'owner', label: '소유' },
  { value: 'participant', label: '참여' },
  { value: 'contributor', label: '기여' },
] as const;

const ACCESS_LEVEL_LABELS: Record<(typeof ACCESS_LEVEL_OPTIONS)[number]['value'], string> = {
  owner: '소유',
  participant: '참여',
  contributor: '기여',
};

type MemberAccessLevel = (typeof ACCESS_LEVEL_OPTIONS)[number]['value'];

interface MemberFormState {
  roleCode: string;
  accessLevel: MemberAccessLevel;
  isPhaseOwner: boolean;
  allocationRate: number;
}

interface RoleOption {
  code: string;
  label: string;
}

const createInitialForm = (roleCode = ''): MemberFormState => ({
  roleCode,
  accessLevel: 'participant',
  isPhaseOwner: false,
  allocationRate: 100,
});

interface Props {
  projectId: number;
}

export function MembersTab({ projectId }: Props) {
  const phaseOwnerId = useId();
  const projectAccessQuery = useProjectAccess(projectId);
  const { data: accessResponse } = projectAccessQuery;
  const projectMembersQuery = useProjectMemberRecords(projectId);
  const [recordScope, setRecordScope] = useTabValue<'current' | 'all'>('memberScope', 'current');
  const restoreMember = useUpdateMember();
  const { data } = projectMembersQuery;
  const allMembers = data?.data ?? [];
  const participation = (member: (typeof allMembers)[number]) => !member.isActive || (member.releasedAt && new Date(member.releasedAt).getTime() < Date.now()) ? '종료' : new Date(member.assignedAt).getTime() > Date.now() ? '예정' : '현재 참여';
  const members = recordScope === 'all' ? allMembers : allMembers.filter(member => participation(member) === '현재 참여');
  const canManageMembers = !projectAccessQuery.isError && (accessResponse?.data?.features.canManageMembers ?? false);
  const {
    data: roleCodesResponse,
    isLoading: isLoadingRoleCodes,
    isError: isRoleCodesError,
    error: roleCodesError,
    refetch: refetchRoleCodes,
  } = useCodesByGroup(PROJECT_MEMBER_ROLE_GROUP);

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userQuery, setUserQuery] = useState('');
  const [userPickerOpen, setUserPickerOpen] = useState(false);
  const pickerUserId = useAuthStore(state => state.user?.userId);
  const selectionOwner = useMemo(() => ({ projectId, userId: pickerUserId }), [projectId, pickerUserId]);
  const [userSelection, setUserSelection] = useState<{ owner: typeof selectionOwner; user: ProjectMemberUserLookupItem } | null>(null);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [formData, setFormData] = useState(createInitialForm());
  const memberBaseline = useRef(createInitialForm());
  const adding = useRef(false);
  const addMember = useAddMember();
  const removeMember = useRemoveMember();
  const {
    data: userLookupResponse,
    isFetching: isLoadingUserLookup,
    isError: isUserLookupError,
    error: userLookupError,
    refetch: refetchUserLookup,
  } = useProjectMemberUserLookup(
    projectId,
    { search: userSearch, limit: 20 },
    { enabled: showAddDialog && userPickerOpen && canManageMembers },
  );

  const roleOptions = useMemo<RoleOption[]>(() => {
    if (!roleCodesResponse?.success) {
      return [];
    }

    return (roleCodesResponse.data ?? [])
      .filter((code: CodeItem) => code.isActive)
      .map((code: CodeItem) => ({
        code: code.codeValue,
        label: code.displayNameKo,
      }));
  }, [roleCodesResponse]);

  const roleLabels = useMemo(
    () => roleOptions.reduce<Record<string, string>>((acc, option) => {
      acc[option.code] = option.label;
      return acc;
    }, {}),
    [roleOptions],
  );

  const hasRoleOptions = roleOptions.length > 0;
  const userOptions = userLookupResponse?.data ?? [];
  const selectedUser = userOptions.find((user) => user.userId === selectedUserId)
    ?? (userSelection?.owner === selectionOwner && userSelection.user.userId === selectedUserId ? userSelection.user : undefined);
  const canOpenAddDialog = canManageMembers && !isLoadingRoleCodes && hasRoleOptions;
  const roleCodeStatusMessage = isRoleCodesError
    ? `역할 코드를 불러오지 못했습니다: ${roleCodesError?.message ?? '알 수 없는 오류'}`
    : !isLoadingRoleCodes && !hasRoleOptions
      ? '프로젝트 멤버 역할 코드가 없습니다. 코드 관리에서 PROJECT_MEMBER_ROLE 그룹을 먼저 활성화하세요.'
      : null;

  const memberDirty = showAddDialog && (Boolean(selectedUserId) || JSON.stringify(formData) !== JSON.stringify(memberBaseline.current));
  const allocationValid = Number.isFinite(formData.allocationRate) && formData.allocationRate >= 0 && formData.allocationRate <= 100;
  const roleValid = roleOptions.some(option => option.code === formData.roleCode);
  useSsooUnsavedChanges(memberDirty, addMember.isPending || removeMember.isPending || restoreMember.isPending);
  const memberExit = useSsooEditorExit({ scopeKey: showAddDialog ? `member-add:${projectId}` : null, dirty: memberDirty, busy: addMember.isPending });
  const closeMember = () => { void memberExit.requestExit(() => { setUserPickerOpen(false); setShowAddDialog(false); }); };

  const handleAdd = async () => {
    if (adding.current || addMember.isPending || !canManageMembers || !selectedUser || isUserLookupError || !roleValid || !allocationValid) {
      return;
    }

    adding.current = true;
    try { await addMember.mutateAsync({
      projectId,
      data: {
        userId: selectedUserId,
        roleCode: formData.roleCode,
        organizationId: selectedUser?.primaryOrganizationId ?? undefined,
        accessLevel: formData.accessLevel,
        isPhaseOwner: formData.isPhaseOwner,
        allocationRate: formData.allocationRate,
      },
    }); } catch { return; } finally { adding.current = false; }
    setShowAddDialog(false); setUserPickerOpen(false);
    setUserSearch('');
    setSelectedUserId('');
    setFormData(createInitialForm(roleOptions[0]?.code ?? ''));
  };

  const handleRemove = async (userId: string, roleCode: string) => {
    await removeMember.mutateAsync({ projectId, userId, roleCode });
  };


  return (
    <><QueryReadState layout="workspace" queries={[projectAccessQuery, projectMembersQuery]}>
    <>
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold flex items-center gap-2">
          <Users className="h-4 w-4" />
          프로젝트 멤버 ({members.length})
        </h3>
        {canManageMembers && (
          <Button
            size="sm"
            disabled={!canOpenAddDialog}
            onClick={() => {
              if (adding.current || addMember.isPending) return;
              addMember.reset();
              memberBaseline.current = createInitialForm(roleOptions[0]?.code ?? '');
              setFormData(memberBaseline.current);
              setUserSearch('');
              setSelectedUserId('');
              setUserPickerOpen(false); setUserQuery(''); setShowAddDialog(true);
            }}
          >
            <Plus className="h-4 w-4" />
            멤버 추가
          </Button>
        )}
      </div>

      <label className="flex flex-wrap items-center gap-2 text-sm">참여 범위
        <NativeSelect className="w-auto" value={recordScope} onChange={event => setRecordScope(event.target.value as 'current' | 'all')}>
          <option value="current">현재 참여</option><option value="all">전체·예정·종료 기록</option>
        </NativeSelect><span>현재 표시 {members.length}명 / 전체 {allMembers.length}건</span>
      </label>
      {canManageMembers && roleCodeStatusMessage && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-sm text-ssoo-warning">
          <span>{roleCodeStatusMessage}</span>
          {isRoleCodesError && (
            <Button variant="outline" size="sm" onClick={() => refetchRoleCodes()}>
              다시 시도
            </Button>
          )}
        </div>
      )}

      {(removeMember.isError || restoreMember.isError) && <SsooErrorNotice>멤버 배정을 변경하지 못했습니다. 권한과 최신 상태를 확인한 뒤 다시 시도해 주세요.</SsooErrorNotice>}
      <SsooWorkspaceResults>
            <DataGrid<(typeof members)[number],unknown>
              gridId="pms.project.members"
              density="comfortable"
              enableColumnFilters
              enableSorting
              data={members}
              getRowId={(m) => `${m.userId}-${m.roleCode}`}
              selectionScopeKey={String(projectId)}
              heightMode="fill"
              emptyState="선택한 범위에 멤버가 없습니다. 전체 기록에서 예정·종료 내역을 확인할 수 있습니다."
              mobileSummaryColumns={["name","role","participation","access","actions"]}

              columns={[
                {
                  id: 'name',
                  header: "이름",
                  accessorFn: (m) => m.user?.displayName||m.user?.userName||'-',
                  enableHiding: false,
                  size: 160,
                  dataType: "text",
                  minSize: 136,
                  flex: 1,
                  wrapText: true,
                  cell: ({ row: { original: member } }) => <div className="min-w-0">
                    <span className="block break-words">{member.user?.displayName || member.user?.userName || '-'}</span>
                    {canManageMembers && <div className="mt-2 flex flex-wrap items-center gap-2">
                      <MemberRecordEditor projectId={projectId} member={member} />
                      <Button asChild variant="link" size="gridLink"><a target="_blank" rel="noopener noreferrer" href={resolveCommonSearchResultHref({ sourceApp: 'admin', target: { sourceApp: 'admin', path: `/users?userId=${encodeURIComponent(String(member.userId))}` } }) ?? undefined}>Admin 사용자 열기 (새 창)</a></Button>
                    </div>}
                  </div>,

                },
                {
                  id: 'role',
                  header: "역할",
                  accessorFn: (m) => roleLabels[m.roleCode]||m.roleCode,
                  filterValues: [...new Set(members.map((member) => roleLabels[member.roleCode] || member.roleCode))].map((label) => ({ label, value: label })),
                  size: 132,
                  dataType: "text",
                  minSize: 112,
                  cell: ({ row: { original: m } }) => (<><Badge variant="info">
                    {roleLabels[m.roleCode]||m.roleCode}
                  </Badge></>)
                },
                {
                  id: 'access',
                  header: "권한등급",
                  accessorFn: (m) => ACCESS_LEVEL_LABELS[m.accessLevel],
                  filterValues: Object.values(ACCESS_LEVEL_LABELS).map((label) => ({ label, value: label })),
                  size: 112,
                  dataType: "text",
                  minSize: 96,
                  cell: ({ row: { original: m } }) => (<><Badge variant="success">
                    {ACCESS_LEVEL_LABELS[m.accessLevel]}
                  </Badge></>)
                },
                { id: 'participation', header: '참여 상태', accessorFn: participation, size: 120, dataType: 'text', minSize: 112 },
                {
                  id: 'phase',
                  header: "Phase 담당",
                  accessorFn: (m) => m.isPhaseOwner? '예':'-',
                  size: 112,
                  dataType: "text",
                  minSize: 96,
                  filterValues: [{"label":"담당","value":"예"},{"label":"미담당","value":"-"}],

                },
                {
                  id: 'department',
                  header: "부서",
                  accessorFn: (m) => m.user?.departmentCode||'-',
                  size: 140,
                  dataType: "text",
                  minSize: 112,
                  flex: 1,

                },
                {
                  id: 'allocation',
                  header: "투입률",
                  accessorFn: (m) => m.allocationRate,
                  size: 88,
                  dataType: "number",
                  minSize: 80,
                  maxSize: 112,
                  cell: ({ row: { original: m } }) => (<>{m.allocationRate}%</>)
                },
                {
                  id: 'assigned',
                  header: "배정일",
                  accessorFn: (m) => m.assignedAt,
                  size: 112,
                  dataType: "dateString",
                  minSize: 104,
                  cell: ({ row: { original: m } }) => (<>{formatPmsDate(m.assignedAt)}</>)
                },
                {
                  id: 'actions',
                  header: "배정 관리",
                  enableSorting: false,
                  enableColumnFilter: false,
                  enableHiding: false,
                  size: 136,
                  dataType: "text",
                  minSize: 128,
                  cell: ({ row: { original: m } }) => (<>{canManageMembers? (participation(m) === '종료' ?
                    <Button variant="outline" size="gridAction" disabled={restoreMember.isPending}
                      onClick={() => restoreMember.mutate({ projectId, userId: String(m.userId), roleCode: m.roleCode, data: { isActive: true, releasedAt: null } })}>다시 배정</Button> :
                    <Button
                      variant="ghost"
                      size="gridAction"
                      disabled={removeMember.isPending}
                      onClick={() => handleRemove(String(m.userId),m.roleCode)}
                    >
                      <X className="h-4 w-4" /> 배정 해제
                    </Button>
                  ):(
                    <span className="text-xs text-muted-foreground">-</span>
                  )}</>)
                }
              ]}
            />
      </SsooWorkspaceResults>

      <Dialog open={showAddDialog} onOpenChange={open => { if (!open) closeMember(); }}>
          <SsooWorkspaceDialogContent size="detail">
            <SsooWorkspaceDialogHeader>
              <DialogTitle>멤버 추가</DialogTitle>
              <DialogDescription>프로젝트에 새 멤버를 배정합니다.</DialogDescription>
            </SsooWorkspaceDialogHeader>
            <SsooWorkspaceDialogBody>
              <fieldset disabled={addMember.isPending} className="min-w-0 py-2">
                <SsooFormGrid>
                  <SsooEntityPickerField label="추가할 사용자" required scopeKey={`${pickerUserId}:${projectId}:member-add`}
                    open={userPickerOpen} onOpenChange={setUserPickerOpen} query={userQuery} onQueryChange={setUserQuery} onSearch={next => { if (next === userSearch) void refetchUserLookup(); else setUserSearch(next); }}
                    placeholder="이름, 로그인 ID, 이메일" disabled={addMember.isPending || !canManageMembers}
                    selection={selectedUserId ? {
                      key: selectedUserId, title: selectedUser?.displayName || selectedUser?.userName || '현재 사용자 확인 필요',
                      detail: selectedUser ? [selectedUser.email, selectedUser.primaryOrganizationName, selectedUser.departmentCode].filter(Boolean).join(' · ') : selectedUserId
                    } : null}
                    hint={<>{!userPickerOpen && isUserLookupError ? <SsooErrorNotice error={userLookupError} actions={[{ label: '사용자 다시 조회', onClick: () => refetchUserLookup(), intent: 'retry' }]} /> : '활성 공용 사용자 조회 결과에서 프로젝트 멤버를 선택합니다.'}</>}
                    onSelect={user => {
                      const current = userOptions.find(option => option.userId === user.userId);
                      if (!current || isLoadingUserLookup || isUserLookupError || addMember.isPending || !canManageMembers) return false;
                      setUserSelection({ owner: selectionOwner, user: current }); setSelectedUserId(current.userId);
                    }} picker={{
                      columnLabels: { title: '사용자', detail: '로그인 ID · 조직 · 이메일' }, items: userOptions, itemKey: user => user.userId,
                      describe: user => ({ title: user.displayName || user.userName, detail: [user.loginId, user.primaryOrganizationName, user.email].filter(Boolean).join(' · '), selectLabel: `${user.displayName || user.userName} 선택` }),
                      loading: isLoadingUserLookup, error: isUserLookupError ? userLookupError : undefined,
                      errorActions: [{ label: '다시 시도', onClick: () => refetchUserLookup(), intent: 'retry' }],
                      empty: { message: '조회 결과가 없습니다.' }, footer: '검색 결과는 최대 20명입니다. 원하는 사용자가 없으면 검색 조건을 구체화해 주세요.',
                    }} />
                  <SsooField label="역할" required>{controlProps => (<Select
                    value={formData.roleCode}
                    onValueChange={(value) => setFormData({ ...formData, roleCode: value })}
                  >
                    <SelectTrigger {...controlProps}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roleOptions.map((option) => (
                        <SelectItem key={option.code} value={option.code}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>)}</SsooField>
                  <SsooField label="권한 등급" required>{controlProps => (<Select
                    value={formData.accessLevel}
                    onValueChange={(value: MemberAccessLevel) =>
                      setFormData({ ...formData, accessLevel: value })
                    }
                  >
                    <SelectTrigger {...controlProps}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ACCESS_LEVEL_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>)}</SsooField>
                  <SsooField label="단계 담당" group><div className="flex min-h-control-h items-center gap-2 rounded-md border px-3 py-2">
                    <Checkbox
                      id={phaseOwnerId}
                      checked={formData.isPhaseOwner}
                      onCheckedChange={(checked) =>
                        setFormData({ ...formData, isPhaseOwner: checked === true })
                      }
                    />
                    <label htmlFor={phaseOwnerId} className="text-sm font-medium">
                      현재 단계 담당자로 지정
                    </label>
                  </div></SsooField>
                  <SsooField label="투입률 (%)" required error={allocationValid ? undefined : '0부터 100 사이의 투입률을 입력해 주세요.'}><Input
                    type="number"
                    min={0}
                    max={100}
                    value={formData.allocationRate}
                    onChange={(e) =>
                      setFormData({ ...formData, allocationRate: Number(e.target.value) })
                    }
                  /></SsooField>
                </SsooFormGrid>
              </fieldset>
            </SsooWorkspaceDialogBody>
            <SsooWorkspaceDialogFooter feedback={<>
              {addMember.isError && <SsooErrorNotice error={addMember.error} />}
              {!roleValid && formData.roleCode && <SsooErrorNotice error="선택한 역할을 사용할 수 없습니다. 입력을 유지한 채 역할을 다시 선택해 주세요." />}
            </>}>
              <Button variant="outline" onClick={closeMember}>
                취소
              </Button>
              <Button
                onClick={handleAdd}
                disabled={
                  !selectedUserId
                  || !roleValid || !allocationValid || !selectedUser || isUserLookupError
                  || addMember.isPending
                  || !canManageMembers
                  || !hasRoleOptions
                }
              >
                {addMember.isPending ? '추가 중...' : '추가'}
              </Button>
            </SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogContent>
      </Dialog>
    </>
    </QueryReadState>{memberExit.dialog}</>
  );
}
