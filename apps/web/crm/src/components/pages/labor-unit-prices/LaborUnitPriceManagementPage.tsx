'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { CrmLaborUnitPrice } from '@ssoo/types/crm';
import { SsooErrorNotice, SsooErrorPanel, SsooWorkspacePage } from '@ssoo/web-shell';
import {
  Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input, NativeSelect,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea,
} from '@ssoo/web-ui';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { type CrmCommonCodeOption, useCrmCommonCodeOptions } from '@/lib/crmCommonCodeOptions';
import { laborUnitPricesApi } from '@/lib/laborUnitPrices';
import { getCrmBreadcrumb } from '@/lib/crmNavigation';
import { useCrmBusinessYearOptions } from '@/lib/useCrmBusinessYears';
import { useCrmDomainAccess } from '@/lib/useCrmDomainAccess';
import { useAuthStore } from '@/stores/auth.store';

const CURRENT_YEAR = new Date().getFullYear();
const MAX_AMOUNT = 100_000_000_000;

function formatWon(value: number) {
  return `${value.toLocaleString('ko-KR')}원`;
}

function toMessage(cause: unknown, fallback: string) {
  return cause instanceof Error ? cause.message : fallback;
}

export function LaborUnitPriceManagementPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const { access, error: accessError, retry: retryAccess } = useCrmDomainAccess(accessToken);
  const canManage = access?.features.canManageLaborUnitPrice === true;
  const [year, setYear] = useState(CURRENT_YEAR);
  const businessYears = useCrmBusinessYearOptions(year, [CURRENT_YEAR - 1, CURRENT_YEAR, CURRENT_YEAR + 1]);
  const gradeCodes = useCrmCommonCodeOptions(['labor_grade']);
  const [items, setItems] = useState<CrmLaborUnitPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ item?: CrmLaborUnitPrice } | null>(null);
  const [busy, setBusy] = useState(false);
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
    if (!accessToken) return undefined;
    void load();
    return () => { loadVersion.current += 1; };
  }, [accessToken, load]);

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

  const remove = async (item: CrmLaborUnitPrice) => {
    if (!canManage || busy) return;
    if (!window.confirm(`${item.year}년 ${gradeLabel(item.laborGradeCode)} 단가를 삭제하시겠습니까?`)) return;
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await laborUnitPricesApi.remove(item.id);
      setNotice(`${item.year}년 ${gradeLabel(item.laborGradeCode)} 단가를 삭제했습니다.`);
      await load();
    } catch (cause) {
      setError(toMessage(cause, '단가를 삭제하지 못했습니다.'));
    } finally {
      setBusy(false);
    }
  };

  const gradesLoaded = gradeOrder !== undefined;
  const addDisabled = !canManage || busy || loading || Boolean(loadError) || availableGrades.length === 0;

  return (
    // 영업기회 현황과 같은 공용 화면 틀. 단가 추가는 타이틀 줄 오른쪽, 사업연도는 조회 카드에 둔다.
    <SsooWorkspacePage
      compact
      scrollBody
      title="내부인력 단가"
      description="사업연도별로 인력등급의 표준원가와 SI판가를 관리합니다. 금액 단위는 원/M·M(월 단가)입니다."
      breadcrumbItems={getCrmBreadcrumb('내부인력 단가')}
      contentDataAttributes={{ 'data-testid': 'labor-unit-price-management' }}
      headerActions={{
        extraActions: [{
          label: '단가 추가',
          icon: <Plus className="h-4 w-4" />,
          variant: 'default',
          disabled: addDisabled,
          onClick: () => { setNotice(null); setError(null); setEditor({}); },
        }],
      }}
    >
      {accessError ? <SsooErrorPanel error={accessError} onRetry={retryAccess} /> : null}
      {access && !canManage ? <p className="text-sm text-muted-foreground">조회 전용입니다. 내부인력 단가를 관리하려면 권한이 필요합니다.</p> : null}
      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-card p-3">
        <label className="grid w-[160px] gap-1 text-sm text-muted-foreground">
          사업연도
          <NativeSelect aria-label="사업연도" value={String(year)} disabled={busy} onChange={(event) => changeYear(Number(event.target.value))}>
            {businessYears.years.map((option) => <option key={option} value={option}>{option}년</option>)}
          </NativeSelect>
        </label>
      </div>

      {gradeCodes.error ? <SsooErrorNotice as="p" compact className="p-3" error={gradeCodes.error} actions={[{ label: '인력등급 다시 조회', onClick: () => void gradeCodes.reload() }]} /> : null}
      {gradesLoaded && (activeGrades ?? []).length === 0 ? (
        <p className="rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg p-3 text-sm text-ssoo-warning">활성 인력등급이 없습니다. CRM 설정 &gt; 업무 코드 &gt; 인력등급을 먼저 등록하세요.</p>
      ) : null}
      {gradesLoaded && !loading && !loadError && (activeGrades ?? []).length > 0 && availableGrades.length === 0 ? (
        <p className="text-sm text-muted-foreground">{year}년에는 모든 활성 인력등급의 단가가 등록되어 있습니다. 변경은 각 행의 수정에서 하세요.</p>
      ) : null}
      {notice ? <p role="status" className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg p-3 text-sm text-ssoo-success">{notice}</p> : null}
      {error ? <SsooErrorNotice as="p" compact className="p-3" error={error} /> : null}
      {loadError ? <SsooErrorPanel error={loadError} onRetry={() => void load()} /> : null}

      <section className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="overflow-x-auto">
          <Table className="min-w-[760px] text-sm">
            <TableHeader className="bg-muted/60 text-left text-xs text-muted-foreground">
              <TableRow>
                <TableHead className="px-4 py-3">인력등급</TableHead>
                <TableHead className="px-4 py-3 text-right">표준원가 (원/M·M)</TableHead>
                <TableHead className="px-4 py-3 text-right">SI판가 (원/M·M)</TableHead>
                <TableHead className="px-4 py-3">메모</TableHead>
                <TableHead className="px-4 py-3 text-right">관리</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="divide-y">
              {loading ? (
                <TableRow><TableCell colSpan={5} className="px-4 py-10 text-center text-muted-foreground">내부인력 단가를 불러오는 중입니다.</TableCell></TableRow>
              ) : sortedItems.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="px-4 py-10 text-center text-muted-foreground">{year}년에 등록된 내부인력 단가가 없습니다.</TableCell></TableRow>
              ) : sortedItems.map((item) => (
                <TableRow key={item.id} data-testid={`labor-unit-price-row-${item.laborGradeCode}`}>
                  <TableCell className="px-4 py-3 font-medium">{gradeLabel(item.laborGradeCode)}</TableCell>
                  <TableCell className="px-4 py-3 text-right tabular-nums">{formatWon(item.standardCostAmount)}</TableCell>
                  <TableCell className="px-4 py-3 text-right tabular-nums">{formatWon(item.siPriceAmount)}</TableCell>
                  <TableCell className="px-4 py-3 text-muted-foreground">{item.memo ?? ''}</TableCell>
                  <TableCell className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      <Button size="sm" variant="outline" disabled={!canManage || busy} onClick={() => { setNotice(null); setError(null); setEditor({ item }); }}><Pencil className="mr-1 h-3.5 w-3.5" />수정</Button>
                      <Button size="sm" variant="destructive" disabled={!canManage || busy} onClick={() => void remove(item)}><Trash2 className="mr-1 h-3.5 w-3.5" />삭제</Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <footer className="border-t px-4 py-3 text-xs text-muted-foreground">{year}년 · {sortedItems.length}건</footer>
      </section>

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
  item?: CrmLaborUnitPrice;
  gradeOptions: CrmCommonCodeOption[];
  gradeLabel: (code: string) => string;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [grade, setGrade] = useState(item?.laborGradeCode ?? gradeOptions[0]?.value ?? '');
  const [standardCost, setStandardCost] = useState(item ? String(item.standardCostAmount) : '');
  const [siPrice, setSiPrice] = useState(item ? String(item.siPriceAmount) : '');
  const [memo, setMemo] = useState(item?.memo ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const targetYear = item?.year ?? year;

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
    try {
      if (!item && !grade) throw new Error('인력등급을 선택하세요.');
      const standardCostAmount = readAmount(standardCost, '표준원가');
      const siPriceAmount = readAmount(siPrice, 'SI판가');
      setBusy(true);
      if (item) {
        await laborUnitPricesApi.update(item.id, { standardCostAmount, siPriceAmount, memo });
        await onSaved(`${targetYear}년 ${gradeLabel(item.laborGradeCode)} 단가를 수정했습니다.`);
      } else {
        await laborUnitPricesApi.create({ year: targetYear, laborGradeCode: grade, standardCostAmount, siPriceAmount, memo });
        await onSaved(`${targetYear}년 ${gradeLabel(grade)} 단가를 등록했습니다.`);
      }
    } catch (cause) {
      setError(toMessage(cause, '단가를 저장하지 못했습니다.'));
      setBusy(false);
    }
  };

  const amountField = (label: string, value: string, setValue: (value: string) => void) => (
    <label className="block space-y-1 text-sm">
      <span>{label} (원/M·M)</span>
      <Input required inputMode="numeric" value={value} disabled={busy} placeholder="0" onChange={(event) => setValue(event.target.value.replace(/[^\d]/g, ''))} />
      <span className="block text-xs text-muted-foreground">{value ? formatWon(Number(value)) : '금액을 입력하세요.'}</span>
    </label>
  );

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{item ? '내부인력 단가 수정' : '내부인력 단가 추가'}</DialogTitle>
          <DialogDescription>{targetYear}년 · 같은 연도에 같은 인력등급은 하나만 등록할 수 있습니다.</DialogDescription>
        </DialogHeader>
        <form className="space-y-3" onSubmit={submit}>
          <label className="block space-y-1 text-sm">
            <span>인력등급</span>
            {item ? (
              <Input value={gradeLabel(item.laborGradeCode)} disabled readOnly />
            ) : (
              <NativeSelect aria-label="인력등급" value={grade} disabled={busy} onChange={(event) => setGrade(event.target.value)}>
                {gradeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </NativeSelect>
            )}
          </label>
          {amountField('표준원가', standardCost, setStandardCost)}
          {amountField('SI판가', siPrice, setSiPrice)}
          <label className="block space-y-1 text-sm">
            <span>메모</span>
            <Textarea value={memo} maxLength={1000} disabled={busy} onChange={(event) => setMemo(event.target.value)} />
          </label>
          {error ? <SsooErrorNotice error={error} /> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={onClose}>취소</Button>
            <Button type="submit" disabled={busy}>{busy ? '저장 중…' : item ? '수정' : '등록'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default LaborUnitPriceManagementPage;
