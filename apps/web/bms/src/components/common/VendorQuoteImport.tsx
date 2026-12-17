"use client";

import { useState } from 'react';
import { FileUp } from 'lucide-react';
import type { BmsVendorQuoteCostCategory, BmsVendorQuoteExtractResult } from '@ssoo/types/bms';
import { createSharedHttpError } from '@ssoo/web-auth';
import { SsooErrorNotice, SsooWorkspaceDialogBody, SsooWorkspaceDialogContent, SsooWorkspaceDialogFooter, SsooWorkspaceDialogHeader } from '@ssoo/web-shell';
import {
  Button,
  Checkbox,
  Dialog,
  DialogDescription,
  DialogTitle,
  Input,
  NativeSelect,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ssoo/web-ui';
import { useAuthStore } from '@/stores/auth.store';

/** 확인을 마치고 원가 라인으로 옮길 품목 */
export interface VendorQuoteCostLine {
  category: BmsVendorQuoteCostCategory;
  label: string;
  quantity?: number;
  unitPrice?: number;
  amount: number;
  /** 출처 견적서 (원가 라인 메모로 저장) */
  memo: string;
}

interface PreviewRow {
  key: string;
  include: boolean;
  category: BmsVendorQuoteCostCategory;
  label: string;
  quantity: string;
  unitPrice: string;
  amount: string;
}

const ACCEPT = '.pdf,.docx,.xlsx,.xls,.csv';
const CATEGORY_LABELS: Record<BmsVendorQuoteCostCategory, string> = { product: '상품원가', 'external-cost': '외부용역원가' };

function digitsOnly(value: string, allowDecimal = false) {
  const cleaned = value.replace(allowDecimal ? /[^\d.]/g : /[^\d]/g, '');
  return allowDecimal ? cleaned.replace(/(\..*)\./g, '$1') : cleaned;
}

function toOptionalNumber(value: string) {
  if (!value.trim()) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

function rowAmount(row: PreviewRow) {
  const quantity = toOptionalNumber(row.quantity);
  const unitPrice = toOptionalNumber(row.unitPrice);
  if (quantity !== undefined && unitPrice !== undefined) return Math.round(quantity * unitPrice);
  return toOptionalNumber(row.amount) ?? 0;
}

function formatWon(value: number) {
  return `${value.toLocaleString('ko-KR')}원`;
}

function errorMessage(payload: unknown, fallback: string) {
  const body = payload as { error?: { message?: string }; message?: string | string[] } | null;
  const message = body?.error?.message ?? body?.message;
  return Array.isArray(message) ? message.join(' ') : message || fallback;
}

/**
 * 매입 업체 견적서(PDF·Word·Excel·CSV)를 올려 AI가 정리한 품목을 확인한 뒤 원가 라인으로 옮긴다.
 * 서버는 저장하지 않으며, 원가 라인은 화면의 '저장'을 눌러야 저장된다.
 */
export function VendorQuoteImportButton({ endpoint, disabled = false, onApply }: {
  /** 예: /api/bms/opportunities/vendor-quote-extract */
  endpoint: string;
  disabled?: boolean;
  onApply: (lines: VendorQuoteCostLine[]) => void;
}) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<BmsVendorQuoteExtractResult | null>(null);
  const [rows, setRows] = useState<PreviewRow[]>([]);

  const reset = () => {
    setFile(null);
    setLoading(false);
    setError(null);
    setResult(null);
    setRows([]);
  };

  const extract = async () => {
    if (!file || loading) return;
    if (!accessToken) {
      setError('인증 세션을 확인할 수 없습니다.');
      return;
    }
    setLoading(true);
    setError(null);
    setResult(null);
    setRows([]);
    try {
      const body = new FormData();
      body.set('file', file);
      const response = await fetch(endpoint, { method: 'POST', headers: { Authorization: `Bearer ${accessToken}` }, body });
      const payload = await response.json().catch(() => null) as { success?: boolean; data?: BmsVendorQuoteExtractResult } | null;
      if (!response.ok || payload?.success !== true || !payload.data) {
        throw createSharedHttpError(response, payload, errorMessage(payload, '업체 견적서를 불러오지 못했습니다.'));
      }
      const data = payload.data;
      setResult(data);
      setRows(data.items.map((item, index) => ({
        key: `vq-${index}`,
        include: true,
        category: item.category,
        label: item.label,
        quantity: item.quantity === undefined ? '' : String(item.quantity),
        unitPrice: item.unitPrice === undefined ? '' : String(item.unitPrice),
        amount: String(item.amount),
      })));
    } catch (cause) {
      setError(cause);
    } finally {
      setLoading(false);
    }
  };

  const updateRow = (key: string, patch: Partial<PreviewRow>) => {
    setRows((current) => current.map((row) => row.key === key ? { ...row, ...patch } : row));
  };

  const selectedRows = rows.filter((row) => row.include && row.label.trim());
  const selectedAmount = selectedRows.reduce((sum, row) => sum + rowAmount(row), 0);
  const allSelected = rows.length > 0 && rows.every((row) => row.include);

  const apply = () => {
    if (!result || selectedRows.length === 0) return;
    const memo = `업체 견적서: ${[result.vendorName, result.fileName].filter(Boolean).join(' · ')}`.slice(0, 500);
    onApply(selectedRows.map((row) => ({
      category: row.category,
      label: row.label.trim(),
      quantity: toOptionalNumber(row.quantity),
      unitPrice: toOptionalNumber(row.unitPrice),
      amount: rowAmount(row),
      memo,
    })));
    setOpen(false);
    reset();
  };

  return (
    <>
      <Button variant="outline" size="sm" type="button" disabled={disabled} onClick={() => setOpen(true)}>
        <FileUp className="h-3.5 w-3.5" /> 업체 견적서 불러오기
      </Button>
      <Dialog open={open} onOpenChange={(next) => { if (!loading) { setOpen(next); if (!next) reset(); } }}>
        <SsooWorkspaceDialogContent size="detail">
          <SsooWorkspaceDialogHeader>
            <DialogTitle>업체 견적서 불러오기</DialogTitle>
            <DialogDescription>
              매입 업체 견적서(PDF·Word·Excel·CSV, 10MB 이하)를 올리면 AI가 품목을 정리합니다. 품목과 금액을 확인한 뒤 원가에 추가하세요. 원가는 화면의 &apos;저장&apos;을 눌러야 저장됩니다.
            </DialogDescription>
          </SsooWorkspaceDialogHeader>
          <SsooWorkspaceDialogBody>

          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="file"
              accept={ACCEPT}
              className="max-w-sm"
              disabled={loading}
              aria-label="업체 견적서 파일"
              onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError(null); }}
            />
            <Button type="button" disabled={!file || loading} onClick={() => void extract()}>
              {loading ? '견적서 읽는 중…' : '품목 읽기'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">견적서 내용은 사내 Azure AI로 보내 정리합니다. 스캔본·사진 견적서와 보안이 적용된 문서는 읽을 수 없습니다.</p>

          {error ? <SsooErrorNotice error={error} /> : null}

          {result ? (
            <div className="space-y-3">
              <dl className="grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
                <div><dt className="text-xs text-muted-foreground">공급업체</dt><dd className="font-medium">{result.vendorName ?? '확인 안 됨'}</dd></div>
                <div><dt className="text-xs text-muted-foreground">견적일자</dt><dd className="font-medium">{result.quoteDate ?? '-'}</dd></div>
                <div><dt className="text-xs text-muted-foreground">견적서 합계(VAT 별도)</dt><dd className="font-medium">{result.totalAmount === undefined ? '-' : formatWon(result.totalAmount)}</dd></div>
                <div><dt className="text-xs text-muted-foreground">선택 품목 합계</dt><dd className="font-semibold">{formatWon(selectedAmount)}</dd></div>
              </dl>
              {result.warnings.map((warning) => <SsooErrorNotice key={warning} as="p" compact error={warning} />)}
              <div className="overflow-x-auto rounded-md border border-border">
                <Table density="compact" className="w-full min-w-[820px]">
                  <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
                    <TableRow>
                      <TableHead align="center" className="w-[44px] min-w-[44px]">
                        <Checkbox aria-label="전체 선택" checked={allSelected} onCheckedChange={(checked) => setRows((current) => current.map((row) => ({ ...row, include: checked === true })))} />
                      </TableHead>
                      <TableHead className="w-[160px] min-w-[160px]">원가 구분</TableHead>
                      <TableHead>품목</TableHead>
                      <TableHead align="right" className="w-[90px] min-w-[90px]">수량</TableHead>
                      <TableHead align="right" className="w-[130px] min-w-[130px]">단가</TableHead>
                      <TableHead align="right" className="w-[140px] min-w-[140px]">금액</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-border">
                    {rows.map((row) => {
                      const computed = toOptionalNumber(row.quantity) !== undefined && toOptionalNumber(row.unitPrice) !== undefined;
                      return (
                        <TableRow key={row.key} className={row.include ? undefined : 'opacity-50'}>
                          <TableCell layout="control" className="text-center">
                            <Checkbox aria-label={`${row.label} 포함`} checked={row.include} onCheckedChange={(checked) => updateRow(row.key, { include: checked === true })} />
                          </TableCell>
                          <TableCell layout="control">
                            <NativeSelect variant="gridCell" aria-label="원가 구분" value={row.category} onChange={(event) => updateRow(row.key, { category: event.target.value as BmsVendorQuoteCostCategory })}>
                              {Object.entries(CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </NativeSelect>
                          </TableCell>
                          <TableCell layout="control"><Input variant="gridCell" aria-label="품목명" value={row.label} onChange={(event) => updateRow(row.key, { label: event.target.value })} /></TableCell>
                          <TableCell layout="control"><Input variant="gridCell" aria-label="수량" value={row.quantity} className="text-right" placeholder="-" onChange={(event) => updateRow(row.key, { quantity: digitsOnly(event.target.value, true) })} /></TableCell>
                          <TableCell layout="control"><Input variant="gridCell" aria-label="단가" value={row.unitPrice} className="text-right" placeholder="-" onChange={(event) => updateRow(row.key, { unitPrice: digitsOnly(event.target.value) })} /></TableCell>
                          <TableCell layout="control">
                            {computed
                              ? <div className="px-2 text-right font-medium" title="수량 × 단가">{formatWon(rowAmount(row))}</div>
                              : <Input variant="gridCell" aria-label="금액" value={row.amount} className="text-right" onChange={(event) => updateRow(row.key, { amount: digitsOnly(event.target.value) })} />}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          ) : null}

          </SsooWorkspaceDialogBody>
          <SsooWorkspaceDialogFooter>
            <Button variant="outline" type="button" disabled={loading} onClick={() => { setOpen(false); reset(); }}>닫기</Button>
            <Button type="button" disabled={!result || selectedRows.length === 0 || loading} onClick={apply}>
              원가에 추가{selectedRows.length > 0 ? ` (${selectedRows.length}건)` : ''}
            </Button>
          </SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
    </>
  );
}
