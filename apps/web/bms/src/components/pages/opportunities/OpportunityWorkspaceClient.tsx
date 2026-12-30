'use client';
import { DialogTrigger } from '@ssoo/web-ui';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';
import { SsooField } from '@ssoo/web-shell';

import { formatOwnerLookupLabel, getOwnerLookupDisplayName } from '@/lib/bmsOwnerLookup';

import { SsooWorkspacePicker, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogHeader, useSsooEditorDraft, useSsooEditorExit, useSsooUnsavedChanges, useSsooWorkspaceConfirm, ssooToast, SsooProgramLink, SsooWorkspaceDisclosure, useSsooMobileViewport, SsooWorkspaceSummary, SsooWorkspaceDialogContent, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspaceSection, SsooWorkspacePage, SsooWorkspaceResults, SsooGridLink, SsooErrorNotice, showSsooErrorAlert, SsooSearchInput, SsooEntitySearch } from '@ssoo/web-shell';

import { BusinessOrganizationField } from '@/components/common/BusinessOrganizationField';
import { VendorQuoteImportButton } from '@/components/common/VendorQuoteImport';
import type { VendorQuoteCostLine } from '@/lib/vendorQuoteLines';
import { ExecutionTeamField } from '@/components/common/ExecutionTeamField';
import { RecordAccessPanel } from '@/components/common/RecordAccessPanel';

import { getSourceOpportunityRevenue, getSourceOpportunityCost, formatSourceListAmount } from '@/lib/sourceOpportunityTotals';

import { BMS_HOME_ENTRY, BMS_OPPORTUNITY_WORKSPACE_PATH, BMS_OPPORTUNITY_WORKSPACE_TITLE } from '@/lib/bmsNavigation';

import { createSharedHttpError } from '@ssoo/web-auth';

import { Fragment, type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertCircle,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ChevronUp,
  Download,
  FileCheck2,
  LockKeyhole,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UnlockKeyhole,
  X,
} from 'lucide-react';
import Link from 'next/link';
import type {
  BmsOpportunity,
  BmsOpportunityAccessSnapshot,
  BmsOpportunityContractConversionResponse,
  BmsOpportunityDeleteResult,
  BmsDashboardResponse,
  BmsOpportunityDiscountType,
  BmsOpportunityGlobalAccessSnapshot,
  BmsOpportunityHistoryListResponse,
  BmsOpportunityLineCategory,
  BmsOpportunityLine,
  BmsOpportunityListResponse,
  BmsOpportunityOwnerLookupItem,
  BmsOpportunityPriority,
  BmsOpportunityQuotePreview,
  BmsOpportunityServiceType,
  BmsOpportunitySort,
  BmsSourceOpportunityStatus,
  BmsOpportunityStatus,
  BmsQuotePreviewLine,
  BmsQuoteDmsDocumentDraft,
  BmsQuoteDmsDocumentLifecycleExecutionResult,
  BmsQuoteDmsDocumentPreview,
  BmsQuotePreviewOwnerContactStatus,
  BmsQuotePreviewSellerInfoStatus,
  BmsQuoteWorkflowStatus,
  BmsQuoteWorkflowUpdateRequest,
  BmsOpportunityUpsertLine,
  BmsOpportunityUpsertRequest,
  BmsOpportunityVersionListResponse,
  BmsOpportunityVersionSummary,
} from '@ssoo/types/bms';
import { useAuthStore } from '@/stores/auth.store';
import { type BmsCommonCodeOption, useBmsCodeLabel, useBmsCommonCodeOptions, withCurrentCodeOption } from '@/hooks/queries/useCommonCodes';
import { useBmsLaborUnitPriceLookup } from '@/hooks/queries/useLaborUnitPrices';
import { LaborGradeSelect } from '@/components/common/LaborGradeSelect';
import {
  Button,
  Checkbox,
  Dialog,
  DialogTitle,
  Input,
  NativeSelect,
  SegmentedControl,
  SegmentedControlItem,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  Badge,
} from '@ssoo/web-ui';

import { OpportunityContractDocumentCard } from './OpportunityContractDocumentCard';

export interface OpportunityWorkspaceQuery {
  search: string;
  status: BmsOpportunityStatus | 'all';
  sourceStatus: BmsSourceOpportunityStatus | 'all';
  sort: BmsOpportunitySort;
  selected: string;
  sourceSurface: 'home' | 'workspace' | 'dashboard' | 'list' | 'form' | 'contract-document';
  create: boolean;
}

// 각 MDI 탭은 자체 클라이언트를 마운트한다. 변경을 수락하면 다른 영업기회 탭이 목록·현황을 다시 읽도록 알린다.
const BMS_OPPORTUNITIES_CHANGED = 'bms-opportunities-changed';

const statusLabels: Record<BmsOpportunityStatus, string> = {
  draft: '초안',
  qualified: '검증',
  proposal: '제안',
  won: '수주',
  lost: '실주',
  hold: '보류',
};

// Keep editable SSOO states distinct while retaining the source sales vocabulary.
const sourceFormStatusLabels: Record<BmsOpportunityStatus, string> = {
  draft: '검토중',
  qualified: '검토중 · 검증',
  proposal: '진행중',
  won: '계약완료',
  lost: '실패',
  hold: '보류',
};

const statusTone: Record<BmsOpportunityStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  qualified: 'bg-ssoo-info-bg text-ssoo-info',
  proposal: 'bg-ssoo-accent-bg text-ssoo-accent',
  won: 'bg-ssoo-success-bg text-ssoo-success',
  lost: 'bg-ssoo-danger-bg text-ssoo-danger',
  hold: 'bg-ssoo-warning-bg text-ssoo-warning',
};

const priorityLabels: Record<BmsOpportunity['priority'], string> = {
  high: '높음',
  medium: '보통',
  low: '낮음',
};

const regionLabels: Record<BmsOpportunity['region'], string> = {
  domestic: '국내',
  overseas: '해외',
  unspecified: '미선택',
};

const paymentTermLabels: Record<string, string> = {
  monthly: '월별',
  quarterly: '분기별',
  계약즉시: '계약 즉시',
  NET30: '계약 후 30일 이내',
  NET60: '계약 후 60일 이내',
  분할납부: '분할 납부 (협의)',
  납품후: '납품 완료 후 30일',
};

const discountTypeLabels: Record<BmsOpportunityDiscountType, string> = {
  amount: '금액',
  rate: '비율',
};

const lineCategoryLabels: Record<BmsOpportunityLineCategory, string> = {
  product: '상품',
  service: '용역',
  'internal-cost': '내부원가',
  'external-cost': '외부원가',
};

const serviceTypeLabels: Record<BmsOpportunityServiceType, string> = {
  internal: '내부',
  external: '외부',
};

const sortLabels: Record<BmsOpportunitySort, string> = {
  'customer-asc': '고객명순',
  'updated-desc': '최근 수정순',
  'revenue-desc': '매출 높은순',
  'profit-desc': '이익순',
  'margin-desc': '손익률 높은순',
};

const sourceStatusLabels: BmsSourceOpportunityStatus[] = ['진행중', '검토중', '계약완료', '실패'];

const historyEventLabels: Record<string, string> = {
  create: '생성',
  update: '변경',
  delete: '삭제',
};

const quoteWorkflowLabels: Record<BmsQuoteWorkflowStatus, string> = {
  draft: '초안',
  review: '검토중',
  approved: '승인',
  sent: '발송',
  accepted: '수락',
  rejected: '거절',
  void: '무효',
};

const quoteWorkflowOptions = Object.entries(quoteWorkflowLabels) as Array<[BmsQuoteWorkflowStatus, string]>;

const sellerInfoStatusLabels: Record<BmsQuotePreviewSellerInfoStatus, string> = {
  'not-configured': '회사 정보 미설정',
  'dms-ci-planned': 'CI DMS 연결 예정',
  configured: '설정됨',
};

const ownerContactStatusLabels: Record<BmsQuotePreviewOwnerContactStatus, string> = {
  'opportunity-owner-profile': '영업기회 담당자 프로필',
  'opportunity-owner-profile-missing': '영업기회 담당자 미확인',
  'session-user-profile': '현재 세션 공용 프로필',
  'session-user-profile-missing': '공용 프로필 미확인',
};

const formatCurrency = (value: number) => `${Math.round(value / 100000000).toLocaleString('ko-KR')}억`;
const formatSourceEok = (value: number) => `${(value / 100000000).toFixed(1)}억`;
const formatWon = (value: number) => `${Math.round(value).toLocaleString('ko-KR')}원`;
const formatSellerInfoStatus = (value: BmsQuotePreviewSellerInfoStatus) => sellerInfoStatusLabels[value] ?? value;
const formatOwnerContactStatus = (value: BmsQuotePreviewOwnerContactStatus) => ownerContactStatusLabels[value] ?? value;
const formatDate = (value: string) => {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('ko-KR');
};
const formatDateTime = (value: string) => {
  if (!value) {
    return '-';
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const escapeQuotePrintHtml = (value: string | number | null | undefined) => String(value ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

// design/source-fidelity-override:start ref=BMS-REF-01 evidence=BT-27
const SOURCE_QUOTE_DOCUMENT_CSS = `
.source-quote-document{padding:32px 40px;background:#fff;color:#111;font-family:'Malgun Gothic','맑은 고딕','Apple SD Gothic Neo',sans-serif;font-size:13px;min-width:700px}
.source-quote-title{text-align:center;font-size:30px;font-weight:700;letter-spacing:2px;margin:4px 0 28px}
.source-quote-head{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:28px;margin-bottom:18px}
.source-quote-customer{display:inline-block;font-size:17px;font-weight:700;padding:0 18px 3px 0;border-bottom:1.5px solid #111;margin-bottom:12px}
.source-quote-greeting{margin-bottom:10px}
.source-quote-terms{border-collapse:collapse;table-layout:fixed;width:100%}
.source-quote-terms td{padding:3px 0;vertical-align:top;word-break:keep-all;overflow-wrap:anywhere}
.source-quote-terms td:first-child{width:18px}
.source-quote-terms td:nth-child(2){width:74px;white-space:nowrap}
.source-quote-terms td:nth-child(3){width:14px}
.source-quote-seller{font-size:12.5px;line-height:1.75}
.source-quote-seller img.ci{display:block;max-height:40px;max-width:180px;object-fit:contain;margin-bottom:8px}
.source-quote-seller .company{font-size:15px;font-weight:700;margin-top:2px}
.source-quote-seller .ceo{position:relative;display:inline-block;padding-right:58px;font-weight:600}
.source-quote-seller .ceo img{position:absolute;right:0;top:50%;width:56px;height:56px;object-fit:contain;transform:translateY(-50%);mix-blend-mode:multiply}
.source-quote-unit{text-align:right;font-size:12px;margin-bottom:4px}
.source-quote-table{width:100%;border-collapse:collapse;font-size:12px;border:1px solid #111}
.source-quote-table th,.source-quote-table td{border:1px solid #999;padding:5px 6px;vertical-align:middle}
.source-quote-table thead th{background:#e7e6e1;font-weight:700;text-align:center;white-space:nowrap;border-bottom:1.5px solid #111}
.source-quote-table td.c{text-align:center}
.source-quote-table td.r{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.source-quote-table td.section{text-align:center;font-weight:600}
.source-quote-table tr.sum td{font-weight:700;border-top:1.5px solid #111}
.source-quote-table tr.dc td{color:#c00000;font-weight:600}
.source-quote-table tr.total td{background:#e7e6e1;font-weight:700;font-size:13px;border-top:1.5px solid #111}
.source-quote-etc{margin-top:18px;border:1px solid #999;padding:10px 12px;min-height:72px;line-height:1.8;white-space:pre-line}
.source-quote-etc strong{display:block;margin-bottom:2px}
@media(max-width:760px){.source-quote-document{padding:20px 16px;min-width:0}.source-quote-head{grid-template-columns:1fr;gap:16px}.source-quote-table{display:block;max-width:100%;overflow-x:auto}}
`;

const formatSourceQuoteAmount = (value: number) => Math.round(value).toLocaleString('ko-KR');
const formatSourceQuoteQuantity = (value: number | undefined) => (value ?? 0).toLocaleString('ko-KR', { maximumFractionDigits: 2 });
const formatSourceQuoteDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
};
const resolveSourceQuoteImage = (storageRef: string | undefined, fallbackRoute: string | null) => {
  const reference = storageRef?.trim();
  if (!reference) return null;
  return /^(?:data:image\/|https?:\/\/|\/)/i.test(reference) ? reference : fallbackRoute;
};

/** 같은 값이 연속되는 행을 rowspan 으로 묶기 위해 각 행의 병합 길이를 계산한다(이어지는 행은 0). */
function sourceQuoteRowSpans(values: string[]): number[] {
  const spans = values.map(() => 0);
  for (let start = 0; start < values.length;) {
    let end = start + 1;
    while (end < values.length && values[end] === values[start]) end += 1;
    spans[start] = end - start;
    start = end;
  }
  return spans;
}

function renderSourceQuoteLineRows(sectionLabel: string, lines: BmsQuotePreviewLine[], kind: 'product' | 'service'): string {
  const remarks = lines.map((line) => (kind === 'service' ? line.department?.trim() ?? '' : ''));
  const remarkSpans = sourceQuoteRowSpans(remarks);
  return lines.map((line, index) => {
    const memberName = line.memberName?.trim();
    // 상품은 품목명이 길어 구분·상세업무를 합쳐 쓰고, 인력은 항목명이 성명과 같으면 상세업무를 비운다.
    const descriptionCells = kind === 'service'
      ? `<td class="c">${escapeQuotePrintHtml(memberName || line.label)}</td><td>${escapeQuotePrintHtml(memberName && line.label.trim() !== memberName ? line.label : '')}</td>`
      : `<td colspan="2">${escapeQuotePrintHtml(line.label)}</td>`;
    const sectionCell = index === 0 ? `<td class="section" rowspan="${lines.length}">${escapeQuotePrintHtml(sectionLabel)}</td>` : '';
    const remarkCell = remarkSpans[index] > 0
      ? `<td class="c" rowspan="${remarkSpans[index]}">${escapeQuotePrintHtml(remarks[index])}</td>`
      : '';
    return `<tr>${sectionCell}${descriptionCells}<td class="c">${escapeQuotePrintHtml(line.grade ?? '')}</td><td class="r">${escapeQuotePrintHtml(formatSourceQuoteQuantity(line.quantity))}</td><td class="r">${escapeQuotePrintHtml(formatSourceQuoteAmount(line.unitPrice ?? 0))}</td><td class="r">${escapeQuotePrintHtml(formatSourceQuoteAmount(line.amount))}</td>${remarkCell}</tr>`;
  }).join('');
}

function buildSourceQuoteBodyHtml(preview: BmsOpportunityQuotePreview): string {
  const seller = preview.party.sellerProfile;
  const owner = preview.party.ownerContact;
  const ownerDisplay = owner?.departmentName
    ? `${preview.party.ownerName} (${owner.departmentName})`
    : preview.party.ownerName;
  const ciReference = resolveSourceQuoteImage(
    seller?.ciStorageRef,
    seller?.ciStatus === 'configured' ? '/api/bms/quote-seller-profile/ci' : null,
  );
  const sealReference = resolveSourceQuoteImage(seller?.sealStorageRef, '/api/bms/quote-seller-profile/seal');
  const vatNotice = preview.summary.vatNotice.replace(/\s+/g, '');
  const tel = owner?.phone || seller?.tel;
  const email = owner?.email || seller?.email;
  const terms: Array<[string, string]> = [
    ['제 목', preview.dmsDocument.opportunityName],
    ['견적금액', `${formatSourceQuoteAmount(preview.summary.quoteTotal)} (단위:원, ${vatNotice})`],
    ['지급조건', preview.workflow.paymentTermLabel || '별도 협의'],
    ['견적일자', formatSourceQuoteDate(preview.workflow.issuedAt)],
    ['유효기간', `견적일로부터 ${preview.workflow.validityDays}일 이내`],
    ['고객사명', preview.party.customerName],
    ['계약기간', '별도 협의'],
  ];
  const lineRows = [
    preview.serviceLines.length > 0 ? renderSourceQuoteLineRows('인건비', preview.serviceLines, 'service') : '',
    preview.productLines.length > 0 ? renderSourceQuoteLineRows('상품', preview.productLines, 'product') : '',
  ].join('') || '<tr><td colspan="8" class="c" style="color:#888;padding:12px">견적 항목 없음</td></tr>';
  const specialDiscountLabel = preview.summary.specialDiscountType === 'rate'
    ? `Special DC (${preview.summary.specialDiscountValue}%)`
    : 'Special DC';
  const etc = preview.workflow.quoteMemo?.trim();

  return `
  <div class="source-quote-document" data-source-quote-document="true">
    <div class="source-quote-title">見　積　書</div>
    <div class="source-quote-head">
      <section>
        <div class="source-quote-customer">${escapeQuotePrintHtml(preview.party.customerName)} 貴中</div>
        <div class="source-quote-greeting">귀사와 거래에 감사드리며, 아래와 같이 견적합니다.</div>
        <table class="source-quote-terms"><tbody>${terms.map(([label, value], index) => `<tr><td>${index + 1}.</td><td>${escapeQuotePrintHtml(label)}</td><td>:</td><td>${escapeQuotePrintHtml(value)}</td></tr>`).join('')}</tbody></table>
      </section>
      <section class="source-quote-seller">
        ${ciReference ? `<img class="ci" src="${escapeQuotePrintHtml(ciReference)}" alt="CI">` : ''}
        ${seller?.address ? `<div>${escapeQuotePrintHtml(seller.address)}</div>` : ''}
        <div class="company">${escapeQuotePrintHtml(preview.party.sellerName || '(회사명 미입력)')}</div>
        ${seller?.ceoName ? `<div class="ceo">대 표 이 사 &nbsp;${escapeQuotePrintHtml(seller.ceoName)}${sealReference ? `<img src="${escapeQuotePrintHtml(sealReference)}" alt="직인">` : ''}</div>` : ''}
        <div>담당 : ${escapeQuotePrintHtml(ownerDisplay || '-')}</div>
        ${tel ? `<div>Tel : ${escapeQuotePrintHtml(tel)}</div>` : ''}
        ${email ? `<div>e-mail : ${escapeQuotePrintHtml(email)}</div>` : ''}
      </section>
    </div>
    <div class="source-quote-unit">(단위: 원, 부가세 별도)</div>
    <table class="source-quote-table">
      <colgroup><col style="width:9%"><col style="width:13%"><col><col style="width:7%"><col style="width:10%"><col style="width:13%"><col style="width:14%"><col style="width:11%"></colgroup>
      <thead><tr><th>내용</th><th>구분</th><th>상세업무</th><th>등급</th><th>수량(M/M)</th><th>단가</th><th>견적금액</th><th>비고</th></tr></thead>
      <tbody>
        ${lineRows}
        <tr class="sum"><td colspan="6" class="c">합 계</td><td class="r">${escapeQuotePrintHtml(formatSourceQuoteAmount(preview.summary.revenueSubtotal))}</td><td></td></tr>
        ${preview.summary.specialDiscountAmount > 0 ? `<tr class="dc"><td colspan="6" class="c">${escapeQuotePrintHtml(specialDiscountLabel)}</td><td class="r">(${escapeQuotePrintHtml(formatSourceQuoteAmount(preview.summary.specialDiscountAmount))})</td><td></td></tr>` : ''}
        <tr class="total"><td colspan="6" class="c">견 적 금 액</td><td class="r">${escapeQuotePrintHtml(formatSourceQuoteAmount(preview.summary.quoteTotal))}</td><td></td></tr>
      </tbody>
    </table>
    <div class="source-quote-etc"><strong>기타 사항 :</strong>${escapeQuotePrintHtml(etc || `1. 본 견적서는 견적일로부터 ${preview.workflow.validityDays}일간 유효합니다.\n2. 금액은 부가세(VAT) 별도이며, 계약 조건은 별도 협의에 따릅니다.`)}</div>
  </div>`;
}

function openQuotePrintPreview(preview: BmsOpportunityQuotePreview): void {
  const printWindow = window.open('', '_blank', 'popup,width=900,height=700,scrollbars=yes');
  if (!printWindow) {
    showSsooErrorAlert('견적서 인쇄 창을 열 수 없습니다. 브라우저의 팝업 차단 설정을 확인하세요.');
    return;
  }

  printWindow.opener = null;
  printWindow.document.open();
  printWindow.document.write(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeQuotePrintHtml(preview.workflow.quoteNumber)} 견적서</title><style>*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Malgun Gothic','맑은 고딕','Apple SD Gothic Neo',sans-serif;background:#fff}.source-quote-print-actions{text-align:right;padding:10px 15mm;border-bottom:1px solid #eee}.source-quote-print-actions button{padding:8px 20px;background:#1a1a18;color:#fff;border:0;border-radius:6px;font-size:13px;cursor:pointer;font-family:inherit}.source-quote-print-actions button+button{padding:8px 16px;background:#f5f5f0;color:#1a1a18;border:1px solid #ccc;margin-left:8px}${SOURCE_QUOTE_DOCUMENT_CSS}.source-quote-document{padding:15mm;min-width:700px}@page{size:A4;margin:0}@media(max-width:760px){.source-quote-print-actions{display:flex;justify-content:flex-end;gap:8px;padding:8px}.source-quote-print-actions button{padding:8px 12px}.source-quote-print-actions button+button{margin-left:0}.source-quote-document{padding:20px 16px;min-width:0}}@media print{.source-quote-print-actions{display:none!important}.source-quote-document{padding:10mm 12mm;min-width:0}}</style></head><body><div class="source-quote-print-actions"><button type="button" onclick="window.print()">🖨 인쇄 / PDF 저장</button><button type="button" onclick="window.close()">닫기</button></div>${buildSourceQuoteBodyHtml(preview)}</body></html>`);
  printWindow.document.close();
  printWindow.focus();
}

// design/source-fidelity-override:end

function SourceQuotePreviewDialog({
  open,
  preview,
  onOpenChange,
}: {
  open: boolean;
  preview: BmsOpportunityQuotePreview | null;
  onOpenChange: (open: boolean) => void;
}) {
  if (!preview) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SsooWorkspaceDialogContent size="workspace" aria-describedby={undefined} data-source-quote-preview="true">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>📄 견적서 미리보기</DialogTitle>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <style>{SOURCE_QUOTE_DOCUMENT_CSS}</style>
        <div className="max-w-full overflow-x-auto" dangerouslySetInnerHTML={{ __html: buildSourceQuoteBodyHtml(preview) }} />
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter>
          <Button type="button" size="sm" variant="outline" onClick={() => openQuotePrintPreview(preview)}>
            <Printer className="h-3.5 w-3.5" /> 인쇄 / PDF
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => onOpenChange(false)}>✕ 닫기</Button>
        </SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
    </Dialog>
  );
}


type OpportunityEditorMode = 'create' | 'edit';

interface OpportunitySaveOwner {
  scope: { key: string };
  mode: OpportunityEditorMode;
  draftId?: string;
  accepted: boolean;
}
interface OpportunityWorkflowOwner {
  scope: OpportunitySaveOwner['scope'];
  targetId: string;
  accepted: boolean;
}
type OpportunityQuoteAction = 'workflow' | 'draft' | 'execute';
interface OpportunityQuoteOwner {
  scope: OpportunitySaveOwner['scope'];
  targetId: string;
  action: OpportunityQuoteAction;
}
interface OpportunityQuoteReceipt {
  owner: OpportunityQuoteOwner;
  editorOwner: object;
  name: string;
  quoteNumber: string;
  message: string;
  summary?: string;
  boundaryNotice?: string;
  nextAction?: string;
  references: Array<{ label: string; value: string }>;
}
interface OpportunityDeleteReceipt {
  scope: OpportunitySaveOwner['scope'];
  id: string;
  name: string;
  version: number;
  nextOpportunityId?: string;
  invalidatedRequest: number;
}
type OpportunityDraftLineKind = 'revenueLines' | 'costLines';
type OpportunityDraftLineField = keyof Omit<OpportunityDraftLine, 'id'>;
type OpportunityDraftTextField =
  | 'customerName'
  | 'opportunityName'
  | 'ownerOrganizationId'
  | 'executionOrgId'
  | 'ownerName'
  | 'ownerUserId'
  | 'clientContactName'
  | 'businessType'
  | 'industryLine'
  | 'specialDiscountValue'
  | 'expectedContractDate'
  | 'expectedStartDate'
  | 'expectedEndDate'
  | 'nextAction';
type OpportunityDraftSelectField = 'region' | 'status' | 'priority' | 'paymentTermCode' | 'specialDiscountType';

interface OpportunityDraftLine {
  id: string;
  category: BmsOpportunityLineCategory;
  label: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  marginRate: string;
  truncUnit: string;
  department: string;
  memberName: string;
  grade: string;
  serviceType: BmsOpportunityServiceType;
  revenueLinked: boolean;
  linkedCostLineId: string;
  revenueUnitPrice: string;
  /** 라인 메모(예: 출처 업체 견적서) */
  memo: string;
}

interface OpportunityDraft {
  id?: string;
  customerName: string;
  opportunityName: string;
  ownerOrganizationId: string;
  /** Execution team chosen on creation (record access manages it afterwards). */
  executionOrgId: string;
  ownerName: string;
  ownerUserId: string;
  clientContactName: string;
  businessType: string;
  industryLine: string;
  region: BmsOpportunity['region'];
  status: BmsOpportunityStatus;
  priority: BmsOpportunityPriority;
  paymentTermCode: string;
  specialDiscountType: BmsOpportunityDiscountType;
  specialDiscountValue: string;
  /** 예상 계약일자(YYYY-MM-DD). 필수이며 내부인력 단가 적용 연도의 기준이다. */
  expectedContractDate: string;
  expectedStartDate: string;
  expectedEndDate: string;
  nextAction: string;
  revenueLines: OpportunityDraftLine[];
  costLines: OpportunityDraftLine[];
}

interface BackendSuccessResponse<T> {
  success: true;
  data: T;
}

interface BackendErrorResponse {
  success?: false;
  error?: {
    message?: string;
  };
  message?: string;
}

function buildHref(
  query: OpportunityWorkspaceQuery,
  patch: Partial<Record<'search' | 'status' | 'sourceStatus' | 'sort' | 'selected' | 'sourceSurface' | 'create', string>>,
) {
  const params = new URLSearchParams();
  const next = { ...query, ...patch };
  if (next.search) params.set('search', next.search);
  if (next.status && next.status !== 'all') params.set('status', next.status);
  if (next.sourceStatus && next.sourceStatus !== 'all') params.set('sourceStatus', next.sourceStatus);
  if (next.sort && next.sort !== 'customer-asc') params.set('sort', next.sort);
  if (next.selected) params.set('selected', next.selected);
  if (next.sourceSurface && next.sourceSurface !== 'workspace') params.set('sourceSurface', next.sourceSurface);
  if (next.create === true || next.create === 'opportunity') params.set('create', 'opportunity');
  const suffix = params.toString();
  return suffix ? `${BMS_OPPORTUNITY_WORKSPACE_PATH}?${suffix}` : BMS_OPPORTUNITY_WORKSPACE_PATH;
}

function buildApiHref(query: Pick<OpportunityWorkspaceQuery, 'search' | 'status' | 'sourceStatus' | 'sort' | 'sourceSurface'>) {
  const params = new URLSearchParams();
  if (query.sourceSurface === 'list') params.set('view', 'source-list');
  if (query.search) params.set('search', query.search);
  if (query.status && query.status !== 'all') params.set('status', query.status);
  if (query.sourceStatus && query.sourceStatus !== 'all') params.set('sourceStatus', query.sourceStatus);
  if (query.sort && query.sort !== 'customer-asc') params.set('sort', query.sort);
  const suffix = params.toString();
  return suffix ? `/api/bms/opportunities?${suffix}` : '/api/bms/opportunities';
}

function createDraftLine(kind: OpportunityDraftLineKind, seed?: Partial<OpportunityDraftLine>): OpportunityDraftLine {
  const fallbackCategory: BmsOpportunityLineCategory = kind === 'revenueLines' ? 'service' : 'internal-cost';
  const seedCategory = seed?.category;
  const category = kind === 'revenueLines'
    ? seedCategory === 'product' ? 'product' : 'service'
    : seedCategory === 'product' || seedCategory === 'external-cost' ? seedCategory : 'internal-cost';
  const amount = seed?.amount ?? '';
  const quantity = seed?.quantity ?? (amount ? '1' : '');
  return {
    id: seed?.id ?? `draft-line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    category: category ?? fallbackCategory,
    label: seed?.label ?? '',
    quantity,
    unitPrice: seed?.unitPrice ?? amount,
    amount,
    marginRate: seed?.marginRate ?? '',
    truncUnit: seed?.truncUnit ?? '',
    department: seed?.department ?? '',
    memberName: seed?.memberName ?? '',
    grade: seed?.grade ?? '',
    serviceType: seed?.serviceType ?? (category === 'external-cost' ? 'external' : 'internal'),
    revenueLinked: seed?.revenueLinked ?? false,
    linkedCostLineId: seed?.linkedCostLineId ?? '',
    revenueUnitPrice: seed?.revenueUnitPrice ?? '',
    memo: seed?.memo ?? '',
  };
}

function createEmptyDraft(): OpportunityDraft {
  return {
    customerName: '',
    opportunityName: '',
    ownerOrganizationId: '',
    executionOrgId: '',
    ownerName: '',
    ownerUserId: '',
    clientContactName: '',
    businessType: '',
    industryLine: '',
    region: 'unspecified',
    status: 'draft',
    priority: 'medium',
    paymentTermCode: '',
    specialDiscountType: 'amount',
    specialDiscountValue: '',
    expectedContractDate: '',
    expectedStartDate: '',
    expectedEndDate: '',
    nextAction: '',
    revenueLines: [],
    costLines: [],
  };
}

function createDraftFromOpportunity(item: BmsOpportunity): OpportunityDraft {
  return {
    id: item.id,
    customerName: item.customerName,
    opportunityName: item.opportunityName,
    ownerOrganizationId: item.ownerOrganizationId ?? '',
    executionOrgId: '',
    ownerName: item.ownerName,
    ownerUserId: item.ownerUserId ?? '',
    clientContactName: item.clientContactName ?? '',
    businessType: item.businessType,
    industryLine: item.industryLine,
    region: item.region,
    status: item.status,
    priority: item.priority,
    paymentTermCode: item.paymentTermCode ?? '',
    specialDiscountType: item.specialDiscountType,
    specialDiscountValue: item.specialDiscountValue > 0 ? String(item.specialDiscountValue) : '',
    expectedContractDate: item.expectedContractDate ?? '',
    expectedStartDate: item.expectedStartDate,
    expectedEndDate: item.expectedEndDate,
    nextAction: item.nextAction,
    revenueLines: item.revenueLines.length > 0
      ? item.revenueLines.map((line) => createDraftLine('revenueLines', {
        id: line.id,
        category: line.category,
        label: line.label,
        quantity: line.quantity === undefined ? undefined : String(line.quantity),
        unitPrice: line.unitPrice === undefined ? undefined : String(line.unitPrice),
        amount: String(line.amount),
        marginRate: line.marginRate === undefined ? undefined : String(line.marginRate),
        truncUnit: line.truncUnit === undefined ? undefined : String(line.truncUnit),
        department: line.department,
        memberName: line.memberName,
        grade: line.grade,
        serviceType: line.serviceType,
        revenueLinked: line.revenueLinked,
        linkedCostLineId: line.linkedCostLineId,
        revenueUnitPrice: line.revenueUnitPrice === undefined ? undefined : String(line.revenueUnitPrice),
        memo: line.memo,
      }))
      : [],
    costLines: item.costLines.length > 0
      ? item.costLines.map((line) => createDraftLine('costLines', {
        id: line.id,
        category: line.category,
        label: line.label,
        quantity: line.quantity === undefined ? undefined : String(line.quantity),
        unitPrice: line.unitPrice === undefined ? undefined : String(line.unitPrice),
        amount: String(line.amount),
        marginRate: line.marginRate === undefined ? undefined : String(line.marginRate),
        truncUnit: line.truncUnit === undefined ? undefined : String(line.truncUnit),
        department: line.department,
        memberName: line.memberName,
        grade: line.grade,
        serviceType: line.serviceType,
        revenueLinked: line.revenueLinked,
        linkedCostLineId: line.linkedCostLineId,
        revenueUnitPrice: line.revenueUnitPrice === undefined ? undefined : String(line.revenueUnitPrice),
        memo: line.memo,
      }))
      : [],
  };
}

function parseDraftNumber(value: string): number {
  const normalized = value.replace(/,/g, '').trim();
  if (!normalized) {
    return 0;
  }

  const amount = Number(normalized);
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

function parseDraftAmount(value: string): number {
  return Math.round(parseDraftNumber(value));
}

function getDraftLineAmount(line: OpportunityDraftLine): number {
  const quantity = Math.round(parseDraftNumber(line.quantity) * 100) / 100;
  const unitPrice = parseDraftAmount(line.unitPrice);
  if (line.quantity !== '' || line.unitPrice !== '') {
    if (!Number.isFinite(quantity * 100)) return 0;
    const scaledAmount = BigInt(Math.round(quantity * 100)) * BigInt(unitPrice);
    const truncUnit = BigInt(parseDraftAmount(line.truncUnit));
    return Number(truncUnit > BigInt(0)
      ? scaledAmount / (BigInt(100) * truncUnit) * truncUnit
      : (scaledAmount + BigInt(50)) / BigInt(100));
  }

  return parseDraftAmount(line.amount);
}

function sumDraftLines(lines: OpportunityDraftLine[]): number {
  return lines.reduce((sum, line) => sum + getDraftLineAmount(line), 0);
}

function getMarginRate(costUnitPrice: string, revenueUnitPrice: string): string {
  const cost = parseDraftAmount(costUnitPrice);
  const revenue = parseDraftAmount(revenueUnitPrice);
  if (revenue <= 0) {
    return '';
  }

  return ((1 - cost / revenue) * 100).toFixed(2);
}

function getLinkedRevenueCategory(category: BmsOpportunityLineCategory): BmsOpportunityLineCategory {
  return category === 'product' ? 'product' : 'service';
}

function createLinkedRevenueLine(costLine: OpportunityDraftLine): OpportunityDraftLine {
  const revenueUnitPrice = parseDraftAmount(costLine.revenueUnitPrice) > 0 ? costLine.revenueUnitPrice : costLine.unitPrice;
  return createDraftLine('revenueLines', {
    id: costLine.linkedCostLineId
      ? `linked-revenue-${costLine.linkedCostLineId}`
      : `linked-revenue-${costLine.id}`,
    category: getLinkedRevenueCategory(costLine.category),
    label: costLine.label,
    quantity: costLine.quantity,
    unitPrice: revenueUnitPrice,
    amount: '',
    marginRate: getMarginRate(costLine.unitPrice, revenueUnitPrice),
    truncUnit: '',
    department: costLine.department,
    memberName: costLine.memberName,
    grade: costLine.grade,
    serviceType: costLine.category === 'external-cost' ? 'external' : 'internal',
    revenueLinked: true,
    linkedCostLineId: costLine.id,
  });
}

function syncLinkedRevenueLines(draft: OpportunityDraft, changedCostId?: string): OpportunityDraft {
  const linkedCosts = draft.costLines.filter((line) => line.revenueLinked);
  const linkedIds = new Set(linkedCosts.map((line) => line.id));
  const revenueLines = draft.revenueLines.filter((line) => !line.linkedCostLineId || linkedIds.has(line.linkedCostLineId));
  for (const cost of linkedCosts) {
    const index = revenueLines.findIndex((line) => line.linkedCostLineId === cost.id);
    const existing = revenueLines[index];
    if (existing && changedCostId !== cost.id) continue;
    const synced = { ...createLinkedRevenueLine(cost), id: existing?.id ?? `linked-revenue-${cost.id}`, truncUnit: existing?.truncUnit ?? '' };
    if (index < 0) revenueLines.push(synced);
    else revenueLines[index] = synced;
  }
  return { ...draft, revenueLines };
}

function patchDraftLine(
  draft: OpportunityDraft,
  kind: OpportunityDraftLineKind,
  index: number,
  patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
): OpportunityDraft {
  const original = draft[kind][index];
  if (!original) return draft;
  const line = { ...original, ...patch };
  if ('quantity' in patch || 'unitPrice' in patch) line.amount = '';
  if (kind === 'revenueLines' && line.linkedCostLineId) {
    const cost = draft.costLines.find((item) => item.id === line.linkedCostLineId);
    if (cost && 'unitPrice' in patch) line.marginRate = getMarginRate(cost.unitPrice, line.unitPrice);
    if (cost && 'marginRate' in patch && line.marginRate.trim()) {
      const margin = Number(line.marginRate);
      if (Number.isFinite(margin) && margin < 100) {
        line.unitPrice = String(Math.round(parseDraftAmount(cost.unitPrice) / (1 - margin / 100)));
        line.amount = '';
      }
    }
  }
  const next = { ...draft, [kind]: draft[kind].map((item, position) => position === index ? line : item) };
  return kind === 'costLines' ? syncLinkedRevenueLines(next, line.id) : next;
}

function formatDraftDuration(start: string, end: string): string {
  if (!start || !end) return '-';
  const days = Math.round((Date.parse(end) - Date.parse(start)) / 86400000);
  if (days < 0) return '종료일이 시작일보다 앞설 수 없습니다.';
  const months = Math.floor(days / 30), remainder = days % 30;
  return months === 0 ? `${days}일` : remainder === 0 ? `${months}개월` : `${months}개월 ${remainder}일`;
}

function getDraftDiscountAmount(revenueSubtotal: number, discountType: BmsOpportunityDiscountType, discountValue: string): number {
  const value = Math.round(parseDraftNumber(discountValue) * 100) / 100;
  if (revenueSubtotal <= 0 || value <= 0 || !Number.isFinite(value * 100)) {
    return 0;
  }

  const discountAmount = discountType === 'rate'
    ? Number((BigInt(Math.round(revenueSubtotal)) * BigInt(Math.round(value * 100)) + BigInt(5000)) / BigInt(10000))
    : parseDraftAmount(discountValue);
  return Math.min(revenueSubtotal, Math.max(0, discountAmount));
}

function formatPaymentTerm(value?: string) {
  if (!value) {
    return '-';
  }

  return paymentTermLabels[value] ?? value;
}

function formatDiscount(item: Pick<BmsOpportunity, 'specialDiscountType' | 'specialDiscountValue' | 'specialDiscountAmount'>) {
  if (item.specialDiscountAmount <= 0) {
    return '0원';
  }

  const suffix = item.specialDiscountType === 'rate' ? ` (${item.specialDiscountValue}%)` : '';
  return `-${formatWon(item.specialDiscountAmount)}${suffix}`;
}

function toUpsertPayload(draft: OpportunityDraft): BmsOpportunityUpsertRequest {
  const normalizeLines = (lines: OpportunityDraftLine[], kind: OpportunityDraftLineKind): BmsOpportunityUpsertLine[] => lines
    .filter((line) => line.label.trim() || (line.category !== 'product' && (line.memberName.trim() || line.department.trim())))
    .map((line) => ({
      id: line.id,
      category: line.category,
      label: line.label.trim() || line.memberName.trim() || line.department.trim(),
      quantity: parseDraftNumber(line.quantity),
      unitPrice: parseDraftAmount(line.unitPrice),
      amount: getDraftLineAmount(line),
      marginRate: line.marginRate ? Number(line.marginRate) : undefined,
      truncUnit: parseDraftAmount(line.truncUnit) || undefined,
      department: line.department.trim() || undefined,
      memberName: line.memberName.trim() || undefined,
      grade: line.grade.trim() || undefined,
      serviceType: line.category === 'product' ? undefined : line.serviceType,
      revenueLinked: line.revenueLinked || undefined,
      linkedCostLineId: kind === 'revenueLines' ? line.linkedCostLineId.trim() || undefined : undefined,
      revenueUnitPrice: kind === 'costLines' && line.revenueLinked
        ? parseDraftAmount(line.revenueUnitPrice) || undefined
        : undefined,
      memo: line.memo.trim() || undefined,
    }));

  return {
    customerName: draft.customerName.trim(),
    opportunityName: draft.opportunityName.trim(),
    ownerOrganizationId: draft.ownerOrganizationId || undefined,
    executionOrgId: draft.executionOrgId || undefined,
    ownerName: draft.ownerName.trim(),
    ownerUserId: draft.ownerUserId.trim() || undefined,
    clientContactName: draft.clientContactName.trim() || undefined,
    businessType: draft.businessType.trim(),
    industryLine: draft.industryLine.trim(),
    region: draft.region,
    status: draft.status,
    priority: draft.priority,
    paymentTermCode: draft.paymentTermCode || undefined,
    specialDiscountType: draft.specialDiscountType,
    specialDiscountValue: parseDraftNumber(draft.specialDiscountValue) || undefined,
    expectedContractDate: draft.expectedContractDate || undefined,
    expectedStartDate: draft.expectedStartDate || undefined,
    expectedEndDate: draft.expectedEndDate || undefined,
    nextAction: draft.nextAction.trim(),
    revenueLines: normalizeLines(draft.revenueLines, 'revenueLines'),
    costLines: normalizeLines(draft.costLines, 'costLines'),
  };
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return 'BMS 영업기회 저장 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || 'BMS 영업기회 저장 중 오류가 발생했습니다.';
}

const QUOTE_SELLER_IMAGES = {
  ci: { label: '공급자 CI 이미지' },
  seal: { label: '공급자 직인 이미지' },
} as const;

async function fetchQuoteSellerImageDataUrl(
  kind: keyof typeof QUOTE_SELLER_IMAGES,
  accessToken: string,
  signal: AbortSignal,
): Promise<string> {
  const { label } = QUOTE_SELLER_IMAGES[kind];
  const response = await fetch(`/api/bms/quote-seller-profile/${kind}`, {
    cache: 'no-store',
    headers: { Authorization: `Bearer ${accessToken}` },
    signal,
  });
  if (!response.ok) {
    throw new Error(`설정된 ${label}를 불러오지 못했습니다. 견적 설정을 확인하세요.`);
  }
  const contentType = response.headers.get('content-type')?.split(';', 1)[0]?.trim() ?? '';
  if (!/^image\/(?:png|jpeg|gif|webp)$/.test(contentType)) {
    throw new Error(`설정된 ${label} 형식이 올바르지 않습니다.`);
  }
  const bytes = new Uint8Array(await response.arrayBuffer());
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return `data:${contentType};base64,${window.btoa(binary)}`;
}

/** 인쇄 창과 DMS 문서에서도 보이도록 저장소 참조로 된 CI·직인 이미지를 data URL 로 바꿔 넣는다. */
async function hydrateQuotePreviewImages(
  preview: BmsOpportunityQuotePreview,
  accessToken: string,
  signal: AbortSignal,
): Promise<BmsOpportunityQuotePreview> {
  const sellerProfile = preview.party.sellerProfile;
  if (!sellerProfile) return preview;
  const needsFetch = (storageRef: string | undefined) => Boolean(storageRef?.trim()) && !/^(?:data:image\/|https?:\/\/|\/)/i.test(storageRef?.trim() ?? '');
  const [ciDataUrl, sealDataUrl] = await Promise.all([
    sellerProfile.ciStatus === 'configured' && needsFetch(sellerProfile.ciStorageRef)
      ? fetchQuoteSellerImageDataUrl('ci', accessToken, signal)
      : undefined,
    needsFetch(sellerProfile.sealStorageRef)
      ? fetchQuoteSellerImageDataUrl('seal', accessToken, signal)
      : undefined,
  ]);
  if (!ciDataUrl && !sealDataUrl) return preview;
  const images = {
    ...(ciDataUrl ? { ciStorageRef: ciDataUrl } : {}),
    ...(sealDataUrl ? { sealStorageRef: sealDataUrl } : {}),
  };
  const dmsSellerProfile = preview.dmsDocument.sellerProfile;
  return {
    ...preview,
    party: {
      ...preview.party,
      sellerProfile: { ...sellerProfile, ...images },
    },
    dmsDocument: {
      ...preview.dmsDocument,
      sellerProfile: dmsSellerProfile ? { ...dmsSellerProfile, ...images } : dmsSellerProfile,
    },
  };
}

export function OpportunityWorkspaceClient({
  data,
  dashboard,
  query,
  active = true,
  onBackgroundSaved,
}: {
  data: BmsOpportunityListResponse;
  dashboard: BmsDashboardResponse;
  query: OpportunityWorkspaceQuery;
  active?: boolean;
  onBackgroundSaved?: (id: string) => void;
}) {
  const sourceFormId = useId();
  const { confirm: confirmWorkflow, dialog: workflowConfirmation } = useSsooWorkspaceConfirm();
  const mutationInFlight = useRef(false);
  const accessToken = useAuthStore((state) => state.accessToken);
  const currentUserId = useAuthStore((state) => state.user?.userId);
  const saveScopeKey = JSON.stringify([currentUserId, Boolean(accessToken), query.search, query.status, query.sourceStatus, query.sort, query.selected, query.sourceSurface, query.create]);
  const saveScope = useMemo(() => ({ key: saveScopeKey }), [saveScopeKey]);
  const saveOperation = useRef<OpportunitySaveOwner | null>(null);
  const workflowOperation = useRef<OpportunityWorkflowOwner | null>(null);
  const quoteOperation = useRef<OpportunityQuoteOwner | null>(null);
  const saveMounted = useRef(true);
  const [currentData, setCurrentData] = useState(data);
  const dashboardHasAuth = Boolean(accessToken);
  const dashboardScope = useMemo(() => ({ userId: currentUserId, hasAuth: dashboardHasAuth }), [currentUserId, dashboardHasAuth]);
  const dashboardActivation = useMemo(() => ({ scope: dashboardScope, active }), [dashboardScope, active]);
  const dashboardInitialScope = useRef(dashboardScope);
  const dashboardReadStarted = useRef(false);
  const dashboardRequest = useRef(0);
  const dashboardContext = useRef({ scope: dashboardScope, activation: dashboardActivation, accessToken, active });
  dashboardContext.current = { scope: dashboardScope, activation: dashboardActivation, accessToken, active };
  const [dashboardSnapshotState, setDashboardSnapshot] = useState<{
    scope: typeof dashboardScope; data: BmsDashboardResponse; source: 'initial' | 'get'; token: string | null;
  } | null>(() => dashboard.generatedAt ? { scope: dashboardScope, data: dashboard, source: 'initial', token: null } : null);
  const [dashboardReadState, setDashboardReadState] = useState<{
    scope: typeof dashboardScope; activation: typeof dashboardActivation; token: string; status: 'loading' | 'ready' | 'error'; error?: string;
  } | null>(null);
  const dashboardSnapshot = dashboardSnapshotState?.scope === dashboardScope && dashboardHasAuth && currentUserId !== undefined
    ? dashboardSnapshotState : null;
  const currentDashboardRead = dashboardReadState?.scope === dashboardScope && dashboardReadState.activation === dashboardActivation && dashboardReadState.token === accessToken ? dashboardReadState : null;
  const isDashboardLoading = Boolean(active && accessToken && (!currentDashboardRead || currentDashboardRead.status === 'loading'));
  const dashboardError = currentDashboardRead?.status === 'error' ? currentDashboardRead.error : null;
  const dashboardVerified = Boolean(active && currentDashboardRead?.status === 'ready'
    && dashboardSnapshot?.source === 'get' && dashboardSnapshot.token === accessToken);
  const dashboardReadLabel = dashboardSnapshot
    ? dashboardVerified ? undefined : dashboardSnapshot.source === 'initial' ? '초기 제공 자료 · 현재 조회 미확인'
      : dashboardError ? '이전 조회 결과 · 갱신 실패' : '이전 조회 결과 · 현재 조회 확인 중'
    : dashboardError ? '조회 결과 미확인' : '현황 조회 대기';
  const [isReloading, setIsReloading] = useState(data.items.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editorMode, setEditorMode] = useState<OpportunityEditorMode | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const [requestedDetailId, setRequestedDetailId] = useState<string | null>(null);
  const [draft, setDraft] = useState<OpportunityDraft | null>(null);
  const [draftBaseline, setDraftBaseline] = useState<OpportunityDraft | null>(null);
  const [savingScope, setSavingScope] = useState<typeof saveScope | null>(null);
  const isSaving = savingScope === saveScope;
  const [saveError, setSaveError] = useState<string | null>(null);
  const saveContext = useRef({ scope: saveScope, accessToken, active, editorMode, draftId: draft?.id, onBackgroundSaved });
  saveContext.current = { scope: saveScope, accessToken, active, editorMode, draftId: draft?.id, onBackgroundSaved };
  useEffect(() => {
    saveMounted.current = true;
    return () => { saveMounted.current = false; saveOperation.current = null; workflowOperation.current = null; quoteOperation.current = null; };
  }, []);
  useEffect(() => {
    if (saveOperation.current && saveOperation.current.scope !== saveScope) {
      saveOperation.current = null;
      mutationInFlight.current = false;
      setSavingScope(null);
      setSaveError(null);
    }
  }, [saveScope]);
  const [workflowSavingScope, setWorkflowSavingScope] = useState<typeof saveScope | null>(null);
  const isWorkflowSaving = workflowSavingScope === saveScope;
  const [workflowErrorState, setWorkflowErrorState] = useState<{ message: string; scope?: typeof saveScope; retryRead?: boolean } | null>(null);
  const workflowError = !workflowErrorState?.scope || workflowErrorState.scope === saveScope ? workflowErrorState?.message ?? null : null;
  const setWorkflowError = useCallback((message: string | null) => setWorkflowErrorState(message ? { message } : null), []);
  useEffect(() => {
    const owner = workflowOperation.current;
    if (owner && owner.scope !== saveScope && workflowOperation.current === owner) {
      workflowOperation.current = null;
      mutationInFlight.current = false;
      setWorkflowSavingScope(current => current === owner.scope ? null : current);
    }
    setWorkflowErrorState(current => current?.scope && current.scope !== saveScope ? null : current);
  }, [saveScope]);
  const [selectedDetail, setSelectedDetail] = useState<BmsOpportunity | null>(null);
  const [selectedDetailError, setSelectedDetailError] = useState<string | null>(null);
  const [selectedDetailReload, setSelectedDetailReload] = useState(0);
  const [isSelectedDetailLoading, setIsSelectedDetailLoading] = useState(false);
  const retrySelectedDetail = () => setSelectedDetailReload(value => value + 1);
  const deletedOpportunityIdRef = useRef<string | null>(null);
  const deletedScopeRef = useRef<typeof saveScope | null>(null);
  const [deleteReceiptState, setDeleteReceiptState] = useState<OpportunityDeleteReceipt | null>(null);
  const deleteReceipt = deleteReceiptState?.scope === saveScope ? deleteReceiptState : null;
  const deleteSelectionRef = useRef<OpportunityDeleteReceipt | null>(null);
  const deletedOpportunityId = deletedScopeRef.current === saveScope ? deletedOpportunityIdRef.current : null;
  const [acceptedList, setAcceptedList] = useState<{ requestId: number; href: string; token: string; data: BmsOpportunityListResponse } | null>(null);
  useEffect(() => {
    if (deletedScopeRef.current && deletedScopeRef.current !== saveScope) {
      deletedScopeRef.current = null;
      deletedOpportunityIdRef.current = null;
      deleteSelectionRef.current = null;
    }
    setDeleteReceiptState(current => current && current.scope !== saveScope ? null : current);
  }, [saveScope]);
  const [versionData, setVersionData] = useState<BmsOpportunityVersionListResponse | null>(null);
  const [isVersionLoading, setIsVersionLoading] = useState(false);
  const [versionError, setVersionError] = useState<string | null>(null);
  const [historyData, setHistoryData] = useState<BmsOpportunityHistoryListResponse | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [quotePreviewState, setQuotePreviewState] = useState<{ scope: OpportunitySaveOwner['scope']; targetId: string; data: BmsOpportunityQuotePreview } | null>(null);
  const [sourceQuotePreviewOpen, setSourceQuotePreviewOpen] = useState(false);
  const quoteReadGeneration = useRef(0);
  const [quoteLoadedKey, setQuoteLoadedKey] = useState<string | null>(null);
  const [quotePendingKey, setQuotePendingKey] = useState<string | null>(null);
  const [quoteReadError, setQuoteReadError] = useState<{ key: string; message: string } | null>(null);
  const [quoteMutationError, setQuoteMutationError] = useState<{ owner: OpportunityQuoteOwner; message: string } | null>(null);
  const [quoteReceipt, setQuoteReceipt] = useState<OpportunityQuoteReceipt | null>(null);
  const [quoteSavingOwner, setQuoteSavingOwner] = useState<OpportunityQuoteOwner | null>(null);
  const isQuoteWorkflowSaving = quoteSavingOwner?.scope === saveScope && quoteSavingOwner.action === 'workflow';
  const isQuoteDmsDraftSaving = quoteSavingOwner?.scope === saveScope && quoteSavingOwner.action === 'draft';
  const isQuoteDmsLifecycleExecuting = quoteSavingOwner?.scope === saveScope && quoteSavingOwner.action === 'execute';
  const [quoteDirtyState, setQuoteDirtyState] = useState<{ owner: object; dirty: boolean } | null>(null);
  const quoteEditorOwnerRef = useRef<object | null>(null);
  const onQuoteInputChange = useCallback((owner: object) => {
    if (quoteEditorOwnerRef.current === owner && !mutationInFlight.current) setQuoteReceipt(null);
  }, []);
  const onQuoteDirtyChange = useCallback((owner: object, dirty: boolean) => {
    if (dirty && quoteEditorOwnerRef.current !== owner) return;
    setQuoteDirtyState(current => dirty ? { owner, dirty } : current?.owner === owner ? null : current);
  }, []);
  const draftIsDirty = draft !== null && JSON.stringify(draft) !== JSON.stringify(draftBaseline);
  const mutationBusy = isSaving || isWorkflowSaving || isQuoteWorkflowSaving || isQuoteDmsDraftSaving || isQuoteDmsLifecycleExecuting;
  useSsooUnsavedChanges(draftIsDirty, mutationBusy);
  const [globalAccess, setGlobalAccess] = useState<BmsOpportunityGlobalAccessSnapshot | null>(null);
  const [opportunityAccess, setOpportunityAccess] = useState<BmsOpportunityAccessSnapshot | null>(null);
  const [isGlobalAccessLoading, setIsGlobalAccessLoading] = useState(false);
  const [isAccessLoading, setIsAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [globalAccessError, setGlobalAccessError] = useState<string | null>(null);
  const [accessReload, setAccessReload] = useState(0);
  const retryAccess = () => setAccessReload(value => value + 1);
  const ownerLookupScope = useMemo(() => ({ scope: saveScope, accessToken, active }), [saveScope, accessToken, active]);
  const ownerLookupCurrentScope = useRef(ownerLookupScope);
  ownerLookupCurrentScope.current = ownerLookupScope;
  const [ownerLookupReadScope, setOwnerLookupReadScope] = useState<typeof ownerLookupScope | null>(null);
  const [ownerLookupItemsState, setOwnerLookupItems] = useState<BmsOpportunityOwnerLookupItem[]>([]);
  const [ownerLookupSearch, setOwnerLookupSearch] = useState('');
  const [submittedOwnerLookupSearch, setSubmittedOwnerLookupSearch] = useState('');
  const ownerLookupLastSearch = useRef('');
  const ownerLookupRequest = useRef(0);
  const ownerLookupOperation = useRef<{ scope: typeof ownerLookupScope; controller: AbortController; requestId: number } | null>(null);
  const [ownerLookupPending, setIsOwnerLookupLoading] = useState(false);
  const [ownerLookupErrorState, setOwnerLookupError] = useState<string | null>(null);
  const ownerLookupCurrent = ownerLookupReadScope === ownerLookupScope;
  const ownerLookupItems = ownerLookupCurrent ? ownerLookupItemsState : [];
  const ownerLookupError = ownerLookupCurrent ? ownerLookupErrorState : null;
  const isOwnerLookupLoading = Boolean(accessToken && active && editorMode && (!ownerLookupCurrent || ownerLookupPending));
  const ownerLookupChoice = useRef<{ scope: typeof ownerLookupScope; id: string; name: string } | null>(null);
  const ownerLookupAdmission = useRef({ scope: ownerLookupScope, ready: false, items: ownerLookupItems, draft });
  ownerLookupAdmission.current = {
    scope: ownerLookupScope,
    ready: Boolean(active && accessToken && editorMode && ownerLookupCurrent && !ownerLookupPending && !ownerLookupError),
    items: ownerLookupItems,
    draft,
  };
  const { search, sort, sourceStatus, status, sourceSurface } = query;
  const router = useRouter();
  const apiHref = useMemo(
    () => buildApiHref({ search, sort, sourceStatus, status, sourceSurface }),
    [search, sort, sourceStatus, status, sourceSurface],
  );

  useEffect(() => {
    setCurrentData(data);
    if (data.items.length > 0) {
      setIsReloading(false);
    }
  }, [data]);

  // Server-provided data is only an initial seed; it never replaces an authenticated GET or its pending state.
  useEffect(() => {
    if (dashboardReadStarted.current || dashboardInitialScope.current !== dashboardScope) return;
    setDashboardSnapshot(dashboard.generatedAt ? { scope: dashboardScope, data: dashboard, source: 'initial', token: null } : null);
  }, [dashboard, dashboardScope]);

  const loadDashboard = useCallback(async (signal?: AbortSignal) => {
    const context = dashboardContext.current;
    if (!saveMounted.current || !accessToken || dashboardScope.userId === undefined || signal?.aborted
      || !context.active || context.scope !== dashboardScope || context.activation !== dashboardActivation || context.accessToken !== accessToken) return null;
    const generation = ++dashboardRequest.current;
    dashboardReadStarted.current = true;
    const isCurrent = () => saveMounted.current && !signal?.aborted && dashboardRequest.current === generation
      && dashboardContext.current.active && dashboardContext.current.scope === dashboardScope && dashboardContext.current.activation === dashboardActivation
      && dashboardContext.current.accessToken === accessToken;
    setDashboardReadState({ scope: dashboardScope, activation: dashboardActivation, token: accessToken, status: 'loading' });
    try {
      const response = await fetch('/api/bms/dashboard', {
        cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` }, signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsDashboardResponse> | BackendErrorResponse | null;
      if (!isCurrent()) return null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      setDashboardSnapshot({ scope: dashboardScope, data: payload.data, source: 'get', token: accessToken });
      setDashboardReadState({ scope: dashboardScope, activation: dashboardActivation, token: accessToken, status: 'ready' });
      return payload.data;
    } catch (error) {
      if (!isCurrent()) return null;
      setDashboardReadState({ scope: dashboardScope, activation: dashboardActivation, token: accessToken, status: 'error',
        error: error instanceof Error ? error.message : 'BMS 홈 요약 조회에 실패했습니다.' });
      return null;
    }
  }, [accessToken, dashboardScope, dashboardActivation]);

  const listRequest = useRef(0);
  const listContext = useRef({ apiHref, accessToken, active, scope: saveScope });
  listContext.current = { apiHref, accessToken, active, scope: saveScope };
  const loadOpportunities = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken || signal?.aborted || !listContext.current.active
      || listContext.current.accessToken !== accessToken || listContext.current.apiHref !== apiHref) {
      return null;
    }

    const requestId = ++listRequest.current;
    const isCurrent = () => requestId === listRequest.current && listContext.current.apiHref === apiHref && listContext.current.accessToken === accessToken && listContext.current.active && !signal?.aborted;
    setIsReloading(true);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityListResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      const deletedId = deletedScopeRef.current === listContext.current.scope ? deletedOpportunityIdRef.current : null;
      const nextData = deletedId ? { ...payload.data, items: payload.data.items.filter(item => item.id !== deletedId) } : payload.data;
      setCurrentData(nextData);
      setAcceptedList({ requestId, href: apiHref, token: accessToken, data: nextData });
      return nextData;
    } catch (error) {
      if (!isCurrent()) {
        return null;
      }
      setLoadError(error instanceof Error ? error.message : 'BMS 영업기회 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) {
        setIsReloading(false);
      }
    }
  }, [accessToken, apiHref]);

  const reloadAfterSave = useRef({ opportunities: loadOpportunities, dashboard: loadDashboard });
  reloadAfterSave.current = { opportunities: loadOpportunities, dashboard: loadDashboard };
  const changeSourceId = useId();
  const notifyOpportunitiesChanged = useCallback(() => {
    window.dispatchEvent(new CustomEvent<string>(BMS_OPPORTUNITIES_CHANGED, { detail: changeSourceId }));
  }, [changeSourceId]);
  useEffect(() => {
    // 비활성 탭은 load 함수가 무시하고, 활성화될 때 기존 activation 재조회가 최신 목록을 읽는다.
    const reloadFromOtherTab = (event: Event) => {
      if (event instanceof CustomEvent && event.detail === changeSourceId) return;
      void reloadAfterSave.current.opportunities();
      void reloadAfterSave.current.dashboard();
    };
    window.addEventListener(BMS_OPPORTUNITIES_CHANGED, reloadFromOtherTab);
    return () => window.removeEventListener(BMS_OPPORTUNITIES_CHANGED, reloadFromOtherTab);
  }, [changeSourceId]);
  useEffect(() => {
    if (!active || query.sourceSurface === 'form' || !deleteReceipt || deleteSelectionRef.current !== deleteReceipt
      || isReloading || loadError || !accessToken || !acceptedList
      || acceptedList.requestId <= deleteReceipt.invalidatedRequest || acceptedList.requestId !== listRequest.current
      || acceptedList.href !== apiHref || acceptedList.token !== accessToken) return;
    const items = acceptedList.data.items.filter(item => item.id !== deleteReceipt.id);
    const nextId = deleteReceipt.nextOpportunityId && items.some(item => item.id === deleteReceipt.nextOpportunityId)
      ? deleteReceipt.nextOpportunityId : items[0]?.id ?? '';
    deleteSelectionRef.current = null;
    setDeleteReceiptState(null);
    router.push(buildHref(query, { selected: nextId }));
  }, [acceptedList, accessToken, active, apiHref, deleteReceipt, isReloading, loadError, query, router]);

  useEffect(() => {
    const requests = dashboardRequest;
    if (!active || !accessToken) {
      ++requests.current;
      if (!accessToken) setDashboardReadState(null);
      return undefined;
    }
    const abortController = new AbortController();
    void loadDashboard(abortController.signal);
    return () => { abortController.abort(); ++requests.current; };
  }, [active, accessToken, loadDashboard]);

  const loadOwnerLookup = useCallback(async (searchText: string) => {
    const context = saveContext.current;
    if (!saveMounted.current || !context.active || !context.accessToken
      || context.scope !== ownerLookupScope.scope || context.accessToken !== ownerLookupScope.accessToken
      || ownerLookupCurrentScope.current !== ownerLookupScope) return;

    ownerLookupOperation.current?.controller.abort();
    const operation = { scope: ownerLookupScope, controller: new AbortController(), requestId: ++ownerLookupRequest.current };
    ownerLookupOperation.current = operation;
    const owns = () => saveMounted.current && ownerLookupCurrentScope.current === operation.scope
      && ownerLookupOperation.current === operation && ownerLookupRequest.current === operation.requestId
      && !operation.controller.signal.aborted;
    const normalizedSearch = searchText.trim();
    ownerLookupLastSearch.current = normalizedSearch;
    setSubmittedOwnerLookupSearch(normalizedSearch);
    const params = new URLSearchParams({ limit: '50' });
    if (normalizedSearch) params.set('search', normalizedSearch);
    setOwnerLookupReadScope(ownerLookupScope);
    setIsOwnerLookupLoading(true);
    setOwnerLookupError(null);
    try {
      const response = await fetch(`/api/bms/opportunities/owners/lookup?${params.toString()}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${context.accessToken}` },
        signal: operation.controller.signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityOwnerLookupItem[]> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw new Error(payload?.success === false
          ? payload.error?.message || payload.message || 'BMS 담당자 후보 조회에 실패했습니다.'
          : 'BMS 담당자 후보 조회에 실패했습니다.');
      }
      if (owns()) setOwnerLookupItems(payload.data);
    } catch (error) {
      if (owns()) {
        setOwnerLookupItems([]);
        setOwnerLookupError(error instanceof Error ? error.message : 'BMS 담당자 후보 조회에 실패했습니다.');
      }
    } finally {
      if (owns()) {
        ownerLookupOperation.current = null;
        setIsOwnerLookupLoading(false);
      }
    }
  }, [ownerLookupScope]);

  // A token/scope/activation change starts a fresh lookup for the submitted condition.
  // Typed-but-unsubmitted text and the business draft remain independent of this read.
  useEffect(() => {
    if (ownerLookupScope.active && ownerLookupScope.accessToken && saveContext.current.editorMode) {
      void loadOwnerLookup(ownerLookupLastSearch.current);
    } else {
      setOwnerLookupReadScope(ownerLookupScope);
      setOwnerLookupItems([]);
      setOwnerLookupError(null);
      setIsOwnerLookupLoading(false);
    }
    const requests = ownerLookupRequest;
    const operations = ownerLookupOperation;
    return () => {
      if (operations.current?.scope === ownerLookupScope) {
        operations.current.controller.abort();
        operations.current = null;
      }
      ++requests.current;
    };
  }, [ownerLookupScope, loadOwnerLookup]);

  const searchOwners = (query: string) => {
    if (isOwnerLookupLoading || ownerLookupOperation.current?.scope === ownerLookupCurrentScope.current) return;
    void loadOwnerLookup(query);
  };

  useEffect(() => {
    if (!active) return;
    const abortController = new AbortController();
    void loadOpportunities(abortController.signal);
    return () => { abortController.abort(); listRequest.current += 1; };
  }, [active, loadOpportunities]);

  useEffect(() => {
    if (!accessToken) {
      setGlobalAccess(null);
      setGlobalAccessError(null);
      setIsGlobalAccessLoading(false);
      return;
    }
    if (!active) return;

    const abortController = new AbortController();
    setIsGlobalAccessLoading(true);
    setGlobalAccessError(null);
    void (async () => {
      try {
        const response = await fetch('/api/bms/opportunities/access', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityGlobalAccessSnapshot> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        if (!abortController.signal.aborted) setGlobalAccess(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setGlobalAccess(null);
        setGlobalAccessError(error instanceof Error ? error.message : 'BMS 영업기회 권한 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsGlobalAccessLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [active, accessToken, accessReload]);

  const sourceItems = useMemo(() => currentData.items.filter(item => item.id !== deletedOpportunityId), [currentData.items, deletedOpportunityId]);
  const selectedFromList = deleteReceipt ? null : query.selected
    ? sourceItems.find((item) => item.id === query.selected) ?? null
    : query.sourceSurface === 'form'
      ? sourceItems.find((item) => item.confirmed && item.isLatest) ?? sourceItems[0] ?? null
      : sourceItems[0] ?? null;
  const selected = deleteReceipt ? null : selectedFromList ?? (query.selected && query.selected !== deletedOpportunityId && selectedDetail?.id === query.selected ? selectedDetail : null);
  const quoteEditorOwner = useMemo(() => ({ scope: saveScope, targetId: selected?.id }), [saveScope, selected?.id]);
  quoteEditorOwnerRef.current = quoteEditorOwner;
  const quoteDirty = quoteDirtyState?.owner === quoteEditorOwner && quoteDirtyState.dirty;
  const quotePreview = quotePreviewState?.scope === saveScope && quotePreviewState.targetId === selected?.id ? quotePreviewState.data : null;
  const quoteReadKey = JSON.stringify([saveScope.key, selected?.id, accessToken]);
  const quotePreviewError = quoteReadError?.key === quoteReadKey ? quoteReadError.message : null;
  const quoteWriteError = quoteMutationError?.owner.scope === saveScope && quoteMutationError.owner.targetId === selected?.id ? quoteMutationError.message : null;
  const isQuotePreviewLoading = Boolean(selected && accessToken && (!active || quotePendingKey === quoteReadKey || quoteLoadedKey !== quoteReadKey && !quotePreviewError));
  const quoteReadVerified = Boolean(active && quotePreview && quoteLoadedKey === quoteReadKey && quotePendingKey !== quoteReadKey && !quotePreviewError);
  const quoteReadContext = useRef({ key: quoteReadKey, scope: saveScope, targetId: selected?.id, accessToken, active });
  quoteReadContext.current = { key: quoteReadKey, scope: saveScope, targetId: selected?.id, accessToken, active };
  useEffect(() => {
    const owner = quoteOperation.current;
    if (owner && (owner.scope !== saveScope || owner.targetId !== selected?.id) && quoteOperation.current === owner) {
      quoteOperation.current = null;
      mutationInFlight.current = false;
      setQuoteSavingOwner(current => current === owner ? null : current);
    }
    setQuoteMutationError(current => current && (current.owner.scope !== saveScope || current.owner.targetId !== selected?.id) ? null : current);
  }, [saveScope, selected?.id]);
  const workflowContext = useRef({ key: '', id: '', dirty: false, busy: false, blocked: false, features: opportunityAccess?.features });
  workflowContext.current = {
    key: JSON.stringify([selected?.id, selected?.updatedAt, selected?.confirmed, selected?.contractCreated, draft, editorMode, query.create]),
    id: selected?.id ?? '', dirty: draftIsDirty || Boolean(quoteDirty), busy: mutationBusy,
    blocked: !active || isSelectedDetailLoading || isAccessLoading || Boolean(selectedDetailError || loadError || accessError),
    features: opportunityAccess?.opportunityId === selected?.id ? opportunityAccess?.features : undefined,
  };
  const confirmOpportunityAction = async (
    item: BmsOpportunity,
    feature: 'canEditOpportunity' | 'canConfirmOpportunity' | 'canAddVersion',
    confirmation: { title: string; description: string; confirmLabel: string; destructive?: boolean },
    allowDraftDiscard = false,
    owner?: OpportunityWorkflowOwner,
  ): Promise<boolean> => {
    const ownsReservation = () => !owner || owner.targetId === item.id && currentUserId !== undefined && saveMounted.current
      && owner.scope === saveContext.current.scope && Boolean(saveContext.current.accessToken);
    const before = workflowContext.current;
    if (!ownsReservation() || mutationInFlight.current || before.busy || before.blocked || before.id !== item.id || !before.features?.[feature]) return false;
    if (before.dirty && !allowDraftDiscard) {
      setWorkflowError('변경한 영업기회 내용을 먼저 저장하거나 취소한 후 진행해 주세요.');
      return false;
    }
    if (!await confirmWorkflow({ ...confirmation, description: `${item.opportunityName} — ${confirmation.description}${before.dirty ? ' 저장하지 않은 입력도 함께 폐기됩니다.' : ''}` })) return false;
    const current = workflowContext.current;
    if (!ownsReservation() || mutationInFlight.current || current.busy || current.blocked || current.key !== before.key || !current.features?.[feature]) return false;
    setQuoteReceipt(null);
    if (owner) workflowOperation.current = owner;
    mutationInFlight.current = true;
    return true;
  };
  const draftAccessLoading = editorMode === 'create' ? isGlobalAccessLoading : isAccessLoading;
  const draftAccessAllowed = editorMode === 'create'
    ? globalAccess?.features.canCreateOpportunity === true
    : Boolean(draft?.id && selected?.id === draft.id && opportunityAccess?.opportunityId === draft.id && opportunityAccess.features.canEditOpportunity);
  const draftStateAllowed = editorMode === 'create' || Boolean(selected?.isLatest && !selected.confirmed && !selected.contractCreated);
  const draftReadBlocked = Boolean(loadError || isReloading || draftAccessLoading || (editorMode === 'create'
    ? globalAccessError
    : isSelectedDetailLoading || selectedDetailError || accessError));
  const draftChangeAllowed = active && draftAccessAllowed && draftStateAllowed && !draftReadBlocked;
  const draftBlocked = mutationBusy || !draftChangeAllowed;
  const draftBlockReason = !editorMode || !draft || draftReadBlocked ? null
    : !draftAccessAllowed ? '현재 영업기회를 변경할 권한이 없습니다. 입력은 보존되어 있습니다. 권한을 다시 조회하거나 입력을 취소해 주세요.'
      : !draftStateAllowed ? '현재 차수나 확정 상태에서는 수정할 수 없습니다. 입력은 보존되어 있습니다. 상태를 다시 조회하거나 입력을 취소해 주세요.'
        : null;
  const draftAdmission = useRef(false);
  draftAdmission.current = draftChangeAllowed && !mutationBusy;
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: `opportunity:${query.sourceSurface}:${editorMode ?? 'read'}:${draft?.id ?? selected?.id ?? 'new'}`,
    dirty: draftIsDirty || Boolean(quoteDirty), busy: mutationBusy,
    confirmation: { title: '영업기회 입력을 취소할까요?', description: quoteDirty ? '저장하지 않은 견적 입력이 사라집니다.' : '저장하지 않은 기본 정보와 매출·원가 입력이 사라집니다.', confirmLabel: '입력 폐기 후 이동', cancelLabel: '계속 입력', destructive: true },
  });
  useEffect(() => {
    if (!requestedDetailId || requestedDetailId !== selected?.id || editorMode) return;
    const frame = requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ block: 'start' });
      detailRef.current?.focus({ preventScroll: true });
      setRequestedDetailId(null);
    });
    return () => cancelAnimationFrame(frame);
  }, [requestedDetailId, selected?.id, editorMode]);
  useEffect(() => {
    if (!editorMode) return;
    const frame = requestAnimationFrame(() => {
      detailRef.current?.scrollIntoView({ block: 'start' });
      detailRef.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [editorMode]);
  const totalPages = Math.max(1, Math.ceil(sourceItems.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(
    () => sourceItems.slice((safePage - 1) * pageSize, safePage * pageSize),
    [sourceItems, pageSize, safePage]
  );
  const isInitialLedgerLoading = isReloading && currentData.items.length === 0 && !loadError;
  const firstConfirmedOpportunityId = sourceItems.find((item) => item.confirmed && item.isLatest)?.id ?? '';

  useEffect(() => {
    if (
      query.sourceSurface === 'contract-document'
      && !query.selected
      && firstConfirmedOpportunityId
    ) {
      router.replace(buildHref(query, { selected: firstConfirmedOpportunityId }));
    }
  }, [firstConfirmedOpportunityId, query, router]);

  useEffect(() => {
    if (!active) return;
    if (
      !query.selected
      || selectedFromList
      || !accessToken
      || isInitialLedgerLoading
      || deleteReceipt
      || query.selected === deletedOpportunityId
    ) {
      setSelectedDetail(null);
      setSelectedDetailError(null);
      setIsSelectedDetailLoading(false);
      return;
    }

    const abortController = new AbortController();
    setSelectedDetail(current => current?.id === query.selected ? current : null);
    setSelectedDetailError(null);
    setIsSelectedDetailLoading(true);
    void (async () => {
      try {
        const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(query.selected)}`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunity> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        if (payload.data.id !== query.selected) throw new Error('요청한 영업기회와 조회 결과가 일치하지 않습니다. 다시 조회해 주세요.');
        if (!abortController.signal.aborted) setSelectedDetail(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setSelectedDetailError(error instanceof Error ? error.message : 'BMS 영업기회 상세 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) setIsSelectedDetailLoading(false);
      }
    })();

    return () => abortController.abort();
  }, [active, accessToken, deleteReceipt, deletedOpportunityId, isInitialLedgerLoading, query.selected, selectedFromList, selectedDetailReload]);

  useEffect(() => {
    if (!selected || !accessToken) {
      setOpportunityAccess(null);
      setAccessError(null);
      setIsAccessLoading(false);
      return;
    }

    const abortController = new AbortController();
    setIsAccessLoading(true);
    setAccessError(null);
    void (async () => {
      try {
        const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(selected.id)}/access`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityAccessSnapshot> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        if (!abortController.signal.aborted) setOpportunityAccess(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setOpportunityAccess(null);
        setAccessError(error instanceof Error ? error.message : 'BMS 영업기회 권한 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsAccessLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [accessToken, selected, accessReload]);

  useEffect(() => {
    if (!selected || !accessToken) {
      setVersionData(null);
      setVersionError(null);
      setIsVersionLoading(false);
      return;
    }

    const abortController = new AbortController();
    setIsVersionLoading(true);
    setVersionError(null);
    void (async () => {
      try {
        const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(selected.id)}/versions`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityVersionListResponse> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setVersionData(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setVersionError(error instanceof Error ? error.message : 'BMS 영업기회 차수 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsVersionLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [accessToken, selected]);

  useEffect(() => {
    if (!selected || !accessToken) {
      setHistoryData(null);
      setHistoryError(null);
      setIsHistoryLoading(false);
      return;
    }

    const abortController = new AbortController();
    setIsHistoryLoading(true);
    setHistoryError(null);
    void (async () => {
      try {
        const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(selected.id)}/history`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityHistoryListResponse> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setHistoryData(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setHistoryError(error instanceof Error ? error.message : 'BMS 영업기회 변경 이력 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsHistoryLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [accessToken, selected]);

  const loadQuotePreview = useCallback(async (signal?: AbortSignal) => {
    const context = quoteReadContext.current;
    if (!saveMounted.current || context.scope !== saveContext.current.scope || !context.targetId || !accessToken || !context.active || signal?.aborted || context.key !== quoteReadKey || context.accessToken !== accessToken) return null;
    const generation = ++quoteReadGeneration.current;
    const isCurrent = () => saveMounted.current && context.scope === saveContext.current.scope
      && quoteReadContext.current.scope === context.scope && generation === quoteReadGeneration.current && !signal?.aborted
      && quoteReadContext.current.key === context.key && quoteReadContext.current.active;
    setQuotePendingKey(context.key);
    setQuoteLoadedKey(null);
    setQuoteReadError(null);
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(context.targetId)}/quote-preview`, {
        cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` }, signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityQuotePreview> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      if (!isCurrent()) return null;
      if (payload.data.workflow.sourceOpportunityId !== context.targetId) throw new Error('요청한 영업기회의 견적 후보인지 확인하지 못했습니다.');
      const hydrated = await hydrateQuotePreviewImages(payload.data, accessToken, signal ?? new AbortController().signal);
      if (!isCurrent()) return null;
      setQuotePreviewState({ scope: context.scope, targetId: context.targetId, data: hydrated });
      setQuoteLoadedKey(context.key);
      return hydrated;
    } catch (error) {
      if (isCurrent()) setQuoteReadError({ key: context.key, message: error instanceof Error ? error.message : 'BMS 견적 후보 조회에 실패했습니다.' });
      return null;
    } finally {
      if (isCurrent()) setQuotePendingKey(current => current === context.key ? null : current);
    }
  }, [accessToken, quoteReadKey]);
  const reloadQuotePreview = useRef(loadQuotePreview);
  reloadQuotePreview.current = loadQuotePreview;
  useEffect(() => {
    if (!active || !selected || !accessToken) return;
    const controller = new AbortController();
    void loadQuotePreview(controller.signal);
    const requests = quoteReadGeneration;
    return () => { controller.abort(); ++requests.current; };
  }, [active, accessToken, selected, loadQuotePreview]);
  const quoteAdmission = useRef({ allowed: false, item: selected, preview: quotePreview });
  const quoteInputAllowed = Boolean(active && selected?.isLatest && !selected.contractCreated
    && opportunityAccess?.opportunityId === selected.id && opportunityAccess.features.canEditOpportunity
    && !isAccessLoading && !isReloading && !isSelectedDetailLoading && !loadError && !accessError && !selectedDetailError
    && quotePreview && quoteLoadedKey === quoteReadKey && !isQuotePreviewLoading && !quotePreviewError && !mutationBusy);
  quoteAdmission.current = { allowed: quoteInputAllowed, item: selected, preview: quotePreview };

  const openCreateEditor = () => {
    if (!globalAccess?.features.canCreateOpportunity) {
      setWorkflowError('BMS 영업기회 등록 권한이 없습니다.');
      return;
    }
    setQuoteReceipt(null);
    const initial = createEmptyDraft();
    setDraft(initial);
    setDraftBaseline(initial);
    setEditorMode('create');
    setSaveError(null);
    setWorkflowError(null);
    setVersionError(null);
    setHistoryError(null);
    setOwnerLookupSearch('');
    ownerLookupChoice.current = null;
    setOwnerLookupItems([]);
    setOwnerLookupError(null);
    void loadOwnerLookup('');
  };
  const openEditEditor = useCallback((item: BmsOpportunity) => {
    if (opportunityAccess?.opportunityId !== item.id || !opportunityAccess.features.canEditOpportunity) {
      setWorkflowError('BMS 영업기회 수정 권한이 없습니다.');
      return;
    }
    setQuoteReceipt(null);
    const initial = createDraftFromOpportunity(item);
    setDraft(initial);
    setDraftBaseline(initial);
    setEditorMode('edit');
    setSaveError(null);
    setWorkflowError(null);
    setVersionError(null);
    setHistoryError(null);
    setOwnerLookupSearch(item.ownerName);
    ownerLookupChoice.current = null;
    setOwnerLookupItems(item.ownerUserId ? [{
      userId: item.ownerUserId,
      userName: item.ownerName,
      displayName: item.ownerName,
    }] : []);
    setOwnerLookupError(null);
    void loadOwnerLookup(item.ownerName);
  }, [loadOwnerLookup, opportunityAccess, setWorkflowError]);
  const closeEditor = () => {
    ++ownerLookupRequest.current;
    ownerLookupOperation.current?.controller.abort();
    ownerLookupOperation.current = null;
    ownerLookupLastSearch.current = '';
    setSubmittedOwnerLookupSearch('');
    setOwnerLookupReadScope(ownerLookupScope);
    setIsOwnerLookupLoading(false);
    setDraft(null);
    setDraftBaseline(null);
    setEditorMode(null);
    setSaveError(null);
    setOwnerLookupSearch('');
    ownerLookupChoice.current = null;
    setOwnerLookupItems([]);
    setOwnerLookupError(null);
  };
  useEffect(() => {
    if (!query.create || editorMode || !globalAccess) {
      return;
    }
    if (!globalAccess.features.canCreateOpportunity) {
      setWorkflowError('BMS 영업기회 등록 권한이 없습니다.');
      return;
    }
    setQuoteReceipt(null);
    const initial = createEmptyDraft();
    setDraft(initial);
    setDraftBaseline(initial);
    setEditorMode('create');
    setSaveError(null);
    setWorkflowError(null);
    setVersionError(null);
    setHistoryError(null);
    setOwnerLookupSearch('');
    ownerLookupChoice.current = null;
    setOwnerLookupItems([]);
    setOwnerLookupError(null);
    void loadOwnerLookup('');
  }, [editorMode, globalAccess, loadOwnerLookup, query.create, setWorkflowError]);
  useEffect(() => {
    if (
      query.sourceSurface !== 'form'
      || query.create
      || (editorMode && draft?.id === selected?.id)
      || !selected
      || selected.confirmed
      || !selected.isLatest
      || opportunityAccess?.opportunityId !== selected.id
      || !opportunityAccess.features.canEditOpportunity
    ) {
      return;
    }
    openEditEditor(selected);
  }, [draft?.id, editorMode, openEditEditor, opportunityAccess, query.create, query.sourceSurface, selected]);
  useEffect(() => {
    if (editorMode !== 'edit' || !selected || draft?.id !== selected.id || draftIsDirty || loadError || selectedDetailError) return;
    const refreshed = createDraftFromOpportunity(selected);
    setDraft(refreshed);
    setDraftBaseline(refreshed);
  }, [draft?.id, draftIsDirty, editorMode, loadError, selected, selectedDetailError]);
  const updateDraftTextField = (field: OpportunityDraftTextField, value: string) => {
    if (!draftAdmission.current || mutationInFlight.current) return;
    setDraft((current) => current ? { ...current, [field]: value } : current);
  };
  const updateDraftSelectField = (field: OpportunityDraftSelectField, value: string) => {
    if (!draftAdmission.current || mutationInFlight.current) return;
    setDraft((current) => current ? { ...current, [field]: value } as OpportunityDraft : current);
  };
  const canApplyOwnerUserId = (ownerUserId: string, ownerName?: string) => {
    if (!draftAdmission.current || mutationInFlight.current) return false;
    const current = ownerLookupAdmission.current;
    if (!current.draft) return false;
    // Keeping the existing link does not rewrite its name; explicit clearing owns no candidate.
    if (ownerUserId === current.draft.ownerUserId || !ownerUserId) return true;
    if (!current.ready || current.scope !== ownerLookupCurrentScope.current || ownerLookupOperation.current) return false;
    if (current.items.some(item => item.userId === ownerUserId)) return true;
    // The popup may retain a choice across searches, but only under the same lookup/auth lifetime.
    const choice = ownerLookupChoice.current;
    return Boolean(ownerName !== undefined && choice?.scope === current.scope
      && choice.id === ownerUserId && choice.name === ownerName);
  };
  const rememberOwnerCandidate = (ownerUserId: string) => {
    const current = ownerLookupAdmission.current;
    if (!draftAdmission.current || mutationInFlight.current || !current.ready
      || current.scope !== ownerLookupCurrentScope.current || ownerLookupOperation.current) return false;
    const item = current.items.find(candidate => candidate.userId === ownerUserId);
    if (!item) return false;
    ownerLookupChoice.current = { scope: current.scope, id: item.userId, name: getOwnerLookupDisplayName(item) };
    return true;
  };
  const updateDraftOwnerUserId = (ownerUserId: string, ownerName?: string) => {
    if (!canApplyOwnerUserId(ownerUserId, ownerName)) return false;
    const current = ownerLookupAdmission.current;
    if (ownerUserId === current.draft?.ownerUserId) return true;
    const selectedOwner = current.items.find(item => item.userId === ownerUserId);
    const acceptedName = !ownerUserId ? '' : selectedOwner ? getOwnerLookupDisplayName(selectedOwner) : ownerLookupChoice.current!.name;
    setDraft(value => value ? { ...value, ownerUserId, ownerName: acceptedName } : value);
    return true;
  };
  const updateDraftLine = (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => {
    if (!draftAdmission.current || mutationInFlight.current) return;
    setDraft((current) => current ? patchDraftLine(current, kind, index, patch) : current);
  };
  const addDraftLine = (kind: OpportunityDraftLineKind, category?: BmsOpportunityLineCategory) => {
    if (!draftAdmission.current || mutationInFlight.current) return;
    setDraft((current) => current ? { ...current, [kind]: [...current[kind], createDraftLine(kind, { category })] } : current);
  };
  // 업체 견적서에서 확인한 품목을 원가 라인 뒤에 붙인다. 저장은 화면의 '저장'으로 한다.
  const importDraftCostLines = (lines: VendorQuoteCostLine[]) => {
    if (!draftAdmission.current || mutationInFlight.current) return;
    setDraft((current) => current ? {
      ...current,
      costLines: [
        ...current.costLines,
        ...lines.map((line) => createDraftLine('costLines', {
          category: line.category,
          label: line.label,
          quantity: line.quantity === undefined ? undefined : String(line.quantity),
          unitPrice: line.unitPrice === undefined ? undefined : String(line.unitPrice),
          amount: String(line.amount),
          serviceType: 'external',
          memo: line.memo,
        })),
      ],
    } : current);
  };
  const removeDraftLine = (kind: OpportunityDraftLineKind, index: number) => {
    if (!draftAdmission.current || mutationInFlight.current) return;
    setDraft((current) => {
      if (!current) {
        return current;
      }

      const nextDraft = {
        ...current,
        [kind]: current[kind].filter((_, lineIndex) => lineIndex !== index),
      };
      const syncedDraft = kind === 'costLines' ? syncLinkedRevenueLines(nextDraft) : nextDraft;
      const nextLines = syncedDraft[kind];
      return {
        ...syncedDraft,
        [kind]: nextLines,
      };
    });
  };
  const saveDraft = async () => {
    if (currentUserId === undefined || !draft || !editorMode || mutationBusy || mutationInFlight.current || !draftAdmission.current) {
      return;
    }

    if (query.sourceSurface === 'form' && !draft.ownerUserId) {
      setSaveError('영업담당자를 선택해 주세요.');
      return;
    }
    if (draft.specialDiscountType === 'rate' && parseDraftNumber(draft.specialDiscountValue) > 100) {
      setSaveError('특별할인율은 0 이상 100 이하의 숫자여야 합니다.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.expectedContractDate)) {
      setSaveError('예상 계약일자는 필수입니다.');
      return;
    }
    const owner: OpportunitySaveOwner = { scope: saveScope, mode: editorMode, draftId: draft.id, accepted: false };
    saveOperation.current = owner;
    const ownsCompletion = () => saveMounted.current && saveOperation.current === owner
      && saveContext.current.scope === owner.scope && Boolean(saveContext.current.accessToken)
      && (owner.accepted || saveContext.current.editorMode === owner.mode && saveContext.current.draftId === owner.draftId);
    const finishSave = () => {
      if (saveOperation.current !== owner) return;
      saveOperation.current = null;
      mutationInFlight.current = false;
      setSavingScope(null);
    };
    mutationInFlight.current = true;
    setSavingScope(saveScope);
    setSaveError(null);
    setWorkflowError(null);
    try {
      const targetPath = editorMode === 'edit' && draft.id
        ? `/api/bms/opportunities/${encodeURIComponent(draft.id)}`
        : '/api/bms/opportunities';
      const response = await fetch(targetPath, {
        method: editorMode === 'edit' ? 'PUT' : 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(toUpsertPayload(draft)),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunity> | BackendErrorResponse | null;
      if (!ownsCompletion()) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      owner.accepted = true;
      notifyOpportunitiesChanged();
      ssooToast.success(`${payload.data.opportunityName} 영업기회를 ${editorMode === 'create' ? '등록' : '저장'}했습니다.`);
      setCurrentData(current => ({ ...current, items: current.items.map(item => item.id === payload.data.id ? payload.data : item) }));
      setSelectedDetail(payload.data);
      closeEditor();
      if (query.sourceSurface !== 'form' && saveContext.current.active) {
        await reloadAfterSave.current.opportunities();
        if (!ownsCompletion()) return;
        if (saveContext.current.active) void reloadAfterSave.current.dashboard();
      }
      if (!ownsCompletion()) return;
      const current = saveContext.current;
      // Complete this operation before its own path update changes the query scope.
      finishSave();
      if (current.active) {
        router.push(buildHref(query, {
          selected: query.sourceSurface === 'form' ? '' : payload.data.id,
          create: '',
          sourceSurface: query.sourceSurface === 'form' ? 'list' : query.sourceSurface,
        }));
      } else {
        current.onBackgroundSaved?.(payload.data.id);
      }
    } catch (error) {
      if (!ownsCompletion()) return;
      setSaveError(error instanceof Error ? error.message : 'BMS 영업기회 저장 중 오류가 발생했습니다.');
    } finally {
      finishSave();
    }
  };
  const ownsWorkflowCompletion = (owner: OpportunityWorkflowOwner) => saveMounted.current
    && workflowOperation.current === owner && saveContext.current.scope === owner.scope
    && Boolean(saveContext.current.accessToken) && (owner.accepted || workflowContext.current.id === owner.targetId);
  const finishWorkflow = (owner: OpportunityWorkflowOwner) => {
    if (workflowOperation.current !== owner) return;
    workflowOperation.current = null;
    mutationInFlight.current = false;
    setWorkflowSavingScope(current => current === owner.scope ? null : current);
  };
  const completeWorkflowSelection = async (owner: OpportunityWorkflowOwner, item: BmsOpportunity, closeDraft: boolean) => {
    if (!ownsWorkflowCompletion(owner)) return;
    owner.accepted = true;
    notifyOpportunitiesChanged();
    setCurrentData(current => ({ ...current, items: current.items.map(candidate => candidate.id === item.id ? item : candidate) }));
    setSelectedDetail(item);
    if (saveContext.current.active) {
      await reloadAfterSave.current.opportunities();
      if (!ownsWorkflowCompletion(owner)) return;
      if (saveContext.current.active) void reloadAfterSave.current.dashboard();
    }
    if (!ownsWorkflowCompletion(owner)) return;
    if (closeDraft) closeEditor();
    setSelectedDetail(item);
    const current = saveContext.current;
    finishWorkflow(owner);
    if (current.active) router.push(buildHref(query, { selected: item.id }));
    else current.onBackgroundSaved?.(item.id);
  };
  const runWorkflowAction = async (item: BmsOpportunity, action: 'confirm' | 'reopen' | 'revoke-contract') => {
    const owner: OpportunityWorkflowOwner = { scope: saveScope, targetId: item.id, accepted: false };
    const confirmation = action === 'confirm'
      ? { title: '영업기회를 확정할까요?', description: '저장된 내용을 확정합니다. 확정 후에는 수정할 수 없습니다.', confirmLabel: '영업기회 확정' }
      : action === 'reopen'
        ? { title: '영업기회 확정을 해제할까요?', description: item.contractCreated ? `연결 계약 ${item.contractCode ?? ''}을 회수하고 영업기회를 수정 가능한 상태로 복원합니다. 계약 데이터는 비활성화됩니다.` : '영업기회를 수정 가능한 상태로 복원합니다.', confirmLabel: '확정 해제' }
        : { title: '연결 계약을 회수할까요?', description: `연결 계약 ${item.contractCode ?? ''}을 비활성화합니다. 영업기회 확정은 유지하며 차수 추가와 계약 재전환이 가능해집니다.`, confirmLabel: '연결 계약 회수', destructive: true };
    if (!await confirmOpportunityAction(item, 'canConfirmOpportunity', confirmation, false, owner)) return;
    if (!ownsWorkflowCompletion(owner)) { finishWorkflow(owner); return; }
    const requestToken = saveContext.current.accessToken;

    setWorkflowSavingScope(owner.scope);
    setWorkflowError(null);
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}/${action}`, {
        method: 'POST',
        cache: 'no-store',
        headers: requestToken ? { Authorization: `Bearer ${requestToken}` } : undefined,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunity> | BackendErrorResponse | null;
      if (!ownsWorkflowCompletion(owner)) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      await completeWorkflowSelection(owner, payload.data, true);
    } catch (error) {
      if (!ownsWorkflowCompletion(owner)) return;
      setWorkflowErrorState({ scope: owner.scope, message: error instanceof Error ? error.message : 'BMS 영업기회 상태 변경 중 오류가 발생했습니다.' });
    } finally {
      finishWorkflow(owner);
    }
  };
  const addVersion = async (item: BmsOpportunity) => {
    const owner: OpportunityWorkflowOwner = { scope: saveScope, targetId: item.id, accepted: false };
    if (!await confirmOpportunityAction(item, 'canAddVersion', { title: '새 차수를 추가할까요?', description: `${item.version}차수를 기반으로 ${item.version + 1}차수를 생성합니다. 이전 차수는 조회만 가능합니다.`, confirmLabel: '차수 추가' }, false, owner)) return;
    if (!ownsWorkflowCompletion(owner)) { finishWorkflow(owner); return; }
    const requestToken = saveContext.current.accessToken;
    setWorkflowSavingScope(owner.scope);
    setWorkflowError(null);
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}/versions`, {
        method: 'POST',
        cache: 'no-store',
        headers: requestToken ? { Authorization: `Bearer ${requestToken}` } : undefined,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunity> | BackendErrorResponse | null;
      if (!ownsWorkflowCompletion(owner)) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      await completeWorkflowSelection(owner, payload.data, true);
    } catch (error) {
      if (!ownsWorkflowCompletion(owner)) return;
      setWorkflowErrorState({ scope: owner.scope, message: error instanceof Error ? error.message : 'BMS 영업기회 차수 추가 중 오류가 발생했습니다.' });
    } finally {
      finishWorkflow(owner);
    }
  };
  const convertToContract = async (item: BmsOpportunity) => {
    const owner: OpportunityWorkflowOwner = { scope: saveScope, targetId: item.id, accepted: false };
    if (!await confirmOpportunityAction(item, 'canConfirmOpportunity', { title: '계약을 생성할까요?', description: '확정된 영업기회의 매출·원가를 계약으로 전달합니다. 생성한 계약에서 청구계획과 WBS를 검토해 주세요.', confirmLabel: '계약 생성' }, false, owner)) return;
    if (!ownsWorkflowCompletion(owner)) { finishWorkflow(owner); return; }
    const requestToken = saveContext.current.accessToken;
    setWorkflowSavingScope(owner.scope);
    setWorkflowError(null);
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}/convert-contract`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(requestToken ? { Authorization: `Bearer ${requestToken}` } : {}),
        },
        body: JSON.stringify({}),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityContractConversionResponse> | BackendErrorResponse | null;
      if (!ownsWorkflowCompletion(owner)) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      await completeWorkflowSelection(owner, payload.data.opportunity, false);
    } catch (error) {
      if (!ownsWorkflowCompletion(owner)) return;
      setWorkflowErrorState({ scope: owner.scope, message: error instanceof Error ? error.message : 'BMS 영업기회 계약 전환 중 오류가 발생했습니다.' });
    } finally {
      finishWorkflow(owner);
    }
  };
  const deleteOpportunity = async (item: BmsOpportunity) => {
    const owner: OpportunityWorkflowOwner = { scope: saveScope, targetId: item.id, accepted: false };
    if (!await confirmOpportunityAction(item, 'canEditOpportunity', { title: '영업기회를 삭제할까요?', description: `${item.version}차수 영업기회를 삭제합니다.`, confirmLabel: '영업기회 삭제', destructive: true }, true, owner)) return;
    if (!ownsWorkflowCompletion(owner)) { finishWorkflow(owner); return; }
    const requestToken = saveContext.current.accessToken;
    setWorkflowSavingScope(owner.scope);
    setWorkflowError(null);
    let responseMismatch = false;
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: requestToken ? { Authorization: `Bearer ${requestToken}` } : undefined,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityDeleteResult> | BackendErrorResponse | null;
      if (!ownsWorkflowCompletion(owner)) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (payload.data.deletedOpportunityId !== item.id || payload.data.groupId !== item.groupId || payload.data.deletedVersion !== item.version) {
        responseMismatch = true;
        throw new Error('삭제 응답의 대상을 확인하지 못했습니다. 다시 삭제하지 말고 영업기회를 다시 조회해 주세요.');
      }
      owner.accepted = true;
      notifyOpportunitiesChanged();
      const receipt: OpportunityDeleteReceipt = {
        scope: owner.scope, id: payload.data.deletedOpportunityId, name: item.opportunityName,
        version: payload.data.deletedVersion, nextOpportunityId: payload.data.nextOpportunityId,
        invalidatedRequest: ++listRequest.current,
      };
      closeEditor();
      deletedOpportunityIdRef.current = item.id;
      deletedScopeRef.current = owner.scope;
      deleteSelectionRef.current = receipt;
      setDeleteReceiptState(receipt);
      setIsReloading(false);
      setCurrentData(current => ({ ...current, items: current.items.filter(candidate => candidate.id !== item.id) }));
      setSelectedDetail(null);
      setSelectedDetailError(null);
      ssooToast.success(`${item.opportunityName} 영업기회를 삭제했습니다.`);
      const current = saveContext.current;
      finishWorkflow(owner);
      if (query.sourceSurface === 'form') {
        if (current.active) router.push(buildHref(query, { selected: '', sourceSurface: 'list', create: '' }));
        return;
      }
      if (current.active) {
        void reloadAfterSave.current.opportunities();
        void reloadAfterSave.current.dashboard();
      }
    } catch (error) {
      if (!ownsWorkflowCompletion(owner)) return;
      setWorkflowErrorState({ scope: owner.scope, retryRead: responseMismatch, message: error instanceof Error ? error.message : 'BMS 영업기회 삭제 중 오류가 발생했습니다.' });
    } finally {
      finishWorkflow(owner);
    }
  };
  const beginQuote = (item: BmsOpportunity, action: OpportunityQuoteAction, templateKey?: string) => {
    const current = quoteAdmission.current;
    const context = saveContext.current;
    if (currentUserId === undefined || !saveMounted.current || !context.accessToken || !context.active
      || context.scope !== saveScope || mutationInFlight.current || !current.allowed || current.item?.id !== item.id
      || current.preview?.workflow.sourceOpportunityId !== item.id) return null;
    const document = current.preview.dmsDocument;
    if (action === 'draft' && (document.readiness !== 'ready' || !document.templateOptions.some(option => option.templateKey === templateKey && option.selectable))) return null;
    if (action === 'execute' && (!document.latestHandoff || document.lifecycle.some(step => step.owner === 'dms' && step.status === 'blocked'))) return null;
    const owner: OpportunityQuoteOwner = { scope: context.scope, targetId: item.id, action };
    quoteOperation.current = owner;
    mutationInFlight.current = true;
    setQuoteSavingOwner(owner);
    setQuoteMutationError(null);
    setQuoteReceipt(null);
    return owner;
  };
  const ownsQuoteCompletion = (owner: OpportunityQuoteOwner) => saveMounted.current && quoteOperation.current === owner
    && saveContext.current.scope === owner.scope && Boolean(saveContext.current.accessToken)
    && quoteReadContext.current.targetId === owner.targetId;
  const finishQuote = (owner: OpportunityQuoteOwner) => {
    if (quoteOperation.current !== owner) return;
    quoteOperation.current = null;
    mutationInFlight.current = false;
    setQuoteSavingOwner(current => current === owner ? null : current);
  };
  const acceptQuoteResult = (owner: OpportunityQuoteOwner, data: BmsOpportunityQuotePreview) => {
    if (!ownsQuoteCompletion(owner)) return false;
    ++quoteReadGeneration.current;
    setQuotePendingKey(null);
    setQuoteLoadedKey(null);
    setQuoteReadError(null);
    setQuotePreviewState({ scope: owner.scope, targetId: owner.targetId, data });
    notifyOpportunitiesChanged();
    return true;
  };
  const refreshAfterQuote = async (owner: OpportunityQuoteOwner) => {
    if (!ownsQuoteCompletion(owner) || !saveContext.current.active) return;
    const data = await reloadAfterSave.current.opportunities();
    if (!ownsQuoteCompletion(owner) || !saveContext.current.active) return;
    if (!data) void reloadQuotePreview.current();
    void reloadAfterSave.current.dashboard();
  };
  const saveQuoteWorkflow = async (item: BmsOpportunity, request: BmsQuoteWorkflowUpdateRequest): Promise<BmsOpportunityQuotePreview | null> => {
    const owner = beginQuote(item, 'workflow');
    if (!owner) return null;
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}/quote-workflow`, {
        method: 'PUT', cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${saveContext.current.accessToken}` }, body: JSON.stringify(request),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityQuotePreview> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      if (!ownsQuoteCompletion(owner)) return null;
      if (payload.data.workflow.sourceOpportunityId !== item.id) throw new Error('저장 결과의 영업기회를 확인하지 못했습니다. 견적 후보를 다시 조회해 주세요.');
      if (!acceptQuoteResult(owner, payload.data)) return null;
      setQuoteReceipt({ owner, editorOwner: quoteEditorOwner, name: item.opportunityName, quoteNumber: payload.data.workflow.quoteNumber,
        message: '견적 상태를 저장했습니다.', summary: `저장 상태: ${quoteWorkflowLabels[payload.data.workflow.workflowStatus]}`,
        references: [] });
      await refreshAfterQuote(owner);
      return ownsQuoteCompletion(owner) ? payload.data : null;
    } catch (error) {
      if (ownsQuoteCompletion(owner)) setQuoteMutationError({ owner, message: error instanceof Error ? error.message : 'BMS 견적 상태 저장 중 오류가 발생했습니다.' });
      return null;
    } finally { finishQuote(owner); }
  };
  const createQuoteDmsDraft = async (item: BmsOpportunity, templateKey: string): Promise<BmsQuoteDmsDocumentDraft['preview'] | null> => {
    const owner = beginQuote(item, 'draft', templateKey);
    if (!owner) return null;
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}/quote-dms-document-draft`, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${saveContext.current.accessToken}` },
        body: JSON.stringify({ templateKey, memo: 'BMS 견적 후보 기반 DMS markdown 초안 저장' }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsQuoteDmsDocumentDraft> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      if (!ownsQuoteCompletion(owner)) return null;
      if (payload.data.opportunityId !== item.id || payload.data.preview.opportunityId !== item.id) throw new Error('초안 저장 결과의 영업기회를 확인하지 못했습니다. 견적 후보를 다시 조회해 주세요.');
      const current = quoteAdmission.current.preview;
      if (!current || !acceptQuoteResult(owner, { ...current, dmsDocument: payload.data.preview })) return null;
      setQuoteReceipt({ owner, editorOwner: quoteEditorOwner, name: item.opportunityName, quoteNumber: payload.data.quoteNumber,
        message: 'DMS 견적 초안을 저장했습니다.', summary: payload.data.documentTitle,
        boundaryNotice: payload.data.boundaryNotice, nextAction: payload.data.nextAction,
        references: [
          ...(payload.data.handoff?.id ? [{ label: '초안 기록', value: payload.data.handoff.id }] : []),
          ...(payload.data.savedPath ? [{ label: '저장 경로', value: payload.data.savedPath }] : []),
        ] });
      await refreshAfterQuote(owner);
      return ownsQuoteCompletion(owner) ? payload.data.preview : null;
    } catch (error) {
      if (ownsQuoteCompletion(owner)) setQuoteMutationError({ owner, message: error instanceof Error ? error.message : 'BMS 견적 DMS 초안 저장 중 오류가 발생했습니다.' });
      return null;
    } finally { finishQuote(owner); }
  };
  const executeQuoteDmsLifecycle = async (item: BmsOpportunity) => {
    if (quotePreview?.dmsDocument.latestHandoff?.id !== quoteAdmission.current.preview?.dmsDocument.latestHandoff?.id) return;
    const owner = beginQuote(item, 'execute');
    if (!owner) return;
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}/quote-dms-document-lifecycle-execution`, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${saveContext.current.accessToken}` },
        body: JSON.stringify({ memo: 'BMS 견적 handoff 기반 DMS artifact 실행' }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsQuoteDmsDocumentLifecycleExecutionResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      if (!ownsQuoteCompletion(owner)) return;
      if (payload.data.opportunityId !== item.id || payload.data.preview.opportunityId !== item.id) throw new Error('산출 결과의 영업기회를 확인하지 못했습니다. 견적 후보를 다시 조회해 주세요.');
      const current = quoteAdmission.current.preview;
      if (!current || !acceptQuoteResult(owner, { ...current, dmsDocument: payload.data.preview })) return;
      setQuoteReceipt({ owner, editorOwner: quoteEditorOwner, name: item.opportunityName, quoteNumber: payload.data.quoteNumber,
        message: 'DMS 견적 산출 결과를 받았습니다.',
        summary: payload.data.dmsExecution ? `이번 실행 자료 ${payload.data.dmsExecution.artifacts.length}개 · 기록한 단계 ${payload.data.appliedStepKeys.length}개` : undefined,
        boundaryNotice: payload.data.boundaryNotice, nextAction: payload.data.nextAction,
        references: [
          ...(payload.data.handoff?.id ? [{ label: '산출 기록', value: payload.data.handoff.id }] : []),
          ...(payload.data.dmsExecution?.artifacts.map(artifact => ({ label: artifact.label, value: artifact.path })) ?? []),
        ] });
      await refreshAfterQuote(owner);
    } catch (error) {
      if (ownsQuoteCompletion(owner)) setQuoteMutationError({ owner, message: error instanceof Error ? error.message : 'BMS 견적 DMS 산출 실행 중 오류가 발생했습니다.' });
    } finally { finishQuote(owner); }
  };

  const currentQuoteReceipt = quoteReceipt?.owner.scope === saveScope && quoteReceipt.editorOwner === quoteEditorOwner && quoteReceipt.owner.targetId === selected?.id
    && Boolean(accessToken) && !editorMode ? quoteReceipt : null;
  const quoteResultNotice = currentQuoteReceipt ? (
    <div className="space-y-1">
      <p role="status">{currentQuoteReceipt.name} · {currentQuoteReceipt.quoteNumber} — {currentQuoteReceipt.message}</p>
      {currentQuoteReceipt.summary ? <p>{currentQuoteReceipt.summary}</p> : null}
      {currentQuoteReceipt.boundaryNotice ? <p>{currentQuoteReceipt.boundaryNotice}</p> : null}
      {currentQuoteReceipt.nextAction ? <p>{currentQuoteReceipt.nextAction}</p> : null}
      {currentQuoteReceipt.references.length ? <SsooWorkspaceDisclosure summary="이번 견적 작업 결과 상세">
        {currentQuoteReceipt.references.map((reference, index) => <p key={`${reference.label}-${index}`} className="break-words">{reference.label}: {reference.value}</p>)}
      </SsooWorkspaceDisclosure> : null}
    </div>
  ) : null;
  const workflowRecoveryActions = workflowError && workflowErrorState?.retryRead
    ? [{ label: '영업기회 다시 조회', onClick: () => { retrySelectedDetail(); void reloadAfterSave.current.opportunities(); } }]
    : undefined;

  if (query.sourceSurface === 'home' || query.sourceSurface === 'dashboard') {
    return (
      <SsooWorkspacePage compact scrollBody title={BMS_HOME_ENTRY.pageTitle} status={dashboardReadLabel}
        headerSlot={dashboardError ? <SsooErrorNotice className="px-3 py-2" error={dashboardError}
          actions={[{ label: '현황 다시 조회', onClick: () => void loadDashboard() }]} /> : null}
        contentDataAttributes={{ 'data-source-surface': "dashboard" }}>
        {dashboardSnapshot ? <DashboardOverview
          data={dashboardSnapshot.data}
          isLoading={isDashboardLoading}
          onRefresh={() => void loadDashboard()}
          sourceOnly={query.sourceSurface === 'dashboard'}
        /> : <p role="status">{isDashboardLoading ? '현황을 조회하는 중입니다.' : '현황 조회 결과가 아직 확인되지 않았습니다.'}</p>}
      {exitConfirmation}{workflowConfirmation}</SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'list') {
    const sourceListReadUnknown = Boolean(loadError) && sourceItems.length === 0;
    const sourceListQuery: OpportunityWorkspaceQuery = { ...query, sourceSurface: 'form', create: false };
    return (
      <SsooWorkspacePage compact scrollBody title={'영업기회 현황'} status={loadError ? sourceListReadUnknown ? '조회 결과 미확인' : '이전 조회 결과 · 갱신 실패' : undefined} contentDataAttributes={{ 'data-source-surface': "list" }} headerActions={{ viewerRightSlot: (            <Button
              type="button"
              disabled={globalAccess?.features.canCreateOpportunity !== true || isGlobalAccessLoading}
              onClick={() => router.push(buildHref(query, { sourceSurface: 'form', create: 'opportunity' }))}
            >
              + 영업기회 등록
            </Button>) }}>

        {loadError ? <SsooErrorNotice className="px-3 py-2" error={loadError} actions={[{ label: '영업기회 목록 다시 조회', onClick: () => void loadOpportunities() }]} /> : null}
        {workflowError ? <SsooErrorNotice className="px-3 py-2" error={workflowError} actions={workflowRecoveryActions} /> : null}
        {accessError ? <SsooErrorNotice className="px-3 py-2" error={accessError} actions={[{ label: '영업기회 권한 다시 조회', onClick: retryAccess }]} /> : null}
        {globalAccessError ? <SsooErrorNotice error={globalAccessError} actions={[{ label: '등록 권한 다시 조회', onClick: retryAccess }]} /> : null}
        {draftBlockReason ? <SsooErrorNotice error={draftBlockReason} actions={[{ label: '권한·상태 다시 조회', onClick: () => { retryAccess(); retrySelectedDetail(); void loadOpportunities(); } }]} /> : null}
        <SourceOpportunityListFilters query={query} />
        {!sourceListReadUnknown ? <Fragment>
        <SsooWorkspaceResults>
            <OpportunityTable
              items={sourceItems}
              selectedId={query.selected || null}
              query={sourceListQuery}
            isLoading={isInitialLedgerLoading}
            sourceCompatible
          />
        </SsooWorkspaceResults>
        <SourceOpportunityListSummary items={sourceItems} />
        <p className="text-sm text-muted-foreground">{sourceItems.length}건 표시 중</p>
        </Fragment> : null}
      {exitConfirmation}{workflowConfirmation}</SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'form') {
    const sourceEditing = Boolean(editorMode && draft && (query.create ? editorMode === 'create' : editorMode === 'edit' && draft.id === (query.selected || selected?.id)));
    const sourceDraft = sourceEditing && draft
      ? draft
      : !query.create && selected
        ? createDraftFromOpportunity(selected)
        : null;
    const sourceMode: OpportunityEditorMode = editorMode ?? 'edit';
    const sourceReadOnly = !sourceEditing || !draftStateAllowed;
    const sourceBlocked = mutationBusy || workflowContext.current.blocked || isReloading;
    const sourceInputBlocked = sourceEditing ? draftBlocked : sourceBlocked;
    const backHref = buildHref(query, { sourceSurface: 'list', create: '', selected: deleteReceipt ? '' : query.selected });
    const leaveSource = () => { void requestExit(() => { closeEditor(); router.push(backHref); }); };
    const features = selected && opportunityAccess?.opportunityId === selected.id ? opportunityAccess.features : null;
    const versions = [...(versionData?.versions ?? [])].sort((a, b) => a.version - b.version);
    const versionIndex = versions.findIndex((item) => item.id === selected?.id);
    const navigateVersion = (id: string) => { void requestExit(() => { closeEditor(); router.push(buildHref(query, { selected: id })); }); };
    return (
      <SsooWorkspacePage compact title={query.create ? '영업기회 등록' : sourceReadOnly ? '영업기회 조회' : '영업기회 수정'}
        description="영업기회의 기본 정보와 매출·원가를 입력합니다. 금액과 확정 상태를 확인한 뒤 계약으로 전환할 수 있습니다."
        status={<div className="flex min-w-0 max-w-full flex-wrap gap-x-3 gap-y-1"><span className="min-w-0 max-w-full">{deleteReceipt ? deleteReceipt.name : query.create ? sourceDraft?.opportunityName || '새 영업기회' : sourceDraft?.opportunityName || selected?.opportunityName || '영업기회 선택'}</span><span>{deleteReceipt ? `${deleteReceipt.version}차수 · 삭제 완료` : selected && !query.create ? `${selected.version}차수 · ${selected.contractCreated ? '계약 전환됨' : selected.confirmed ? '확정' : '작성 중'}` : '작성 중'}{draftIsDirty ? ' · 미저장 입력 있음' : ''}{!deleteReceipt && sourceBlocked && !mutationBusy ? ' · 상태 확인 전' : ''}</span></div>}
        contentDataAttributes={{ 'data-source-surface': "form" }}
        headerActions={{ viewerRightSlot: <>
          {/* 양식이 열리면 '목록'이 현황으로 돌아간다(미저장 확인 유지). 양식을 열 수 없을 때만 돌아가기 링크를 둔다. */}
          {!sourceDraft ? <SsooProgramLink href={backHref} onNavigate={leaveSource}>영업기회 현황으로 돌아가기</SsooProgramLink> : null}
          {sourceDraft ? <Button variant="outline" size="pageAction" type="button" disabled={mutationBusy} onClick={leaveSource}>목록</Button> : null}
          {selected && !query.create && selected.isLatest && !selected.confirmed ? <>
            <Button variant="outline" size="pageAction" disabled={sourceBlocked || !features?.canConfirmOpportunity || selected.revenueTotal <= 0 || selected.status === 'lost' || selected.status === 'hold'} onClick={() => void runWorkflowAction(selected, 'confirm')}>확정</Button>
            <Button variant="outline" size="pageAction" disabled={sourceBlocked || !features?.canEditOpportunity} onClick={() => void deleteOpportunity(selected)}>삭제</Button>
          </> : null}
          {selected && !query.create && selected.isLatest && selected.confirmed ? <>
            {!selected.contractCreated ? <>
              <Button variant="outline" size="pageAction" disabled={sourceBlocked || !features?.canConfirmOpportunity} onClick={() => void runWorkflowAction(selected, 'reopen')}>확정취소</Button>
              <Button variant="outline" size="pageAction" disabled={sourceBlocked || !features?.canAddVersion} onClick={() => void addVersion(selected)}>차수 추가</Button>
              <Button size="pageAction" disabled={sourceBlocked || !features?.canConfirmOpportunity || selected.revenueTotal <= 0} onClick={() => void convertToContract(selected)}>계약 생성</Button>
            </> : <Button variant="outline" size="pageAction" disabled={sourceBlocked || !features?.canConfirmOpportunity} onClick={() => void runWorkflowAction(selected, 'revoke-contract')}>연결 계약 회수</Button>}
          </> : null}
          {sourceReadOnly && sourceDraft ? <Button variant="outline" size="pageAction" disabled={sourceBlocked || !quoteReadVerified || !selected?.confirmed || !selected?.isLatest || !quotePreview || quotePreview.summary.quoteTotal <= 0} onClick={() => { if (quoteReadVerified) setSourceQuotePreviewOpen(true); }}>견적서 조회</Button> : null}
          {!sourceReadOnly && sourceDraft ? <Button size="pageAction" type="submit" form={sourceFormId} disabled={sourceInputBlocked}><Save className="mr-2 h-4 w-4" />{isSaving ? '저장 중' : query.create ? '등록' : '저장'}</Button> : null}
        </> }}>
        <SsooWorkspaceSection layout="scroll" aria-label="업무 입력 본문">

        {loadError ? <SsooErrorNotice className="px-3 py-2" error={loadError} actions={[{ label: '영업기회 목록 다시 조회', onClick: () => void loadOpportunities() }]} /> : null}
        {workflowError ? <SsooErrorNotice className="px-3 py-2" error={workflowError} actions={workflowRecoveryActions} /> : null}
        {selectedDetailError ? <SsooErrorNotice className="px-3 py-2" error={selectedDetailError} actions={[{ label: '영업기회 다시 조회', onClick: retrySelectedDetail }]} /> : null}
        {accessError ? <SsooErrorNotice className="px-3 py-2" error={accessError} actions={[{ label: '영업기회 권한 다시 조회', onClick: retryAccess }]} /> : null}
        {globalAccessError ? <SsooErrorNotice error={globalAccessError} actions={[{ label: '등록 권한 다시 조회', onClick: retryAccess }]} /> : null}
        {draftBlockReason ? <SsooErrorNotice error={draftBlockReason} actions={[{ label: '권한·상태 다시 조회', onClick: () => { retryAccess(); retrySelectedDetail(); void loadOpportunities(); } }]} /> : null}
        {versionError ? <SsooErrorNotice error={versionError} /> : null}
        {quotePreviewError ? <SsooErrorNotice error={quotePreviewError} actions={[{ label: '견적 후보 다시 조회', onClick: () => void loadQuotePreview() }]} /> : null}
        {quoteWriteError ? <SsooErrorNotice error={quoteWriteError} actions={[{ label: '견적 후보 다시 조회', onClick: () => void loadQuotePreview() }]} /> : null}
        {!query.create && selected ? (
          <div className="flex flex-wrap items-center gap-2" aria-label="영업기회 차수 이동">
            <Button variant="outline" size="sm" disabled={mutationBusy || isVersionLoading || versionIndex <= 0} onClick={() => navigateVersion(versions[versionIndex - 1].id)}>이전 차수</Button>
            <Button variant="outline" size="sm" disabled={mutationBusy || isVersionLoading || versionIndex < 0 || versionIndex >= versions.length - 1} onClick={() => navigateVersion(versions[versionIndex + 1].id)}>다음 차수</Button>
            {!selected.isLatest ? <Button variant="outline" size="sm" disabled={mutationBusy || !versions.length} onClick={() => navigateVersion(versions[versions.length - 1].id)}>최신 차수</Button> : null}
          </div>
        ) : null}
        {sourceReadOnly && sourceDraft ? <p role="status">{selected && !selected.isLatest ? '이전 차수는 조회만 가능합니다.' : selected?.contractCreated ? '계약 전환된 영업기회입니다. 연결 계약을 회수해도 영업기회 확정은 유지됩니다.' : selected?.confirmed ? '확정된 영업기회입니다. 확정취소 후 수정할 수 있습니다.' : '조회 권한으로 열람 중입니다.'}</p> : null}
        {sourceDraft ? (
          <Fragment>
            <OpportunityEditor
              mode={sourceMode}
              draft={sourceDraft}
              readOnly={sourceReadOnly}
              sourceCompatible
              externalFormId={sourceFormId}
              inputBlocked={sourceInputBlocked}
              opportunity={query.create ? undefined : selected ?? undefined}
              saveError={saveError}
              isSaving={isSaving}
              ownerLookupItems={ownerLookupItems}
              ownerLookupSearch={ownerLookupSearch}
              submittedOwnerLookupSearch={submittedOwnerLookupSearch}
              ownerLookupError={ownerLookupError}
              isOwnerLookupLoading={isOwnerLookupLoading}
              onCancel={leaveSource}
              onSave={saveDraft}
              onTextFieldChange={updateDraftTextField}
              onSelectFieldChange={updateDraftSelectField}
              onOwnerUserIdChange={updateDraftOwnerUserId}
              canApplyOwnerUserId={canApplyOwnerUserId}
              onOwnerCandidateSelect={rememberOwnerCandidate}
              onOwnerLookupSearchChange={setOwnerLookupSearch}
              onOwnerLookupSearch={searchOwners}
              onOwnerLookupReload={() => searchOwners(submittedOwnerLookupSearch)}
              onLineChange={updateDraftLine}
              onAddLine={addDraftLine}
              onImportCostLines={importDraftCostLines}
              onRemoveLine={removeDraftLine}
            />
          </Fragment>
        ) : deleteReceipt ? (
          <p role="status">{deleteReceipt.name} 영업기회를 삭제했습니다. 영업기회 현황에서 다른 대상을 선택할 수 있습니다.</p>
        ) : selectedDetailError || loadError ? null : (
          <div className="rounded-lg border border-dashed border-border bg-card px-4 py-16 text-center text-sm text-muted-foreground">
            {isInitialLedgerLoading || isGlobalAccessLoading || isSelectedDetailLoading ? '영업기회 양식을 준비하는 중입니다.' : '조회할 영업기회가 없습니다.'}
          </div>
        )}
        <SourceQuotePreviewDialog
          open={sourceQuotePreviewOpen}
            preview={quoteReadVerified ? quotePreview : null}
            onOpenChange={setSourceQuotePreviewOpen}
          />
        </SsooWorkspaceSection>
      {exitConfirmation}{workflowConfirmation}</SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'contract-document') {
    const confirmedItems = sourceItems.filter((item) => item.confirmed && item.isLatest);
    const documentItem = query.selected
      ? selected?.confirmed && selected.isLatest ? selected : null
      : confirmedItems[0] ?? null;
    const documentOptions = documentItem && !confirmedItems.some(item => item.id === documentItem.id) ? [documentItem, ...confirmedItems] : confirmedItems;
    return (
      <SsooWorkspacePage compact title={'계약서 생성'} contentDataAttributes={{ 'data-source-surface': "contract-document" }}>
        <SsooWorkspaceSection layout="scroll" aria-label="업무 입력 본문">

        <header>
          <h2 className="text-base font-semibold text-foreground">계약서 생성</h2>
          <p className="mt-1 text-xs text-muted-foreground">영업기회 정보를 기반으로 계약서 Word 파일을 생성합니다.</p>
        </header>
        {loadError ? <SsooErrorNotice className="px-3 py-2" error={loadError} actions={[{ label: '영업기회 목록 다시 조회', onClick: () => void loadOpportunities() }]} /> : null}
        {documentItem ? (
          <OpportunityContractDocumentCard
            opportunityId={documentItem.id}
            canGenerate={Boolean(
              opportunityAccess?.opportunityId === documentItem.id
              && opportunityAccess.features.canConfirmOpportunity
            )}
            variant="source"
            opportunities={documentOptions}
            onOpportunitySelect={(opportunityId) => router.replace(buildHref(query, { selected: opportunityId }))}
          />
        ) : (
          <div className="space-y-4 rounded-md border border-dashed border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
            {selectedDetailError ? <SsooErrorNotice error={selectedDetailError} actions={[{ label: '영업기회 다시 조회', onClick: retrySelectedDetail }]} /> : <p>{query.selected ? isReloading || !selected ? '지정한 영업기회를 확인 중이거나 조회할 수 없습니다.' : '지정한 영업기회는 최신 확정 상태가 아니어서 계약서를 생성할 수 없습니다.' : '계약서를 생성할 수 있는 확정 영업기회가 없습니다.'}</p>}
              {query.selected && <Button type="button" variant="outline" onClick={() => router.replace(buildHref(query, { selected: '' }))}>확정 영업기회에서 선택</Button>}
              <Button asChild variant="outline"><a href={`${process.env.NEXT_PUBLIC_DMS_APP_URL?.replace(/\/$/, '') || 'http://localhost:3003'}/settings/system/templates`} target="_blank" rel="noreferrer">DMS 템플릿 관리</a></Button>
            </div>
          )}
        </SsooWorkspaceSection>
      {exitConfirmation}{workflowConfirmation}</SsooWorkspacePage>
    );
  }

  return (
    <SsooWorkspacePage compact scrollBody title={BMS_OPPORTUNITY_WORKSPACE_TITLE} headerSlot={<>
      {quoteResultNotice}
      {loadError ? <SsooErrorNotice className="px-3 py-2" error={loadError} actions={[{ label: '영업기회 목록 다시 조회', onClick: () => void loadOpportunities() }]} /> : null}
      {quotePreviewError ? <SsooErrorNotice error={quotePreviewError} actions={[{ label: '견적 후보 다시 조회', onClick: () => void loadQuotePreview() }]} /> : null}
      {quoteWriteError ? <SsooErrorNotice error={quoteWriteError} actions={[{ label: '견적 후보 다시 조회', onClick: () => void loadQuotePreview() }]} /> : null}
    </>}>
      {workflowError ? (
        <SsooErrorNotice className="px-3 py-2" error={workflowError} actions={workflowRecoveryActions} />
      ) : null}
      {deleteReceipt ? <p role="status">{deleteReceipt.name} 영업기회를 삭제했습니다. {isReloading ? '현재 목록을 확인하는 중입니다.' : '현재 목록이 확인되면 다음 대상을 선택합니다.'}</p> : null}
      {selectedDetailError ? (
        <SsooErrorNotice className="px-3 py-2" error={selectedDetailError} actions={[{ label: '영업기회 다시 조회', onClick: retrySelectedDetail }]} />
      ) : null}
      {versionError ? (
        <SsooErrorNotice className="px-3 py-2" error={versionError} />
      ) : null}
      {historyError ? (
        <SsooErrorNotice className="px-3 py-2" error={historyError} />
      ) : null}

      {accessError ? (
        <SsooErrorNotice className="px-3 py-2" error={accessError} actions={[{ label: '영업기회 권한 다시 조회', onClick: retryAccess }]} />
      ) : null}
      {globalAccessError ? <SsooErrorNotice error={globalAccessError} actions={[{ label: '등록 권한 다시 조회', onClick: retryAccess }]} /> : null}
      {draftBlockReason ? <SsooErrorNotice error={draftBlockReason} actions={[{ label: '권한·상태 다시 조회', onClick: () => { retryAccess(); retrySelectedDetail(); void loadOpportunities(); } }]} /> : null}
      {isReloading ? (
        <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-sm text-ssoo-info">인증된 BMS 원장 데이터를 조회하는 중입니다.</div>
      ) : null}
      <SourceOpportunityListSummary items={currentData.items} />
      <PageHeader
        query={query}
        isOpen={filtersOpen}
        canCreate={globalAccess?.features.canCreateOpportunity === true}
        selected={selected}
        canDelete={Boolean(
          selected
          && opportunityAccess?.opportunityId === selected.id
          && opportunityAccess.features.canEditOpportunity
          && !selected.confirmed
          && selected.isLatest
        )}
        isAccessLoading={isGlobalAccessLoading || isAccessLoading}
        isWorkflowSaving={mutationBusy}
        onOpenChange={setFiltersOpen}
        onCreate={() => void requestExit(openCreateEditor)}
        onDelete={deleteOpportunity}
      />

      <section className="flex-none overflow-hidden rounded-lg border border-border bg-card">
        <div className="flex min-w-0 flex-col">
          <SsooWorkspaceResults><div data-opportunity-workspace-list className="flex min-h-0 min-w-0 flex-1 flex-col">
            <OpportunityTable
              items={pagedItems}
              selectedId={selected?.id ?? null}
              query={query}
              isLoading={isInitialLedgerLoading}
              onOpenDetail={setRequestedDetailId}
            />
          </div></SsooWorkspaceResults>
          <div ref={detailRef} tabIndex={-1} aria-label="선택한 영업기회 상세" className="order-2 min-w-0 border-t">
          {editorMode && draft ? (
            <OpportunityEditor
              mode={editorMode}
              draft={draft}
              inputBlocked={draftBlocked}
              saveError={saveError}
              isSaving={isSaving}
              ownerLookupItems={ownerLookupItems}
              ownerLookupSearch={ownerLookupSearch}
              submittedOwnerLookupSearch={submittedOwnerLookupSearch}
              ownerLookupError={ownerLookupError}
              isOwnerLookupLoading={isOwnerLookupLoading}
              onCancel={() => void requestExit(closeEditor)}
              onSave={saveDraft}
              onTextFieldChange={updateDraftTextField}
              onSelectFieldChange={updateDraftSelectField}
              onOwnerUserIdChange={updateDraftOwnerUserId}
              canApplyOwnerUserId={canApplyOwnerUserId}
              onOwnerCandidateSelect={rememberOwnerCandidate}
              onOwnerLookupSearchChange={setOwnerLookupSearch}
              onOwnerLookupSearch={searchOwners}
              onOwnerLookupReload={() => searchOwners(submittedOwnerLookupSearch)}
              onLineChange={updateDraftLine}
              onAddLine={addDraftLine}
              onImportCostLines={importDraftCostLines}
              onRemoveLine={removeDraftLine}
            />
          ) : (
            <OpportunityDetail
              item={selected}
              query={query}
              versionData={versionData}
              isVersionLoading={isVersionLoading}
              historyData={historyData}
              isHistoryLoading={isHistoryLoading}
              quotePreview={quotePreview}
              isQuotePreviewLoading={isQuotePreviewLoading}
              opportunityAccess={opportunityAccess}
              isAccessLoading={isAccessLoading}
              isWorkflowSaving={mutationBusy}
              isQuoteWorkflowSaving={isQuoteWorkflowSaving}
              isQuoteDmsDraftSaving={isQuoteDmsDraftSaving}
              isQuoteDmsLifecycleExecuting={isQuoteDmsLifecycleExecuting}
              quoteReadVerified={quoteReadVerified}
              quoteInputBlocked={!quoteInputAllowed}
              quoteEditorOwner={quoteEditorOwner}
              quoteEditorKey={JSON.stringify([saveScope.key, selected?.id])}
              onQuoteDirtyChange={onQuoteDirtyChange}
              onQuoteInputChange={onQuoteInputChange}
              onEdit={item => { void requestExit(() => openEditEditor(item)); }}
              onConfirm={(item) => runWorkflowAction(item, 'confirm')}
              onReopen={(item) => runWorkflowAction(item, 'reopen')}
              onRevokeContract={(item) => runWorkflowAction(item, 'revoke-contract')}
              onConvertToContract={convertToContract}
              onAddVersion={addVersion}
              onSaveQuoteWorkflow={saveQuoteWorkflow}
              onCreateQuoteDmsDraft={createQuoteDmsDraft}
              onExecuteQuoteDmsLifecycle={executeQuoteDmsLifecycle}
            />
          )}
          </div>
          <TableFooter
            page={safePage}
            pageSize={pageSize}
            total={currentData.summary.filteredCount}
            onPageChange={setPage}
            onPageSizeChange={(nextSize) => {
              setPageSize(nextSize);
              setPage(1);
            }}
          />
        </div>
      </section>
    {exitConfirmation}{workflowConfirmation}</SsooWorkspacePage>
  );
}

function DashboardOverview({
  data,
  isLoading,
  onRefresh,
  sourceOnly = false,
}: {
  data: BmsDashboardResponse;
  isLoading: boolean;
  onRefresh: () => void;
  sourceOnly?: boolean;
}) {
  const activePipeline = data.pipeline.filter((stage) => stage.status !== 'lost' && stage.status !== 'hold');
  const topActions = data.nextActions.slice(0, 4);
  const source = data.sourceCompatibility;
  const sourceSummary = source.confirmedSummary;
  const sourceStatusDistribution = source.statusDistribution;
  const sourceRecentOpportunities = source.recentOpportunities;

  return (
    <section className="overflow-hidden rounded-lg border border-border bg-card">
      <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-3 border-b border-border bg-muted px-4 py-2">
        <div>
          <h2 className="text-base font-semibold text-foreground">대시보드</h2>
          <p className="mt-1 text-xs text-muted-foreground">영업기회 전체 현황을 한눈에 확인하세요.</p>
        </div>
        {!sourceOnly ? <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {isLoading ? '조회 중' : data.generatedAt ? `기준 ${formatDateTime(data.generatedAt)}` : '요약 대기'}
          </span>
          <Button variant="outline" size="sm" type="button" onClick={onRefresh} disabled={isLoading}>
            <RefreshCw className="h-4 w-4" />
            갱신
          </Button>
        </div> : null}
      </div>

      <div className="space-y-4 p-4" data-source-compatibility="dashboard">
        <SsooWorkspaceSummary label="현황 요약" items={[{ id: 'summary-1', label: "전체 건수", value: `${sourceSummary.totalGroupCount}건`, description: `확정 ${sourceSummary.confirmedLatestCount}건` },
        { id: 'summary-2', label: "확정 매출액", value: formatSourceEok(sourceSummary.revenueTotal), description: `${sourceSummary.revenueTotal.toLocaleString('ko-KR')}원` },
        { id: 'summary-3', label: "확정 이익", value: formatSourceEok(sourceSummary.marginTotal), description: `${sourceSummary.marginTotal.toLocaleString('ko-KR')}원` },
        { id: 'summary-4', label: "확정 이익률", value: `${sourceSummary.marginRate}%`, description: "확정 기준" }]} />

        <div className="grid gap-3 lg:grid-cols-2">
          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">상태별 현황</h3>
            <div className="mt-4 space-y-3">
              {sourceStatusDistribution.map((item) => (
                <div key={item.status} className="flex items-center gap-3 text-sm">
                  <span className="w-16 shrink-0 text-muted-foreground">{item.status}</span>
                  <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                    <div className={`h-full rounded-full ${getSourceStatusBarClass(item.status)}`} style={{ width: `${item.percentage}%` }} />
                  </div>
                  <span className="w-9 shrink-0 text-right font-medium text-foreground">{item.count}건</span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-4">
            <h3 className="text-sm font-semibold text-foreground">최근 영업기회</h3>
            <div className="mt-3 divide-y divide-border">
              {sourceRecentOpportunities.map((item) => (
                <Link key={item.id} href={`/opportunities?sourceSurface=form&selected=${encodeURIComponent(item.id)}`} className="flex items-center justify-between gap-3 py-2 transition-colors hover:bg-ssoo-content-bg">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-foreground">{item.opportunityName}</div>
                    <div className="mt-0.5 truncate text-xs text-muted-foreground">{item.customerName} · {item.ownerName}</div>
                  </div>
                  <span className={`shrink-0 rounded px-2 py-1 text-xs font-medium ${getSourceStatusClass(item.status)}`}>{item.status}</span>
                </Link>
              ))}
              {sourceRecentOpportunities.length === 0 ? (
                <div className="py-8 text-center text-sm text-muted-foreground">최근 영업기회가 없습니다.</div>
              ) : null}
            </div>
          </div>
        </div>
        {!sourceOnly ? <p className="text-xs text-muted-foreground">{source.calculationNotice}</p> : null}
      </div>

      {!sourceOnly ? <div className="border-t border-border bg-muted px-4 py-2">
        <div className="text-xs font-semibold text-foreground">SSOO 운영 지표</div>
        <div className="mt-0.5 text-xs text-muted-foreground">{data.boundaryNotice}</div>
      </div> : null}

      {!sourceOnly ? <div className="grid gap-0 divide-y divide-border xl:grid-cols-[minmax(0,1fr)_360px] xl:divide-x xl:divide-y-0">
        <div className="space-y-4 p-4">
          <SsooWorkspaceSummary label="현황 요약" items={[{ id: 'summary-1', label: "영업기회", value: `${data.opportunitySummary.totalCount}건`, description: formatWon(data.opportunitySummary.totalRevenue) },
          { id: 'summary-2', label: "제안/수주", value: `${data.opportunitySummary.proposalCount}/${data.opportunitySummary.wonCount}건`, description: `손익률 ${data.opportunitySummary.grossMarginRate}%` },
          { id: 'summary-3', label: "계약 원장", value: `${data.contractSummary.totalCount}건`, description: formatWon(data.contractSummary.totalRevenue) },
          { id: 'summary-4', label: "계약 손익", value: `${data.contractSummary.grossMarginRate}%`, description: formatWon(data.contractSummary.totalMargin) }]} />

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>파이프라인</span>
                <span>활성 단계 {activePipeline.reduce((sum, stage) => sum + stage.count, 0)}건</span>
              </div>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(100px,1fr))] gap-2">
                {data.pipeline.map((stage) => (
                  <div key={stage.status} className="rounded-md border border-border px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">{stage.label}</span>
                      <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${getPipelineStatusClass(stage.status)}`}>{stage.count}</span>
                    </div>
                    <div className="mt-2 text-sm font-semibold text-foreground">{formatCurrency(stage.revenueTotal)}</div>
                    <div className="mt-1 truncate text-xs text-muted-foreground">손익 {formatCurrency(stage.marginTotal)}</div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-2 text-xs text-muted-foreground">준비 큐</div>
              <div className="grid gap-2 sm:grid-cols-2">
                {data.queues.map((queue) => (
                  <Link key={queue.key} href={queue.href} className="rounded-md border border-border px-3 py-2 transition-colors hover:bg-ssoo-content-bg">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">{queue.label}</span>
                      <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${getQueueStateClass(queue.state)}`}>{getQueueStateLabel(queue.state)}</span>
                    </div>
                    <div className="mt-2 text-sm font-semibold text-foreground">{queue.readyCount}/{queue.count}건</div>
                    <div className="mt-1 truncate text-xs text-muted-foreground">{queue.description}</div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="p-4">
          <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
            <span>다음 액션</span>
            <span>{topActions.length}건</span>
          </div>
          <div className="space-y-2">
            {topActions.map((action) => (
              <Link key={`${action.kind}-${action.id}`} href={action.href} className="block rounded-md border border-border px-3 py-2 transition-colors hover:bg-ssoo-content-bg">
                <div className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-sm font-semibold text-foreground">{action.title}</span>
                  <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground">{action.statusLabel}</span>
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span className="min-w-0 truncate">{action.customerName} · {action.ownerName}</span>
                  <span className="shrink-0">{formatCurrency(action.amount)}</span>
                </div>
                <div className="mt-1 truncate text-xs text-muted-foreground">{action.nextAction}</div>
              </Link>
            ))}
            {topActions.length === 0 ? (
              <div className="rounded-md border border-dashed border-border px-3 py-6 text-center text-sm text-muted-foreground">표시할 다음 액션이 없습니다.</div>
            ) : null}
          </div>
        </div>
      </div> : null}
    </section>
  );
}

function SourceOpportunityListSummary({ items }: { items: BmsOpportunity[] }) {
  const revenueTotal = items.reduce((sum, item) => sum + getSourceOpportunityRevenue(item), 0);
  const costTotal = items.reduce((sum, item) => sum + getSourceOpportunityCost(item), 0);
  const marginTotal = revenueTotal - costTotal;
  const marginRate = revenueTotal > 0 ? Math.round((marginTotal / revenueTotal) * 100) : 0;

  return (
    <section className="space-y-3" data-source-compatibility="opportunity-list-summary">
      <SsooWorkspaceSummary label="현황 요약" items={[{ id: 'summary-1', label: "전체 건수", value: `${items.length}건`, description: "영업기회 그룹 기준" },
      { id: 'summary-2', label: "예상매출액", value: formatSourceEok(revenueTotal), description: `${revenueTotal.toLocaleString('ko-KR')}원` },
      { id: 'summary-3', label: "예상이익", value: formatSourceEok(marginTotal), description: `${marginTotal.toLocaleString('ko-KR')}원` },
      { id: 'summary-4', label: "평균 이익률", value: `${marginRate}%`, description: "최신차수 기준" }]} />
    </section>
  );
}

function SourceOpportunityListFilters({ query }: { query: OpportunityWorkspaceQuery }) {
  const router = useRouter();
  const isMobileViewport = useSsooMobileViewport();
  const [searchValue, setSearchValue] = useState(query.search);
  const submittedSearch = useRef<string | null>(null);
  useEffect(() => {
    // Earlier router commits must not replace a newer keystroke.
    if (submittedSearch.current !== null && query.search !== submittedSearch.current) return;
    submittedSearch.current = null;
    setSearchValue(query.search);
  }, [query.search]);
  useEffect(() => {
    const restoreSearch = () => {
      submittedSearch.current = null;
      setSearchValue(new URL(window.location.href).searchParams.get('search') ?? '');
    };
    window.addEventListener('popstate', restoreSearch);
    return () => window.removeEventListener('popstate', restoreSearch);
  }, []);
  const update = (patch: Partial<Record<'search' | 'sourceStatus' | 'sort', string>>) => {
    router.replace(buildHref({ ...query, search: searchValue }, { ...patch, selected: '', sourceSurface: 'list', create: '' }), { scroll: false });
  };

  return (
    <SsooWorkspaceDisclosure open={!isMobileViewport} summary={`조회 조건 · ${query.search || "전체 영업기회"} · ${query.sourceStatus === "all" ? "전체 상태" : query.sourceStatus}`}>
    <SsooWorkspaceFilters label="영업기회 조회 조건">
      <SsooWorkspaceFilterField label="고객명, 영업기회명, 담당자 검색" size="wide"><SsooSearchInput
        id="list-search"
        name="bms-opportunity-live-filter-query"
        ariaLabel="고객명, 영업기회명, 담당자 검색"
        intent="data-filter"
        value={searchValue}
        placeholder="고객명, 영업기회명, 담당자 검색"

        onChange={(event) => { submittedSearch.current = event.currentTarget.value; setSearchValue(event.currentTarget.value); update({ search: event.currentTarget.value }); }}
      /></SsooWorkspaceFilterField>
      <SsooWorkspaceFilterField label="영업기회 상태"><NativeSelect
        id="list-status"
        value={query.sourceStatus}
        aria-label="영업기회 상태"

        onChange={(event) => update({ sourceStatus: event.currentTarget.value })}
      >
        <option value="all">전체 상태</option>
        {sourceStatusLabels.map((status) => <option key={status} value={status}>{status}</option>)}
      </NativeSelect></SsooWorkspaceFilterField>
      <SsooWorkspaceFilterField label="영업기회 정렬"><NativeSelect
        id="list-sort"
        value={query.sort}
        aria-label="영업기회 정렬"

        onChange={(event) => update({ sort: event.currentTarget.value })}
      >
        <option value="customer-asc">고객명순</option>
        <option value="revenue-desc">매출액순</option>
        <option value="profit-desc">이익순</option>
      </NativeSelect></SsooWorkspaceFilterField>
    </SsooWorkspaceFilters>
    </SsooWorkspaceDisclosure>
  );
}

function getSourceStatusBadgeVariant(status: BmsSourceOpportunityStatus) {
  if (status === '진행중') return 'success';
  if (status === '계약완료') return 'info';
  if (status === '실패') return 'danger';
  return 'warning';
}

function getSourceStatusClass(status: BmsSourceOpportunityStatus) {
  if (status === '진행중') return 'bg-ssoo-success-bg text-ssoo-success';
  if (status === '계약완료') return 'bg-ssoo-info-bg text-ssoo-info';
  if (status === '실패') return 'bg-ssoo-danger-bg text-ssoo-danger';
  return 'bg-ssoo-warning-bg text-ssoo-warning';
}

function getSourceStatusBarClass(status: BmsSourceOpportunityStatus) {
  if (status === '진행중') return 'bg-ssoo-success';
  if (status === '계약완료') return 'bg-ssoo-info';
  if (status === '실패') return 'bg-ssoo-danger';
  return 'bg-ssoo-warning';
}

function toSourceOpportunityStatus(status: BmsOpportunityStatus): BmsSourceOpportunityStatus {
  if (status === 'proposal') return '진행중';
  if (status === 'won') return '계약완료';
  if (status === 'lost') return '실패';
  return '검토중';
}

function getPipelineStatusClass(status: BmsOpportunityStatus) {
  return statusTone[status] ?? 'bg-muted text-muted-foreground';
}

function getQueueStateLabel(state: BmsDashboardResponse['queues'][number]['state']) {
  if (state === 'ready') {
    return '준비';
  }
  if (state === 'watch') {
    return '확인';
  }
  return '차단';
}

function getQueueStateClass(state: BmsDashboardResponse['queues'][number]['state']) {
  if (state === 'ready') {
    return 'bg-ssoo-success-bg text-ssoo-success';
  }
  if (state === 'watch') {
    return 'bg-ssoo-info-bg text-ssoo-info';
  }
  return 'bg-ssoo-warning-bg text-ssoo-warning';
}

function PageHeader({
  query,
  isOpen,
  canCreate,
  selected,
  canDelete,
  isAccessLoading,
  isWorkflowSaving,
  onOpenChange,
  onCreate,
  onDelete,
}: {
  query: OpportunityWorkspaceQuery;
  isOpen: boolean;
  canCreate: boolean;
  selected: BmsOpportunity | null;
  canDelete: boolean;
  isAccessLoading: boolean;
  isWorkflowSaving: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCreate: () => void;
  onDelete: (item: BmsOpportunity) => void;
}) {
  return (
    <SsooWorkspaceSection surface="panel">
      <div className="flex items-center justify-between px-4 py-2 min-h-[52px] border-b border-border bg-muted">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            disabled={!canCreate || isAccessLoading || isWorkflowSaving}
            onClick={onCreate}
            title={isAccessLoading ? 'BMS 영업기회 권한 확인 중입니다.' : canCreate ? '영업기회 등록 패널 열기' : 'BMS 영업기회 등록 권한이 없습니다.'}
          >
            <Plus className="h-4 w-4" /> 새 영업기회
          </Button>
          <Button
            variant="destructive"
            type="button"
            disabled={!selected || !canDelete || isAccessLoading || isWorkflowSaving}
            title={canDelete
              ? '선택한 최신 미확정 영업기회 삭제'
              : !selected
                ? '삭제할 영업기회를 선택하세요.'
                : selected.confirmed
                  ? '확정된 영업기회는 삭제할 수 없습니다.'
                  : !selected.isLatest
                    ? '이전 차수 영업기회는 삭제할 수 없습니다.'
                    : 'BMS 영업기회 삭제 권한이 없습니다.'}
            onClick={() => selected && onDelete(selected)}
          >
            <Trash2 className="h-4 w-4" /> 삭제
          </Button>
        </div>
        <Button variant="plain" size="plain"
          type="button"
          className="inline-flex h-8 items-center justify-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-ssoo-content-bg"
          aria-expanded={isOpen}
          onClick={() => onOpenChange(!isOpen)}
        >
          {isOpen ? '접기' : '펼치기'} {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </Button>
      </div>

      {isOpen && (
        <form method="get"><SsooWorkspaceFilters>
          <SsooWorkspaceFilterField label="검색" size="wide">
            <SsooSearchInput id="bms-opportunity-search-input" name="search" ariaLabel="영업기회 검색" intent="data-filter" key={`search-${query.search}`} defaultValue={query.search} placeholder="고객사, 건명, 담당자" />
          </SsooWorkspaceFilterField>
          <SsooWorkspaceFilterField label="상태">
            <NativeSelect key={`source-status-${query.sourceStatus}`} name="sourceStatus" defaultValue={query.sourceStatus}>
              <option value="all">전체 상태</option>
              {sourceStatusLabels.map((status) => <option key={status} value={status}>{status}</option>)}
            </NativeSelect>
          </SsooWorkspaceFilterField>
          <SsooWorkspaceFilterField label="정렬">
            <NativeSelect key={`sort-${query.sort}`} name="sort" defaultValue={query.sort}>
              {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </SsooWorkspaceFilterField>
          <div className="ml-auto flex items-center gap-2">
            <Button type="submit">
              <Search className="h-4 w-4" /> 검색
            </Button>
            <Button asChild variant="outline">
              <Link href={BMS_OPPORTUNITY_WORKSPACE_PATH}><RotateCcw className="h-4 w-4" /> 초기화</Link>
            </Button>
          </div>
        </SsooWorkspaceFilters></form>
      )}
    </SsooWorkspaceSection>
  );
}

function OpportunityTable({
  items,
  selectedId,
  query,
  isLoading,
  sourceCompatible = false,
  onOpenDetail,
}: {
  items: BmsOpportunity[];
  selectedId: string | null;
  query: OpportunityWorkspaceQuery;
  isLoading: boolean;
  sourceCompatible?: boolean;
  onOpenDetail?: (id: string) => void;
}) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [versionsByGroup, setVersionsByGroup] = useState<Record<string, BmsOpportunityVersionSummary[]>>({});
  const [loadingGroups, setLoadingGroups] = useState<Record<string, boolean>>({});
  const [versionErrors, setVersionErrors] = useState<Record<string, string>>({});

  const togglePreviousVersions = async (item: BmsOpportunity) => {
    if (expandedGroups[item.groupId]) {
      setExpandedGroups((current) => ({ ...current, [item.groupId]: false }));
      return;
    }

    setExpandedGroups((current) => ({ ...current, [item.groupId]: true }));
    if (versionsByGroup[item.groupId] || loadingGroups[item.groupId]) {
      return;
    }

    setLoadingGroups((current) => ({ ...current, [item.groupId]: true }));
    setVersionErrors((current) => ({ ...current, [item.groupId]: '' }));
    try {
      const response = await fetch(`/api/bms/opportunities/${encodeURIComponent(item.id)}/versions`, {
        cache: 'no-store',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityVersionListResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      setVersionsByGroup((current) => ({
        ...current,
        [item.groupId]: payload.data.versions
          .filter((version) => !version.isLatest)
          .sort((left, right) => right.version - left.version),
      }));
    } catch (error) {
      setVersionErrors((current) => ({
        ...current,
        [item.groupId]: error instanceof Error ? error.message : '이전 차수 조회에 실패했습니다.',
      }));
    } finally {
      setLoadingGroups((current) => ({ ...current, [item.groupId]: false }));
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-md border">
      <div className="min-h-0 flex-1 [&>div]:h-full">
        <Table density="compact" className="w-full min-w-[1440px] caption-bottom" data-source-compatibility="opportunity-list">
          <TableHeader className="sticky top-0 z-10 bg-ssoo-content-bg text-left font-medium text-muted-foreground shadow-sm [&_tr]:border-b">
            <TableRow className="h-9">
              <TableHead className="w-[150px] min-w-[150px]">고객명</TableHead>
              <TableHead className="w-[260px] min-w-[260px]">영업기회명</TableHead>
              <TableHead className="w-[130px] min-w-[130px]">영업담당자</TableHead>
              <TableHead align="right" className="w-[130px] min-w-[130px]">예상매출액</TableHead>
              <TableHead align="right" className="w-[130px] min-w-[130px]">예상원가</TableHead>
              <TableHead align="right" className="w-[120px] min-w-[120px]">예상이익</TableHead>
              <TableHead align="right" className="w-[90px] min-w-[90px]">이익률</TableHead>
              <TableHead className="w-[180px] min-w-[180px]">계약기간</TableHead>
              <TableHead className="w-[100px] min-w-[100px]">상태</TableHead>
              <TableHead className="w-[100px] min-w-[100px]">확정</TableHead>
              <TableHead className="w-[100px] min-w-[100px]">차수</TableHead>
              <TableHead align="center" className="w-[56px] min-w-[56px]">{sourceCompatible ? null : <span className="sr-only">상세</span>}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {items.map((item) => {
              const isExpanded = expandedGroups[item.groupId] === true;
              const previousVersions = versionsByGroup[item.groupId] ?? [];
              return (
                <Fragment key={item.id}>
                  <OpportunityRow
                    item={item}
                    selected={item.id === selectedId}
                    href={buildHref(query, { selected: item.id })}
                    isExpanded={isExpanded}
                    isVersionLoading={loadingGroups[item.groupId] === true}
                    onTogglePreviousVersions={() => void togglePreviousVersions(item)}
                    sourceCompatible={sourceCompatible}
                    onOpen={onOpenDetail ? () => onOpenDetail(item.id) : undefined}
                  />
                  {isExpanded && loadingGroups[item.groupId] ? (
                    <TableRow className="bg-muted">
                      <TableCell layout="empty" className="text-ssoo-info" colSpan={12}>이전 차수를 조회하는 중입니다.</TableCell>
                    </TableRow>
                  ) : null}
                  {isExpanded && versionErrors[item.groupId] ? (
                    <TableRow className="bg-ssoo-danger-bg">
                      <TableCell layout="empty" className="text-ssoo-danger" colSpan={12}><SsooErrorNotice compact error={versionErrors[item.groupId]} /></TableCell>
                    </TableRow>
                  ) : null}
                  {isExpanded ? previousVersions.map((version) => (
                    <PreviousOpportunityVersionRow
                      sourceCompatible={sourceCompatible}
                      key={version.id}
                      version={version}
                      selected={version.id === selectedId}
                      href={buildHref(query, { selected: version.id })}
                      onOpen={onOpenDetail ? () => onOpenDetail(version.id) : undefined}
                    />
                  )) : null}
                </Fragment>
              );
            })}
            {isLoading ? (
              <TableRow>
                <TableCell layout="empty" className="text-center text-ssoo-info" colSpan={12}>
                  인증된 BMS 원장 데이터를 조회하는 중입니다.
                </TableCell>
              </TableRow>
            ) : null}
            {!isLoading && items.length === 0 ? <TableRow><TableCell layout="empty" className="text-center text-muted-foreground" colSpan={12}>검색 결과가 없습니다.</TableCell></TableRow> : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function OpportunityRow({
  item,
  selected,
  href,
  isExpanded,
  isVersionLoading,
  onTogglePreviousVersions,
  sourceCompatible,
  onOpen,
}: {
  item: BmsOpportunity;
  selected: boolean;
  href: string;
  isExpanded: boolean;
  isVersionLoading: boolean;
  onTogglePreviousVersions: () => void;
  sourceCompatible: boolean;
  onOpen?: () => void;
}) {
  const router = useRouter();
  const openRow = () => { router.push(href); onOpen?.(); };
  const sourceStatus = toSourceOpportunityStatus(item.status);
  const confirmationLabel = item.contractCreated ? '계약확정' : item.confirmed ? '확정' : '작성중';
  const revenueTotal = sourceCompatible ? getSourceOpportunityRevenue(item) : item.revenueTotal;
  const costTotal = sourceCompatible ? getSourceOpportunityCost(item) : item.costTotal;
  const marginTotal = revenueTotal - costTotal;
  const marginRate = revenueTotal > 0
    ? sourceCompatible ? Math.round(marginTotal / revenueTotal * 100) : item.marginRate
    : 0;
  const formatAmount = sourceCompatible ? formatSourceListAmount : formatSourceAmount;
  const ownerInitial = item.ownerName.trim().slice(0, 2);
  const cellContent = (children: ReactNode, ariaLabel?: string, align: 'left' | 'center' | 'right' = 'left') => sourceCompatible
    ? children
    : <SsooGridLink asChild align={align} className="w-full text-inherit"><Link href={href} aria-label={ariaLabel}>{children}</Link></SsooGridLink>;

  return (
    <TableRow
      role={sourceCompatible ? 'button' : undefined}
      tabIndex={0}
      onClick={openRow}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openRow();
        }
      }}
      data-active={selected ? 'true' : undefined}
      className={selected ? 'h-9 cursor-pointer border-b bg-ssoo-content-border transition-colors' : 'h-9 cursor-pointer border-b bg-card transition-colors hover:bg-ssoo-sitemap-bg'}
    >
      <TableCell className="whitespace-nowrap text-muted-foreground">{cellContent(item.customerName)}</TableCell>
      <TableCell className="whitespace-nowrap">
        {cellContent(<span className="block max-w-[244px] truncate font-medium text-foreground">{item.opportunityName}</span>)}
      </TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">
                  {/* design/source-fidelity-override:start ref=BMS-REF-01 evidence=BT-27 */}
                  {cellContent(sourceCompatible ? <><span className="mr-1 inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-ssoo-success-bg text-[9px] text-ssoo-success">{ownerInitial}</span>{' '}{item.ownerName || '-'}</> : item.ownerName || '-')}
                  {/* design/source-fidelity-override:end */}
      </TableCell>
      <TableCell className="whitespace-nowrap text-right font-medium text-foreground">{cellContent(formatAmount(revenueTotal), undefined, 'right')}</TableCell>
      <TableCell className="whitespace-nowrap text-right text-muted-foreground">{cellContent(formatAmount(costTotal), undefined, 'right')}</TableCell>
      <TableCell className={`whitespace-nowrap text-right font-medium ${marginTotal>= 0 ?'text-ssoo-info':'text-ssoo-danger'}`}>{cellContent(formatAmount(marginTotal), undefined, 'right')}</TableCell>
      <TableCell className="whitespace-nowrap text-right font-medium text-ssoo-secondary">{cellContent(`${marginRate}%`, undefined, 'right')}</TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground">{cellContent(formatSourceDateRange(item.expectedStartDate, item.expectedEndDate))}</TableCell>
      <TableCell className="whitespace-nowrap">{cellContent(<Badge variant={getSourceStatusBadgeVariant(sourceStatus)}>{sourceStatus}</Badge>)}</TableCell>
      <TableCell className="whitespace-nowrap">{cellContent(<Badge variant={item.confirmed ? 'info' : 'muted'}>{confirmationLabel}</Badge>)}</TableCell>
      <TableCell layout="control" className="whitespace-nowrap text-muted-foreground">
        {item.versionCount > 1 ? (
          <Button variant="outline" size="gridAction" type="button" disabled={isVersionLoading} aria-expanded={isExpanded} onClick={(event) => { event.stopPropagation(); onTogglePreviousVersions(); }}>
            {isExpanded ? '▲' : '▼'} {item.versionCount}차
          </Button>
        ) : `${item.version}차`}
      </TableCell>
      <TableCell className="whitespace-nowrap text-center text-muted-foreground">{cellContent('→', `${item.opportunityName} 상세 조회`, 'center')}</TableCell>
    </TableRow>
  );
}

function PreviousOpportunityVersionRow({ version, selected, href, sourceCompatible, onOpen }: { version: BmsOpportunityVersionSummary; selected: boolean; href: string; sourceCompatible: boolean; onOpen?: () => void }) {
  const totals = sourceCompatible ? version.sourceTotals ?? version : version;
  const formatAmount = sourceCompatible ? formatSourceListAmount : formatSourceAmount;
  const sourceStatus = toSourceOpportunityStatus(version.status);
  const confirmationLabel = version.contractCreated ? '계약확정' : version.confirmed ? '확정' : '작성중';

  return (
    <TableRow onClick={onOpen} className={selected ? 'h-9 border-b bg-ssoo-content-border' : 'h-9 border-b bg-muted'}>
      <TableCell className="whitespace-nowrap text-muted-foreground"><SsooGridLink asChild align="left" className="w-full text-inherit"><Link href={href}>↳ {version.customerName}</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground"><SsooGridLink asChild align="left" className="w-full text-inherit"><Link href={href}>{version.opportunityName}</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground"><SsooGridLink asChild align="left" className="w-full text-inherit"><Link href={href}>{version.ownerName || '-'}</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-right text-muted-foreground"><SsooGridLink asChild align="right" className="w-full text-inherit"><Link href={href}>{formatAmount(totals.revenueTotal)}</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-right text-muted-foreground"><SsooGridLink asChild align="right" className="w-full text-inherit"><Link href={href}>{formatAmount(totals.costTotal)}</Link></SsooGridLink></TableCell>
      <TableCell className={`whitespace-nowrap text-right ${totals.marginTotal>= 0 ?'text-ssoo-info':'text-ssoo-danger'}`}><SsooGridLink asChild align="right" className="w-full text-inherit"><Link href={href}>{formatAmount(totals.marginTotal)}</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-right text-muted-foreground"><SsooGridLink asChild align="right" className="w-full text-inherit"><Link href={href}>{totals.marginRate}%</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground"><SsooGridLink asChild align="left" className="w-full text-inherit"><Link href={href}>{formatSourceDateRange(version.expectedStartDate, version.expectedEndDate)}</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap"><SsooGridLink asChild align="left" className="w-full text-inherit"><Link href={href}><Badge variant={getSourceStatusBadgeVariant(sourceStatus)}>{sourceStatus}</Badge></Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap"><SsooGridLink asChild align="left" className="w-full text-inherit"><Link href={href}><Badge variant="muted">{confirmationLabel}</Badge></Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-muted-foreground"><SsooGridLink asChild align="left" className="w-full text-inherit"><Link href={href}>{version.version}차 (이전)</Link></SsooGridLink></TableCell>
      <TableCell className="whitespace-nowrap text-center text-ssoo-info"><SsooGridLink asChild align="center" className="w-full text-inherit"><Link href={href}>조회 →</Link></SsooGridLink></TableCell>
    </TableRow>
  );
}
function formatSourceAmount(value: number) {
  const absolute = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (absolute >= 100000000) return `${sign}${(absolute / 100000000).toFixed(1)}억`;
  if (absolute >= 10000) return `${sign}${Math.round(absolute / 10000).toLocaleString('ko-KR')}만`;
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

function formatSourceDateRange(start: string, end: string) {
  const short = (value: string) => {
    if (!value) return '-';
    const [year = '', month = '', day = ''] = value.split('-');
    return year && month && day ? `${year.slice(-2)}.${month}.${day}` : '-';
  };
  return `${short(start)}~${short(end)}`;
}

function OpportunityDetail({
  item,
  query,
  versionData,
  isVersionLoading,
  historyData,
  isHistoryLoading,
  quotePreview,
  isQuotePreviewLoading,
  opportunityAccess,
  isAccessLoading,
  isWorkflowSaving,
  isQuoteWorkflowSaving,
  isQuoteDmsDraftSaving,
  isQuoteDmsLifecycleExecuting,
  quoteReadVerified,
  quoteInputBlocked,
  quoteEditorOwner,
  quoteEditorKey,
  onQuoteDirtyChange,
  onQuoteInputChange,
  onEdit,
  onConfirm,
  onReopen,
  onRevokeContract,
  onConvertToContract,
  onAddVersion,
  onSaveQuoteWorkflow,
  onCreateQuoteDmsDraft,
  onExecuteQuoteDmsLifecycle,
}: {
  item: BmsOpportunity | null;
  query: OpportunityWorkspaceQuery;
  versionData: BmsOpportunityVersionListResponse | null;
  isVersionLoading: boolean;
  historyData: BmsOpportunityHistoryListResponse | null;
  isHistoryLoading: boolean;
  quotePreview: BmsOpportunityQuotePreview | null;
  isQuotePreviewLoading: boolean;
  opportunityAccess: BmsOpportunityAccessSnapshot | null;
  isAccessLoading: boolean;
  isWorkflowSaving: boolean;
  isQuoteWorkflowSaving: boolean;
  isQuoteDmsDraftSaving: boolean;
  isQuoteDmsLifecycleExecuting: boolean;
  quoteReadVerified: boolean;
  quoteInputBlocked: boolean;
  quoteEditorOwner: object;
  quoteEditorKey: string;
  onQuoteDirtyChange: (owner: object, dirty: boolean) => void;
  onQuoteInputChange: (owner: object) => void;
  onEdit: (item: BmsOpportunity) => void;
  onConfirm: (item: BmsOpportunity) => void;
  onReopen: (item: BmsOpportunity) => void;
  onRevokeContract: (item: BmsOpportunity) => void;
  onConvertToContract: (item: BmsOpportunity) => void;
  onAddVersion: (item: BmsOpportunity) => void;
  onSaveQuoteWorkflow: (item: BmsOpportunity, request: BmsQuoteWorkflowUpdateRequest) => Promise<BmsOpportunityQuotePreview | null>;
  onCreateQuoteDmsDraft: (item: BmsOpportunity, templateKey: string) => Promise<BmsQuoteDmsDocumentDraft['preview'] | null>;
  onExecuteQuoteDmsLifecycle: (item: BmsOpportunity) => void;
}) {
  const codeLabel = useBmsCodeLabel(['payment_term']);
  const accessFeatures = item && opportunityAccess?.opportunityId === item.id ? opportunityAccess.features : null;
  const canConfirm = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && !item.confirmed && item.status !== 'lost' && item.status !== 'hold' && item.revenueTotal > 0 : false;
  const canReopen = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && item.confirmed : false;
  const canRevokeContract = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && item.confirmed && item.contractCreated && Boolean(item.contractCode) : false;
  const canConvertToContract = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && item.confirmed && !item.contractCreated && item.revenueTotal > 0 : false;
  const canAddVersion = item ? Boolean(accessFeatures?.canAddVersion) && item.isLatest && item.confirmed && !item.contractCreated : false;
  const canEdit = item ? Boolean(accessFeatures?.canEditOpportunity) && !item.confirmed && item.isLatest : false;
  const canEditQuote = item ? Boolean(accessFeatures?.canEditOpportunity) && item.isLatest && !item.contractCreated : false;
  const accessPendingTitle = isAccessLoading ? 'BMS 영업기회 권한 확인 중입니다.' : 'BMS 영업기회 권한이 없습니다.';

  return (
    <aside className="min-h-0 overflow-auto bg-card">
      <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 border-b border-ssoo-content-border bg-ssoo-content-bg px-2 py-1 shadow-sm">
        <h2 className="text-sm font-medium text-muted-foreground">상세 정보</h2>
        {item ? (
          <div className="flex flex-wrap items-center gap-1">
            {item.confirmed ? (
              <Button
                variant="plain"
                size="plain"
                type="button"
                disabled={isWorkflowSaving || !canReopen}
                className="inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
                title={canReopen ? item.contractCreated ? '연결 계약을 회수하고 영업기회 확정 해제' : '확정 해제' : !accessFeatures?.canConfirmOpportunity ? accessPendingTitle : '이전 차수는 확정 해제할 수 없습니다.'}
                onClick={() => onReopen(item)}
              >
                <UnlockKeyhole className="h-3.5 w-3.5" /> 확정 해제
              </Button>
            ) : (
              <Button
                variant="plain"
                size="plain"
                type="button"
                disabled={isWorkflowSaving || !canConfirm}
                className="inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
                title={canConfirm ? '영업기회 확정' : !accessFeatures?.canConfirmOpportunity ? accessPendingTitle : '최신 차수이며 매출이 있는 활성 상태만 확정할 수 있습니다.'}
                onClick={() => onConfirm(item)}
              >
                <LockKeyhole className="h-3.5 w-3.5" /> 확정
              </Button>
            )}
            {item.confirmed ? (
              <Button
                variant="plain"
                size="plain"
                type="button"
                disabled={isWorkflowSaving || !canConvertToContract}
                className="inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
                title={canConvertToContract ? '영업기회 기준 계약 생성' : !accessFeatures?.canConfirmOpportunity ? accessPendingTitle : item.contractCreated ? `계약 ${item.contractCode ?? ''}로 전환되었습니다.` : '최신 확정 영업기회만 계약으로 전환할 수 있습니다.'}
                onClick={() => onConvertToContract(item)}
              >
                <FileCheck2 className="h-3.5 w-3.5" /> 계약 전환
              </Button>
            ) : null}
            {item.contractCreated ? (
              <Button
                variant="plain"
                size="plain"
                type="button"
                disabled={isWorkflowSaving || !canRevokeContract}
                className="inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
                title={canRevokeContract ? '계약 회수 후 영업기회 확정 상태 유지' : !accessFeatures?.canConfirmOpportunity ? accessPendingTitle : !item.contractCode ? '연결 계약 코드를 확인할 수 없습니다.' : '최신 확정 차수의 연결 계약만 회수할 수 있습니다.'}
                onClick={() => onRevokeContract(item)}
              >
                <RotateCcw className="h-3.5 w-3.5" /> 계약 회수
              </Button>
            ) : null}
            <Button
              variant="plain"
              size="plain"
              type="button"
              disabled={isWorkflowSaving || !canAddVersion}
              className="inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
              title={canAddVersion ? '현재 확정 차수를 복사해 새 차수 생성' : !accessFeatures?.canAddVersion ? accessPendingTitle : item.contractCreated ? '계약으로 전환된 영업기회는 차수를 추가할 수 없습니다.' : '최신 확정 차수에서만 차수를 추가할 수 있습니다.'}
              onClick={() => onAddVersion(item)}
            >
              <Plus className="h-3.5 w-3.5" /> 차수 추가
            </Button>
            <Button
              variant="plain"
              size="plain"
              type="button"
              disabled={isWorkflowSaving || !canEdit}
              className="inline-flex h-7 items-center justify-center gap-1 rounded-md px-2 text-xs text-muted-foreground transition-colors hover:bg-card disabled:cursor-not-allowed disabled:opacity-50"
              title={canEdit ? '영업기회 수정' : !accessFeatures?.canEditOpportunity ? accessPendingTitle : item.confirmed ? '확정된 영업기회는 수정할 수 없습니다.' : '이전 차수는 조회만 가능합니다.'}
              onClick={() => onEdit(item)}
            >
              <Pencil className="h-3.5 w-3.5" /> 수정
            </Button>
          </div>
        ) : (
          <ChevronDown className="h-4 w-4 text-muted-foreground" />
        )}
      </div>
      {!item ? (
        <div className="flex min-h-24 items-center justify-center text-sm text-muted-foreground">행을 선택하세요.</div>
      ) : (
        <div className="space-y-4 p-4">
          <div>
            <div className="text-xs text-muted-foreground">OPP-{item.id}</div>
            <h3 className="mt-1 text-base font-bold text-foreground">{item.opportunityName}</h3>
            <p className="mt-1 text-sm text-muted-foreground">{item.customerName}</p>
            {item.contractCreated ? (
              <div className="mt-3 flex min-h-9 items-center justify-between gap-3 rounded-md border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-xs text-ssoo-success">
                <span className="font-medium">계약 전환 완료</span>
                {item.contractCode ? (
                  <Link className="font-semibold text-ssoo-success underline-offset-2 hover:underline" href={`/contracts?selected=${encodeURIComponent(item.contractCode)}`}>
                    {item.contractCode}
                  </Link>
                ) : (
                  <span className="font-semibold">계약 코드 확인 필요</span>
                )}
              </div>
            ) : null}
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <Field label="담당자" value={item.ownerName} />
            <Field label="담당 사용자" value={item.ownerUserId ? `#${item.ownerUserId}` : '-'} />
            <Field label="수신 담당자" value={item.clientContactName ?? '-'} />
            <Field label="상태" value={statusLabels[item.status]} />
            <Field label="지역" value={regionLabels[item.region]} />
            <Field label="차수/확정" value={`${item.version}차/${item.versionCount} · ${item.confirmed ? '확정' : '미확정'}`} />
            <Field label="계약 전환" value={item.contractCreated ? item.contractCode ?? '전환 완료' : '미전환'} />
            <Field label="수금조건" value={item.paymentTermCode && codeLabel('payment_term', item.paymentTermCode) !== item.paymentTermCode ? codeLabel('payment_term', item.paymentTermCode) : formatPaymentTerm(item.paymentTermCode)} />
            <Field label="예상 시작" value={formatDate(item.expectedStartDate)} />
            <Field label="예상 종료" value={formatDate(item.expectedEndDate)} />
            <Field label="매출 원금" value={formatCurrency(item.revenueSubtotal)} />
            <Field label="Special DC" value={formatDiscount(item)} />
            <Field label="최종 매출" value={formatCurrency(item.revenueTotal)} strong />
            <Field label="원가" value={formatCurrency(item.costTotal)} />
            <Field label="손익" value={formatCurrency(item.marginTotal)} strong />
            <Field label="손익률" value={`${item.marginRate}%`} strong />
          </dl>

          <DetailSection title="다음 행동">
            <div className="rounded-md border border-border bg-muted p-3 text-sm text-muted-foreground">{item.nextAction}</div>
          </DetailSection>

          <DetailSection title="견적 후보">
            <QuotePreviewSection
              key={quoteEditorKey}
              owner={quoteEditorOwner}
              onDirtyChange={onQuoteDirtyChange}
              onInputChange={onQuoteInputChange}
              readVerified={quoteReadVerified}
              inputBlocked={quoteInputBlocked}
              preview={quotePreview?.workflow.sourceOpportunityId === item.id ? quotePreview : null}
              isLoading={isQuotePreviewLoading}
              canEdit={canEditQuote}
              isSaving={isQuoteWorkflowSaving}
              isDmsDraftSaving={isQuoteDmsDraftSaving}
              isDmsLifecycleExecuting={isQuoteDmsLifecycleExecuting}
              onSave={(request) => onSaveQuoteWorkflow(item, request)}
              onCreateDmsDraft={(templateKey) => onCreateQuoteDmsDraft(item, templateKey)}
              onExecuteDmsLifecycle={() => onExecuteQuoteDmsLifecycle(item)}
            />
          </DetailSection>

          <DetailSection title="계약서 생성">
            <OpportunityContractDocumentCard
              opportunityId={item.id}
              canGenerate={Boolean(accessFeatures?.canConfirmOpportunity)}
            />
          </DetailSection>

          <DetailSection title="권한">
            {isAccessLoading ? (
              <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-xs text-ssoo-info">권한을 확인하는 중입니다.</div>
            ) : (
              <div className="space-y-2 text-xs text-muted-foreground">
                <BoundaryRow label="조회" value={accessFeatures?.canViewOpportunity ? '허용' : '권한 없음'} />
                <BoundaryRow label="수정" value={accessFeatures?.canEditOpportunity ? '허용' : '권한 없음'} />
                <BoundaryRow label="확정" value={accessFeatures?.canConfirmOpportunity ? '허용' : '권한 없음'} />
                <BoundaryRow label="차수 추가" value={accessFeatures?.canAddVersion ? '허용' : '권한 없음'} />
              </div>
            )}
          </DetailSection>

          <RecordAccessPanel key={item.groupId} targetType="opportunity" targetKey={item.groupId} />

          <DetailSection title="차수 이력">
            {isVersionLoading ? (
              <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-xs text-ssoo-info">차수 목록을 조회하는 중입니다.</div>
            ) : (
              <div className="space-y-1">
                {(versionData?.versions ?? []).map((version) => (
                  <Link
                    key={version.id}
                    href={buildHref(query, { selected: version.id })}
                    className={`flex min-h-8 items-center justify-between rounded-md border px-2 py-1 text-xs transition-colors ${version.id === item.id ? 'border-ssoo-primary bg-ssoo-sitemap-bg text-ssoo-primary' : 'border-border text-muted-foreground hover:bg-muted'}`}
                  >
                    <span className="font-medium">{version.version}차 {version.isLatest ? '최신' : '이전'}</span>
                    <span>{version.confirmed ? '확정' : '미확정'} · {formatCurrency(version.revenueTotal)} · {formatDate(version.updatedAt)}</span>
                  </Link>
                ))}
                {versionData && versionData.versions.length === 0 ? (
                  <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">등록된 차수가 없습니다.</div>
                ) : null}
              </div>
            )}
          </DetailSection>

          <DetailSection title="변경 이력">
            {isHistoryLoading ? (
              <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-xs text-ssoo-info">변경 이력을 조회하는 중입니다.</div>
            ) : (
              <div className="space-y-1">
                {(historyData?.items ?? []).map((history) => (
                  <div key={history.historySeq} className="rounded-md border border-border px-3 py-2 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-foreground">{historyEventLabels[history.eventType] ?? history.eventType} · {history.activity ?? 'ledger'}</span>
                      <span>{formatDateTime(history.eventAt)}</span>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2">
                      <span>{history.version}차 · {statusLabels[history.status]} · {history.confirmed ? '확정' : '미확정'}</span>
                      <span className="font-medium text-foreground">{formatCurrency(history.revenueTotal)} / {history.marginRate}%</span>
                    </div>
                  </div>
                ))}
                {historyData && historyData.items.length === 0 ? (
                  <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">등록된 변경 이력이 없습니다.</div>
                ) : null}
              </div>
            )}
          </DetailSection>

          <DetailSection title="매출 라인">
            <LineTable lines={item.revenueLines} />
          </DetailSection>

          <DetailSection title="원가 라인">
            <LineTable lines={item.costLines} />
          </DetailSection>

          <DetailSection title="업무 경계">
            <div className="space-y-2 text-xs text-muted-foreground">
              <BoundaryRow label="확정" value={!item.isLatest ? '이전 차수 조회 전용' : item.confirmed ? '현재 차수 잠금' : '현재 차수 미확정'} />
              <BoundaryRow label="계약" value={item.contractCreated ? `전환 완료${item.contractCode ? ` · ${item.contractCode}` : ''}` : '확정 후 전환 가능'} />
              <BoundaryRow label="DMS" value={item.dmsLinkStatus === 'draft-created' ? '견적 초안 저장' : item.dmsLinkStatus === 'planned' ? '문서 연결 예정' : '미연결'} />
              <BoundaryRow label="PMS" value={item.pmsHandoffStatus === 'planned' ? '수행 인계 예정' : '미연결'} />
              <BoundaryRow label="Admin" value="계정/권한/법인/조직 참조" />
            </div>
          </DetailSection>
        </div>
      )}
    </aside>
  );
}

function QuotePreviewSection({
  owner,
  onDirtyChange,
  onInputChange,
  inputBlocked,
  readVerified,
  preview,
  isLoading,
  canEdit,
  isSaving,
  isDmsDraftSaving,
  isDmsLifecycleExecuting,
  onSave,
  onCreateDmsDraft,
  onExecuteDmsLifecycle,
}: {
  owner: object;
  onDirtyChange: (owner: object, dirty: boolean) => void;
  onInputChange: (owner: object) => void;
  inputBlocked: boolean;
  readVerified: boolean;
  preview: BmsOpportunityQuotePreview | null;
  isLoading: boolean;
  canEdit: boolean;
  isSaving: boolean;
  isDmsDraftSaving: boolean;
  isDmsLifecycleExecuting: boolean;
  onSave: (request: BmsQuoteWorkflowUpdateRequest) => Promise<BmsOpportunityQuotePreview | null>;
  onCreateDmsDraft: (templateKey: string) => Promise<BmsQuoteDmsDocumentDraft['preview'] | null>;
  onExecuteDmsLifecycle: () => void;
}) {
  const serverDraft = useMemo(() => ({
    workflowStatus: preview?.workflow.workflowStatus ?? 'draft' as BmsQuoteWorkflowStatus,
    clientContactName: preview?.party.clientContactName ?? '',
    issuedAt: preview?.workflow.issuedAt.slice(0, 10) ?? '',
    validUntil: preview?.workflow.validUntil ?? '',
    quoteMemo: preview?.workflow.quoteMemo ?? '',
  }), [preview]);
  const editor = useSsooEditorDraft(serverDraft);
  const templateEditor = useSsooEditorDraft({ selectedTemplateKey: preview?.dmsDocument.templateKey ?? '' });
  const templatePickerBlocked = inputBlocked || !canEdit || isDmsDraftSaving || !preview?.dmsDocument.templateOptions.length;
  const templatePickerScope = useMemo(() => ({ owner, preview, templatePickerBlocked }), [owner, preview, templatePickerBlocked]);
  const [templateChoice, setTemplateChoice] = useState<{ scope: typeof templatePickerScope; key: string } | null>(null);
  const { workflowStatus, clientContactName, issuedAt, validUntil, quoteMemo } = editor.value;
  const { selectedTemplateKey } = templateEditor.value;
  const setWorkflowStatus = (value: BmsQuoteWorkflowStatus) => { onInputChange(owner); editor.setField('workflowStatus', value); };
  const setClientContactName = (value: string) => { onInputChange(owner); editor.setField('clientContactName', value); };
  const setIssuedAt = (value: string) => { onInputChange(owner); editor.setField('issuedAt', value); };
  const setValidUntil = (value: string) => { onInputChange(owner); editor.setField('validUntil', value); };
  const setQuoteMemo = (value: string) => { onInputChange(owner); editor.setField('quoteMemo', value); };
  const setSelectedTemplateKey = (value: string) => { onInputChange(owner); templateEditor.setField('selectedTemplateKey', value); };
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; onDirtyChange(owner, false); }; }, [owner, onDirtyChange]);
  useEffect(() => { onDirtyChange(owner, editor.dirty || templateEditor.dirty); }, [owner, onDirtyChange, editor.dirty, templateEditor.dirty]);
  if (isLoading && !preview) {
    return <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-xs text-ssoo-info">견적 후보를 구성하는 중입니다.</div>;
  }

  if (!preview) {
    return (
      <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
        견적 후보 데이터가 없습니다.
      </div>
    );
  }

  const statusLabel = preview.workflow.previewStatus === 'candidate' ? '후보' : '보류';
  const hasWorkflowChanges = workflowStatus !== preview.workflow.workflowStatus
    || clientContactName.trim() !== (preview.party.clientContactName ?? '')
    || issuedAt !== preview.workflow.issuedAt.slice(0, 10)
    || validUntil !== preview.workflow.validUntil
    || quoteMemo.trim() !== (preview.workflow.quoteMemo ?? '');
  const dmsDocument = preview.dmsDocument;
  const selectedTemplate = dmsDocument.templateOptions.find((option) => option.templateKey === selectedTemplateKey);
  const dmsDraftDisabled = inputBlocked || !canEdit
    || isDmsDraftSaving
    || dmsDocument.readiness !== 'ready'
    || !selectedTemplate?.selectable;
  const dmsLifecycleBlockedReason = dmsDocument.lifecycle.find((step) => step.owner === 'dms' && step.status === 'blocked')?.blockingReasons?.[0];
  const dmsLifecycleDisabled = inputBlocked || !canEdit
    || isDmsLifecycleExecuting
    || isDmsDraftSaving
    || !dmsDocument.latestHandoff
    || Boolean(dmsLifecycleBlockedReason);
  const canPrintQuote = readVerified && preview.workflow.previewStatus === 'candidate' && preview.summary.quoteTotal > 0;

  return (
    <div className="space-y-3">
      {isLoading ? <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-xs text-ssoo-info">견적 후보를 구성하는 중입니다.</div> : null}
      <div className="rounded-md border border-border">
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <div>
            <div className="text-caption-2xs font-semibold uppercase tracking-normal text-muted-foreground">Quotation</div>
            <div className="text-sm font-semibold text-foreground">{preview.workflow.quoteNumber}</div>
          </div>
          <span className="rounded-sm border border-border bg-muted px-2 py-1 text-caption-2xs font-medium text-muted-foreground">
            {statusLabel}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2 px-3 py-3 text-xs text-muted-foreground">
          <BoundaryRow label="수신" value={`${preview.party.customerName} 귀중`} />
          <BoundaryRow label="참조" value={preview.party.clientContactName ?? '-'} />
          <BoundaryRow label="담당" value={preview.party.ownerName} />
          <BoundaryRow label="담당 연락처" value={formatOwnerContactStatus(preview.party.ownerContactStatus)} />
          {preview.party.ownerContact?.displayName && preview.party.ownerContact.displayName !== preview.party.ownerName ? (
            <BoundaryRow label="담당 프로필" value={preview.party.ownerContact.displayName} />
          ) : null}
          {preview.party.ownerContact?.departmentName ? (
            <BoundaryRow label="담당 부서" value={preview.party.ownerContact.departmentName} />
          ) : null}
          {preview.party.ownerContact?.phone ? (
            <BoundaryRow label="담당 Tel" value={preview.party.ownerContact.phone} />
          ) : null}
          {preview.party.ownerContact?.email ? (
            <BoundaryRow label="담당 e-Mail" value={preview.party.ownerContact.email} />
          ) : null}
          <BoundaryRow label="일자" value={formatDate(preview.workflow.issuedAt)} />
          <BoundaryRow label="유효기한" value={formatDate(preview.workflow.validUntil)} />
          <BoundaryRow label="견적 상태" value={quoteWorkflowLabels[preview.workflow.workflowStatus]} />
          <BoundaryRow label="수금조건" value={preview.workflow.paymentTermLabel} />
          <BoundaryRow label="VAT" value={preview.summary.vatNotice} />
          <BoundaryRow label="공급자" value={preview.party.sellerName} />
          <BoundaryRow label="공급자 상태" value={formatSellerInfoStatus(preview.party.sellerInfoStatus)} />
          {preview.party.sellerProfile?.ceoName ? (
            <BoundaryRow label="대표이사" value={preview.party.sellerProfile.ceoName} />
          ) : null}
          {preview.party.sellerProfile?.tel ? (
            <BoundaryRow label="공급자 Tel" value={preview.party.sellerProfile.tel} />
          ) : null}
          {preview.party.sellerProfile?.email ? (
            <BoundaryRow label="공급자 e-Mail" value={preview.party.sellerProfile.email} />
          ) : null}
          {preview.party.sellerProfile?.address ? (
            <BoundaryRow label="공급자 주소" value={preview.party.sellerProfile.address} />
          ) : null}
        </div>
      </div>

      <div className="space-y-2 rounded-md border border-border bg-muted px-3 py-3">
        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1 text-xs text-muted-foreground">
            <span className="font-medium">견적 상태</span>
            <NativeSelect
              value={workflowStatus}
              disabled={inputBlocked || !canEdit || isSaving}
              onChange={(event) => setWorkflowStatus(event.target.value as BmsQuoteWorkflowStatus)}
            >
              {quoteWorkflowOptions.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </NativeSelect>
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            <span className="font-medium">수신 담당자</span>
            <Input
              value={clientContactName}
              disabled={inputBlocked || !canEdit || isSaving}
              maxLength={120}
              onChange={(event) => setClientContactName(event.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            <span className="font-medium">발행 기준일</span>
            <Input
              type="date"
              value={issuedAt}
              disabled={inputBlocked || !canEdit || isSaving}
              onChange={(event) => setIssuedAt(event.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            <span className="font-medium">유효기한</span>
            <Input
              type="date"
              value={validUntil}
              disabled={inputBlocked || !canEdit || isSaving}
              onChange={(event) => setValidUntil(event.target.value)}
            />
          </label>
        </div>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span className="font-medium">견적 메모</span>
          <Textarea
            value={quoteMemo}
            disabled={inputBlocked || !canEdit || isSaving}
            maxLength={1000}
            rows={3}
            onChange={(event) => setQuoteMemo(event.target.value)}
          />
        </label>
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            disabled={inputBlocked || !canEdit || isSaving || !hasWorkflowChanges}
            onClick={async () => {
              if (inputBlocked) return;
              const result = await onSave({
              status: workflowStatus,
              clientContactName: clientContactName.trim() || undefined,
              issuedAt: issuedAt || undefined,
              validUntil: validUntil || undefined,
              quoteMemo: quoteMemo.trim() || undefined,
            });
              if (result && mounted.current) editor.accept({ workflowStatus: result.workflow.workflowStatus, clientContactName: result.party.clientContactName ?? '', issuedAt: result.workflow.issuedAt.slice(0, 10), validUntil: result.workflow.validUntil, quoteMemo: result.workflow.quoteMemo ?? '' });
            }}
          >
            <Save className="h-3.5 w-3.5" /> {isSaving ? '저장 중' : '견적 상태 저장'}
          </Button>
        </div>
      </div>

      <QuotePreviewLineTable
        title="상품 공급 내역"
        emptyLabel="상품 매출 라인이 없습니다."
        lines={preview.productLines}
      />
      <QuotePreviewLineTable
        title="용역 제공 내역"
        emptyLabel="용역 매출 라인이 없습니다."
        lines={preview.serviceLines}
      />

      <div className="space-y-2 rounded-md border border-border bg-muted px-3 py-3 text-xs text-muted-foreground">
        <BoundaryRow label="상품 소계" value={formatWon(preview.summary.productSubtotal)} />
        <BoundaryRow label="용역 소계" value={formatWon(preview.summary.serviceSubtotal)} />
        <BoundaryRow
          label="Special DC"
          value={
            preview.summary.specialDiscountAmount > 0
              ? `-${formatWon(preview.summary.specialDiscountAmount)}`
              : '0원'
          }
        />
        <BoundaryRow label="견적 금액" value={`${formatWon(preview.summary.quoteTotal)} (${preview.summary.vatNotice})`} />
      </div>

      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={!canPrintQuote}
          title={!readVerified ? '현재 견적 후보를 조회한 후 인쇄할 수 있습니다.' : canPrintQuote ? '인쇄용 견적서를 열어 인쇄하거나 PDF로 저장합니다.' : '매출이 있는 활성 영업기회만 견적서를 인쇄할 수 있습니다.'}
          onClick={() => { if (canPrintQuote) openQuotePrintPreview(preview); }}
        >
          <Printer className="h-3.5 w-3.5" /> 인쇄 / PDF 저장
        </Button>
      </div>

      <div className="space-y-3 rounded-md border border-border px-3 py-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-foreground">DMS 견적 초안</div>
            <div className="mt-1 text-caption-2xs text-muted-foreground">{dmsDocument.templateKey}</div>
          </div>
          <span className="rounded-sm border border-border bg-muted px-2 py-1 text-caption-2xs font-medium text-muted-foreground">
            {dmsDocument.readiness === 'ready' ? '저장 가능' : '준비 필요'}
          </span>
        </div>
        <div className="space-y-2 text-xs text-muted-foreground">
          <div className="space-y-1">
            <Dialog open={templateChoice?.scope === templatePickerScope && !templatePickerBlocked} onOpenChange={open => {
              if (!open) setTemplateChoice(null);
              else if (!templatePickerBlocked) setTemplateChoice({ scope: templatePickerScope, key: selectedTemplateKey });
            }}>
              <SsooField label="DOCX 템플릿 선택" group actions={<DialogTrigger asChild><Button type="button" variant="outline" disabled={templatePickerBlocked}>템플릿 선택</Button></DialogTrigger>}>
                {control => <Input {...control} readOnly value={dmsDocument.templateOptions.find(option => option.templateKey === selectedTemplateKey)?.templateName ?? (selectedTemplateKey ? '현재 템플릿 · 후보 확인 필요' : '선택 안 함')} />}
              </SsooField>
              <SsooWorkspaceDialogContent size="workspace">
                <SsooWorkspaceDialogHeader><DialogTitle>DOCX 템플릿 선택</DialogTitle></SsooWorkspaceDialogHeader>
                <SsooWorkspaceDialogBody layout="picker">
                  <SsooWorkspacePicker label="DOCX 템플릿 후보" items={dmsDocument.templateOptions} itemKey={option => option.templateKey}
                    selectedKey={templateChoice?.scope === templatePickerScope ? templateChoice.key : selectedTemplateKey}
                    disabled={templatePickerBlocked}
                    onSelect={option => { if (!templatePickerBlocked && option.selectable && templateChoice?.scope === templatePickerScope) setTemplateChoice({ scope: templatePickerScope, key: option.templateKey }); }}
                    describe={option => ({ title: option.templateName, detail: option.docxFileName ?? 'DOCX binary 없음', status: option.selectable ? '선택 가능' : option.unavailableReason ?? '사용 불가', disabled: !option.selectable, selectLabel: `${option.templateName} 선택` })}
                    empty={{ message: '선택할 템플릿이 없습니다.' }} />
                </SsooWorkspaceDialogBody>
                <SsooWorkspaceDialogFooter>
                  <Button type="button" variant="outline" onClick={() => setTemplateChoice(null)}>취소</Button>
                  <Button type="button" disabled={templatePickerBlocked || templateChoice?.scope !== templatePickerScope || !dmsDocument.templateOptions.some(option => option.templateKey === templateChoice.key && option.selectable)}
                    onClick={() => {
                      if (templatePickerBlocked || templateChoice?.scope !== templatePickerScope || !dmsDocument.templateOptions.some(option => option.templateKey === templateChoice.key && option.selectable)) return;
                      if (templateChoice.key === selectedTemplateKey) { setTemplateChoice(null); return; }
                      setSelectedTemplateKey(templateChoice.key);
                      setTemplateChoice(null);
                    }}>선택 적용</Button>
                </SsooWorkspaceDialogFooter>
              </SsooWorkspaceDialogContent>
            </Dialog>
            {selectedTemplate ? (
              <span className="block text-caption-2xs text-muted-foreground">
                {selectedTemplate.docxFileName ?? 'DOCX binary 없음'} · {selectedTemplate.docxOrigin === 'uploaded' ? '업로드 템플릿' : '자동 생성 템플릿'} · {selectedTemplate.reviewStatus === 'confirmed' ? '검토 확정' : '검토 대기'}
              </span>
            ) : null}
          </div>
          <BoundaryRow label="템플릿" value={formatQuoteTemplateEvidence(dmsDocument.templateEvidence)} />
          <BoundaryRow label="템플릿 경로" value={dmsDocument.templateEvidence.sourcePath ?? dmsDocument.templateEvidence.reason ?? 'DMS registry 확인 필요'} />
          <BoundaryRow label="문서 제목" value={dmsDocument.documentTitle} />
          <BoundaryRow label="초안 경로" value={dmsDocument.savedDraftPath ?? dmsDocument.draftPathHint} />
          <BoundaryRow label="Handoff" value={dmsDocument.latestHandoff ? `${dmsDocument.latestHandoff.status} · #${dmsDocument.latestHandoff.id}` : '미생성'} />
          <BoundaryRow label="문서 변수" value={`${dmsDocument.variables.length}개`} />
          <BoundaryRow label="경계" value={dmsDocument.boundaryNotice} />
        </div>
        <div className="overflow-hidden rounded-md border border-border">
          <div className="border-b border-border bg-ssoo-content-bg px-3 py-2 text-caption-2xs font-semibold text-muted-foreground">DMS 견적 lifecycle</div>
          <div className="divide-y divide-border text-xs">
            {dmsDocument.lifecycle.map((step) => (
              <div key={step.key} className="grid grid-cols-1 gap-1 px-3 py-2 sm:grid-cols-[120px_84px_1fr] sm:gap-2">
                <div className="font-medium text-foreground">{step.label}</div>
                <div className="text-muted-foreground">{formatQuoteLifecycleStatus(step.status)}</div>
                <div className="min-w-0 text-muted-foreground">
                  <div className="truncate">{step.evidencePath ?? step.evidenceLabel}</div>
                  <div className="mt-0.5 text-caption-2xs">{step.note}</div>
                  {(step.key === 'word-export' || step.key === 'pdf-export') && step.status === 'completed' ? (
                    <a
                      href={`/api/bms/opportunities/${encodeURIComponent(dmsDocument.opportunityId)}/quote-dms-artifacts/${step.key}`}
                      download
                      className="mt-1 inline-flex items-center gap-1 font-medium text-ssoo-accent hover:underline"
                    >
                      <Download className="h-3 w-3" /> {step.key === 'word-export' ? 'DOCX 다운로드' : 'PDF 다운로드'}
                    </a>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </div>
        {dmsDocument.blockedReasons.length > 0 ? (
          <div className="space-y-1 rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-xs text-ssoo-warning">
            {dmsDocument.blockedReasons.map((reason) => (
              <p key={reason}>{reason}</p>
            ))}
          </div>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            size="sm"
            disabled={dmsDraftDisabled}
            title={dmsDraftDisabled ? dmsDocument.blockedReasons[0] ?? '견적 DMS 초안 저장 권한 또는 준비 상태를 확인하세요.' : '견적 markdown 초안 저장'}
            onClick={async () => { if (inputBlocked) return; const result = await onCreateDmsDraft(selectedTemplateKey); if (result && mounted.current) templateEditor.accept({ selectedTemplateKey: result.templateKey }); }}
          >
            <FileCheck2 className="h-3.5 w-3.5" /> {isDmsDraftSaving ? '저장 중' : dmsDocument.latestHandoff ? 'DMS 초안 갱신' : 'DMS 초안 저장'}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={dmsLifecycleDisabled}
            title={dmsLifecycleDisabled ? dmsLifecycleBlockedReason ?? '견적 DMS 초안 handoff 생성 후 실행할 수 있습니다.' : 'DMS 견적 artifact 산출 실행'}
            onClick={onExecuteDmsLifecycle}
          >
            <RefreshCw className="h-3.5 w-3.5" /> {isDmsLifecycleExecuting ? '실행 중' : 'DMS 산출 실행'}
          </Button>
        </div>
      </div>

      <div className="space-y-1 text-xs text-muted-foreground">
        {preview.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
        {dmsDocument.unavailableActions.map((action) => (
          <BoundaryRow key={action} label={action} value="미구현" />
        ))}
      </div>
    </div>
  );
}

function formatQuoteTemplateEvidence(templateEvidence: BmsQuoteDmsDocumentPreview['templateEvidence']): string {
  if (templateEvidence.state === 'available') {
    return `${templateEvidence.templateName ?? templateEvidence.templateKey} · ${templateEvidence.status ?? '상태 미확인'}`;
  }
  return `${templateEvidence.templateKey} · ${templateEvidence.state}`;
}

function formatQuoteLifecycleStatus(status: BmsQuoteDmsDocumentPreview['lifecycle'][number]['status']): string {
  if (status === 'completed') {
    return '완료';
  }
  if (status === 'ready') {
    return '준비';
  }
  if (status === 'blocked') {
    return '차단';
  }
  return '대기';
}

function QuotePreviewLineTable({
  title,
  emptyLabel,
  lines,
}: {
  title: string;
  emptyLabel: string;
  lines: BmsQuotePreviewLine[];
}) {
  return (
    <div className="overflow-x-auto rounded-md border border-border">
      <div className="border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">{title}</div>
      <Table density="compact" className="min-w-[560px]">
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-[200px] text-left">항목</TableHead>
            <TableHead align="right" className="w-[64px]  min-w-[64px]">수량</TableHead>
            <TableHead align="right" className="w-[128px]  min-w-[128px]">단가</TableHead>
            <TableHead align="right" className="w-[128px]  min-w-[128px]">금액</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.length === 0 ? (
            <TableRow>
              <TableCell layout="empty" colSpan={4} className="text-center text-muted-foreground">{emptyLabel}</TableCell>
            </TableRow>
          ) : lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell className="text-muted-foreground">
                <div className="font-medium text-foreground">{line.label}</div>
                {line.section === 'service' ? (
                  <div className="mt-1 text-muted-foreground">
                    {[line.department, line.memberName, line.grade].filter(Boolean).join(' / ') || '-'}
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="text-right text-muted-foreground whitespace-nowrap">{line.quantity ?? '-'}</TableCell>
              <TableCell className="text-right text-muted-foreground whitespace-nowrap">{line.unitPrice ? formatWon(line.unitPrice) : '-'}</TableCell>
              <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(line.amount)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function OpportunityEditor({
  mode,
  draft,
  opportunity,
  readOnly = false,
  sourceCompatible = false,
  externalFormId,
  inputBlocked = false,
  saveError,
  isSaving,
  ownerLookupItems,
  ownerLookupSearch,
  submittedOwnerLookupSearch,
  ownerLookupError,
  isOwnerLookupLoading,
  onCancel,
  onSave,
  onTextFieldChange,
  onSelectFieldChange,
  onOwnerUserIdChange,
  canApplyOwnerUserId,
  onOwnerCandidateSelect,
  onOwnerLookupSearchChange,
  onOwnerLookupSearch,
  onOwnerLookupReload,
  onLineChange,
  onAddLine,
  onImportCostLines,
  onRemoveLine,
}: {
  mode: OpportunityEditorMode;
  draft: OpportunityDraft;
  opportunity?: BmsOpportunity;
  readOnly?: boolean;
  sourceCompatible?: boolean;
  externalFormId?: string;
  inputBlocked?: boolean;
  saveError: string | null;
  isSaving: boolean;
  ownerLookupItems: BmsOpportunityOwnerLookupItem[];
  ownerLookupSearch: string;
  submittedOwnerLookupSearch: string;
  ownerLookupError: string | null;
  isOwnerLookupLoading: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
  onTextFieldChange: (field: OpportunityDraftTextField, value: string) => void;
  onSelectFieldChange: (field: OpportunityDraftSelectField, value: string) => void;
  onOwnerUserIdChange: (ownerUserId: string, ownerName?: string) => boolean;
  canApplyOwnerUserId: (ownerUserId: string, ownerName?: string) => boolean;
  onOwnerCandidateSelect: (ownerUserId: string) => boolean;
  onOwnerLookupSearchChange: (value: string) => void;
  onOwnerLookupSearch: (value: string) => void;
  onOwnerLookupReload: () => void;
  onLineChange: (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => void;
  onAddLine: (kind: OpportunityDraftLineKind, category?: BmsOpportunityLineCategory) => void;
  onImportCostLines: (lines: VendorQuoteCostLine[]) => void;
  onRemoveLine: (kind: OpportunityDraftLineKind, index: number) => void;
}) {
  const fieldId = useId();
  const commonCodes = useBmsCommonCodeOptions(['biz_type', 'group_type', 'payment_term', 'labor_grade']);
  const gradeOptions = commonCodes.options.labor_grade ?? [];
  const laborPrices = useBmsLaborUnitPriceLookup(draft.expectedContractDate, '예상 계약일자', !readOnly);
  const [laborPriceNotice, setLaborPriceNotice] = useState<string | null>(null);
  // 내부인력 단가 연도를 정하려면 예상 계약일자가 먼저 있어야 한다.
  const addLine = (kind: OpportunityDraftLineKind, category?: BmsOpportunityLineCategory) => {
    if (!laborPrices.hasBaseDate) {
      showSsooErrorAlert('예상 계약일자를 먼저 작성해야 합니다.');
      return;
    }
    onAddLine(kind, category);
  };
  // 등급을 바꾸면 기준 연도의 내부인력 단가로 단가를 다시 채운다(직접 고친 단가도 덮어씀).
  const changeLine = (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => {
    const line = draft[kind][index];
    if (!line || patch.grade === undefined || patch.grade === line.grade) {
      onLineChange(kind, index, patch);
      return;
    }
    const gradeLabel = gradeOptions.find((option) => option.value === patch.grade)?.label ?? patch.grade;
    const resolved = laborPrices.resolveGradePrice(kind === 'costLines' ? 'cost' : 'revenue', line, patch.grade, gradeLabel);
    setLaborPriceNotice(resolved.notice);
    onLineChange(kind, index, { ...patch, ...resolved.patch });
  };
  const laborPriceNoticeView = laborPriceNotice ? <SsooErrorNotice as="p" compact error={laborPriceNotice} /> : null;
  const vendorQuoteImport = readOnly ? undefined : <VendorQuoteImportButton endpoint="/bms/opportunities/vendor-quote-extract" onApply={onImportCostLines} />;
  const businessTypeOptions = withCurrentCodeOption(commonCodes.options.biz_type ?? [], draft.businessType);
  const groupTypeOptions = withCurrentCodeOption(commonCodes.options.group_type ?? [], draft.industryLine);
  const paymentOptions = withCurrentCodeOption(
    commonCodes.options.payment_term ?? (commonCodes.error ? Object.entries(paymentTermLabels).map(([value, label]) => ({ value, label })) : []),
    draft.paymentTermCode,
    commonCodes.allOptions.payment_term?.find((option) => option.value === draft.paymentTermCode)?.label ?? formatPaymentTerm(draft.paymentTermCode),
  );
  const revenueSubtotal = sumDraftLines(draft.revenueLines);
  const specialDiscountAmount = getDraftDiscountAmount(
    revenueSubtotal,
    draft.specialDiscountType,
    draft.specialDiscountValue,
  );
  const revenueTotal = revenueSubtotal - specialDiscountAmount;
  const costTotal = sumDraftLines(draft.costLines);
  const marginTotal = revenueTotal - costTotal;
  const marginRate = revenueTotal > 0 ? Math.round((marginTotal / revenueTotal) * 1000) / 10 : 0;
  const ownerLookupStateText = isOwnerLookupLoading
    ? '조회 중'
    : `${ownerLookupItems.length.toLocaleString('ko-KR')}명`;
  const [ownerDialogOpen, setOwnerDialogOpen] = useState(false);
  const ownerTrigger = useRef<HTMLButtonElement>(null);
  const [pendingOwnerId, setPendingOwnerId] = useState('');
  const [pendingOwnerName, setPendingOwnerName] = useState('');
  const ownerSearchControls = <SsooEntitySearch label="영업담당자" query={ownerLookupSearch} onQueryChange={onOwnerLookupSearchChange} onSearch={onOwnerLookupSearch} disabled={readOnly || inputBlocked || isOwnerLookupLoading} placeholder="이름, 계정, 이메일, 소속" />;
  const ownerLookupRange = <div className="space-y-1 text-sm text-muted-foreground"><p>한 번에 최대 50명까지 조회합니다.</p>{!isOwnerLookupLoading && !ownerLookupError ? <><p>조회 조건: {submittedOwnerLookupSearch || '검색어 없음'}</p>{ownerLookupItems.length === 50 ? <p>조건에 맞는 다른 담당자가 있을 수 있습니다. 계정이나 이메일로 범위를 좁혀 검색하세요.</p> : null}</> : null}</div>;

  const selectedOwner = ownerLookupItems.find(item => item.userId === draft.ownerUserId);
  const missingOwnerState = isOwnerLookupLoading ? '담당자 조회 중' : ownerLookupError ? '담당자 조회 미확인' : '검색 결과 밖';
  const ownerDisplayValue = draft.ownerUserId
    ? selectedOwner ? formatOwnerLookupLabel(selectedOwner) : `${draft.ownerName || '현재 담당자'} · ${missingOwnerState}`
    : draft.ownerName ? `${draft.ownerName} · 사용자 연결 없음` : '연결 안 함';
  const ownerPicker = <>
    <SsooField group label={sourceCompatible ? '영업담당자 *' : '담당 사용자'} htmlFor={`${fieldId}-owner-user`} span={sourceCompatible ? undefined : 'full'}
      actions={<div className="flex flex-wrap gap-2">
      <Button ref={ownerTrigger} variant="outline" type="button" disabled={readOnly || inputBlocked} onClick={() => { setPendingOwnerId(draft.ownerUserId); setPendingOwnerName(draft.ownerName); setOwnerDialogOpen(true); onOwnerLookupReload(); }}><Search className="h-3.5 w-3.5" /> 담당자 선택</Button>
      <Button variant="outline" type="button" disabled={readOnly || inputBlocked || !draft.ownerUserId} onClick={() => onOwnerUserIdChange('')}>사용자 연결 해제</Button>
    </div>}
      hint={<>{draft.ownerUserId ? <SsooWorkspaceDisclosure summary="현재 담당자 연결 정보"><p>사용자 번호: {draft.ownerUserId}</p></SsooWorkspaceDisclosure> : null}
    {ownerLookupError ? <SsooErrorNotice as="p" compact error={ownerLookupError} actions={[{ label: '담당자 다시 조회', onClick: onOwnerLookupReload }]} /> : <span role={isOwnerLookupLoading ? 'status' : undefined} className="text-xs text-muted-foreground">{ownerLookupStateText}</span>}</>}>
      {control => <Input {...control} readOnly value={ownerDisplayValue} title={ownerDisplayValue} />}
    </SsooField>
                      <Dialog open={ownerDialogOpen} onOpenChange={setOwnerDialogOpen}>
                        <SsooWorkspaceDialogContent size="detail" aria-describedby={undefined} returnFocus={() => ownerTrigger.current}>
                        <SsooWorkspaceDialogHeader><DialogTitle>영업담당자 선택</DialogTitle></SsooWorkspaceDialogHeader>
                        <SsooWorkspaceDialogBody layout="picker">
                        <SsooWorkspacePicker columnLabels={{ title: '담당자', detail: '소속·계정·이메일', status: '상태' }} label="영업담당자 후보" items={ownerLookupItems} itemKey={item => item.userId}
                          filters={ownerSearchControls} footer={ownerLookupRange}
                          showSelection selectionSummary={pendingOwnerId ? { title: pendingOwnerName || '담당자', status: !ownerLookupItems.some(item => item.userId === pendingOwnerId) ? '검색 결과 밖' : undefined } : undefined}
                          selectedKey={pendingOwnerId} onSelect={item => { if (!inputBlocked && !readOnly && !isOwnerLookupLoading && !ownerLookupError && onOwnerCandidateSelect(item.userId)) { setPendingOwnerId(item.userId); setPendingOwnerName(getOwnerLookupDisplayName(item)); } }}
                          loading={isOwnerLookupLoading} error={ownerLookupError}
                          errorActions={[{ label: '담당자 다시 조회', onClick: onOwnerLookupReload }]}
                          disabled={inputBlocked || readOnly || isOwnerLookupLoading || Boolean(ownerLookupError)}
                          empty={{ message: '검색 결과가 없습니다.' }}
                          describe={item => ({ title: getOwnerLookupDisplayName(item), detail: [item.primaryOrganizationName || item.departmentCode, item.loginId ? `@${item.loginId}` : '', item.email].filter(Boolean).join(' · '), selectLabel: `${formatOwnerLookupLabel(item)} 선택` })} />
                        <Button type="button" variant="outline" disabled={inputBlocked || readOnly} onClick={() => { setPendingOwnerId(''); setPendingOwnerName(''); }}>선택 안함</Button>
                        {!ownerLookupError ? <p className="text-sm text-muted-foreground">{isOwnerLookupLoading ? '조회 중' : ownerLookupItems.length ? ownerLookupStateText : '검색 결과가 없습니다.'}</p> : null}
                        </SsooWorkspaceDialogBody>
                        <SsooWorkspaceDialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOwnerDialogOpen(false)}>취소</Button>
                            <Button type="button" disabled={isOwnerLookupLoading || Boolean(ownerLookupError) || inputBlocked || readOnly || !canApplyOwnerUserId(pendingOwnerId, pendingOwnerName)} onClick={() => { if (inputBlocked || readOnly) return; if (onOwnerUserIdChange(pendingOwnerId, pendingOwnerName)) setOwnerDialogOpen(false); }}>선택 확인</Button>
                          </SsooWorkspaceDialogFooter>
                        </SsooWorkspaceDialogContent>
                    </Dialog>
  </>;

  if (sourceCompatible) {
    return (
      <aside className="min-h-0 bg-card">
        <form id={externalFormId}
          className="flex min-h-full flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (!readOnly && !inputBlocked) void onSave();
          }}
        >
          <fieldset disabled={readOnly || inputBlocked} className="min-w-0 space-y-5 disabled:opacity-100">
            {saveError ? (
              <SsooErrorNotice className="gap-2 px-3 py-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </SsooErrorNotice>
            ) : null}

            <SsooFormGrid columns={2}>
              <BusinessOrganizationField value={draft.ownerOrganizationId} onChange={value => onTextFieldChange('ownerOrganizationId', value)} readOnly={readOnly || mode !== 'create'} autoSelect={mode === 'create'} />
              {mode === 'create' ? <ExecutionTeamField divisionId={draft.ownerOrganizationId} value={draft.executionOrgId} onChange={value => onTextFieldChange('executionOrgId', value)} readOnly={readOnly} /> : null}
              <SourceEditorField label="고객명 *" htmlFor={`${fieldId}-customer`}>
                <Input id={`${fieldId}-customer`} required placeholder="고객사명 입력" value={draft.customerName} onChange={(event) => onTextFieldChange('customerName', event.target.value)} />
              </SourceEditorField>
              <SourceEditorField label="영업기회명 *" htmlFor={`${fieldId}-opportunity-name`}>
                <Input id={`${fieldId}-opportunity-name`} required placeholder="영업기회 제목 입력" value={draft.opportunityName} onChange={(event) => onTextFieldChange('opportunityName', event.target.value)} />
              </SourceEditorField>
              <SourceEditorField label="고객사 담당자" htmlFor={`${fieldId}-client-contact`}>
                <Input id={`${fieldId}-client-contact`} placeholder="고객사 담당자명 입력" value={draft.clientContactName} onChange={(event) => onTextFieldChange('clientContactName', event.target.value)} />
              </SourceEditorField>
              {ownerPicker}
              <SourceEditorField label="상태" htmlFor={`${fieldId}-status`}>
                <NativeSelect id={`${fieldId}-status`} value={draft.status} onChange={(event) => onSelectFieldChange('status', event.target.value)}>
                  {Object.entries(sourceFormStatusLabels).map(([value, label]) => <option key={value} value={value}>{opportunity?.contractCreated && value === draft.status ? '계약확정' : label}</option>)}
                </NativeSelect>
              </SourceEditorField>
              <SourceEditorField label="수금조건" htmlFor={`${fieldId}-payment`}>
                <NativeSelect id={`${fieldId}-payment`} value={draft.paymentTermCode} onChange={(event) => onSelectFieldChange('paymentTermCode', event.target.value)}>
                  <option value="">선택</option>
                  {paymentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </SourceEditorField>
              <SourceEditorField label="사업구분 *" htmlFor={`${fieldId}-business-type`}>
                <NativeSelect id={`${fieldId}-business-type`} required value={draft.businessType} onChange={(event) => onTextFieldChange('businessType', event.target.value)}>
                  <option value="">선택</option>
                  {businessTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </SourceEditorField>
              <SourceEditorField label="계열구분" htmlFor={`${fieldId}-group-type`}>
                <NativeSelect id={`${fieldId}-group-type`} value={draft.industryLine} onChange={(event) => onTextFieldChange('industryLine', event.target.value)}>
                  <option value="">선택</option>
                  {groupTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </SourceEditorField>
              <SourceEditorField label="국내/해외" htmlFor={`${fieldId}-region`}>
                <NativeSelect id={`${fieldId}-region`} value={draft.region} onChange={(event) => onSelectFieldChange('region', event.target.value)}>
                  {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </NativeSelect>
              </SourceEditorField>
              <SourceEditorField label="예상 계약일자 *" htmlFor={`${fieldId}-expected-contract-date`}>
                <Input id={`${fieldId}-expected-contract-date`} type="date" required value={draft.expectedContractDate} onChange={(event) => onTextFieldChange('expectedContractDate', event.target.value)} />
              </SourceEditorField>
            </SsooFormGrid>

            <EditorSection title="예상계약기간" semanticLabel>
              <SsooFormGrid>
                <SsooField label="예상 시작일" htmlFor={`${fieldId}-expected-start`}><Input id={`${fieldId}-expected-start`} type="date" value={draft.expectedStartDate} onChange={(event) => onTextFieldChange('expectedStartDate', event.target.value)} /></SsooField>
                <SsooField label="예상 종료일" htmlFor={`${fieldId}-expected-end`}><Input id={`${fieldId}-expected-end`} type="date" value={draft.expectedEndDate} onChange={(event) => onTextFieldChange('expectedEndDate', event.target.value)} /></SsooField>
              </SsooFormGrid>
              {draft.expectedStartDate && draft.expectedEndDate && draft.expectedEndDate < draft.expectedStartDate
                ? <SsooErrorNotice compact className="mt-2" error={formatDraftDuration(draft.expectedStartDate, draft.expectedEndDate)} />
                : <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">기간: {formatDraftDuration(draft.expectedStartDate, draft.expectedEndDate)}</p>}
            </EditorSection>

            <SourceEditorField label="다음 행동" htmlFor={`${fieldId}-next-action`}>
              <Textarea id={`${fieldId}-next-action`} value={draft.nextAction} onChange={(event) => onTextFieldChange('nextAction', event.target.value)} />
            </SourceEditorField>

            {laborPriceNoticeView}
            {/* 원가 행의 매출 연동이 매출 행을 만들므로 원가를 먼저 입력한다. 조회 전용(잠긴 fieldset)에서는 탭 대신 모든 구분을 펼친다. */}
            <LineEditorGroups
              title="예상원가"
              kind="costLines"
              lines={draft.costLines}
              action={vendorQuoteImport}
              groups={[
                { category: 'product', label: '상품원가' },
                { category: 'internal-cost', label: '내부용역원가' },
                { category: 'external-cost', label: '외부용역원가' },
              ]}
              onAddLine={addLine}
              onLineChange={changeLine}
              onRemoveLine={onRemoveLine}
              gradeOptions={gradeOptions}
              sourceCompatible
              tabbed={!readOnly}
            />
            <LineEditorGroups
              title="예상매출액 *"
              kind="revenueLines"
              lines={draft.revenueLines}
              groups={[{ category: 'product', label: '상품매출' }, { category: 'service', label: '용역매출' }]}
              onAddLine={addLine}
              onLineChange={changeLine}
              onRemoveLine={onRemoveLine}
              gradeOptions={gradeOptions}
              sourceCompatible
              tabbed={!readOnly}
            />

            <EditorSection title="Special DC 및 예상 손익">
              <SsooFormGrid>
                <SsooField label="Special DC 방식" htmlFor={`${fieldId}-discount-type`}>
                  <NativeSelect id={`${fieldId}-discount-type`} value={draft.specialDiscountType} onChange={(event) => onSelectFieldChange('specialDiscountType', event.target.value)}>
                    {Object.entries(discountTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </NativeSelect>
                </SsooField>
                <SsooField label={draft.specialDiscountType === 'rate' ? 'Special DC (%)' : 'Special DC (원)'} htmlFor={`${fieldId}-discount-value`}>
                  <Input id={`${fieldId}-discount-value`} type="number" min="0" max={draft.specialDiscountType === 'rate' ? 100 : undefined} step={draft.specialDiscountType === 'rate' ? '0.01' : '1'} value={draft.specialDiscountValue} onChange={(event) => onTextFieldChange('specialDiscountValue', event.target.value)} />
                </SsooField>
              </SsooFormGrid>
              <p className="mt-2 text-xs text-muted-foreground">금액은 원 단위로, 수량·할인율은 소수 둘째 자리까지 계산합니다. 할인은 매출액 한도 내에서 적용됩니다.</p>
              {draft.specialDiscountType === 'rate' && parseDraftNumber(draft.specialDiscountValue) > 100
                ? <SsooErrorNotice compact error="특별할인율은 0 이상 100 이하의 숫자여야 합니다." /> : null}
              <dl className="mt-4 grid gap-2 sm:grid-cols-3">
                <Field label="할인 전 매출" value={formatWon(revenueSubtotal)} />
                <Field label="적용 할인" value={formatWon(specialDiscountAmount)} />
                <Field label="예상매출" value={formatWon(revenueTotal)} />
                <Field label="예상원가" value={formatWon(costTotal)} />
                <Field label="예상이익" value={`${formatWon(marginTotal)} · ${sourceCompatible ? revenueTotal > 0 ? Math.round(marginTotal / revenueTotal * 100) : 0 : marginRate}%`} strong />
              </dl>
            </EditorSection>
          </fieldset>

        </form>
      </aside>
    );
  }

  return (
    <aside className="min-h-0 overflow-auto bg-card">
      <form
        className="flex min-h-full flex-col"
        onSubmit={(event) => {
          event.preventDefault();
          if (!readOnly && !inputBlocked) void onSave();
        }}
      >
        <div className="flex min-h-9 flex-wrap items-center justify-between gap-2 border-b border-ssoo-content-border bg-ssoo-content-bg px-2 py-1 shadow-sm">
          <h2 className="text-sm font-medium text-muted-foreground">{mode === 'create' ? '영업기회 등록' : readOnly ? '영업기회 조회' : '영업기회 수정'}</h2>
          <div className="flex items-center gap-1">
            <Button variant="plain" size="plain" type="button" className="h-7 px-2 text-xs" onClick={onCancel}>
              <X className="h-3.5 w-3.5" /> {readOnly ? '목록' : '취소'}
            </Button>
            {!readOnly ? <Button size="sm" type="submit" disabled={isSaving || inputBlocked}>
              <Save className="h-3.5 w-3.5" /> {isSaving ? '저장 중' : '저장'}
            </Button> : null}
          </div>
        </div>

        <fieldset disabled={readOnly || inputBlocked} className="min-w-0 space-y-4 p-4 disabled:opacity-100">
          {saveError ? (
            <SsooErrorNotice className="gap-2 px-3 py-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </SsooErrorNotice>
          ) : null}

          <EditorSection title="기본 정보">
            <SsooFormGrid>
              <BusinessOrganizationField value={draft.ownerOrganizationId} onChange={value => onTextFieldChange('ownerOrganizationId', value)} readOnly={readOnly || mode !== 'create'} autoSelect={mode === 'create'} />
              {mode === 'create' ? <ExecutionTeamField divisionId={draft.ownerOrganizationId} value={draft.executionOrgId} onChange={value => onTextFieldChange('executionOrgId', value)} readOnly={readOnly} /> : null}
            </SsooFormGrid>
            <SsooFormGrid columns={2}>
              <EditorField label="고객사">
                <Input required value={draft.customerName} onChange={(event) => onTextFieldChange('customerName', event.target.value)} />
              </EditorField>
              <EditorField label="담당자">
                <Input required value={draft.ownerName} onChange={(event) => onTextFieldChange('ownerName', event.target.value)} />
              </EditorField>
              <EditorField label="수신 담당자">
                <Input value={draft.clientContactName} onChange={(event) => onTextFieldChange('clientContactName', event.target.value)} />
              </EditorField>
              {ownerPicker}
              <EditorField label="영업기회명" span="full">
                <Input required value={draft.opportunityName} onChange={(event) => onTextFieldChange('opportunityName', event.target.value)} />
              </EditorField>
              <EditorField label="사업구분">
                {businessTypeOptions.length ? (
                  <NativeSelect required value={draft.businessType} onChange={(event) => onTextFieldChange('businessType', event.target.value)} data-testid="opportunity-business-type-code">
                    <option value="">선택</option>
                    {businessTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </NativeSelect>
                ) : <Input required value={draft.businessType} onChange={(event) => onTextFieldChange('businessType', event.target.value)} />}
              </EditorField>
              <EditorField label="계열/산업">
                {groupTypeOptions.length ? (
                  <NativeSelect value={draft.industryLine} onChange={(event) => onTextFieldChange('industryLine', event.target.value)} data-testid="opportunity-group-type-code">
                    <option value="">선택</option>
                    {groupTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </NativeSelect>
                ) : <Input value={draft.industryLine} onChange={(event) => onTextFieldChange('industryLine', event.target.value)} />}
              </EditorField>
              <EditorField label="지역">
                <NativeSelect value={draft.region} onChange={(event) => onSelectFieldChange('region', event.target.value)}>
                  {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </NativeSelect>
              </EditorField>
              <EditorField label="상태">
                <NativeSelect value={draft.status} onChange={(event) => onSelectFieldChange('status', event.target.value)}>
                  {Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </NativeSelect>
              </EditorField>
              <EditorField label="우선순위">
                <NativeSelect value={draft.priority} onChange={(event) => onSelectFieldChange('priority', event.target.value)}>
                  {Object.entries(priorityLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </NativeSelect>
              </EditorField>
              <EditorField label="수금조건">
                <NativeSelect value={draft.paymentTermCode} onChange={(event) => onSelectFieldChange('paymentTermCode', event.target.value)}>
                  <option value="">선택</option>
                  {paymentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </NativeSelect>
              </EditorField>
              {commonCodes.error ? <SsooFormRegion><SsooErrorNotice as="p" compact>{commonCodes.error} 기존 입력 방식을 유지합니다.</SsooErrorNotice></SsooFormRegion> : null}
              <EditorField label="Special DC 방식">
                <NativeSelect value={draft.specialDiscountType} onChange={(event) => onSelectFieldChange('specialDiscountType', event.target.value)}>
                  {Object.entries(discountTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </NativeSelect>
              </EditorField>
              <EditorField label={draft.specialDiscountType === 'rate' ? 'Special DC (%)' : 'Special DC (원)'}>
                <Input
                  type="number"
                  min="0"
                  max={draft.specialDiscountType === 'rate' ? 100 : undefined}
                  step={draft.specialDiscountType === 'rate' ? 0.01 : 1}
                  value={draft.specialDiscountValue}
                  className="text-right"
                  placeholder="0"
                  onChange={(event) => onTextFieldChange('specialDiscountValue', event.target.value)}
                />
              </EditorField>
              <EditorField label="예상 계약일자 *">
                <Input type="date" required value={draft.expectedContractDate} onChange={(event) => onTextFieldChange('expectedContractDate', event.target.value)} />
              </EditorField>
              <EditorField label="예상 시작">
                <Input type="date" value={draft.expectedStartDate} onChange={(event) => onTextFieldChange('expectedStartDate', event.target.value)} />
              </EditorField>
              <EditorField label="예상 종료">
                <Input type="date" value={draft.expectedEndDate} onChange={(event) => onTextFieldChange('expectedEndDate', event.target.value)} />
              </EditorField>
              <EditorField label="다음 행동" span="full">
                <Textarea value={draft.nextAction} onChange={(event) => onTextFieldChange('nextAction', event.target.value)} />
              </EditorField>
            </SsooFormGrid>
          </EditorSection>

          {laborPriceNoticeView}
          <LineEditorGroups
            title="매출 라인"
            kind="revenueLines"
            lines={draft.revenueLines}
            groups={[
              { category: 'product', label: '상품 매출' },
              { category: 'service', label: '용역 매출' },
            ]}
            onAddLine={addLine}
            onLineChange={changeLine}
            onRemoveLine={onRemoveLine}
            gradeOptions={gradeOptions}
          />

          <LineEditorGroups
            title="원가 라인"
            kind="costLines"
            lines={draft.costLines}
            action={vendorQuoteImport}
            groups={[
              { category: 'product', label: '상품 원가' },
              { category: 'internal-cost', label: '내부용역 원가' },
              { category: 'external-cost', label: '외부용역 원가' },
            ]}
            onAddLine={addLine}
            onLineChange={changeLine}
            onRemoveLine={onRemoveLine}
            gradeOptions={gradeOptions}
          />

          <div className="grid grid-cols-2 gap-2 text-sm">
            <Field label="매출 원금" value={formatWon(revenueSubtotal)} />
            <Field label="Special DC" value={specialDiscountAmount > 0 ? `-${formatWon(specialDiscountAmount)}` : '0원'} />
            <Field label="최종 매출" value={formatWon(revenueTotal)} strong />
            <Field label="원가 합계" value={formatWon(costTotal)} />
            <Field label="손익" value={formatWon(marginTotal)} strong />
            <Field label="손익률" value={`${sourceCompatible ? revenueTotal > 0 ? Math.round(marginTotal / revenueTotal * 100) : 0 : marginRate}%`} strong />
          </div>
        </fieldset>
      </form>
    </aside>
  );
}

function EditorSection({ title, action, children, semanticLabel = false }: { title: string; action?: React.ReactNode; children: React.ReactNode; semanticLabel?: boolean }) {
  return (
    <SsooWorkspaceSection surface="panel" >
      <div className="flex min-h-10 items-center justify-between border-b border-border bg-muted px-3 py-2">
        <h3 className="text-xs font-semibold text-muted-foreground">{semanticLabel ? <label>{title}</label> : title}</h3>
        {action}
      </div>
      <div className="p-3">{children}</div>
    </SsooWorkspaceSection>
  );
}

function EditorField({ label, span, children }: { label: string; span?: 1 | 'full'; children: React.ReactNode }) {
  return <SsooField label={label} span={span}>{children}</SsooField>;
}

function SourceEditorField({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) { return <SsooField group label={htmlFor ? <label htmlFor={htmlFor}>{label}</label> : label} span={label === '영업담당자 *' || label === '다음 행동' ? 'full' : 1}>{children}</SsooField>; }

function LineEditorGroups({
  title,
  kind,
  lines,
  groups,
  onAddLine,
  onLineChange,
  onRemoveLine,
  gradeOptions,
  sourceCompatible = false,
  tabbed = false,
  action,
}: {
  title: string;
  kind: OpportunityDraftLineKind;
  lines: OpportunityDraftLine[];
  groups: Array<{ category: BmsOpportunityLineCategory; label: string }>;
  /** 섹션 머리 오른쪽 버튼(예: 업체 견적서 불러오기) */
  action?: ReactNode;
  onAddLine: (kind: OpportunityDraftLineKind, category?: BmsOpportunityLineCategory) => void;
  onLineChange: (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => void;
  onRemoveLine: (kind: OpportunityDraftLineKind, index: number) => void;
  gradeOptions: BmsCommonCodeOption[];
  sourceCompatible?: boolean;
  /** 원천 양식 입력: 구분 세그먼트 탭으로 한 구분씩 보여 준다. */
  tabbed?: boolean;
}) {
  const [activeCategory, setActiveCategory] = useState(groups[0]?.category);
  const visibleGroups = tabbed
    ? groups.filter((group) => group.category === activeCategory).slice(0, 1)
    : groups;
  return (
    <EditorSection title={title} action={action} semanticLabel={sourceCompatible}>
      {tabbed ? (
        <SegmentedControl aria-label={`${title.replace(' *', '')} 구분`} className="mb-3">
          {groups.map((group) => {
            const groupLines = lines.filter((line) => line.category === group.category);
            const groupAmount = groupLines.reduce((sum, line) => sum + getDraftLineAmount(line), 0);
            return (
              <SegmentedControlItem
                key={group.category}
                selected={group.category === activeCategory}
                badge={String(groupLines.length)}
                onClick={() => setActiveCategory(group.category)}
              >
                {group.label}{groupAmount > 0 ? ` · ${formatSourceAmount(groupAmount)}` : ''}
              </SegmentedControlItem>
            );
          })}
        </SegmentedControl>
      ) : null}
      <div className="space-y-3">
        {visibleGroups.map((group) => (
          <LineEditorGroup
            key={group.category}
            kind={kind}
            category={group.category}
            label={group.label}
            lines={lines}
            onAddLine={onAddLine}
            onLineChange={onLineChange}
            onRemoveLine={onRemoveLine}
            gradeOptions={gradeOptions}
            sourceCompatible={sourceCompatible}
            tabbed={tabbed}
          />
        ))}
      </div>
    </EditorSection>
  );
}

function LineEditorGroup({
  kind,
  category,
  label,
  lines,
  onAddLine,
  onLineChange,
  onRemoveLine,
  gradeOptions,
  sourceCompatible,
  tabbed,
}: {
  kind: OpportunityDraftLineKind;
  category: BmsOpportunityLineCategory;
  label: string;
  lines: OpportunityDraftLine[];
  onAddLine: (kind: OpportunityDraftLineKind, category?: BmsOpportunityLineCategory) => void;
  onLineChange: (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => void;
  onRemoveLine: (kind: OpportunityDraftLineKind, index: number) => void;
  gradeOptions: BmsCommonCodeOption[];
  sourceCompatible: boolean;
  tabbed: boolean;
}) {
  const indexedLines = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.category === category);
  const isServiceLike = category !== 'product';
  const isCost = kind === 'costLines';
  // 원가 탭은 내부/외부 용역원가를 이미 나누므로 '구분' 열을 숨긴다. 새 행은 구분 기본 serviceType을 그대로 쓴다.
  const showServiceType = isServiceLike && !(isCost && tabbed);
  const emptyColSpan = (isServiceLike ? isCost ? 13 : 11 : isCost ? 9 : 7) - (isServiceLike && !showServiceType ? 1 : 0);
  const groupAmount = indexedLines.reduce((sum, { line }) => sum + getDraftLineAmount(line), 0);

  return (
    <div className="overflow-hidden rounded-md border border-border">
      <div className="flex min-h-9 items-center justify-between border-b border-border bg-ssoo-content-bg px-2">
        {sourceCompatible ? (
          <Button variant="plain" size="plain" type="button" className="text-xs font-semibold text-muted-foreground">
            {label} {indexedLines.length}{groupAmount > 0 ? ` · ${formatSourceAmount(groupAmount)}` : ''}
          </Button>
        ) : <div className="text-xs font-semibold text-muted-foreground">{label}</div>}
        <Button variant="outline" size="sm" type="button" onClick={() => onAddLine(kind, category)}>
          <Plus className="h-3.5 w-3.5" /> {sourceCompatible ? '행 추가' : '추가'}
        </Button>
      </div>
      <div className="overflow-x-auto">
        <Table density="compact" className="w-full min-w-[860px]">
          <TableHeader className="bg-card text-left text-muted-foreground">
            <TableRow>
              <TableHead className="w-[160px] min-w-[160px]">항목</TableHead>
              {isServiceLike ? <TableHead className="w-[100px] min-w-[100px]">소속</TableHead> : null}
              {isServiceLike ? <TableHead className="w-[100px] min-w-[100px]">성명/그룹</TableHead> : null}
              {isServiceLike ? <TableHead className="w-[82px] min-w-[82px]">등급</TableHead> : null}
              {showServiceType ? <TableHead className="w-[74px] min-w-[74px]">구분</TableHead> : null}
              <TableHead align="right" className="w-[82px] min-w-[82px]">수량</TableHead>
              <TableHead align="right" className="w-[128px] min-w-[128px]">단가</TableHead>
              <TableHead align="right" className="w-[86px] min-w-[86px]">절사</TableHead>
              {kind === 'revenueLines' ? <TableHead align="right" className="w-[72px] min-w-[72px]">이익률</TableHead> : null}
              {isCost ? <TableHead align="center" className="w-[128px] min-w-[128px]">매출</TableHead> : null}
              {isCost ? <TableHead align="right" className="w-[128px] min-w-[128px]">매출단가</TableHead> : null}
              <TableHead align="right" className="w-[128px] min-w-[128px]">금액</TableHead>
              {isCost ? <TableHead className="w-[160px] min-w-[160px]">메모</TableHead> : null}
              <TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {indexedLines.map(({ line, index }) => (
              <TableRow key={line.id}>
                <TableCell layout="control">
                  <Input variant="gridCell" value={line.label} placeholder={category === 'product' ? '상품명' : '업무/역할'} onChange={(event) => onLineChange(kind, index, { label: event.target.value })} />
                </TableCell>
                {isServiceLike ? (
                  <TableCell layout="control">
                    <Input variant="gridCell" value={line.department} placeholder="소속" onChange={(event) => onLineChange(kind, index, { department: event.target.value })} />
                  </TableCell>
                ) : null}
                {isServiceLike ? (
                  <TableCell layout="control">
                    <Input variant="gridCell" value={line.memberName} placeholder="성명/그룹" onChange={(event) => onLineChange(kind, index, { memberName: event.target.value })} />
                  </TableCell>
                ) : null}
                {isServiceLike ? (
                  <TableCell layout="control">
                    <LaborGradeSelect value={line.grade} options={gradeOptions} onChange={(grade) => onLineChange(kind, index, { grade })} />
                  </TableCell>
                ) : null}
                {showServiceType ? (
                  <TableCell layout="control">
                    <NativeSelect variant="gridCell" value={line.serviceType} onChange={(event) => onLineChange(kind, index, { serviceType: event.target.value as BmsOpportunityServiceType })}>
                      {Object.entries(serviceTypeLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </NativeSelect>
                  </TableCell>
                ) : null}
                <TableCell layout="control">
                  <Input variant="gridCell" type="number" min="0" step="0.01" value={line.quantity} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { quantity: event.target.value })} />
                </TableCell>
                <TableCell layout="control">
                  <Input variant="gridCell" type="number" min="0" value={line.unitPrice} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { unitPrice: event.target.value })} />
                </TableCell>
                <TableCell layout="control">
                  <Input variant="gridCell" type="number" min="0" value={line.truncUnit} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { truncUnit: event.target.value })} />
                </TableCell>
                {kind === 'revenueLines' ? (
                  <TableCell layout="control">
                    <Input variant="gridCell" disabled={!line.linkedCostLineId} type="number" step="any" value={line.marginRate} className="text-right" placeholder="—" onChange={(event) => onLineChange(kind, index, { marginRate: event.target.value })} />
                  </TableCell>
                ) : null}
                {isCost ? (
                  <TableCell layout="control" className="text-center">
                    <Checkbox
                      checked={line.revenueLinked}
                      onCheckedChange={(checked) => onLineChange(kind, index, {
                        revenueLinked: checked === true,
                        revenueUnitPrice: line.revenueUnitPrice,
                      })}
                      aria-label="매출 연동"
                    />
                  </TableCell>
                ) : null}
                {isCost ? (
                  <TableCell layout="control">
                    <Input variant="gridCell" disabled={!line.revenueLinked} type="number" min="0" value={line.revenueUnitPrice} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { revenueUnitPrice: event.target.value })} />
                  </TableCell>
                ) : null}
                <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(getDraftLineAmount(line))}</TableCell>
                {isCost ? (
                  <TableCell layout="control">
                    <Input variant="gridCell" aria-label="메모" value={line.memo} placeholder="메모" title={line.memo || undefined} onChange={(event) => onLineChange(kind, index, { memo: event.target.value })} />
                  </TableCell>
                ) : null}
                <TableCell layout="control">
                  <Button variant="ghost" size="gridIcon" type="button" disabled={kind === 'revenueLines' && Boolean(line.linkedCostLineId)} title={line.linkedCostLineId ? '원가 연동 행' : '라인 삭제'} onClick={() => onRemoveLine(kind, index)}>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="sr-only">라인 삭제</span>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {indexedLines.length === 0 ? (
              <TableRow>
                <TableCell layout="empty" className="text-center text-muted-foreground" colSpan={emptyColSpan}>{lineCategoryLabels[category]} 내역 없음</TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function Field({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="rounded-md border border-border bg-card p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className={strong ? 'mt-1 font-semibold text-foreground' : 'mt-1 text-muted-foreground'}>{value}</dd>
    </div>
  );
}

function DetailSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h4 className="mb-2 text-xs font-semibold text-muted-foreground">{title}</h4>
      {children}
    </section>
  );
}

function LineTable({ lines }: { lines: BmsOpportunityLine[] }) {
  return (
    <div className="overflow-auto rounded-md border border-border">
      <Table density="compact" className="w-full min-w-[560px]">
        <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
          <TableRow>
            <TableHead className="min-w-[200px]">구분/항목</TableHead>
            <TableHead align="right" className="w-[96px] min-w-[96px]">수량</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">단가</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">금액</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell className="text-muted-foreground">
                <div className="font-medium text-foreground">{lineCategoryLabels[line.category]} · {line.label}</div>
                {line.department || line.memberName || line.grade || line.serviceType ? (
                  <div className="mt-0.5 text-caption-2xs text-muted-foreground">
                    {[line.department, line.memberName, line.grade, line.serviceType ? serviceTypeLabels[line.serviceType] : undefined].filter(Boolean).join(' / ')}
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="text-right text-muted-foreground whitespace-nowrap">{line.quantity ?? '-'}</TableCell>
              <TableCell className="text-right text-muted-foreground whitespace-nowrap">{line.unitPrice ? formatWon(line.unitPrice) : '-'}</TableCell>
              <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(line.amount)}</TableCell>
            </TableRow>
          ))}
          {lines.length === 0 ? <TableRow><TableCell layout="empty" className="text-center text-muted-foreground" colSpan={4}>내역 없음</TableCell></TableRow> : null}
        </TableBody>
      </Table>
    </div>
  );
}

function BoundaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
      <span className="font-medium text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}

function TableFooter({
  page,
  pageSize,
  total,
  onPageChange,
  onPageSizeChange,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const startItem = total > 0 ? (page - 1) * pageSize + 1 : 0;
  const endItem = Math.min(page * pageSize, total);
  const canGoPrevious = page > 1;
  const canGoNext = page < totalPages;

  return (
    <div className="col-span-full flex min-h-[52px] flex-wrap items-center justify-between gap-3 border-t border-border bg-muted px-4 py-2 text-sm text-muted-foreground">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex items-center gap-2">
          <span>페이지당</span>
          <NativeSelect
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="w-[70px] bg-card px-2"
          >
            {[10, 20, 30, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
          </NativeSelect>
          <span>개</span>
        </div>
        <span>{startItem}-{endItem} / 총 {total.toLocaleString()}개</span>
      </div>

      <div className="flex items-center gap-1">
        <Button variant="outline" size="icon" type="button" onClick={() => onPageChange(1)} disabled={!canGoPrevious}>
          <ChevronsLeft className="h-4 w-4" /><span className="sr-only">첫 페이지</span>
        </Button>
        <Button variant="outline" size="icon" type="button" onClick={() => onPageChange(page - 1)} disabled={!canGoPrevious}>
          <ChevronLeft className="h-4 w-4" /><span className="sr-only">이전 페이지</span>
        </Button>
        <div className="flex items-center gap-1 px-2">
          <span className="text-sm font-medium text-foreground">{page}</span>
          <span>/</span>
          <span>{totalPages}</span>
        </div>
        <Button variant="outline" size="icon" type="button" onClick={() => onPageChange(page + 1)} disabled={!canGoNext}>
          <ChevronRight className="h-4 w-4" /><span className="sr-only">다음 페이지</span>
        </Button>
        <Button variant="outline" size="icon" type="button" onClick={() => onPageChange(totalPages)} disabled={!canGoNext}>
          <ChevronsRight className="h-4 w-4" /><span className="sr-only">마지막 페이지</span>
        </Button>
      </div>
    </div>
  );
}
