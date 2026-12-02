'use client';
import { SsooField } from '@ssoo/web-shell';
import { useId } from 'react';
import { useSsooEditorExit, useSsooUnsavedChanges } from '@ssoo/web-shell';
import { SsooWorkspaceResults } from '@ssoo/web-shell';

import { SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { MemberRecordEditor } from './MemberRecordEditor';
import { resolveCommonSearchResultHref } from '@ssoo/web-auth';
import { useTabValue } from '@/hooks/useTabValue';
import { NativeSelect } from '@ssoo/web-ui';
import { useProjectMemberRecords, useUpdateMember } from '@/hooks/queries/useProjects';

import { QueryReadState } from '@/components/pages/project/QueryReadState';

import { Badge } from '@ssoo/web-ui';

import { DataGrid } from '@/components/common/datagrid';

import { SsooErrorNotice } from '@ssoo/web-shell';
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
import {
  Dialog,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import { SsooSearchInput } from '@ssoo/web-shell';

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
  const [selectedUserId, setSelectedUserId] = useState('');
  const [formData, setFormData] = useState(createInitialForm());
  const memberBaseline = useRef(createInitialForm());
  const adding = useRef(false);
  const addMember = useAddMember();
  const removeMember = useRemoveMember();
  const {
    data: userLookupResponse,
    isLoading: isLoadingUserLookup,
    isError: isUserLookupError,
    error: userLookupError,
    refetch: refetchUserLookup,
  } = useProjectMemberUserLookup(
    projectId,
    { search: userSearch, limit: 20 },
    { enabled: showAddDialog && canManageMembers },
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
  const selectedUser = userOptions.find((user) => user.userId === selectedUserId);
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
  const closeMember = () => { void memberExit.requestExit(() => setShowAddDialog(false)); };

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
    setShowAddDialog(false);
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
              setShowAddDialog(true);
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
        <SsooWorkspaceDialogContent size="form">
          <DialogHeader>
            <DialogTitle>멤버 추가</DialogTitle>
            <DialogDescription>프로젝트에 새 멤버를 배정합니다.</DialogDescription>
          </DialogHeader>

          <fieldset disabled={addMember.isPending} className="space-y-4 py-2">
            <div className="space-y-2">
              <label className="text-sm font-medium">사용자 검색</label>
              <SsooSearchInput
                id="pms-project-member-lookup-input"
                name="pms-project-member-lookup-query"
                ariaLabel="프로젝트 멤버 사용자 검색"
                intent="entity-lookup"
                placeholder="이름, 로그인 ID, 이메일"
                value={userSearch}
                onChange={(e) => {
                  setUserSearch(e.target.value);
                  setSelectedUserId('');
                }}
              />
            </div>

            <div className="space-y-2">
              <SsooField label="추가할 사용자" required>{controlProps => (<Select
                value={selectedUserId}
                onValueChange={setSelectedUserId}
                disabled={isLoadingUserLookup || userOptions.length === 0}
              >
                <SelectTrigger {...controlProps}>
                  <SelectValue
                    placeholder={isLoadingUserLookup ? '조회 중...' : '사용자 선택'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {userOptions.length === 0 ? (
                    <SelectItem value="__empty" disabled>
                      조회 결과 없음
                    </SelectItem>
                  ) : (
                    userOptions.map((user) => (
                      <SelectItem key={user.userId} value={user.userId}>
                        {(user.displayName || user.userName)}
                        {user.loginId ? ` · ${user.loginId}` : ''}
                        {user.primaryOrganizationName ? ` · ${user.primaryOrganizationName}` : ''}
                      </SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>)}</SsooField>
              {isUserLookupError ? (
                <SsooErrorNotice className="gap-3 px-3 py-2">
                  <span>{userLookupError?.message ?? '사용자 목록을 불러오지 못했습니다.'}</span>
                  <Button variant="outline" size="sm" onClick={() => refetchUserLookup()}>
                    다시 시도
                  </Button>
                </SsooErrorNotice>
              ) : selectedUser ? (
                <p className="text-xs text-muted-foreground">
                  {[selectedUser.email, selectedUser.primaryOrganizationName, selectedUser.departmentCode]
                    .filter(Boolean)
                    .join(' · ') || '소속 정보 없음'}
                </p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  활성 공용 사용자 조회 결과에서 프로젝트 멤버를 선택합니다.
                </p>
              )}
            </div>

            <div className="space-y-2">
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
            </div>

            <div className="space-y-2">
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
            </div>

            <div className="flex items-center gap-2 rounded-md border px-3 py-2">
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
            </div>

            <div className="space-y-2">
              <SsooField label="투입률 (%)" required error={allocationValid ? undefined : '0부터 100 사이의 투입률을 입력해 주세요.'}><Input
                type="number"
                min={0}
                max={100}
                value={formData.allocationRate}
                onChange={(e) =>
                  setFormData({ ...formData, allocationRate: Number(e.target.value) })
                }
              /></SsooField>
            </div>
          </fieldset>
          {addMember.isError && <SsooErrorNotice error={addMember.error} />}
          {!roleValid && formData.roleCode && <SsooErrorNotice error="선택한 역할을 사용할 수 없습니다. 입력을 유지한 채 역할을 다시 선택해 주세요." />}

          <DialogFooter>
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
          </DialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
    </>
    </QueryReadState>{memberExit.dialog}</>
  );
}
