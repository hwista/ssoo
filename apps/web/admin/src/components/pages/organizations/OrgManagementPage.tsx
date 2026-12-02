'use client';
import { SsooField, SsooWorkspaceDialogContent } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { ProgramContext } from '../access/ProgramContext';
import { readProgramContext } from '../access/program-context';
import { getAdminBreadcrumb } from '@/components/layout/navigation';

import { useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooGridText, SsooGridActions, SsooErrorNotice } from '@ssoo/web-shell';
import { useCallback, useMemo, useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { OrganizationRelationsPanel } from './OrganizationRelationsPanel';
import { SsooDataWorkspacePage, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { Badge, NativeSelect } from '@ssoo/web-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  useCreateOrganization,
  useDeactivateOrganization,
  useOrganizationImpact,
  useOrganizationList,
  useUpdateOrganization,
} from '@/hooks/queries/useOrganizations';
import type {
  CreateOrganizationRequest,
  OrganizationItem,
  UpdateOrganizationRequest,
} from '@/lib/api/endpoints/organizations';

const ROOT_ORG_VALUE = '__root__';
const ORG_TYPES = [
  { value: 'company', label: '회사' },
  { value: 'division', label: '본부/부문' },
  { value: 'department', label: '부서' },
  { value: 'team', label: '팀' },
  { value: 'external', label: '외부 조직' },
] as const;

interface OrganizationForm {
  orgCode: string;
  orgName: string;
  orgType: string;
  scope: 'internal' | 'external';
  levelType: string;
  parentOrgId: string;
  memo: string;
}

const INITIAL_FORM: OrganizationForm = {
  orgCode: '',
  orgName: '',
  orgType: 'department',
  scope: 'internal',
  levelType: 'department',
  parentOrgId: ROOT_ORG_VALUE,
  memo: '',
};

export function OrgManagementPage({ path = '' }: { path?: string }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const { organizationId } = readProgramContext(path);
  const [search, setSearch] = useState('');
  const [includeInactive, setIncludeInactive] = useState(Boolean(organizationId));
  const [editing, setEditing] = useState<OrganizationItem | null>(null);
  const [membershipOrganization, setMembershipOrganization] = useState<OrganizationItem | null>(null);
  const [deactivating, setDeactivating] = useState<OrganizationItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<OrganizationForm>(INITIAL_FORM);
  const [formBaseline, setFormBaseline] = useState(INITIAL_FORM);
  const dirty = dialogOpen && JSON.stringify(form) !== JSON.stringify(formBaseline);
  const { confirm, dialog: discardDialog } = useSsooWorkspaceConfirm();
  const [formError, setFormError] = useState<string | null>(null);
  const listQuery = useOrganizationList(includeInactive);
  const createMutation = useCreateOrganization();
  const updateMutation = useUpdateOrganization();
  const saving = createMutation.isPending || updateMutation.isPending;
  useSsooUnsavedChanges(dirty, saving);
  const closeEditor = async () => {
    if (saving) return;
    if (dirty && !await confirm({ title: '조직 편집 취소', description: '저장하지 않은 조직 정보를 버릴까요?', confirmLabel: '변경 버리기', cancelLabel: '계속 편집', destructive: true })) return;
    setDialogOpen(false);
  };
  const organizations = useMemo(() => listQuery.data?.data ?? [], [listQuery.data?.data]);
  const activeOrganizations = useMemo(
    () => organizations.filter((organization) => organization.isActive),
    [organizations],
  );

  const organizationPaths = useMemo(() => {
    const byId = new Map(organizations.map((organization) => [organization.orgId, organization]));
    return new Map(organizations.map((organization) => {
      const names: string[] = [];
      const visited = new Set<string>();
      let current: OrganizationItem | undefined = organization;
      while (current && !visited.has(current.orgId)) {
        visited.add(current.orgId); names.unshift(current.orgName);
        current = current.parentOrgId ? byId.get(current.parentOrgId) : undefined;
      }
      return [organization.orgId, `${names.join(' › ')} (${organization.orgCode})`];
    }));
  }, [organizations]);

  const openCreate = useCallback((parent?: OrganizationItem) => {
    setEditing(null);
    const type = activeOrganizations.some((organization) => organization.orgType === 'company') ? 'team' : 'company';
    const draft: OrganizationForm = { ...INITIAL_FORM, orgType: parent ? 'team' : type, levelType: parent ? 'team' : type, parentOrgId: parent?.orgId ?? ROOT_ORG_VALUE };
    setForm(draft); setFormBaseline(draft);
    setFormError(null);
    setDialogOpen(true);
  }, [activeOrganizations]);

  const openEdit = useCallback((organization: OrganizationItem) => {
    setEditing(organization);
    const draft: OrganizationForm = {
      orgCode: organization.orgCode,
      orgName: organization.orgName,
      orgType: organization.orgType,
      scope: organization.scope === 'external' ? 'external' : 'internal',
      levelType: organization.levelType ?? '',
      parentOrgId: organization.parentOrgId ?? ROOT_ORG_VALUE,
      memo: organization.memo ?? '',
    };
    setForm(draft); setFormBaseline(draft);
    setFormError(null);
    setDialogOpen(true);
  }, []);

  const updateField = useCallback(<K extends keyof OrganizationForm>(key: K, value: OrganizationForm[K]) => {
    setForm((current) => ({ ...current, [key]: value,
      ...(key === 'orgType' && (!current.levelType || current.levelType === current.orgType) ? { levelType: value } : {}),
    }));
    setFormError(null);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!form.orgCode.trim() || !form.orgName.trim()) {
      setFormError('조직 코드와 조직명은 필수입니다.');
      return;
    }
    const common = {
      orgName: form.orgName.trim(),
      orgType: form.orgType,
      scope: form.scope,
      levelType: form.levelType.trim() || undefined,
      parentOrgId: form.parentOrgId === ROOT_ORG_VALUE ? null : form.parentOrgId,
      memo: form.memo.trim() || undefined,
    };
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.orgId, data: common as UpdateOrganizationRequest });
      } else {
        await createMutation.mutateAsync({
          ...common,
          orgCode: form.orgCode.trim(),
        } as CreateOrganizationRequest);
      }
      setDialogOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : '조직 저장에 실패했습니다.');
    }
  }, [createMutation, editing, form, updateMutation]);

  const columns = useMemo<SsooDataGridColumnDef<OrganizationItem>[]>(() => [
    { accessorKey: 'orgName', header: '조직', size: 240, minSize: 220, flex: 1, dataType: 'text', cell: ({ row }) => <SsooGridText primary={row.original.orgName} secondary={organizationPaths.get(row.original.orgId)} /> },
    {
      id: 'isActive', accessorFn: org => org.isActive ? '활성' : '비활성', dataType: 'text', filterValues: [{ label: '활성', value: '활성' }, { label: '비활성', value: '비활성' }],
      header: '상태',
      size: 90,
      cell: ({ row }) => (
        <Badge variant={row.original.isActive ? 'default' : 'outline'}>
          {row.original.isActive ? '활성' : '비활성'}
        </Badge>
      ),
    },
    {
      accessorKey: 'orgCode',
      header: '조직 코드',
      size: 140,
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.orgCode}</span>,
    },

    {
      id: 'parent', accessorFn: org => (org.parentOrgId ? organizationPaths.get(org.parentOrgId) : null) ?? '최상위', dataType: 'text',
      header: '상위 조직',
      size: 180,
      cell: ({ row }) => (row.original.parentOrgId ? organizationPaths.get(row.original.parentOrgId) : null) ?? '최상위',
    },
    {
      id: 'orgType', accessorFn: org => ORG_TYPES.find(item => item.value === org.orgType)?.label ?? ({ internal: '내부 조직', external: '외부 조직' }[org.orgType] ?? org.orgType), dataType: 'text',
      header: '유형',
      size: 110,
      cell: ({ row }) => ORG_TYPES.find((item) => item.value === row.original.orgType)?.label ?? ({ internal: '내부 조직', external: '외부 조직' }[row.original.orgType] ?? row.original.orgType),
    },
    {
      accessorKey: 'activeMemberCount', dataType: 'number',
      header: '소속',
      size: 80,
      cell: ({ row }) => `${row.original.activeMemberCount}명`,
    },
    {
      accessorKey: 'activeChildCount', dataType: 'number',
      header: '하위',
      size: 80,
      cell: ({ row }) => `${row.original.activeChildCount}개`,
    },
    {
      id: 'actions', actions: 'group',
      header: '작업',
      cell: ({ row }) => (
        <SsooGridActions primary={<Button variant="outline" size="gridAction" title="수정" onClick={() => openEdit(row.original)}>
            <Pencil className="h-3.5 w-3.5" />정보 수정
          </Button>}>
          <Button variant="link" size="gridLink" title="조직 연결 정보" aria-label="조직 연결 정보" onClick={() => setMembershipOrganization(row.original)}><Users className="h-3.5 w-3.5" />연결 정보</Button>
          {row.original.isActive && <Button variant="link" size="gridLink" onClick={() => openCreate(row.original)}>하위 조직 추가</Button>}
          {row.original.isActive ? (
            <Button
              variant="ghost"
              size="gridAction"
              title="비활성화"
              disabled={!!deactivating}
              onClick={() => setDeactivating(row.original)}
            >
              <Trash2 className="h-3.5 w-3.5 text-destructive" />비활성화
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="gridAction"
              title="재활성화"
              disabled={updateMutation.isPending}
              onClick={() => updateMutation.mutate({ id: row.original.orgId, data: { isActive: true } })}
            >
              <RotateCcw className="h-3.5 w-3.5 text-ssoo-success" />재활성화
            </Button>
          )}
          {!dialogOpen && updateMutation.isError && updateMutation.variables?.id === row.original.orgId && <SsooErrorNotice compact className="col-span-2" error={updateMutation.error} />}
        </SsooGridActions>
      ),
    },
  ], [deactivating, dialogOpen, openCreate, openEdit, organizationPaths, updateMutation]);

  return (
    <>
      <SsooDataWorkspacePage compact
        breadcrumbItems={getAdminBreadcrumb('/organizations')}
        title="회사·조직 관리"
        description="회사는 최상위 조직으로, 팀은 소속 회사를 상위 조직으로 지정합니다. 연결 정보에서 영향 범위를 확인하고 소속·이용권·권한 담당 프로그램으로 이동합니다."
        toolbar={{
          actions: [{ label: '조직 추가', icon: <Plus className="h-4 w-4" />, onClick: () => openCreate() }],
          filters: [{ key: 'search', type: 'text', id: 'admin-org-filter-input', name: 'admin-org-filter-query', ariaLabel: '조직 이름·코드 검색', placeholder: '조직 이름·코드·상위 경로', }, {
            key: 'status',
            type: 'select',
            placeholder: '활성 조직',
            options: [
              { label: '활성 조직', value: 'active' },
              { label: '비활성 포함', value: 'all' },
            ],
          }],
          filterValues: { search, status: includeInactive ? 'all' : 'active' },
          onFilterValuesChange: (values) => { setIncludeInactive(values.status === 'all'); setSearch(String(values.search ?? '')); },
          collapsible: true,
          filterSummary: `${includeInactive ? '비활성 포함' : '활성 조직'}${search ? ` · ${search}` : ''}`,
        }}
        statusSlot={organizationId ? <ProgramContext context={{ organizationId }} basePath="/organizations" /> : undefined}
        table={{
          gridId: "admin.organizations", preferenceScope: gridUserId, selectionScopeKey: `${organizationId}:${search}:${includeInactive}`, getRowId: (row) => row.orgId, enableColumnFilters: true,
          fitViewport: true, heightMode: 'fill' as const, density: 'comfortable' as const, mobileSummaryColumns: ['orgName', 'parent', 'isActive', 'actions'],
          columns,
          data: organizations.filter(org => (!organizationId || org.orgId === organizationId) && (organizationPaths.get(org.orgId) ?? '').toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => (organizationPaths.get(a.orgId) ?? '').localeCompare(organizationPaths.get(b.orgId) ?? '', 'ko')),
          loading: listQuery.isLoading,
          error: listQuery.error,
          onRetry: () => listQuery.refetch(),
          emptyState: <div className="text-sm text-muted-foreground">등록된 실제 조직이 없습니다.</div>,
        }}
      />

      {deactivating ? <OrganizationDeactivateDialog organization={deactivating} onClose={() => setDeactivating(null)} /> : null}
      <Dialog open={Boolean(membershipOrganization)} onOpenChange={(open) => { if (!open) setMembershipOrganization(null); }}><SsooWorkspaceDialogContent size="workspace"><DialogHeader><DialogTitle>조직 연결 정보</DialogTitle><DialogDescription>{membershipOrganization?.orgName} · {membershipOrganization?.orgCode}</DialogDescription></DialogHeader>{membershipOrganization ? <OrganizationRelationsPanel key={membershipOrganization.orgId} organizationId={membershipOrganization.orgId} onNavigate={() => setMembershipOrganization(null)} /> : null}</SsooWorkspaceDialogContent></Dialog>
      {discardDialog}<Dialog open={dialogOpen} onOpenChange={open => { if (!open) void closeEditor(); }}>
        <SsooWorkspaceDialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? '조직 수정' : '조직 추가'}</DialogTitle>
            <DialogDescription>회사와 팀을 등록합니다. 조직 코드는 이름이 같은 조직을 구분하는 고유값이며, 등록 후 변경할 수 없습니다.</DialogDescription>
          </DialogHeader>
          <fieldset disabled={saving} className="grid gap-4 py-2">
            <div className="grid gap-3 sm:grid-cols-2">
              <SsooField label="조직 코드" required>                <Input
                  value={form.orgCode}
                  disabled={Boolean(editing)}
                  onChange={(event) => updateField('orgCode', event.target.value)}
                  placeholder="PLATFORM-DEV"
                />
              </SsooField>
              <SsooField label="조직명" required>                <Input value={form.orgName} onChange={(event) => updateField('orgName', event.target.value)} />
              </SsooField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <SsooField label="조직 유형">                <NativeSelect value={form.orgType} onChange={(event) => updateField('orgType', event.target.value)}>
                  {ORG_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </NativeSelect>
              </SsooField>
              <SsooField label="범위">                <NativeSelect
                  value={form.scope}
                  onChange={(event) => updateField('scope', event.target.value as OrganizationForm['scope'])}
                >
                  <option value="internal">내부</option>
                  <option value="external">외부</option>
                </NativeSelect>
              </SsooField>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <SsooField label="상위 조직">                <NativeSelect value={form.parentOrgId} onChange={(event) => updateField('parentOrgId', event.target.value)}>
                  <option value={ROOT_ORG_VALUE}>최상위</option>
                  {activeOrganizations
                    .filter((organization) => {
                      const visited = new Set<string>();
                      let current: OrganizationItem | undefined = organization;
                      while (current && !visited.has(current.orgId)) {
                        if (current.orgId === editing?.orgId) return false;
                        visited.add(current.orgId);
                        current = organizations.find(item => item.orgId === current?.parentOrgId);
                      }
                      return true;
                    })
                    .map((organization) => (
                      <option key={organization.orgId} value={organization.orgId}>
                        {organizationPaths.get(organization.orgId)}
                      </option>
                    ))}
                </NativeSelect>
              </SsooField>
              <SsooField label="조직 분류 코드 (선택)">                <Input value={form.levelType} onChange={(event) => updateField('levelType', event.target.value)} /><span className="text-xs font-normal text-muted-foreground">조직 유형에 따라 자동 입력됩니다. 별도 운영 기준이 없다면 그대로 두세요.</span>
              </SsooField>
            </div>
            <SsooField label="운영 메모">              <Input value={form.memo} onChange={(event) => updateField('memo', event.target.value)} />
            </SsooField>
          </fieldset>
          {formError && <SsooErrorNotice as="p" compact error={formError} />}
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => { void closeEditor(); }}>취소</Button>
            <Button onClick={() => void handleSubmit()} disabled={createMutation.isPending || updateMutation.isPending}>
              저장
            </Button>
          </DialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
    </>
  );
}

function OrganizationDeactivateDialog({ organization, onClose }: { organization: OrganizationItem; onClose: () => void }) {
  const impact = useOrganizationImpact(organization.orgId);
  const mutation = useDeactivateOrganization();
  useSsooUnsavedChanges(false, mutation.isPending);
  return <Dialog open onOpenChange={open => { if (!open && !mutation.isPending) onClose(); }}><SsooWorkspaceDialogContent>
    <DialogHeader><DialogTitle>{organization.orgName} 비활성화</DialogTitle><DialogDescription>이 조직의 연결 관계와 회수할 권한을 확인하세요.</DialogDescription></DialogHeader>
    {impact.error ? <SsooErrorNotice error={impact.error} actions={[{ label: '영향 다시 조회', onClick: () => impact.refetch() }]} /> : !impact.data ? <p role="status">변경 영향을 확인하고 있습니다…</p> : <>
      <p>활성 하위 조직 {impact.data.children.length}개 · 종료 전 소속 {impact.data.memberships}건</p>
      <p>함께 회수: 이용권 {impact.data.grants}건 · 승인 위임 {impact.data.authorities}건 · 조직 권한 {impact.data.permissions}건</p>
      <p>대기 신청 {impact.data.requests}건은 승인 처리함에서 별도로 검토해야 합니다.</p>
      <p className="text-sm text-ssoo-warning">조직을 다시 활성화해도 회수한 이용권과 권한은 자동 복원되지 않습니다.</p>
      {!impact.data.canDeactivate ? <p>활성 하위 조직과 종료 전 소속을 먼저 정리해야 합니다.</p> : null}
    </>}
    {mutation.error ? <SsooErrorNotice error={mutation.error} /> : null}
    <DialogFooter><Button variant="outline" disabled={mutation.isPending} onClick={onClose}>취소</Button><Button variant="destructive" disabled={!impact.data?.canDeactivate || impact.isFetching || !!impact.error || mutation.isPending} onClick={async () => { try { await mutation.mutateAsync(organization.orgId); onClose(); } catch { void impact.refetch(); } }}>조직 비활성화</Button></DialogFooter>
  </SsooWorkspaceDialogContent></Dialog>;
}
