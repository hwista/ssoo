'use client';
import { ORGANIZATION_TYPES } from '@ssoo/types';
import {
  SsooField,
  SsooFormGrid,
  SsooReadonlyField,
  SsooWorkspaceDialogContent,
  SsooWorkspaceDialogHeader as DialogHeader,
  SsooWorkspaceDialogBody as DialogBody,
  SsooWorkspaceDialogFooter as DialogFooter,
} from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { ProgramContext } from '../access/ProgramContext';
import { readProgramContext } from '../access/program-context';
import { getAdminBreadcrumb } from '@/components/layout/navigation';

import { useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooGridText, SsooGridActions, SsooErrorNotice } from '@ssoo/web-shell';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, RotateCcw, Trash2, Users } from 'lucide-react';
import { ParentOrganizationPicker } from './ParentOrganizationPicker';
import { OrganizationRelationsPanel } from './OrganizationRelationsPanel';
import { SsooDataWorkspacePage, type SsooDataGridColumnDef } from '@ssoo/web-shell';
import { Badge, NativeSelect } from '@ssoo/web-ui';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogDescription,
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
  ParentOrganizationOption,
  UpdateOrganizationRequest,
} from '@/lib/api/endpoints/organizations';

const ROOT_ORG_VALUE = '__root__';
const ORG_TYPES = ORGANIZATION_TYPES;

function getParentOrganizationLabel(organization: OrganizationItem, paths: ReadonlyMap<string, string>): string {
  if (!organization.parentOrgId) return '없음';
  const path = paths.get(organization.parentOrgId);
  if (path) return path;
  if (organization.parent?.orgId === organization.parentOrgId) {
    return `${organization.parent.orgName} (${organization.parent.orgCode})`;
  }
  return '이름 확인 필요';
}

interface OrganizationForm {
  orgName: string;
  orgType: string;
  scope: 'internal' | 'external';
  parentOrgId: string;
  memo: string;
}

const INITIAL_FORM: OrganizationForm = {
  orgName: '',
  orgType: 'business_unit',
  scope: 'internal',
  parentOrgId: ROOT_ORG_VALUE,
  memo: '',
};

export function OrgManagementPage({ path = '' }: { path?: string }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const { organizationId } = readProgramContext(path);
  const [search, setSearch] = useState('');
  const [scopeFilterState, setScopeFilterState] = useState<{ organizationId: string | undefined; value: 'all' | OrganizationForm['scope'] }>({ organizationId, value: 'all' });
  const scopeFilter = scopeFilterState.organizationId === organizationId ? scopeFilterState.value : 'all';
  const [includeInactive, setIncludeInactive] = useState(Boolean(organizationId));
  const [editing, setEditing] = useState<OrganizationItem | null>(null);
  const [membershipOrganization, setMembershipOrganization] = useState<OrganizationItem | null>(null);
  const [deactivating, setDeactivating] = useState<OrganizationItem | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [form, setForm] = useState<OrganizationForm>(INITIAL_FORM);
  const [parentSelection, setParentSelection] = useState<ParentOrganizationOption | null>(null);
  const [formBaseline, setFormBaseline] = useState(INITIAL_FORM);
  const dirty = dialogOpen && JSON.stringify(form) !== JSON.stringify(formBaseline);
  const { confirm, dialog: discardDialog } = useSsooWorkspaceConfirm();
  const [formError, setFormError] = useState<string | null>(null);
  const listQuery = useOrganizationList(includeInactive);
  const createMutation = useCreateOrganization();
  const updateMutation = useUpdateOrganization();
  const saving = createMutation.isPending || updateMutation.isPending;
  const scopeOperation = useRef<object | null>(null);
  const currentEditor = useRef({ form, saving, dialogOpen, userId: gridUserId, editingId: editing?.orgId });
  currentEditor.current = { form, saving, dialogOpen, userId: gridUserId, editingId: editing?.orgId };
  useEffect(() => () => { scopeOperation.current = null; }, []);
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

  const organizationPathNames = useMemo(() => {
    const byId = new Map(organizations.map((organization) => [organization.orgId, organization]));
    return new Map(organizations.map((organization) => {
      const names: string[] = [];
      const visited = new Set<string>();
      let current: OrganizationItem | undefined = organization;
      while (current && !visited.has(current.orgId)) {
        visited.add(current.orgId); names.unshift(current.orgName);
        current = current.parentOrgId ? byId.get(current.parentOrgId) : undefined;
      }
      return [organization.orgId, names];
    }));
  }, [organizations]);

  const organizationPaths = useMemo(() => new Map(organizations.map(organization => [organization.orgId, `${organizationPathNames.get(organization.orgId)?.join(' › ')} (${organization.orgCode})`])), [organizations, organizationPathNames]);
  const parentOption = useCallback((organization: OrganizationItem): ParentOrganizationOption => ({
    id: organization.orgId, code: organization.orgCode, name: organization.orgName, type: organization.orgType,
    scope: organization.scope === 'external' ? 'external' : 'internal',
    path: organizationPathNames.get(organization.orgId) ?? [organization.orgName],
  }), [organizationPathNames]);

  const openCreate = useCallback((parent?: OrganizationItem) => {
    setEditing(null);
    setParentSelection(parent ? parentOption(parent) : null);
    const type = activeOrganizations.some((organization) => organization.orgType === 'company') ? 'team' : 'company';
    const draft: OrganizationForm = { ...INITIAL_FORM, orgType: parent ? 'team' : type, parentOrgId: parent?.orgId ?? ROOT_ORG_VALUE, scope: parent ? (parent.scope === 'external' ? 'external' : 'internal') : scopeFilter === 'external' ? 'external' : 'internal' };
    setForm(draft); setFormBaseline(draft);
    setFormError(null);
    setDialogOpen(true);
  }, [activeOrganizations, parentOption, scopeFilter]);

  const openEdit = useCallback((organization: OrganizationItem) => {
    setEditing(organization);
    const parent = organizations.find(item => item.orgId === organization.parentOrgId);
    setParentSelection(parent ? parentOption(parent) : organization.parent ? {
      id: organization.parent.orgId, code: organization.parent.orgCode, name: organization.parent.orgName,
      type: '', scope: organization.scope === 'external' ? 'external' : 'internal', path: [organization.parent.orgName],
    } : null);
    const draft: OrganizationForm = {
      orgName: organization.orgName,
      orgType: organization.orgType,
      scope: organization.scope === 'external' ? 'external' : 'internal',
      parentOrgId: organization.parentOrgId ?? ROOT_ORG_VALUE,
      memo: organization.memo ?? '',
    };
    setForm(draft); setFormBaseline(draft);
    setFormError(null);
    setDialogOpen(true);
  }, [organizations, parentOption]);

  const updateField = useCallback(<K extends keyof OrganizationForm>(key: K, value: OrganizationForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setFormError(null);
  }, []);

  const selectParent = (parent: ParentOrganizationOption | null) => {
    if (saving || scopeOperation.current) return;
    if (parent && parent.scope !== form.scope) {
      setFormError('선택한 범위에 속한 상위 조직을 다시 찾아 주세요.');
      return;
    }
    setParentSelection(parent);
    setForm(current => ({ ...current, parentOrgId: parent?.id ?? ROOT_ORG_VALUE }));
    setFormError(null);
  };

  const changeScope = async (scope: OrganizationForm['scope']) => {
    if (saving || !dialogOpen || scope === form.scope || scopeOperation.current) return;
    const operation = {};
    scopeOperation.current = operation;
    const origin = currentEditor.current;
    const clearParent = form.parentOrgId !== ROOT_ORG_VALUE && parentSelection?.scope !== scope;
    try {
      if (clearParent && !await confirm({
        title: '조직 범위 변경',
        description: `범위를 ${scope === 'external' ? '외부' : '내부'}로 바꾸면 현재 상위 조직 연결이 해제됩니다. 변경할까요?`,
        confirmLabel: '범위 변경', cancelLabel: '돌아가기',
      })) return;
      const latest = currentEditor.current;
      if (scopeOperation.current !== operation || latest.saving || !latest.dialogOpen || latest.form !== origin.form
        || latest.userId !== origin.userId || latest.editingId !== origin.editingId) return;
      if (clearParent) setParentSelection(null);
      setForm(current => ({ ...current, scope, ...(clearParent ? { parentOrgId: ROOT_ORG_VALUE } : {}) }));
      setFormError(null);
    } finally {
      if (scopeOperation.current === operation) scopeOperation.current = null;
    }
  };

  const handleSubmit = useCallback(async () => {
    if (scopeOperation.current) return;
    if (parentSelection && parentSelection.scope !== form.scope) {
      setFormError('선택한 범위에 속한 상위 조직을 다시 찾아 주세요.');
      return;
    }
    if (!form.orgName.trim()) {
      setFormError('조직명을 입력해 주세요.');
      return;
    }
    if (!ORG_TYPES.some(({ value }) => value === form.orgType)) {
      setFormError('회사·본부·사업부·팀 중 조직 유형을 선택해 주세요.');
      return;
    }
    const common = {
      orgName: form.orgName.trim(),
      orgType: form.orgType,
      scope: form.scope,
      parentOrgId: form.parentOrgId === ROOT_ORG_VALUE ? null : form.parentOrgId,
      memo: form.memo.trim() || undefined,
    };
    try {
      if (editing) {
        await updateMutation.mutateAsync({ id: editing.orgId, data: common as UpdateOrganizationRequest });
      } else {
        await createMutation.mutateAsync({
          ...common,
        } as CreateOrganizationRequest);
      }
      setDialogOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : '조직 저장에 실패했습니다.');
    }
  }, [createMutation, editing, form, parentSelection, updateMutation]);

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
      id: 'parent', accessorFn: org => getParentOrganizationLabel(org, organizationPaths), dataType: 'text',
      header: '상위 조직',
      size: 180,
      cell: ({ row }) => getParentOrganizationLabel(row.original, organizationPaths),
    },
    {
      id: 'orgType', accessorFn: org => ORG_TYPES.find(item => item.value === org.orgType)?.label ?? ({ internal: '내부 조직', external: '외부 조직' }[org.orgType] ?? org.orgType), dataType: 'text',
      header: '유형',
      size: 110,
      cell: ({ row }) => ORG_TYPES.find((item) => item.value === row.original.orgType)?.label ?? ({ internal: '내부 조직', external: '외부 조직' }[row.original.orgType] ?? row.original.orgType),
    },
    { id: 'scope', header: '범위', size: 90, dataType: 'text', accessorFn: (org) => org.scope === 'external' ? '외부' : '내부' },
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
        description="조직의 유형·상위 조직·범위를 관리합니다. 연결 정보에서 영향 범위를 확인하고 소속·이용권·권한 담당 프로그램으로 이동합니다."
        toolbar={{
          actions: [{ label: '조직 추가', icon: <Plus className="h-4 w-4" />, onClick: () => openCreate() }],
          filters: [{ key: 'scope', type: 'select', placeholder: '전체 범위', options: [
            { label: '전체 범위', value: 'all' }, { label: '내부', value: 'internal' }, { label: '외부', value: 'external' },
          ] }, { key: 'search', type: 'text', id: 'admin-org-filter-input', name: 'admin-org-filter-query', ariaLabel: '조직 이름·코드 검색', placeholder: '조직 이름·코드·상위 경로', }, {
            key: 'status',
            type: 'select',
            placeholder: '활성 조직',
            options: [
              { label: '활성 조직', value: 'active' },
              { label: '비활성 포함', value: 'all' },
            ],
          }],
          filterValues: { scope: scopeFilter, search, status: includeInactive ? 'all' : 'active' },
          onFilterValuesChange: (values) => { setScopeFilterState({ organizationId, value: values.scope === 'internal' || values.scope === 'external' ? values.scope : 'all' }); setIncludeInactive(values.status === 'all'); setSearch(String(values.search ?? '')); },
          collapsible: true,
          filterSummary: `${scopeFilter === 'all' ? '전체 범위' : scopeFilter === 'external' ? '외부' : '내부'} · ${includeInactive ? '비활성 포함' : '활성 조직'}${search ? ` · ${search}` : ''}`,
        }}
        statusSlot={organizationId ? <ProgramContext context={{ organizationId }} basePath="/organizations" /> : undefined}
        table={{
          gridId: "admin.organizations", preferenceScope: gridUserId, selectionScopeKey: `${organizationId}:${scopeFilter}:${search}:${includeInactive}`, getRowId: (row) => row.orgId, enableColumnFilters: true,
          fitViewport: true, heightMode: 'fill' as const, density: 'comfortable' as const, mobileSummaryColumns: ['orgName', 'parent', 'isActive', 'actions'],
          columns,
          data: organizations.filter(org => (scopeFilter === 'all' || org.scope === scopeFilter) && (!organizationId || org.orgId === organizationId) && (organizationPaths.get(org.orgId) ?? '').toLowerCase().includes(search.trim().toLowerCase())).sort((a, b) => (organizationPaths.get(a.orgId) ?? '').localeCompare(organizationPaths.get(b.orgId) ?? '', 'ko')),
          loading: listQuery.isLoading,
          error: listQuery.error,
          onRetry: () => listQuery.refetch(),
          emptyState: <div className="text-sm text-muted-foreground">조회 조건에 맞는 조직이 없습니다.</div>,
        }}
      />

      {deactivating ? <OrganizationDeactivateDialog organization={deactivating} onClose={() => setDeactivating(null)} /> : null}
      <Dialog open={Boolean(membershipOrganization)} onOpenChange={(open) => { if (!open) setMembershipOrganization(null); }}>
        <SsooWorkspaceDialogContent size="workspace">
          <DialogHeader>
            <DialogTitle>조직 연결 정보</DialogTitle>
            <DialogDescription>{membershipOrganization?.orgName} · {membershipOrganization?.orgCode}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            {membershipOrganization ? <OrganizationRelationsPanel key={membershipOrganization.orgId} organizationId={membershipOrganization.orgId} onNavigate={() => setMembershipOrganization(null)} /> : null}
          </DialogBody>
        </SsooWorkspaceDialogContent>
      </Dialog>
      {discardDialog}<Dialog open={dialogOpen} onOpenChange={open => { if (!open) void closeEditor(); }}>
        <SsooWorkspaceDialogContent size="workspace">
          <DialogHeader>
            <DialogTitle>{editing ? '조직 수정' : '조직 추가'}</DialogTitle>
            <DialogDescription>조직 코드는 저장 시 자동 발급되며, 등록 후 변경되지 않습니다.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <fieldset disabled={saving}>
              <SsooFormGrid>
                <SsooField label="조직명" required>
                  <Input value={form.orgName} onChange={(event) => updateField('orgName', event.target.value)} />
                </SsooField>
                <SsooField label="조직 유형">
                  <NativeSelect value={form.orgType} onChange={(event) => updateField('orgType', event.target.value)}>
                    {ORG_TYPES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                  </NativeSelect>
                </SsooField>
                <SsooField label="범위" hint={editing ? '범위 변경을 저장하면 하위 조직에도 적용됩니다.' : undefined}>
                  <NativeSelect
                    value={form.scope}
                    onChange={(event) => { void changeScope(event.target.value as OrganizationForm['scope']); }}
                  >
                    <option value="internal">내부</option>
                    <option value="external">외부</option>
                  </NativeSelect>
                </SsooField>
                <ParentOrganizationPicker key={`${editing?.orgId ?? 'new'}:${form.scope}`} selected={parentSelection} parentId={form.parentOrgId === ROOT_ORG_VALUE ? null : form.parentOrgId} scope={form.scope} excludeId={editing?.orgId} disabled={saving} onSelect={selectParent} />
                {editing && <SsooReadonlyField label="조직 코드" value={editing.orgCode} />}
              <SsooField label="운영 메모" span={editing ? 1 : 'full'}>
                <Input value={form.memo} onChange={(event) => updateField('memo', event.target.value)} />
              </SsooField>
              </SsooFormGrid>
            </fieldset>
          </DialogBody>
          <DialogFooter feedback={formError ? <SsooErrorNotice as="p" compact error={formError} /> : null}>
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
    <DialogBody>
      {!impact.error && (!impact.data ? <p role="status">변경 영향을 확인하고 있습니다…</p> : <>
        <p>활성 하위 조직 {impact.data.children.length}개 · 종료 전 소속 {impact.data.memberships}건</p>
        <p>함께 회수: 이용권 {impact.data.grants}건 · 승인 위임 {impact.data.authorities}건 · 조직 권한 {impact.data.permissions}건</p>
        <p>대기 신청 {impact.data.requests}건은 승인 처리함에서 별도로 검토해야 합니다.</p>
        <p className="text-sm text-ssoo-warning">조직을 다시 활성화해도 회수한 이용권과 권한은 자동 복원되지 않습니다.</p>
        {!impact.data.canDeactivate ? <p>활성 하위 조직과 종료 전 소속을 먼저 정리해야 합니다.</p> : null}
      </>)}
    </DialogBody>
    <DialogFooter feedback={impact.error || mutation.error ? <>
      {impact.error ? <SsooErrorNotice error={impact.error} actions={[{ label: '영향 다시 조회', onClick: () => impact.refetch() }]} /> : null}
      {mutation.error ? <SsooErrorNotice error={mutation.error} /> : null}
    </> : null}>
      <Button variant="outline" disabled={mutation.isPending} onClick={onClose}>취소</Button>
      <Button variant="destructive" disabled={!impact.data?.canDeactivate || impact.isFetching || !!impact.error || mutation.isPending} onClick={async () => { try { await mutation.mutateAsync(organization.orgId); onClose(); } catch { void impact.refetch(); } }}>조직 비활성화</Button>
    </DialogFooter>
  </SsooWorkspaceDialogContent></Dialog>;
}
