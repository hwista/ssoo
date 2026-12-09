'use client';
import {
  SsooFormGrid,
  SsooWorkspaceDialogHeader,
  SsooWorkspaceDialogBody,
  SsooWorkspaceDialogForm,
  SsooWorkspaceDialogFooter,
  SsooField,
  useSsooEditorExit,
  useSsooUnsavedChanges,
  SsooWorkspaceResults,
  SsooErrorNotice,
  getSsooErrorMessage,
  SsooWorkspaceDialogContent,
  SsooWorkspacePage,
  SsooWorkspaceFilters,
  SsooWorkspaceFilterField,
  SsooGridActions,
} from '@ssoo/web-shell';



import { Badge, NativeSelect } from '@ssoo/web-ui';


import { DataGrid } from '@/components/common/datagrid';

import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { resolveCommonSearchResultHref } from '@ssoo/web-auth';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabValue } from '@/hooks/useTabValue';
import { useTabStore } from '@/stores';
import { PMS_CODE_MANAGEMENT_PATH } from '@/lib/constants/routes';
import { canManagePmsCodeGroup, getCodeOwnerDestination, getPmsCodeGroup, getPmsCodeManagementPath } from '@/lib/navigation/code-management';
import { Plus, Pencil, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { LoadingState, ErrorState } from '@/components/common/StateDisplay';
import {
  useCodeGroups,
  useCodesByGroup,
  useCreateCode,
  useUpdateCode,
  useDeactivateCode,
} from '@/hooks/queries/useCodes';
import type { CodeItem, CreateCodeRequest, UpdateCodeRequest } from '@/lib/api/endpoints/codes';
import { toast } from '@/lib/toast';
import { cn } from '@/lib/utils';
import { useConfirmStore } from '@/stores/confirm.store';


type FormMode = 'create' | 'edit';

interface CodeFormData {
  codeGroup: string;
  codeValue: string;
  parentCode: string;
  displayNameKo: string;
  displayNameEn: string;
  description: string;
  sortOrder: number;
}

const INITIAL_FORM: CodeFormData = {
  codeGroup: '',
  codeValue: '',
  parentCode: '',
  displayNameKo: '',
  displayNameEn: '',
  description: '',
  sortOrder: 0,
};

export function CodeManagementPage() {
  const { confirm } = useConfirmStore();
  const tab = useCurrentTab();
  const router = useRouter();
  const pathname = usePathname();
  const updateTabPath = useTabStore(state => state.updateTabPath);
  const [localGroup, setLocalGroup] = useState('');
  const [scope, setScope] = useTabValue('codeManagementScope', 'current');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [formMode, setFormMode] = useState<FormMode>('create');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState<CodeFormData>(INITIAL_FORM);
  const baseline = useRef<CodeFormData>(INITIAL_FORM);
  const saving = useRef(false);

  const { data: groupsResponse, isLoading: groupsLoading, error: groupsError, refetch: refetchGroups } = useCodeGroups();
  const groups = useMemo(() => groupsResponse?.data ?? [], [groupsResponse?.data]);
  const selectedGroup = getPmsCodeGroup(tab?.path ?? '') || localGroup || groups.find(group => group.owner === 'pms')?.codeGroup || '';
  const pmsOwner = canManagePmsCodeGroup(groups, selectedGroup);
  const owner = groups.find(group => group.codeGroup === selectedGroup)?.owner;
  const destination = getCodeOwnerDestination(selectedGroup, owner);
  const ownerHref = destination ? resolveCommonSearchResultHref({ sourceApp: destination.sourceApp, target: { sourceApp: destination.sourceApp, path: destination.path } }) : undefined;
  const { data: codesResponse, isLoading: codesLoading, isFetching: codesFetching, error: codesError, refetch: refetchCodes } = useCodesByGroup(selectedGroup);
  const editable = pmsOwner && !groupsError && !codesLoading && !codesFetching && !codesError && codesResponse?.success === true;
  const groupListRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = groupListRef.current;
    const selected = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !selected) return;
    const revealSelection = () => {
      const bounds = list.getBoundingClientRect();
      const item = selected.getBoundingClientRect();
      if (item.top < bounds.top) list.scrollTop += item.top - bounds.top;
      else if (item.bottom > bounds.bottom) list.scrollTop += item.bottom - bounds.bottom;
    };
    revealSelection();
    const observer = new ResizeObserver(revealSelection);
    observer.observe(list);
    return () => observer.disconnect();
  }, [selectedGroup, groups]);
  const mutationContext = useRef({ selectedGroup, editable, groups });
  mutationContext.current = { selectedGroup, editable, groups };
  useEffect(() => { setDialogOpen(false); }, [selectedGroup]);

  const createMutation = useCreateCode();
  const updateMutation = useUpdateCode();
  const deactivateMutation = useDeactivateCode();
  const busy = createMutation.isPending || updateMutation.isPending || deactivateMutation.isPending;
  const dirty = dialogOpen && JSON.stringify(formData) !== JSON.stringify(baseline.current);
  useSsooUnsavedChanges(dirty, busy);
  const exit = useSsooEditorExit({ scopeKey: dialogOpen ? `code:${formData.codeGroup}:${editingId ?? 'new'}` : null, dirty, busy });
  const closeEditor = () => { void exit.requestExit(() => setDialogOpen(false)); };

  const codes = useMemo(() => (codesResponse?.data ?? []).filter(code => code.codeGroup === selectedGroup), [codesResponse?.data, selectedGroup]);
  const visibleCodes = codes.filter(code => scope === 'all' || code.isActive);

  const handleGroupClick = useCallback((codeGroup: string) => {
    const navigate = () => {
      const path = getPmsCodeManagementPath(codeGroup);
      if (tab) updateTabPath(tab.id, path);
      else setLocalGroup(codeGroup);
      if (pathname === PMS_CODE_MANAGEMENT_PATH) router.replace(path);
    };
    if (dialogOpen) void exit.requestExit(navigate);
    else if (!busy) navigate();
  }, [tab, updateTabPath, pathname, router, dialogOpen, exit, busy]);

  const handleOpenCreate = useCallback(() => {
    if (!editable) return;
    setFormMode('create');
    createMutation.reset(); updateMutation.reset();
    setEditingId(null);
    baseline.current = { ...INITIAL_FORM, codeGroup: selectedGroup };
    setFormData(baseline.current);
    setDialogOpen(true);
  }, [selectedGroup, editable, createMutation, updateMutation]);

  const handleOpenEdit = useCallback((code: CodeItem) => {
    if (!editable || code.codeGroup !== selectedGroup || !canManagePmsCodeGroup(groups, code.codeGroup)) return;
    setFormMode('edit');
    createMutation.reset(); updateMutation.reset();
    setEditingId(code.id);
    baseline.current = {
      codeGroup: code.codeGroup,
      codeValue: code.codeValue,
      parentCode: code.parentCode ?? '',
      displayNameKo: code.displayNameKo,
      displayNameEn: code.displayNameEn ?? '',
      description: code.description ?? '',
      sortOrder: code.sortOrder,
    };
    setFormData(baseline.current);
    setDialogOpen(true);
  }, [groups, editable, selectedGroup, createMutation, updateMutation]);

  const handleDeactivate = useCallback(async (code: CodeItem) => {
    if (!editable || code.codeGroup !== selectedGroup || !canManagePmsCodeGroup(groups, code.codeGroup)) return;
    const confirmed = await confirm({
      title: '코드를 비활성화할까요?',
      description: `${code.displayNameKo} 코드를 비활성화합니다.`,
      confirmText: '비활성화',
    });
    if (!confirmed || !mutationContext.current.editable || mutationContext.current.selectedGroup !== code.codeGroup
      || !canManagePmsCodeGroup(mutationContext.current.groups, code.codeGroup)) return;
    deactivateMutation.mutate(code.id, {
      onError: (error) => toast.error('코드를 비활성화하지 못했습니다.', {
        description: getErrorMessage(error),
      }),
    });
  }, [confirm, deactivateMutation, groups, editable, selectedGroup]);

  const handleReactivate = async (code: CodeItem) => {
    if (!editable || code.codeGroup !== selectedGroup || !canManagePmsCodeGroup(groups, code.codeGroup)) return;
    if (!await confirm({ title: '코드를 재활성화할까요?', description: `${code.displayNameKo} 코드를 다시 사용합니다.`, confirmText: '재활성화' })) return;
    if (!mutationContext.current.editable || mutationContext.current.selectedGroup !== code.codeGroup || !canManagePmsCodeGroup(mutationContext.current.groups, code.codeGroup)) return;
    updateMutation.mutate({ id: code.id, data: { isActive: true } }, { onError: error => toast.error('코드를 재활성화하지 못했습니다.', { description: getErrorMessage(error) }) });
  };

  const handleSubmit = useCallback(() => {
    if (saving.current || busy) return;
    if (!editable || formData.codeGroup !== selectedGroup || !canManagePmsCodeGroup(groups, formData.codeGroup)) {
      toast.error('이 코드 그룹은 담당 앱에서 변경하세요.');
      return;
    }
    if (formMode === 'create') {
      const req: CreateCodeRequest = {
        codeGroup: formData.codeGroup,
        codeValue: formData.codeValue,
        displayNameKo: formData.displayNameKo,
        ...(formData.parentCode && { parentCode: formData.parentCode }),
        ...(formData.displayNameEn && { displayNameEn: formData.displayNameEn }),
        ...(formData.description && { description: formData.description }),
        sortOrder: formData.sortOrder,
      };
      saving.current = true;
      createMutation.mutate(req, { onSuccess: () => setDialogOpen(false), onSettled: () => { saving.current = false; } });
    } else if (editingId) {
      if (!codes.some(code => code.id === editingId && code.codeGroup === selectedGroup)) return;
      const req: UpdateCodeRequest = {
        displayNameKo: formData.displayNameKo,
        displayNameEn: formData.displayNameEn || null,
        description: formData.description || null,
        parentCode: formData.parentCode || null,
        sortOrder: formData.sortOrder,
      };
      saving.current = true;
      updateMutation.mutate({ id: editingId, data: req }, { onSuccess: () => setDialogOpen(false), onSettled: () => { saving.current = false; } });
    }
  }, [formMode, formData, editingId, createMutation, updateMutation, editable, selectedGroup, groups, codes, busy]);

  const updateField = useCallback(<K extends keyof CodeFormData>(field: K, value: CodeFormData[K]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  }, []);

  if (groupsLoading && !dialogOpen) {
    return <LoadingState message="코드 그룹을 불러오는 중..." fullHeight />;
  }

  if (groupsError && !dialogOpen) {
    return <ErrorState error={groupsError.message} onRetry={() => refetchGroups()} />;
  }

  return (
    <SsooWorkspacePage scrollBody title="코드 관리">
      {groupsError && <SsooErrorNotice error={groupsError} actions={[{ label: '그룹 다시 조회', intent: 'retry', onClick: () => refetchGroups() }]} />}
      {/* Content: 2-panel layout */}
      <div className="flex min-h-fit flex-1 flex-col md:flex-row">
        {/* Left Panel: Code Groups */}
        <div className="flex h-40 w-full shrink-0 flex-col border-b bg-muted md:h-auto md:w-72 md:border-b-0 md:border-r">
          <div className="px-4 py-3 border-b bg-card">
            <h2 className="text-sm font-medium text-muted-foreground">코드 그룹</h2>
          </div>
          <div ref={groupListRef} className="min-h-0 flex-1 overflow-auto">
            {groups.length === 0 ? (
              <p className="p-4 text-sm text-muted-foreground">등록된 코드 그룹이 없습니다.</p>
            ) : (
              <ul className="py-1">
                {groups.map((g) => (
                  <li key={g.codeGroup}>
                    <Button variant="plain" size="plain"
                      aria-current={selectedGroup === g.codeGroup ? "true" : undefined}
                      onClick={() => handleGroupClick(g.codeGroup)}
                      className={cn(
                        'w-full text-left px-4 py-2.5 text-sm flex items-center justify-between transition-colors',
                        selectedGroup === g.codeGroup
                          ? 'bg-ssoo-primary/10 text-ssoo-primary font-medium'
                          : 'text-muted-foreground hover:bg-muted',
                      )}
                    >
                      <span className="truncate">{g.codeGroup}</span>
                      <span className={cn(
                        'text-xs px-1.5 py-0.5 rounded-full',
                        selectedGroup === g.codeGroup
                          ? 'bg-ssoo-primary/20 text-ssoo-primary'
                          : 'bg-muted text-muted-foreground',
                      )}>
                        {g.count}
                      </span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Right Panel: Codes in selected group */}
        <div className="flex min-h-fit min-w-0 flex-1 flex-col">
          {!selectedGroup ? (
            <div className="flex-1 flex items-center justify-center">
              <p className="text-muted-foreground text-sm">코드 그룹을 선택하세요.</p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-card px-4 py-3">
                <h2 className="text-sm font-semibold">{selectedGroup}</h2>
                {pmsOwner ? <Button size="sm" onClick={handleOpenCreate} disabled={!editable}>
                  <Plus className="h-4 w-4 mr-1" />
                  코드 추가
                </Button> : <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground">조회 전용</span>
                  {destination && ownerHref && <Button asChild variant="outline" size="sm"><a href={ownerHref}>{destination.label} ↗</a></Button>}
                </div>}
              </div>

              <SsooWorkspaceFilters label="코드 조회 조건">
                <SsooWorkspaceFilterField label="코드 조회 범위"><NativeSelect aria-label="코드 조회 범위" value={scope} onChange={event => setScope(event.target.value)}><option value="current">사용 중</option><option value="all">전체 · 비활성 포함</option></NativeSelect></SsooWorkspaceFilterField>
                <span className="text-sm text-muted-foreground">표시 {visibleCodes.length}건 / 전체 {codes.length}건</span>
              </SsooWorkspaceFilters>
              <SsooWorkspaceResults>
                {codesError ? (
                  <ErrorState error={codesError.message} onRetry={() => void refetchCodes()} />
                ) : codesLoading ? (
                  <LoadingState message="코드 목록을 불러오는 중..." />
                ) : visibleCodes.length === 0 ? (
                  <div className="flex items-center justify-center h-full">
                    <p className="text-sm text-muted-foreground">{codes.length ? '현재 조건에 맞는 코드가 없습니다. 전체 범위에서 비활성 코드를 확인할 수 있습니다.' : '이 그룹에 등록된 코드가 없습니다.'}</p>
                  </div>
                ) : (
                        <DataGrid<(typeof codes)[number],unknown>
                          gridId="pms.admin.codes"
                          density="comfortable"
                          enableColumnFilters
                          enableSorting
                          exportOptions={{
                            fileName: `pms-codes-${selectedGroup}.csv`,
                            columns: [{ id: 'code', label: '코드값' }, { id: 'name', label: '한국어명' }, { id: 'englishName', label: '영어명' }, { id: 'order', label: '정렬' }, { id: 'status', label: '상태' }],
                            scopes: ['filtered'],
                          }}
                          data={visibleCodes}
                          getRowId={(code) => code.id}
                          selectionScopeKey={selectedGroup}
                          heightMode="fill"
                                          mobileSummaryColumns={pmsOwner ? ['name', 'status', 'actions'] : ['name', 'status']}

                          columns={[
                            {
                              id: 'code',
                              header: "코드값",
                              accessorFn: (code) => code.codeValue,
                              size: 132,
                              dataType: "text",
                              minSize: 112,

                            },
                            {
                              id: 'name',
                              header: "한국어명",
                              accessorFn: (code) => code.displayNameKo,
                              enableHiding: false,
                              size: 180,
                              dataType: "text",
                              minSize: 140,
                              flex: 1,

                            },
                            {
                              id: 'status',
                              header: "상태",
                              accessorFn: (code) => code.isActive? '활성':'비활성',
                              enableHiding: false,
                              size: 96,
                              dataType: "text",
                              minSize: 88,
                              filterValues: [{"label":"활성","value":"활성"},{"label":"비활성","value":"비활성"}],
                              cell: ({ row: { original: code } }) => (<Badge variant={code.isActive ? 'success' : 'muted'}>
                                {code.isActive ? '활성' : '비활성'}
                              </Badge>)
                            },
                            {
                              id: 'englishName',
                              header: "영어명",
                              accessorFn: (code) => code.displayNameEn??'-',
                              size: 150,
                              dataType: "text",
                              minSize: 120,
                              flex: 1,

                            },
                            {
                              id: 'order',
                              header: "정렬",
                              accessorFn: (code) => code.sortOrder,
                              size: 76,
                              dataType: "number",
                              minSize: 68,
                              maxSize: 100,
                            },
                            ...(pmsOwner ? [{
                              id: 'actions',
                              header: "작업",
                              enableSorting: false,
                              enableColumnFilter: false,
                              enableHiding: false,
                              size: 240,
                              minSize: 240,
                              cell: ({ row: { original: code } }: { row: { original: CodeItem } }) => (<SsooGridActions>
                                <Button variant="ghost" size="gridAction" disabled={!editable} onClick={() => handleOpenEdit(code)}>
                                  <Pencil className="h-3.5 w-3.5" /> 편집
                                </Button>
                                {code.isActive ? <Button
                                  variant="ghost"
                                  size="gridAction"
                                  onClick={() => void handleDeactivate(code)}
                                  disabled={!editable || !code.isActive}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-destructive" /> 비활성화
                                </Button> : <Button variant="ghost" size="gridAction" disabled={!editable || updateMutation.isPending} onClick={() => void handleReactivate(code)}>재활성화</Button>}
                              </SsooGridActions>)
                            }] : [])
                          ]}
                        />
                )}
              </SsooWorkspaceResults>
            </>
          )}
        </div>
      </div>

      {/* Create/Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={open => { if (!open) closeEditor(); }}>
        <SsooWorkspaceDialogContent size="form">
          <SsooWorkspaceDialogHeader>
            <DialogTitle>{formMode === 'create' ? '코드 추가' : '코드 수정'}</DialogTitle>
            <DialogDescription>
              {formMode === 'create' ? '새로운 코드를 추가합니다.' : '코드 정보를 수정합니다.'}
            </DialogDescription>
          </SsooWorkspaceDialogHeader>
          <SsooWorkspaceDialogForm onSubmit={event => { event.preventDefault(); handleSubmit(); }}>
            <SsooWorkspaceDialogBody>
              <fieldset disabled={busy} className="min-w-0 py-4">
                <SsooFormGrid>
                  <SsooField label="코드 그룹">
                    <Input
                      value={formData.codeGroup}
                      onChange={(e) => updateField('codeGroup', e.target.value)}
                      disabled
                      placeholder="CODE_GROUP"
                    />
                  </SsooField>
                  <SsooField label="코드 값" required>
                    <Input
                      value={formData.codeValue}
                      onChange={(e) => updateField('codeValue', e.target.value)}
                      disabled={formMode === 'edit'}
                      placeholder="code_value"
                    />
                  </SsooField>
                  <SsooField label="한국어명" required>
                    <Input
                      value={formData.displayNameKo}
                      onChange={(e) => updateField('displayNameKo', e.target.value)}
                      placeholder="표시 이름"
                    />
                  </SsooField>
                  <SsooField label="영어명">
                    <Input
                      value={formData.displayNameEn}
                      onChange={(e) => updateField('displayNameEn', e.target.value)}
                      placeholder="Display Name"
                    />
                  </SsooField>
                  <SsooField label="상위 코드">
                    <Input
                      value={formData.parentCode}
                      onChange={(e) => updateField('parentCode', e.target.value)}
                      placeholder="parent_code (선택)"
                    />
                  </SsooField>
                  <SsooField label="설명">
                    <Input
                      value={formData.description}
                      onChange={(e) => updateField('description', e.target.value)}
                      placeholder="코드 설명 (선택)"
                    />
                  </SsooField>
                  <SsooField label="정렬 순서">
                    <Input
                      type="number"
                      value={formData.sortOrder}
                      onChange={(e) => updateField('sortOrder', parseInt(e.target.value) || 0)}
                    />
                  </SsooField>
                </SsooFormGrid>
              </fieldset>
            </SsooWorkspaceDialogBody>
            <SsooWorkspaceDialogFooter feedback={<>
              {(createMutation.isError || updateMutation.isError) && <SsooErrorNotice error={createMutation.error ?? updateMutation.error} message={`${formMode === 'create' ? '코드를 추가하지 못했습니다.' : '코드를 저장하지 못했습니다.'} ${getSsooErrorMessage(createMutation.error ?? updateMutation.error)}`} />}
            </>}>
              <Button type="button" variant="outline" onClick={closeEditor}>
                취소
              </Button>
              <Button
                type="submit"
                disabled={!editable || createMutation.isPending || updateMutation.isPending}
              >
                {createMutation.isPending || updateMutation.isPending ? '처리 중...' : formMode === 'create' ? '추가' : '저장'}
              </Button>
            </SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogForm>
        </SsooWorkspaceDialogContent>
      </Dialog>
      {exit.dialog}
    </SsooWorkspacePage>
  );
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error && error.message) {
    return error.message;
  }
  return '요청 처리 중 오류가 발생했습니다.';
}
