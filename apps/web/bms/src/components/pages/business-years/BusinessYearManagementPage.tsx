'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooField } from '@ssoo/web-shell';

import { SsooWorkspaceDialogForm, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogHeader, useSsooEditorDraft, useSsooEditorExit, useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooWorkspaceDialogContent, SsooWorkspacePage, SsooWorkspaceResults, SsooGridActions, SsooDataGrid, SsooErrorNotice, SsooErrorPanel } from '@ssoo/web-shell';
import type { BmsBusinessYear } from '@ssoo/types/bms';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { CalendarPlus, Trash2 } from 'lucide-react';
import { Button, Dialog, DialogTitle, DialogDescription, Input } from '@ssoo/web-ui';
import { useBmsBusinessYears, useBusinessYearMutations } from '@/hooks/queries/useBusinessYears';
import { useBmsDomainAccess } from '@/hooks/queries/useDomainAccess';
import { useAuthStore } from '@/stores/auth.store';

function errorMessage(error: unknown): string {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { error?: { message?: string }; message?: string } } }).response;
    return response?.data?.error?.message ?? response?.data?.message ?? '요청 처리에 실패했습니다.';
  }
  return error instanceof Error ? error.message : '요청 처리에 실패했습니다.';
}

interface BusinessYearManagementPageProps {
  path?: string;
  active?: boolean;
}

export function BusinessYearManagementPage({ path, active = true }: BusinessYearManagementPageProps) {
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);

  const searchParams = useSearchParams();
  const sourceCompatible = searchParams.get('mode') === 'source-compatible'
    || new URLSearchParams(path?.split('?')[1] ?? '').get('mode') === 'source-compatible';
  const draft = useSsooEditorDraft({ year: '' });
  const yearText = draft.value.year;
  const setYearText = (year: string) => {
    if (busyRef.current || !latest.current.canManage || latest.current.loadError || latest.current.loading) return;
    draft.setField('year', year);
  };
  const [editorOpen, setEditorOpen] = useState(false);
  const busyRef = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const { confirm, dialog: actionConfirmation } = useSsooWorkspaceConfirm();
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const yearsQuery = useBmsBusinessYears();
  const yearMutations = useBusinessYearMutations();
  const accessToken = useAuthStore((state) => state.accessToken);
  const { access, error: accessError, retry: retryAccess, isLoading: accessLoading } = useBmsDomainAccess(accessToken, undefined, active);
  const [saving, setSaving] = useState(false);
  const years = useMemo(() => [...yearsQuery.years].sort((a, b) => b.year - a.year), [yearsQuery.years]);
  const sourceYears = years;
  const pending = saving || yearsQuery.isLoading || Boolean(yearsQuery.error) || !access?.features.canManageBusinessYear;
  const latest = useRef({ years, canManage: access?.features.canManageBusinessYear === true, loadError: yearsQuery.error || accessError, loading: yearsQuery.isLoading });
  latest.current = { years, canManage: access?.features.canManageBusinessYear === true, loadError: yearsQuery.error || accessError, loading: yearsQuery.isLoading };
  useSsooUnsavedChanges(draft.dirty, saving);
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: editorOpen ? 'business-year:new' : null, dirty: draft.dirty, busy: saving,
    confirmation: { title: '연도 입력을 취소할까요?', description: '저장하지 않은 연도 입력이 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true },
  });
  const closeEditor = () => { draft.reset(); setEditorOpen(false); };


  const addYear = async (candidate = yearText) => {
    if (pending || busyRef.current || !latest.current.canManage || latest.current.loadError || latest.current.loading) return;
    setNotice(null);
    const normalizedCandidate = candidate.trim();
    const year = Number.parseInt(normalizedCandidate, 10);
    if (!/^\d{4}$/.test(normalizedCandidate) || year < 2000 || year > 2100) {
      setError('2000년부터 2100년 사이의 4자리 연도를 입력하세요.');
      return;
    }
    if (years.some((item) => item.year === year)) {
      setError('이미 등록된 사업연도입니다.');
      return;
    }
    busyRef.current = true; setSaving(true);
    try {
      setError(null);
      await yearMutations.create({ year });
      draft.accept({ year: '' });
      setEditorOpen(false);
      setNotice(`${year}년이 추가되었습니다.`);
    } catch (nextError) {
      setError(errorMessage(nextError));
    } finally { busyRef.current = false; if (mounted.current) setSaving(false); }
  };

  const toggle = async (id: string, isActive: boolean) => {
    if (pending || busyRef.current) return;
    setNotice(null);
    busyRef.current = true; setSaving(true);
    try {
      setError(null);
      await yearMutations.update({ id, input: { isActive: !isActive } });
      setNotice(`${isActive ? '비활성화' : '활성화'}되었습니다.`);
    } catch (nextError) {
      setError(errorMessage(nextError));
    } finally { busyRef.current = false; if (mounted.current) setSaving(false); }
  };

  const remove = async (id: string, name: string, isActive: boolean) => {
    if (pending || busyRef.current) return;
    setNotice(null);
    if (isActive) {
      setError('활성 사업연도는 먼저 비활성화해야 삭제할 수 있습니다.');
      return;
    }
    busyRef.current = true; setSaving(true);
    try {
      setError(null);
      if (!await confirm({ title: `${name} 영구 삭제`, description: '이 비활성 사업연도를 목록에서 영구 삭제합니다. 기존 계획·실적 자료는 삭제하지 않습니다.', confirmLabel: '영구 삭제', cancelLabel: '돌아가기', destructive: true })) return;
      const target = latest.current.years.find(item => item.id === id);
      if (!mounted.current || !latest.current.canManage || latest.current.loadError || !target || target.isActive) return;
      await yearMutations.remove(id);
      setNotice('사업연도가 삭제되었습니다.');
    } catch (nextError) {
      setError(errorMessage(nextError));
    } finally { busyRef.current = false; if (mounted.current) setSaving(false); }
  };

  const loadError = yearsQuery.error || accessError;
  const queryNotice = loadError ? <SsooErrorPanel error={loadError} onRetry={() => { retryAccess(); void yearsQuery.reload(); }} /> : null;
  const permissionNotice = accessLoading ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p> : access && !access.features.canManageBusinessYear
    ? <p className="text-sm text-muted-foreground">조회 전용입니다. 사업연도 관리 권한이 필요합니다. <Button type="button" variant="outline" size="sm" onClick={retryAccess}>권한 다시 확인</Button></p> : null;

  const yearEditor = <><Dialog open={editorOpen} onOpenChange={open => { if (!open) void requestExit(closeEditor); }}>
    <SsooWorkspaceDialogContent><SsooWorkspaceDialogHeader><DialogTitle>사업연도 추가</DialogTitle><DialogDescription>2000년부터 2100년 사이의 연도를 입력하세요.</DialogDescription></SsooWorkspaceDialogHeader>
      <SsooWorkspaceDialogForm onSubmit={event => { event.preventDefault(); void addYear(); }}>
        <SsooWorkspaceDialogBody><SsooFormGrid>
          {queryNotice || permissionNotice ? <SsooFormRegion>{queryNotice}{permissionNotice}</SsooFormRegion> : null}
        <SsooField label={<>추가할 연도</>}><Input inputMode="numeric" maxLength={4} required value={yearText} disabled={pending} onChange={event => setYearText(event.target.value)} /></SsooField>
        </SsooFormGrid></SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter feedback={error ? <SsooErrorNotice error={error} /> : null}><Button type="button" variant="outline" onClick={() => void requestExit(closeEditor)}>취소</Button><Button type="submit" disabled={pending}>{saving ? '추가 중' : '연도 추가'}</Button></SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogForm>
    </SsooWorkspaceDialogContent>
  </Dialog>{exitConfirmation}{actionConfirmation}</>;



  if (sourceCompatible) {
    return (
      <SsooWorkspacePage compact title="사업년도 관리"
        description="계약대비실적·내부원가에서 사용할 사업년도를 관리합니다."
        contentDataAttributes={{ 'data-testid': 'business-year-management', 'data-source-surface': 'business-years' }}
        headerActions={{ viewerRightSlot: <Button onClick={() => { setError(null); setEditorOpen(true); }} disabled={pending} data-testid="business-year-add">+ 년도 추가</Button> }}
      >
        {!editorOpen && <>{queryNotice}{permissionNotice}</>}

        <p className="rounded-lg border border-ssoo-warning-border bg-ssoo-warning-bg px-4 py-3 text-sm text-ssoo-warning">
          활성 연도는 계획·실적의 조회 조건에서 선택할 수 있습니다. 비활성 연도와 기존 업무 자료는 유지됩니다.
        </p>

        {notice ? <p className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg p-3 text-sm text-ssoo-success">{notice}</p> : null}
        {error ? <SsooErrorNotice as="p" compact className="p-3" error={error} /> : null}

        <SsooWorkspaceResults>
          <SsooDataGrid<BmsBusinessYear, unknown> fitViewport heightMode="fill" density="compact" gridId="bms-business-years-source" preferenceScope={gridPreferenceScope} getRowId={(item) => item.id} selectionScopeKey={"bms-business-years-source"} data={sourceYears} columns={[
        { id: 'year', dataType: 'number', align: 'left', flex: 1, minSize: 180, header: "년도", size: 140, accessorFn: (item) => item.year, cell: ({ row: { original: item } }) => (<div className="font-medium">{item.displayName}</div>) },
        { id: 'sortOrder', dataType: 'number', align: 'right', header: "순서", size: 100, minSize: 90, accessorFn: (item) => item.sortOrder, cell: ({ row: { original: item } }) => (<div>{item.sortOrder}</div>) },
        { id: 'status', dataType: 'text', filterValues: ['활성', '비활성'].map(value => ({ label: value, value })), header: "상태", size: 120, minSize: 110, accessorFn: (item) => item.isActive ? '활성' : '비활성', cell: ({ row: { original: item } }) => (<div><span className={item.isActive ? 'text-ssoo-success' : 'text-muted-foreground'}>{item.isActive ? '활성' : '비활성'}</span></div>) },
        { id: 'actions', align: 'left', header: "작업", size: 240, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => (<SsooGridActions>
                      <Button size="gridAction" variant="outline" onClick={() => void toggle(item.id, item.isActive)} disabled={pending}>{item.isActive ? '비활성화' : '활성화'}</Button>
                      <Button size="gridAction" variant="destructive" onClick={() => void remove(item.id, item.displayName, item.isActive)} disabled={pending || item.isActive}>영구 삭제</Button>
                    </SsooGridActions>) }
    ]} loading={yearsQuery.isLoading} enableColumnFilters={true} mobileSummaryColumns={["year", "status", "actions"]} emptyState="등록된 사업년도가 없습니다."/>
        </SsooWorkspaceResults>
        {yearEditor}
      </SsooWorkspacePage>
    );
  }

  return (
    <SsooWorkspacePage compact title="사업연도 관리"
      description="BMS 계획·실적 화면에서 사용할 사업연도를 추가하고 활성 상태를 관리합니다."
      contentDataAttributes={{ 'data-testid': 'business-year-management' }}>
      {queryNotice}{permissionNotice}

      <SsooFormGrid>
        <SsooField label="추가할 연도">
          <Input inputMode="numeric" maxLength={4} placeholder="예: 2028" value={yearText} disabled={pending} onChange={(event) => setYearText(event.target.value)} data-testid="business-year-input" />
        </SsooField>
        <SsooFormRegion><Button onClick={() => void addYear()} disabled={pending} data-testid="business-year-add"><CalendarPlus className="mr-2 h-4 w-4" />연도 추가</Button></SsooFormRegion>
      </SsooFormGrid>

      {notice ? <p className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg p-3 text-sm text-ssoo-success">{notice}</p> : null}
      {error ? <SsooErrorNotice as="p" compact className="p-3" error={error} /> : null}

      <SsooWorkspaceResults>
        <SsooDataGrid<BmsBusinessYear, unknown> fitViewport heightMode="fill" density="compact" gridId="bms-business-years" preferenceScope={gridPreferenceScope} getRowId={(item) => item.id} selectionScopeKey={"bms-business-years"} data={years} columns={[
        { id: 'year', dataType: 'number', align: 'left', flex: 1, minSize: 180, header: "사업연도", size: 140, accessorFn: (item) => item.year, cell: ({ row: { original: item } }) => (<div className="font-medium">{item.displayName}</div>) },
        { id: 'sortOrder', dataType: 'number', align: 'right', header: "정렬", size: 100, minSize: 90, accessorFn: (item) => item.sortOrder, cell: ({ row: { original: item } }) => (<div>{item.sortOrder}</div>) },
        { id: 'status', dataType: 'text', filterValues: ['활성', '비활성'].map(value => ({ label: value, value })), header: "상태", size: 120, minSize: 110, accessorFn: (item) => item.isActive ? '활성' : '비활성', cell: ({ row: { original: item } }) => (<div><span className={item.isActive ? 'text-ssoo-success' : 'text-muted-foreground'}>{item.isActive ? '활성' : '비활성'}</span></div>) },
        { id: 'actions', align: 'left', header: "관리", size: 240, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => (<SsooGridActions>
                        <Button size="gridAction" variant="outline" onClick={() => void toggle(item.id, item.isActive)} disabled={pending}>{item.isActive ? '비활성화' : '활성화'}</Button>
                        <Button size="gridAction" variant="destructive" onClick={() => void remove(item.id, item.displayName, item.isActive)} disabled={pending || item.isActive}><Trash2 className="h-3.5 w-3.5"/>영구 삭제</Button>
                      </SsooGridActions>) }
    ]} loading={yearsQuery.isLoading} enableColumnFilters={true} mobileSummaryColumns={["year", "status", "actions"]} emptyState="등록된 사업연도가 없습니다."/>
      </SsooWorkspaceResults>
      {yearEditor}
    </SsooWorkspacePage>
  );
}

export default BusinessYearManagementPage;
