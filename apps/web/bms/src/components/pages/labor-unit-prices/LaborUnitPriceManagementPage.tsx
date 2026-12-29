'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { BmsLaborUnitPrice } from '@ssoo/types/bms';
import {
  SsooDataGrid, SsooErrorNotice, SsooErrorPanel, SsooField, SsooFormGrid, SsooGridActions,
  SsooWorkspaceDialogBody, SsooWorkspaceDialogContent, SsooWorkspaceDialogFooter, SsooWorkspaceDialogForm, SsooWorkspaceDialogHeader,
  SsooWorkspaceFilterField, SsooWorkspaceFilters, SsooWorkspacePage, SsooWorkspaceResults,
  useSsooEditorDraft, useSsooEditorExit, useSsooWorkspaceConfirm,
} from '@ssoo/web-shell';
import { Button, Dialog, DialogDescription, DialogTitle, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { type BmsCommonCodeOption, useBmsCommonCodeOptions } from '@/lib/bmsCommonCodeOptions';
import { laborUnitPricesApi } from '@/lib/laborUnitPrices';
import { useBmsBusinessYearOptions } from '@/hooks/queries/useBusinessYears';
import { useBmsDomainAccess } from '@/lib/useBmsDomainAccess';
import { useAuthStore } from '@/stores/auth.store';

const CURRENT_YEAR = new Date().getFullYear();
const MAX_AMOUNT = 100_000_000_000;

function formatWon(value: number) {
  return `${value.toLocaleString('ko-KR')}원`;
}

function toMessage(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

/** 사업연도·인력등급별 표준원가/SI판가(원/M·M) 관리. 영업기회·계약 라인의 등급 선택이 이 단가를 채운다. */
export function LaborUnitPriceManagementPage({ active = true }: { active?: boolean }) {
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { access, error: accessError, retry: retryAccess, isLoading: accessLoading } = useBmsDomainAccess(accessToken, undefined, active);
  const canManage = access?.features.canManageLaborUnitPrice === true;
  const [year, setYear] = useState(CURRENT_YEAR);
  const businessYears = useBmsBusinessYearOptions(year, [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1]);
  const gradeCodes = useBmsCommonCodeOptions(['labor_grade']);
  const [items, setItems] = useState<BmsLaborUnitPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ item?: BmsLaborUnitPrice } | null>(null);
  const [busy, setBusy] = useState(false);
  const { confirm, dialog: actionConfirmation } = useSsooWorkspaceConfirm();
  const loadVersion = useRef(0);

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    setLoading(true);
    try {
      const next = await laborUnitPricesApi.list(year);
      if (version !== loadVersion.current) return;
      setItems(next);
      setLoadError(null);
    } catch (cause) {
      if (version === loadVersion.current) setLoadError(toMessage(cause, '내부인력 단가를 불러오지 못했습니다.'));
    } finally {
      if (version === loadVersion.current) setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    if (!accessToken || !active) return undefined;
    void load();
    return () => { loadVersion.current += 1; };
  }, [accessToken, active, load]);

  const gradeOrder = gradeCodes.allOptions.labor_grade;
  const activeGrades = gradeCodes.options.labor_grade;
  const gradeLabel = useCallback(
    (code: string) => gradeOrder?.find((option) => option.value === code)?.label ?? code,
    [gradeOrder],
  );
  const sortedItems = useMemo(() => {
    const rank = new Map((gradeOrder ?? []).map((option, index) => [option.value, index]));
    return [...items].sort((left, right) => (
      (rank.get(left.laborGradeCode) ?? Number.MAX_SAFE_INTEGER) - (rank.get(right.laborGradeCode) ?? Number.MAX_SAFE_INTEGER)
      || left.laborGradeCode.localeCompare(right.laborGradeCode)
    ));
  }, [gradeOrder, items]);
  const availableGrades = useMemo(
    () => (activeGrades ?? []).filter((option) => !items.some((item) => item.laborGradeCode === option.value)),
    [activeGrades, items],
  );

  const changeYear = (nextYear: number) => {
    setNotice(null);
    setError(null);
    setYear(nextYear);
  };

  const remove = async (item: BmsLaborUnitPrice) => {
    if (!canManage || busy) return;
    setNotice(null);
    setError(null);
    const name = `${item.year}년 ${gradeLabel(item.laborGradeCode)}`;
    if (!await confirm({ title: `${name} 단가 삭제`, description: '삭제한 단가는 영업기회·계약 라인의 등급 선택에 더 이상 적용되지 않습니다. 삭제 직전 값은 이력에 남습니다.', confirmLabel: '삭제', cancelLabel: '돌아가기', destructive: true })) return;
    setBusy(true);
    try {
      await laborUnitPricesApi.remove(item.id);
      setNotice(`${name} 단가를 삭제했습니다.`);
      await load();
    } catch (cause) {
      setError(toMessage(cause, '단가를 삭제하지 못했습니다.'));
    } finally {
      setBusy(false);
    }
  };

  const gradesLoaded = gradeOrder !== undefined;
  const addDisabled = !canManage || busy || loading || Boolean(loadError) || availableGrades.length === 0;
  const permissionNotice = accessLoading
    ? <p role="status" className="text-sm text-muted-foreground">접근 권한을 확인하고 있습니다.</p>
    : access && !canManage ? <p className="text-sm text-muted-foreground">조회 전용입니다. 내부인력 단가를 관리하려면 권한이 필요합니다.</p> : null;

  return (
    <SsooWorkspacePage compact title="내부인력 단가"
      description="사업연도별로 인력등급의 표준원가와 SI판가를 관리합니다. 금액 단위는 원/M·M(월 단가)입니다."
      contentDataAttributes={{ 'data-testid': 'labor-unit-price-management' }}
      headerActions={{ viewerRightSlot: <Button onClick={() => { setNotice(null); setError(null); setEditor({}); }} disabled={addDisabled} data-testid="labor-unit-price-add"><Plus className="mr-1 h-4 w-4" />단가 추가</Button> }}
    >
      {accessError ? <SsooErrorPanel error={accessError} onRetry={retryAccess} /> : null}
      {permissionNotice}

      <SsooWorkspaceFilters>
        <SsooWorkspaceFilterField label="사업연도">
          <NativeSelect aria-label="사업연도" value={String(year)} disabled={busy} onChange={(event) => changeYear(Number(event.target.value))}>
            {businessYears.years.map((option) => <option key={option} value={option}>{option}년</option>)}
          </NativeSelect>
        </SsooWorkspaceFilterField>
      </SsooWorkspaceFilters>

      {gradeCodes.error ? <SsooErrorNotice as="p" compact className="p-3" error={gradeCodes.error} actions={[{ label: '인력등급 다시 조회', onClick: () => void gradeCodes.reload() }]} /> : null}
      {gradesLoaded && (activeGrades ?? []).length === 0 ? (
        <p className="rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg p-3 text-sm text-ssoo-warning">활성 인력등급이 없습니다. BMS 시스템 설정 &gt; 업무 코드 &gt; 인력등급을 먼저 등록하세요.</p>
      ) : null}
      {gradesLoaded && !loading && !loadError && (activeGrades ?? []).length > 0 && availableGrades.length === 0 ? (
        <p className="text-sm text-muted-foreground">{year}년에는 모든 활성 인력등급의 단가가 등록되어 있습니다. 변경은 각 행의 수정에서 하세요.</p>
      ) : null}
      {notice ? <p role="status" className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg p-3 text-sm text-ssoo-success">{notice}</p> : null}
      {error ? <SsooErrorNotice as="p" compact className="p-3" error={error} /> : null}
      {loadError ? <SsooErrorPanel error={loadError} onRetry={() => void load()} /> : null}

      <SsooWorkspaceResults>
        <SsooDataGrid<BmsLaborUnitPrice, unknown> fitViewport heightMode="fill" density="compact" gridId="bms-labor-unit-prices" dataScopeLabel={`${year}년 ${sortedItems.length}건`} preferenceScope={gridPreferenceScope} getRowId={(item) => item.id} selectionScopeKey={`bms-labor-unit-prices-${year}`} data={sortedItems} columns={[
          { id: 'grade', dataType: 'text', header: '인력등급', size: 160, minSize: 140, accessorFn: (item) => gradeLabel(item.laborGradeCode), cell: ({ row: { original: item } }) => (<div className="font-medium" data-testid={`labor-unit-price-row-${item.laborGradeCode}`}>{gradeLabel(item.laborGradeCode)}</div>) },
          { id: 'standardCost', dataType: 'number', align: 'right', header: '표준원가 (원/M·M)', size: 180, minSize: 160, accessorFn: (item) => item.standardCostAmount, cell: ({ row: { original: item } }) => (<div className="tabular-nums">{formatWon(item.standardCostAmount)}</div>) },
          { id: 'siPrice', dataType: 'number', align: 'right', header: 'SI판가 (원/M·M)', size: 180, minSize: 160, accessorFn: (item) => item.siPriceAmount, cell: ({ row: { original: item } }) => (<div className="tabular-nums">{formatWon(item.siPriceAmount)}</div>) },
          { id: 'memo', dataType: 'text', header: '메모', size: 240, minSize: 180, flex: 1, accessorFn: (item) => item.memo ?? '', cell: ({ row: { original: item } }) => (<div className="text-muted-foreground">{item.memo ?? ''}</div>) },
          { id: 'actions', align: 'left', header: '관리', size: 200, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => (<SsooGridActions>
            <Button size="gridAction" variant="outline" disabled={!canManage || busy} onClick={() => { setNotice(null); setError(null); setEditor({ item }); }}><Pencil className="h-3.5 w-3.5" />수정</Button>
            <Button size="gridAction" variant="destructive" disabled={!canManage || busy} onClick={() => void remove(item)}><Trash2 className="h-3.5 w-3.5" />삭제</Button>
          </SsooGridActions>) },
        ]} loading={loading} enableColumnFilters={true} mobileSummaryColumns={['grade', 'standardCost', 'siPrice', 'actions']} emptyState={`${year}년에 등록된 내부인력 단가가 없습니다.`} />
      </SsooWorkspaceResults>

      {editor ? (
        <PriceEditor
          key={editor.item?.id ?? 'new'}
          year={year}
          item={editor.item}
          gradeOptions={availableGrades}
          gradeLabel={gradeLabel}
          onClose={() => setEditor(null)}
          onSaved={async (message) => { setEditor(null); setNotice(message); await load(); }}
        />
      ) : null}
      {actionConfirmation}
    </SsooWorkspacePage>
  );
}

function PriceEditor({
  year,
  item,
  gradeOptions,
  gradeLabel,
  onClose,
  onSaved,
}: {
  year: number;
  item?: BmsLaborUnitPrice;
  gradeOptions: BmsCommonCodeOption[];
  gradeLabel: (code: string) => string;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const draft = useSsooEditorDraft({
    grade: item?.laborGradeCode ?? gradeOptions[0]?.value ?? '',
    standardCost: item ? String(item.standardCostAmount) : '',
    siPrice: item ? String(item.siPriceAmount) : '',
    memo: item?.memo ?? '',
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const targetYear = item?.year ?? year;
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: `labor-unit-price:${item?.id ?? 'new'}`, dirty: draft.dirty, busy,
    confirmation: { title: '단가 입력을 취소할까요?', description: '저장하지 않은 단가 입력이 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true },
  });

  const readAmount = (value: string, label: string) => {
    const amount = Number(value);
    if (!/^\d+$/.test(value) || !Number.isSafeInteger(amount) || amount > MAX_AMOUNT) {
      throw new Error(`${label}는 0 이상 1,000억 원 이하의 정수로 입력하세요.`);
    }
    return amount;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setError(null);
    const { grade, standardCost, siPrice, memo } = draft.value;
    try {
      if (!item && !grade) throw new Error('인력등급을 선택하세요.');
      const standardCostAmount = readAmount(standardCost, '표준원가');
      const siPriceAmount = readAmount(siPrice, 'SI판가');
      setBusy(true);
      if (item) {
        await laborUnitPricesApi.update(item.id, { standardCostAmount, siPriceAmount, memo });
        draft.accept(draft.value);
        await onSaved(`${targetYear}년 ${gradeLabel(item.laborGradeCode)} 단가를 수정했습니다.`);
      } else {
        await laborUnitPricesApi.create({ year: targetYear, laborGradeCode: grade, standardCostAmount, siPriceAmount, memo });
        draft.accept(draft.value);
        await onSaved(`${targetYear}년 ${gradeLabel(grade)} 단가를 등록했습니다.`);
      }
    } catch (cause) {
      setError(toMessage(cause, '단가를 저장하지 못했습니다.'));
      setBusy(false);
    }
  };

  const amountField = (label: string, key: 'standardCost' | 'siPrice') => {
    const value = draft.value[key];
    return (
      <SsooField label={`${label} (원/M·M)`} hint={value ? formatWon(Number(value)) : '금액을 입력하세요.'}>
        <Input required inputMode="numeric" value={value} disabled={busy} placeholder="0" onChange={(event) => draft.setField(key, event.target.value.replace(/[^\d]/g, ''))} />
      </SsooField>
    );
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => { if (!open && !busy) void requestExit(onClose); }}>
        <SsooWorkspaceDialogContent>
          <SsooWorkspaceDialogHeader>
            <DialogTitle>{item ? '내부인력 단가 수정' : '내부인력 단가 추가'}</DialogTitle>
            <DialogDescription>{targetYear}년 · 같은 연도에 같은 인력등급은 하나만 등록할 수 있습니다.</DialogDescription>
          </SsooWorkspaceDialogHeader>
          <SsooWorkspaceDialogForm onSubmit={submit}>
            <SsooWorkspaceDialogBody>
              <SsooFormGrid>
                <SsooField label="인력등급">
                  {item ? (
                    <Input value={gradeLabel(item.laborGradeCode)} disabled readOnly />
                  ) : (
                    <NativeSelect aria-label="인력등급" value={draft.value.grade} disabled={busy} onChange={(event) => draft.setField('grade', event.target.value)}>
                      {gradeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    </NativeSelect>
                  )}
                </SsooField>
                {amountField('표준원가', 'standardCost')}
                {amountField('SI판가', 'siPrice')}
                <SsooField label="메모" span="full">
                  <Textarea value={draft.value.memo} maxLength={1000} disabled={busy} onChange={(event) => draft.setField('memo', event.target.value)} />
                </SsooField>
              </SsooFormGrid>
            </SsooWorkspaceDialogBody>
            <SsooWorkspaceDialogFooter feedback={error ? <SsooErrorNotice error={error} /> : null}>
              <Button type="button" variant="outline" disabled={busy} onClick={() => void requestExit(onClose)}>취소</Button>
              <Button type="submit" disabled={busy}>{busy ? '저장 중…' : item ? '수정' : '등록'}</Button>
            </SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogForm>
        </SsooWorkspaceDialogContent>
      </Dialog>
      {exitConfirmation}
    </>
  );
}

export default LaborUnitPriceManagementPage;
