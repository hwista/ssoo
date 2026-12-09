'use client';

import { BusinessOrganizationField } from '@/components/common/BusinessOrganizationField';

import { getSourceOpportunityRevenue, getSourceOpportunityCost, formatSourceListAmount } from '@/lib/sourceOpportunityTotals';

import { CRM_HOME_ENTRY, CRM_OPPORTUNITY_WORKSPACE_PATH, CRM_OPPORTUNITY_WORKSPACE_TITLE, getCrmBreadcrumb } from '@/lib/crmNavigation';

import { createSharedHttpError } from '@ssoo/web-auth';
import { SsooErrorNotice, SsooWorkspacePage, showSsooErrorAlert, type SsooPageHeaderAction } from '@ssoo/web-shell';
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
  CrmOpportunity,
  CrmOpportunityAccessSnapshot,
  CrmOpportunityContractConversionResponse,
  CrmOpportunityDeleteResult,
  CrmDashboardResponse,
  CrmOpportunityDiscountType,
  CrmOpportunityGlobalAccessSnapshot,
  CrmOpportunityHistoryListResponse,
  CrmOpportunityLineCategory,
  CrmOpportunityLine,
  CrmOpportunityListResponse,
  CrmOpportunityOwnerLookupItem,
  CrmOpportunityPriority,
  CrmOpportunityQuotePreview,
  CrmOpportunityServiceType,
  CrmOpportunitySort,
  CrmSourceOpportunityStatus,
  CrmOpportunityStatus,
  CrmQuotePreviewLine,
  CrmQuoteDmsDocumentDraft,
  CrmQuoteDmsDocumentLifecycleExecutionResult,
  CrmQuoteDmsDocumentPreview,
  CrmQuotePreviewOwnerContactStatus,
  CrmQuotePreviewSellerInfoStatus,
  CrmQuoteWorkflowStatus,
  CrmQuoteWorkflowUpdateRequest,
  CrmOpportunityUpsertLine,
  CrmOpportunityUpsertRequest,
  CrmOpportunityVersionListResponse,
  CrmOpportunityVersionSummary,
} from '@ssoo/types/crm';
import { useAuthStore } from '@/stores/auth.store';
import { type CrmCommonCodeOption, useCrmCodeLabel, useCrmCommonCodeOptions, withCurrentCodeOption } from '@/lib/crmCommonCodeOptions';
import { useLaborUnitPriceLookup } from '@/lib/useLaborUnitPriceLookup';
import { LaborGradeSelect } from '@/components/common/LaborGradeSelect';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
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
} from '@ssoo/web-ui';
import { SSOO_CONTENT_PAGE_METRICS, SSOO_PAGE_CHROME_METRICS, SsooSearchInput } from '@ssoo/web-shell';
import { OpportunityContractDocumentCard } from './OpportunityContractDocumentCard';

export interface OpportunityWorkspaceQuery {
  search: string;
  status: CrmOpportunityStatus | 'all';
  sourceStatus: CrmSourceOpportunityStatus | 'all';
  sort: CrmOpportunitySort;
  selected: string;
  sourceSurface: 'home' | 'workspace' | 'dashboard' | 'list' | 'form' | 'contract-document';
  create: boolean;
}

// Each MDI tab mounts its own client; mutations tell the other tabs to reload their ledger.
const CRM_OPPORTUNITIES_CHANGED = 'crm-opportunities-changed';

const statusLabels: Record<CrmOpportunityStatus, string> = {
  draft: '초안',
  qualified: '검증',
  proposal: '제안',
  won: '수주',
  lost: '실주',
  hold: '보류',
};

// Keep editable SSOO states distinct while retaining the source sales vocabulary.
const sourceFormStatusLabels: Record<CrmOpportunityStatus, string> = {
  draft: '검토중',
  qualified: '검토중 · 검증',
  proposal: '진행중',
  won: '계약완료',
  lost: '실패',
  hold: '보류',
};

const statusTone: Record<CrmOpportunityStatus, string> = {
  draft: 'bg-muted text-muted-foreground',
  qualified: 'bg-ssoo-info-bg text-ssoo-info',
  proposal: 'bg-ssoo-accent-bg text-ssoo-accent',
  won: 'bg-ssoo-success-bg text-ssoo-success',
  lost: 'bg-ssoo-danger-bg text-ssoo-danger',
  hold: 'bg-ssoo-warning-bg text-ssoo-warning',
};

const priorityLabels: Record<CrmOpportunity['priority'], string> = {
  high: '높음',
  medium: '보통',
  low: '낮음',
};

const regionLabels: Record<CrmOpportunity['region'], string> = {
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

const discountTypeLabels: Record<CrmOpportunityDiscountType, string> = {
  amount: '금액',
  rate: '비율',
};

const lineCategoryLabels: Record<CrmOpportunityLineCategory, string> = {
  product: '상품',
  service: '용역',
  'internal-cost': '내부원가',
  'external-cost': '외부원가',
};

const serviceTypeLabels: Record<CrmOpportunityServiceType, string> = {
  internal: '내부',
  external: '외부',
};

const sortLabels: Record<CrmOpportunitySort, string> = {
  'customer-asc': '고객명순',
  'updated-desc': '최근 수정순',
  'revenue-desc': '매출 높은순',
  'profit-desc': '이익순',
  'margin-desc': '손익률 높은순',
};

const sourceStatusLabels: CrmSourceOpportunityStatus[] = ['진행중', '검토중', '계약완료', '실패'];

const historyEventLabels: Record<string, string> = {
  create: '생성',
  update: '변경',
  delete: '삭제',
};

const quoteWorkflowLabels: Record<CrmQuoteWorkflowStatus, string> = {
  draft: '초안',
  review: '검토중',
  approved: '승인',
  sent: '발송',
  accepted: '수락',
  rejected: '거절',
  void: '무효',
};

const quoteWorkflowOptions = Object.entries(quoteWorkflowLabels) as Array<[CrmQuoteWorkflowStatus, string]>;

const sellerInfoStatusLabels: Record<CrmQuotePreviewSellerInfoStatus, string> = {
  'not-configured': '회사 정보 미설정',
  'dms-ci-planned': 'CI DMS 연결 예정',
  configured: '설정됨',
};

const ownerContactStatusLabels: Record<CrmQuotePreviewOwnerContactStatus, string> = {
  'opportunity-owner-profile': '영업기회 담당자 프로필',
  'opportunity-owner-profile-missing': '영업기회 담당자 미확인',
  'session-user-profile': '현재 세션 공용 프로필',
  'session-user-profile-missing': '공용 프로필 미확인',
};

const formatCurrency = (value: number) => `${Math.round(value / 100000000).toLocaleString('ko-KR')}억`;
const formatSourceEok = (value: number) => `${(value / 100000000).toFixed(1)}억`;
const formatWon = (value: number) => `${Math.round(value).toLocaleString('ko-KR')}원`;
const formatSellerInfoStatus = (value: CrmQuotePreviewSellerInfoStatus) => sellerInfoStatusLabels[value] ?? value;
const formatOwnerContactStatus = (value: CrmQuotePreviewOwnerContactStatus) => ownerContactStatusLabels[value] ?? value;
const OWNER_LOOKUP_EMPTY_VALUE = '__none';
const getOwnerLookupDisplayName = (item: CrmOpportunityOwnerLookupItem) => item.displayName || item.userName;
const formatOwnerLookupLabel = (item: CrmOpportunityOwnerLookupItem) => [
  getOwnerLookupDisplayName(item),
  item.loginId ? `@${item.loginId}` : null,
  item.email,
  item.primaryOrganizationName ?? item.departmentCode,
].filter(Boolean).join(' · ');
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

// design/source-fidelity-override:start ref=CRM-REF-01 evidence=BT-27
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

function renderSourceQuoteLineRows(sectionLabel: string, lines: CrmQuotePreviewLine[], kind: 'product' | 'service'): string {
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

function buildSourceQuoteBodyHtml(preview: CrmOpportunityQuotePreview): string {
  const seller = preview.party.sellerProfile;
  const owner = preview.party.ownerContact;
  const ownerDisplay = owner?.departmentName
    ? `${preview.party.ownerName} (${owner.departmentName})`
    : preview.party.ownerName;
  const ciReference = resolveSourceQuoteImage(
    seller?.ciStorageRef,
    seller?.ciStatus === 'configured' ? '/api/crm/quote-seller-profile/ci' : null,
  );
  const sealReference = resolveSourceQuoteImage(seller?.sealStorageRef, '/api/crm/quote-seller-profile/seal');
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

function openQuotePrintPreview(preview: CrmOpportunityQuotePreview): void {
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

function SourceQuotePreviewDialog({
  open,
  preview,
  onOpenChange,
}: {
  open: boolean;
  preview: CrmOpportunityQuotePreview | null;
  onOpenChange: (open: boolean) => void;
}) {
  if (!preview) return null;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        aria-describedby={undefined}
        className="left-1/2 top-[30px] block max-h-[calc(100vh-60px)] w-[min(780px,calc(100vw-16px))] max-w-none translate-x-[-50%] translate-y-0 overflow-y-auto overflow-x-hidden gap-0 border-[#d8d8d2] bg-white p-0 shadow-lg [&>button.absolute]:hidden"
        data-source-quote-preview="true"
      >
        <style>{SOURCE_QUOTE_DOCUMENT_CSS}</style>
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#d8d8d2] bg-[#f5f5f0] px-5 py-3.5">
          <DialogTitle className="text-[15px] font-medium leading-none text-[#1a1a18]">📄 견적서 미리보기</DialogTitle>
          <div className="flex gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => openQuotePrintPreview(preview)}>
              <Printer className="h-3.5 w-3.5" /> 인쇄 / PDF
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => onOpenChange(false)}>✕ 닫기</Button>
          </div>
        </div>
        <div className="max-w-full overflow-x-auto" dangerouslySetInnerHTML={{ __html: buildSourceQuoteBodyHtml(preview) }} />
      </DialogContent>
    </Dialog>
  );
}
// design/source-fidelity-override:end

type OpportunityEditorMode = 'create' | 'edit';
type OpportunityDraftLineKind = 'revenueLines' | 'costLines';
type OpportunityDraftLineField = keyof Omit<OpportunityDraftLine, 'id'>;
type OpportunityDraftTextField =
  | 'customerName'
  | 'opportunityName'
  | 'ownerOrganizationId'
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
  category: CrmOpportunityLineCategory;
  label: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  marginRate: string;
  truncUnit: string;
  department: string;
  memberName: string;
  grade: string;
  serviceType: CrmOpportunityServiceType;
  revenueLinked: boolean;
  linkedCostLineId: string;
  revenueUnitPrice: string;
}

interface OpportunityDraft {
  id?: string;
  customerName: string;
  opportunityName: string;
  ownerOrganizationId: string;
  ownerName: string;
  ownerUserId: string;
  clientContactName: string;
  businessType: string;
  industryLine: string;
  region: CrmOpportunity['region'];
  status: CrmOpportunityStatus;
  priority: CrmOpportunityPriority;
  paymentTermCode: string;
  specialDiscountType: CrmOpportunityDiscountType;
  specialDiscountValue: string;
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
  return suffix ? `${CRM_OPPORTUNITY_WORKSPACE_PATH}?${suffix}` : CRM_OPPORTUNITY_WORKSPACE_PATH;
}

function buildApiHref(query: Pick<OpportunityWorkspaceQuery, 'search' | 'status' | 'sourceStatus' | 'sort' | 'sourceSurface'>) {
  const params = new URLSearchParams();
  if (query.sourceSurface === 'list') params.set('view', 'source-list');
  if (query.search) params.set('search', query.search);
  if (query.status && query.status !== 'all') params.set('status', query.status);
  if (query.sourceStatus && query.sourceStatus !== 'all') params.set('sourceStatus', query.sourceStatus);
  if (query.sort && query.sort !== 'customer-asc') params.set('sort', query.sort);
  const suffix = params.toString();
  return suffix ? `/api/crm/opportunities?${suffix}` : '/api/crm/opportunities';
}

function createDraftLine(kind: OpportunityDraftLineKind, seed?: Partial<OpportunityDraftLine>): OpportunityDraftLine {
  const fallbackCategory: CrmOpportunityLineCategory = kind === 'revenueLines' ? 'service' : 'internal-cost';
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
  };
}

function createEmptyDraft(): OpportunityDraft {
  return {
    customerName: '',
    opportunityName: '',
    ownerOrganizationId: '',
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

function createDraftFromOpportunity(item: CrmOpportunity): OpportunityDraft {
  return {
    id: item.id,
    customerName: item.customerName,
    opportunityName: item.opportunityName,
    ownerOrganizationId: item.ownerOrganizationId ?? '',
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
    expectedContractDate: item.expectedContractDate,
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

function getLinkedRevenueCategory(category: CrmOpportunityLineCategory): CrmOpportunityLineCategory {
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

function getDraftDiscountAmount(revenueSubtotal: number, discountType: CrmOpportunityDiscountType, discountValue: string): number {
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

function formatDiscount(item: Pick<CrmOpportunity, 'specialDiscountType' | 'specialDiscountValue' | 'specialDiscountAmount'>) {
  if (item.specialDiscountAmount <= 0) {
    return '0원';
  }

  const suffix = item.specialDiscountType === 'rate' ? ` (${item.specialDiscountValue}%)` : '';
  return `-${formatWon(item.specialDiscountAmount)}${suffix}`;
}

function toUpsertPayload(draft: OpportunityDraft): CrmOpportunityUpsertRequest {
  const normalizeLines = (lines: OpportunityDraftLine[], kind: OpportunityDraftLineKind): CrmOpportunityUpsertLine[] => lines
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
    }));

  return {
    customerName: draft.customerName.trim(),
    opportunityName: draft.opportunityName.trim(),
    ownerOrganizationId: draft.ownerOrganizationId || undefined,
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
    return 'CRM 영업기회 저장 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || 'CRM 영업기회 저장 중 오류가 발생했습니다.';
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
  const response = await fetch(`/api/crm/quote-seller-profile/${kind}`, {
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
  preview: CrmOpportunityQuotePreview,
  accessToken: string,
  signal: AbortSignal,
): Promise<CrmOpportunityQuotePreview> {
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
}: {
  data: CrmOpportunityListResponse;
  dashboard: CrmDashboardResponse;
  query: OpportunityWorkspaceQuery;
}) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [currentData, setCurrentData] = useState(data);
  const [dashboardData, setDashboardData] = useState(dashboard);
  const [isDashboardLoading, setIsDashboardLoading] = useState(!dashboard.generatedAt);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [isReloading, setIsReloading] = useState(data.items.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(true);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [editorMode, setEditorMode] = useState<OpportunityEditorMode | null>(null);
  const [draft, setDraft] = useState<OpportunityDraft | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isWorkflowSaving, setIsWorkflowSaving] = useState(false);
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<CrmOpportunity | null>(null);
  const [selectedDetailError, setSelectedDetailError] = useState<string | null>(null);
  const deletedOpportunityIdRef = useRef<string | null>(null);
  const [versionData, setVersionData] = useState<CrmOpportunityVersionListResponse | null>(null);
  const [isVersionLoading, setIsVersionLoading] = useState(false);
  const [versionError, setVersionError] = useState<string | null>(null);
  const [historyData, setHistoryData] = useState<CrmOpportunityHistoryListResponse | null>(null);
  const [isHistoryLoading, setIsHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [quotePreview, setQuotePreview] = useState<CrmOpportunityQuotePreview | null>(null);
  const [sourceQuotePreviewOpen, setSourceQuotePreviewOpen] = useState(false);
  const [isQuotePreviewLoading, setIsQuotePreviewLoading] = useState(false);
  const [quotePreviewError, setQuotePreviewError] = useState<string | null>(null);
  const [isQuoteWorkflowSaving, setIsQuoteWorkflowSaving] = useState(false);
  const [isQuoteDmsDraftSaving, setIsQuoteDmsDraftSaving] = useState(false);
  const [isQuoteDmsLifecycleExecuting, setIsQuoteDmsLifecycleExecuting] = useState(false);
  const [globalAccess, setGlobalAccess] = useState<CrmOpportunityGlobalAccessSnapshot | null>(null);
  const [opportunityAccess, setOpportunityAccess] = useState<CrmOpportunityAccessSnapshot | null>(null);
  const [isGlobalAccessLoading, setIsGlobalAccessLoading] = useState(false);
  const [isAccessLoading, setIsAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [ownerLookupItems, setOwnerLookupItems] = useState<CrmOpportunityOwnerLookupItem[]>([]);
  const [ownerLookupSearch, setOwnerLookupSearch] = useState('');
  const ownerLookupRequest = useRef(0);
  const [isOwnerLookupLoading, setIsOwnerLookupLoading] = useState(false);
  const [ownerLookupError, setOwnerLookupError] = useState<string | null>(null);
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

  useEffect(() => {
    setDashboardData(dashboard);
    setIsDashboardLoading(!dashboard.generatedAt);
  }, [dashboard]);

  const loadDashboard = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      return null;
    }

    setIsDashboardLoading(true);
    setDashboardError(null);
    try {
      const response = await fetch('/api/crm/dashboard', {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmDashboardResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      setDashboardData(payload.data);
      return payload.data;
    } catch (error) {
      if (signal?.aborted) {
        return null;
      }
      setDashboardError(error instanceof Error ? error.message : 'CRM 홈 요약 조회에 실패했습니다.');
      return null;
    } finally {
      if (!signal?.aborted) {
        setIsDashboardLoading(false);
      }
    }
  }, [accessToken]);

  const loadOpportunities = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken) {
      return null;
    }

    setIsReloading(true);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityListResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      setCurrentData(payload.data);
      return payload.data;
    } catch (error) {
      if (signal?.aborted) {
        return null;
      }
      setLoadError(error instanceof Error ? error.message : 'CRM 영업기회 조회에 실패했습니다.');
      return null;
    } finally {
      if (!signal?.aborted) {
        setIsReloading(false);
      }
    }
  }, [accessToken, apiHref]);

  useEffect(() => {
    if (!accessToken) {
      setDashboardError(null);
      setIsDashboardLoading(false);
      return undefined;
    }

    const abortController = new AbortController();
    void loadDashboard(abortController.signal);
    return () => abortController.abort();
  }, [accessToken, loadDashboard]);

  const changeSourceId = useId();
  const sourceFormId = useId();
  const notifyOpportunitiesChanged = useCallback(() => {
    window.dispatchEvent(new CustomEvent(CRM_OPPORTUNITIES_CHANGED, { detail: changeSourceId }));
  }, [changeSourceId]);

  useEffect(() => {
    const reloadFromOtherTab = (event: Event) => {
      if ((event as CustomEvent<string>).detail === changeSourceId) return;
      void loadOpportunities();
      void loadDashboard();
    };
    window.addEventListener(CRM_OPPORTUNITIES_CHANGED, reloadFromOtherTab);
    return () => window.removeEventListener(CRM_OPPORTUNITIES_CHANGED, reloadFromOtherTab);
  }, [changeSourceId, loadDashboard, loadOpportunities]);

  const loadOwnerLookup = useCallback(async (searchText: string, signal?: AbortSignal) => {
    if (!accessToken) {
      return;
    }

    const requestId = ++ownerLookupRequest.current;
    const params = new URLSearchParams({ limit: '50' });
    const normalizedSearch = searchText.trim();
    if (normalizedSearch) {
      params.set('search', normalizedSearch);
    }

    setIsOwnerLookupLoading(true);
    setOwnerLookupError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/owners/lookup?${params.toString()}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityOwnerLookupItem[]> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw new Error(payload?.success === false
          ? payload.error?.message || payload.message || 'CRM 담당자 후보 조회에 실패했습니다.'
          : 'CRM 담당자 후보 조회에 실패했습니다.');
      }
      if (requestId === ownerLookupRequest.current && !signal?.aborted) setOwnerLookupItems(payload.data);
    } catch (error) {
      if (signal?.aborted || requestId !== ownerLookupRequest.current) {
        return;
      }
      setOwnerLookupError(error instanceof Error ? error.message : 'CRM 담당자 후보 조회에 실패했습니다.');
    } finally {
      if (!signal?.aborted && requestId === ownerLookupRequest.current) {
        setIsOwnerLookupLoading(false);
      }
    }
  }, [accessToken]);

  useEffect(() => {
    const abortController = new AbortController();
    void loadOpportunities(abortController.signal);
    return () => abortController.abort();
  }, [loadOpportunities]);

  useEffect(() => {
    if (!accessToken) {
      setGlobalAccess(null);
      setAccessError(null);
      setIsGlobalAccessLoading(false);
      return;
    }

    const abortController = new AbortController();
    setIsGlobalAccessLoading(true);
    setAccessError(null);
    void (async () => {
      try {
        const response = await fetch('/api/crm/opportunities/access', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityGlobalAccessSnapshot> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setGlobalAccess(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setGlobalAccess(null);
        setAccessError(error instanceof Error ? error.message : 'CRM 영업기회 권한 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsGlobalAccessLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [accessToken]);

  const sourceItems = currentData.items;
  const selectedFromList = query.selected
    ? sourceItems.find((item) => item.id === query.selected) ?? null
    : query.sourceSurface === 'form'
      ? sourceItems.find((item) => item.confirmed && item.isLatest) ?? sourceItems[0] ?? null
      : sourceItems[0] ?? null;
  const selected = selectedFromList ?? (query.selected && selectedDetail?.id === query.selected ? selectedDetail : null);
  const totalPages = Math.max(1, Math.ceil(currentData.items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedItems = useMemo(
    () => currentData.items.slice((safePage - 1) * pageSize, safePage * pageSize),
    [currentData.items, pageSize, safePage]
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
    if (
      !query.selected
      || selectedFromList
      || !accessToken
      || isInitialLedgerLoading
      || query.selected === deletedOpportunityIdRef.current
    ) {
      setSelectedDetail(null);
      setSelectedDetailError(null);
      return;
    }

    const abortController = new AbortController();
    setSelectedDetail(null);
    setSelectedDetailError(null);
    void (async () => {
      try {
        const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(query.selected)}`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunity> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setSelectedDetail(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setSelectedDetailError(error instanceof Error ? error.message : 'CRM 영업기회 상세 조회에 실패했습니다.');
      }
    })();

    return () => abortController.abort();
  }, [accessToken, isInitialLedgerLoading, query.selected, selectedFromList]);

  useEffect(() => {
    if (deletedOpportunityIdRef.current && query.selected !== deletedOpportunityIdRef.current) {
      deletedOpportunityIdRef.current = null;
    }
  }, [query.selected]);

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
        const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(selected.id)}/access`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityAccessSnapshot> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setOpportunityAccess(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setOpportunityAccess(null);
        setAccessError(error instanceof Error ? error.message : 'CRM 영업기회 권한 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsAccessLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [accessToken, selected]);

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
        const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(selected.id)}/versions`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityVersionListResponse> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setVersionData(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setVersionError(error instanceof Error ? error.message : 'CRM 영업기회 차수 조회에 실패했습니다.');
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
        const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(selected.id)}/history`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityHistoryListResponse> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setHistoryData(payload.data);
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setHistoryError(error instanceof Error ? error.message : 'CRM 영업기회 변경 이력 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsHistoryLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [accessToken, selected]);

  useEffect(() => {
    if (!selected || !accessToken) {
      setQuotePreview(null);
      setQuotePreviewError(null);
      setIsQuotePreviewLoading(false);
      return;
    }

    const abortController = new AbortController();
    setQuotePreview(null);
    setIsQuotePreviewLoading(true);
    setQuotePreviewError(null);
    void (async () => {
      try {
        const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(selected.id)}/quote-preview`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityQuotePreview> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        setQuotePreview(await hydrateQuotePreviewImages(payload.data, accessToken, abortController.signal));
      } catch (error) {
        if (abortController.signal.aborted) {
          return;
        }
        setQuotePreview(null);
        setQuotePreviewError(error instanceof Error ? error.message : 'CRM 견적 후보 조회에 실패했습니다.');
      } finally {
        if (!abortController.signal.aborted) {
          setIsQuotePreviewLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [accessToken, selected]);

  const openCreateEditor = () => {
    if (!globalAccess?.features.canCreateOpportunity) {
      setWorkflowError('CRM 영업기회 등록 권한이 없습니다.');
      return;
    }
    setDraft(createEmptyDraft());
    setEditorMode('create');
    setSaveError(null);
    setWorkflowError(null);
    setVersionError(null);
    setHistoryError(null);
    setOwnerLookupSearch('');
    setOwnerLookupItems([]);
    setOwnerLookupError(null);
    void loadOwnerLookup('');
  };
  const openEditEditor = useCallback((item: CrmOpportunity) => {
    if (opportunityAccess?.opportunityId !== item.id || !opportunityAccess.features.canEditOpportunity) {
      setWorkflowError('CRM 영업기회 수정 권한이 없습니다.');
      return;
    }
    setDraft(createDraftFromOpportunity(item));
    setEditorMode('edit');
    setSaveError(null);
    setWorkflowError(null);
    setVersionError(null);
    setHistoryError(null);
    setOwnerLookupSearch(item.ownerName);
    setOwnerLookupItems(item.ownerUserId ? [{
      userId: item.ownerUserId,
      userName: item.ownerName,
      displayName: item.ownerName,
    }] : []);
    setOwnerLookupError(null);
    void loadOwnerLookup(item.ownerName);
  }, [loadOwnerLookup, opportunityAccess]);
  const closeEditor = () => {
    setDraft(null);
    setEditorMode(null);
    setSaveError(null);
    setOwnerLookupSearch('');
    setOwnerLookupItems([]);
    setOwnerLookupError(null);
  };
  useEffect(() => {
    if (!query.create || editorMode || !globalAccess) {
      return;
    }
    if (!globalAccess.features.canCreateOpportunity) {
      setWorkflowError('CRM 영업기회 등록 권한이 없습니다.');
      return;
    }
    setDraft(createEmptyDraft());
    setEditorMode('create');
    setSaveError(null);
    setWorkflowError(null);
    setVersionError(null);
    setHistoryError(null);
    setOwnerLookupSearch('');
    setOwnerLookupItems([]);
    setOwnerLookupError(null);
    void loadOwnerLookup('');
  }, [editorMode, globalAccess, loadOwnerLookup, query.create]);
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
  const updateDraftTextField = (field: OpportunityDraftTextField, value: string) => {
    setDraft((current) => current ? { ...current, [field]: value } : current);
  };
  const updateDraftSelectField = (field: OpportunityDraftSelectField, value: string) => {
    setDraft((current) => current ? { ...current, [field]: value } as OpportunityDraft : current);
  };
  const updateDraftOwnerUserId = (ownerUserId: string, ownerName?: string) => {
    const selectedOwner = ownerLookupItems.find((item) => item.userId === ownerUserId);
    setDraft((current) => current ? {
      ...current,
      ownerUserId,
      ownerName: !ownerUserId ? '' : ownerName ?? (selectedOwner ? getOwnerLookupDisplayName(selectedOwner) : current.ownerName),
    } : current);
  };
  const updateDraftLine = (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => {
    setDraft((current) => current ? patchDraftLine(current, kind, index, patch) : current);
  };
  const addDraftLine = (kind: OpportunityDraftLineKind, category?: CrmOpportunityLineCategory) => {
    setDraft((current) => current ? { ...current, [kind]: [...current[kind], createDraftLine(kind, { category })] } : current);
  };
  const removeDraftLine = (kind: OpportunityDraftLineKind, index: number) => {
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
    if (!draft || !editorMode || isSaving) {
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
    setIsSaving(true);
    setSaveError(null);
    try {
      const targetPath = editorMode === 'edit' && draft.id
        ? `/api/crm/opportunities/${encodeURIComponent(draft.id)}`
        : '/api/crm/opportunities';
      const response = await fetch(targetPath, {
        method: editorMode === 'edit' ? 'PUT' : 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(toUpsertPayload(draft)),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunity> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      closeEditor();
      await loadOpportunities();
      notifyOpportunitiesChanged();
      void loadDashboard();
      router.push(buildHref(query, {
        selected: query.sourceSurface === 'form' ? '' : payload.data.id,
        create: '',
        sourceSurface: query.sourceSurface === 'form' ? 'list' : query.sourceSurface,
      }));
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'CRM 영업기회 저장 중 오류가 발생했습니다.');
    } finally {
      setIsSaving(false);
    }
  };
  const runWorkflowAction = async (item: CrmOpportunity, action: 'confirm' | 'reopen' | 'revoke-contract') => {
    if (action === 'confirm' && !window.confirm('저장된 영업기회를 확정하시겠습니까?\n저장하지 않은 변경은 반영되지 않으며, 확정 후에는 수정할 수 없습니다.')) return;
    if (action === 'reopen' && !window.confirm(
      item.contractCreated
        ? `연결 계약 ${item.contractCode ?? ''}을 회수하고 영업기회 확정을 해제하시겠습니까?\n계약 데이터는 비활성화되고 영업기회는 수정 가능 상태로 복원됩니다.`
        : '이 영업기회의 확정을 해제하고 수정 가능 상태로 복원하시겠습니까?',
    )) {
      return;
    }
    if (action === 'revoke-contract' && !window.confirm(
      `연결 계약 ${item.contractCode ?? ''}을 회수하시겠습니까?\n영업기회는 확정 상태로 유지되며 차수 추가와 계약 재전환이 다시 가능해집니다.`,
    )) {
      return;
    }

    setIsWorkflowSaving(true);
    setWorkflowError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}/${action}`, {
        method: 'POST',
        cache: 'no-store',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunity> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      closeEditor();
      setSelectedDetail(payload.data);
      const refreshed = await loadOpportunities();
      notifyOpportunitiesChanged();
      void loadDashboard();
      const selectedId = refreshed?.items.some((candidate) => candidate.id === payload.data.id)
        ? payload.data.id
        : item.id;
      router.push(buildHref(query, { selected: selectedId }));
    } catch (error) {
      setWorkflowError(error instanceof Error ? error.message : 'CRM 영업기회 상태 변경 중 오류가 발생했습니다.');
    } finally {
      setIsWorkflowSaving(false);
    }
  };
  const addVersion = async (item: CrmOpportunity) => {
    if (!window.confirm(`현재 ${item.version}차수를 기반으로 ${item.version + 1}차수를 생성하시겠습니까?`)) return;
    setIsWorkflowSaving(true);
    setWorkflowError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}/versions`, {
        method: 'POST',
        cache: 'no-store',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunity> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      await loadOpportunities();

      notifyOpportunitiesChanged();
      void loadDashboard();
      closeEditor();
      setSelectedDetail(payload.data);
      router.push(buildHref(query, { selected: payload.data.id }));
    } catch (error) {
      setWorkflowError(error instanceof Error ? error.message : 'CRM 영업기회 차수 추가 중 오류가 발생했습니다.');
    } finally {
      setIsWorkflowSaving(false);
    }
  };
  const convertToContract = async (item: CrmOpportunity) => {
    setIsWorkflowSaving(true);
    setWorkflowError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}/convert-contract`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({}),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityContractConversionResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      await loadOpportunities();

      notifyOpportunitiesChanged();
      void loadDashboard();
      setSelectedDetail(payload.data.opportunity);
      router.push(buildHref(query, { selected: payload.data.opportunity.id }));
    } catch (error) {
      setWorkflowError(error instanceof Error ? error.message : 'CRM 영업기회 계약 전환 중 오류가 발생했습니다.');
    } finally {
      setIsWorkflowSaving(false);
    }
  };
  const deleteOpportunity = async (item: CrmOpportunity) => {
    if (!window.confirm('이 영업기회를 삭제하시겠습니까?')) {
      return;
    }

    setIsWorkflowSaving(true);
    setWorkflowError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}`, {
        method: 'DELETE',
        cache: 'no-store',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : undefined,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityDeleteResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      closeEditor();
      deletedOpportunityIdRef.current = item.id;
      setSelectedDetail(null);
      const refreshed = await loadOpportunities();
      notifyOpportunitiesChanged();
      void loadDashboard();
      const nextSelectedId = payload.data.nextOpportunityId
        && refreshed?.items.some((candidate) => candidate.id === payload.data.nextOpportunityId)
        ? payload.data.nextOpportunityId
        : refreshed?.items[0]?.id ?? '';
      router.push(buildHref(query, { selected: query.sourceSurface === 'form' ? '' : nextSelectedId, sourceSurface: query.sourceSurface === 'form' ? 'list' : query.sourceSurface }));
    } catch (error) {
      setWorkflowError(error instanceof Error ? error.message : 'CRM 영업기회 삭제 중 오류가 발생했습니다.');
    } finally {
      setIsWorkflowSaving(false);
    }
  };
  const saveQuoteWorkflow = async (item: CrmOpportunity, request: CrmQuoteWorkflowUpdateRequest) => {
    setIsQuoteWorkflowSaving(true);
    setQuotePreviewError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}/quote-workflow`, {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(request),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityQuotePreview> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      setQuotePreview(payload.data);
      await loadOpportunities();
      notifyOpportunitiesChanged();
      void loadDashboard();
    } catch (error) {
      setQuotePreviewError(error instanceof Error ? error.message : 'CRM 견적 상태 저장 중 오류가 발생했습니다.');
    } finally {
      setIsQuoteWorkflowSaving(false);
    }
  };

  const createQuoteDmsDraft = async (item: CrmOpportunity, templateKey: string) => {
    setIsQuoteDmsDraftSaving(true);
    setQuotePreviewError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}/quote-dms-document-draft`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({
          templateKey,
          memo: 'CRM 견적 후보 기반 DMS markdown 초안 저장',
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmQuoteDmsDocumentDraft> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      setQuotePreview((current) => {
        if (!current || current.workflow.sourceOpportunityId !== item.id) {
          return current;
        }
        return {
          ...current,
          dmsDocument: payload.data.preview,
        };
      });
      await loadOpportunities();
      notifyOpportunitiesChanged();
      void loadDashboard();
    } catch (error) {
      setQuotePreviewError(error instanceof Error ? error.message : 'CRM 견적 DMS 초안 저장 중 오류가 발생했습니다.');
    } finally {
      setIsQuoteDmsDraftSaving(false);
    }
  };

  const executeQuoteDmsLifecycle = async (item: CrmOpportunity) => {
    setIsQuoteDmsLifecycleExecuting(true);
    setQuotePreviewError(null);
    try {
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}/quote-dms-document-lifecycle-execution`, {
        method: 'POST',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify({ memo: 'CRM 견적 handoff 기반 DMS artifact 실행' }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmQuoteDmsDocumentLifecycleExecutionResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }

      setQuotePreview((current) => {
        if (!current || current.workflow.sourceOpportunityId !== item.id) {
          return current;
        }
        return {
          ...current,
          dmsDocument: payload.data.preview,
        };
      });
      await loadOpportunities();
      notifyOpportunitiesChanged();
      void loadDashboard();
    } catch (error) {
      setQuotePreviewError(error instanceof Error ? error.message : 'CRM 견적 DMS 산출 실행 중 오류가 발생했습니다.');
    } finally {
      setIsQuoteDmsLifecycleExecuting(false);
    }
  };

  const pageStyle = {
    maxWidth: (
      query.sourceSurface === 'list' || query.sourceSurface === 'workspace' || query.sourceSurface === 'form'
        ? SSOO_CONTENT_PAGE_METRICS.landscapeContentWidthPx
        : SSOO_CONTENT_PAGE_METRICS.mainContentWidthPx
    ) + SSOO_PAGE_CHROME_METRICS.stackPaddingPx * 2,
    padding: SSOO_PAGE_CHROME_METRICS.stackPaddingPx,
  };

  if (query.sourceSurface === 'home' || query.sourceSurface === 'dashboard') {
    return (
      <div className="mx-auto flex min-h-full w-full min-w-0 flex-col gap-4 [&>*]:shrink-0" style={pageStyle} data-source-surface="dashboard">
        <Breadcrumb items={['CRM', CRM_HOME_ENTRY.pageTitle]} />
        {dashboardError ? (
          <SsooErrorNotice className="px-3 py-2" error={dashboardError} />
        ) : null}
        <DashboardOverview
          data={dashboardData}
          isLoading={isDashboardLoading}
          onRefresh={() => void loadDashboard()}
          sourceOnly={query.sourceSurface === 'dashboard'}
        />
      </div>
    );
  }

  if (query.sourceSurface === 'list') {
    const sourceListQuery: OpportunityWorkspaceQuery = { ...query, sourceSurface: 'form', create: false };
    return (
      <SsooWorkspacePage
        compact
        scrollBody
        title="영업기회 현황"
        description="등록된 영업기회를 조회하고 관리합니다."
        breadcrumbItems={getCrmBreadcrumb('영업기회 현황')}
        contentDataAttributes={{ 'data-source-surface': 'list' }}
        headerActions={{
          extraActions: [{
            label: '+ 영업기회 등록',
            variant: 'default',
            disabled: globalAccess?.features.canCreateOpportunity !== true || isGlobalAccessLoading,
            onClick: () => router.push('/opportunities?sourceSurface=form&create=opportunity'),
          }],
        }}
      >
        {loadError ? <SsooErrorNotice className="px-3 py-2" error={loadError} /> : null}
        {workflowError ? <SsooErrorNotice className="px-3 py-2" error={workflowError} /> : null}
        {accessError ? <SsooErrorNotice className="px-3 py-2" error={accessError} /> : null}
        <SourceOpportunityListSummary items={sourceItems} />
        <SourceOpportunityListFilters query={query} />
        <section className="flex-none overflow-hidden rounded-lg border border-border bg-card">
          <div className="min-w-0 overflow-x-auto">
            <OpportunityTable
              items={sourceItems}
              pageSize={pageSize}
              selectedId={query.selected || null}
              query={sourceListQuery}
              isLoading={isInitialLedgerLoading}
              sourceCompatible
            />
          </div>
        </section>
        <p className="text-sm text-muted-foreground">{sourceItems.length}건 표시 중</p>
      </SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'form') {
    const sourceEditing = Boolean(editorMode && draft && (query.create || (draft.id === selected?.id && !selected?.confirmed && selected?.isLatest)));
    const sourceDraft = sourceEditing && draft
      ? draft
      : selected
        ? createDraftFromOpportunity(selected)
        : null;
    const sourceMode: OpportunityEditorMode = editorMode ?? 'edit';
    const sourceReadOnly = !sourceEditing;
    const features = selected && opportunityAccess?.opportunityId === selected.id ? opportunityAccess.features : null;
    const versions = [...(versionData?.versions ?? [])].sort((a, b) => a.version - b.version);
    const versionIndex = versions.findIndex((item) => item.id === selected?.id);
    const navigateVersion = (id: string) => { closeEditor(); router.push(buildHref(query, { selected: id })); };
    const sourceTitle = query.create ? '영업기회 등록' : sourceReadOnly ? '영업기회 조회' : '영업기회 수정';
    const versionBadge = !query.create && selected
      ? `${selected.version}차수 · ${selected.contractCreated ? '계약확정' : selected.confirmed ? '확정' : selected.isLatest ? '작성중' : '이전차수'}`
      : null;
    const formActions: SsooPageHeaderAction[] = [];
    if (!query.create && selected) {
      formActions.push(
        { label: '이전 차수', variant: 'outline', disabled: isVersionLoading || versionIndex <= 0, onClick: () => navigateVersion(versions[versionIndex - 1].id) },
        { label: '다음 차수', variant: 'outline', disabled: isVersionLoading || versionIndex < 0 || versionIndex >= versions.length - 1, onClick: () => navigateVersion(versions[versionIndex + 1].id) },
      );
      if (!selected.isLatest) {
        formActions.push({ label: '최신 차수', variant: 'outline', disabled: !versions.length, onClick: () => navigateVersion(versions[versions.length - 1].id) });
      }
      if (selected.isLatest && !selected.confirmed) {
        formActions.push(
          { label: '확정', variant: 'default', disabled: isWorkflowSaving || !features?.canConfirmOpportunity || selected.revenueTotal <= 0 || selected.status === 'lost' || selected.status === 'hold', onClick: () => void runWorkflowAction(selected, 'confirm') },
          { label: '삭제', variant: 'outline', disabled: isWorkflowSaving || !features?.canEditOpportunity, onClick: () => void deleteOpportunity(selected) },
        );
      }
      if (selected.isLatest && selected.confirmed && !selected.contractCreated) {
        formActions.push(
          { label: '확정취소', variant: 'outline', disabled: isWorkflowSaving || !features?.canConfirmOpportunity, onClick: () => void runWorkflowAction(selected, 'reopen') },
          { label: '차수 추가', variant: 'outline', disabled: isWorkflowSaving || !features?.canAddVersion, onClick: () => void addVersion(selected) },
          { label: '계약생성', variant: 'default', disabled: isWorkflowSaving || !features?.canConfirmOpportunity || selected.revenueTotal <= 0, onClick: () => void convertToContract(selected) },
        );
      }
      if (sourceReadOnly) {
        formActions.push({ label: '견적서', variant: 'outline', disabled: !(selected.confirmed && selected.isLatest && quotePreview && quotePreview.summary.quoteTotal > 0), onClick: () => { if (quotePreview) setSourceQuotePreviewOpen(true); } });
      }
      if (sourceReadOnly && selected.contractCreated) {
        formActions.push({ label: '계약취소', variant: 'default', disabled: !(features?.canConfirmOpportunity && selected.confirmed && selected.isLatest && !isWorkflowSaving), onClick: () => void runWorkflowAction(selected, 'revoke-contract') });
      }
    }
    formActions.push({ label: '목록', variant: 'outline', onClick: () => { closeEditor(); router.push('/opportunities?sourceSurface=list'); } });
    if (sourceDraft && !sourceReadOnly) {
      // 저장은 양식 제출로 처리해 필수 입력 검사를 그대로 거친다.
      formActions.push({ label: isSaving ? '저장 중' : '저장', icon: <Save className="h-4 w-4" />, variant: 'default', disabled: isSaving, onClick: () => (document.getElementById(sourceFormId) as HTMLFormElement | null)?.requestSubmit() });
    }
    return (
      <SsooWorkspacePage
        compact
        scrollBody
        title={<>{sourceTitle}{versionBadge ? <span className="ml-2 rounded bg-muted px-2 py-1 align-middle text-xs font-medium text-foreground">{versionBadge}</span> : null}</>}
        description="영업기회의 기본 정보와 매출·원가를 입력합니다. 확정 후에는 차수 추가·계약생성을 진행할 수 있습니다."
        breadcrumbItems={getCrmBreadcrumb(sourceTitle)}
        contentDataAttributes={{ 'data-source-surface': 'form' }}
        headerActions={{ extraActions: formActions }}
      >
        {loadError ? <SsooErrorNotice className="px-3 py-2" error={loadError} /> : null}
        {workflowError ? <SsooErrorNotice className="px-3 py-2" error={workflowError} /> : null}
        {selectedDetailError ? <SsooErrorNotice className="px-3 py-2" error={selectedDetailError} /> : null}
        {accessError ? <SsooErrorNotice className="px-3 py-2" error={accessError} /> : null}
        {versionError ? <SsooErrorNotice error={versionError} /> : null}
        {quotePreviewError ? <SsooErrorNotice error={quotePreviewError} /> : null}
        {sourceDraft ? (
          <section className="overflow-hidden rounded-lg border border-border bg-card">
            <OpportunityEditor
              mode={sourceMode}
              draft={sourceDraft}
              readOnly={sourceReadOnly}
              sourceCompatible
              opportunity={query.create ? undefined : selected ?? undefined}
              saveError={saveError}
              isSaving={isSaving}
              ownerLookupItems={ownerLookupItems}
              ownerLookupSearch={ownerLookupSearch}
              ownerLookupError={ownerLookupError}
              isOwnerLookupLoading={isOwnerLookupLoading}
              onCancel={() => {
                closeEditor();
                router.push('/opportunities?sourceSurface=list');
              }}
              onSave={saveDraft}
              onTextFieldChange={updateDraftTextField}
              onSelectFieldChange={updateDraftSelectField}
              onOwnerUserIdChange={updateDraftOwnerUserId}
              onOwnerLookupSearchChange={setOwnerLookupSearch}
              onOwnerLookupReload={() => void loadOwnerLookup(ownerLookupSearch)}
              onLineChange={updateDraftLine}
              onAddLine={addDraftLine}
              onRemoveLine={removeDraftLine}
              formId={sourceFormId}
            />
          </section>
        ) : (
          <div className="rounded-lg border border-dashed border-border bg-card px-4 py-16 text-center text-sm text-muted-foreground">
            {isInitialLedgerLoading || isGlobalAccessLoading ? '영업기회 양식을 준비하는 중입니다.' : '조회할 영업기회가 없습니다.'}
          </div>
        )}
        <SourceQuotePreviewDialog
          open={sourceQuotePreviewOpen}
          preview={quotePreview}
          onOpenChange={setSourceQuotePreviewOpen}
        />
      </SsooWorkspacePage>
    );
  }

  if (query.sourceSurface === 'contract-document') {
    const confirmedItems = sourceItems.filter((item) => item.confirmed && item.isLatest);
    const documentItem = confirmedItems.find((item) => item.id === query.selected) ?? confirmedItems[0] ?? null;
    return (
      <div className="mx-auto flex min-h-full w-full min-w-0 flex-col gap-4 [&>*]:shrink-0" style={pageStyle} data-source-surface="contract-document">
        <Breadcrumb items={['CRM', '계약서 생성']} />
        <header>
          <h2 className="text-base font-semibold text-foreground">계약서 생성</h2>
          <p className="mt-1 text-xs text-muted-foreground">영업기회 정보를 기반으로 계약서 Word 파일을 생성합니다.</p>
        </header>
        {loadError ? <SsooErrorNotice className="px-3 py-2" error={loadError} /> : null}
        {documentItem ? (
          <OpportunityContractDocumentCard
            opportunityId={documentItem.id}
            canGenerate={Boolean(
              opportunityAccess?.opportunityId === documentItem.id
              && opportunityAccess.features.canConfirmOpportunity
            )}
            variant="source"
            opportunities={confirmedItems}
            onOpportunitySelect={(opportunityId) => router.replace(buildHref(query, { selected: opportunityId }))}
          />
        ) : (
          <div className="space-y-4 rounded-md border border-dashed border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground">
            <p>계약서를 생성할 수 있는 확정 영업기회가 없습니다.</p>
            <Button asChild variant="outline"><a href={`${process.env.NEXT_PUBLIC_DMS_APP_URL?.replace(/\/$/, '') || 'http://localhost:3003'}/settings/system/templates`} target="_blank" rel="noreferrer">DMS 템플릿 관리</a></Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-full w-full min-w-0 flex-col gap-4 [&>*]:shrink-0" style={pageStyle}>
      <Breadcrumb items={['CRM', CRM_OPPORTUNITY_WORKSPACE_TITLE]} />
      {loadError ? (
        <SsooErrorNotice className="px-3 py-2" error={loadError} />
      ) : null}
      {workflowError ? (
        <SsooErrorNotice className="px-3 py-2" error={workflowError} />
      ) : null}
      {selectedDetailError ? (
        <SsooErrorNotice className="px-3 py-2" error={selectedDetailError} />
      ) : null}
      {versionError ? (
        <SsooErrorNotice className="px-3 py-2" error={versionError} />
      ) : null}
      {historyError ? (
        <SsooErrorNotice className="px-3 py-2" error={historyError} />
      ) : null}
      {quotePreviewError ? (
        <SsooErrorNotice className="px-3 py-2" error={quotePreviewError} />
      ) : null}
      {accessError ? (
        <SsooErrorNotice className="px-3 py-2" error={accessError} />
      ) : null}
      {isReloading ? (
        <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-sm text-ssoo-info">인증된 CRM 원장 데이터를 조회하는 중입니다.</div>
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
        isWorkflowSaving={isWorkflowSaving}
        onOpenChange={setFiltersOpen}
        onCreate={openCreateEditor}
        onDelete={deleteOpportunity}
      />

      <section className="min-h-[560px] flex-none overflow-hidden rounded-lg border border-border bg-card">
        <div className="grid grid-cols-[minmax(0,1fr)] grid-rows-[560px_560px_auto] xl:grid-cols-[minmax(0,1fr)_420px] xl:grid-rows-[560px_auto]">
          <div className="min-h-0 min-w-0 overflow-hidden border-b border-ssoo-content-border xl:border-b-0 xl:border-r">
            <OpportunityTable
              items={pagedItems}
              pageSize={pageSize}
              selectedId={selected?.id ?? null}
              query={query}
              isLoading={isInitialLedgerLoading}
            />
          </div>
          {editorMode && draft ? (
            <OpportunityEditor
              mode={editorMode}
              draft={draft}
              saveError={saveError}
              isSaving={isSaving}
              ownerLookupItems={ownerLookupItems}
              ownerLookupSearch={ownerLookupSearch}
              ownerLookupError={ownerLookupError}
              isOwnerLookupLoading={isOwnerLookupLoading}
              onCancel={closeEditor}
              onSave={saveDraft}
              onTextFieldChange={updateDraftTextField}
              onSelectFieldChange={updateDraftSelectField}
              onOwnerUserIdChange={updateDraftOwnerUserId}
              onOwnerLookupSearchChange={setOwnerLookupSearch}
              onOwnerLookupReload={() => void loadOwnerLookup(ownerLookupSearch)}
              onLineChange={updateDraftLine}
              onAddLine={addDraftLine}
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
              isWorkflowSaving={isWorkflowSaving}
              isQuoteWorkflowSaving={isQuoteWorkflowSaving}
              isQuoteDmsDraftSaving={isQuoteDmsDraftSaving}
              isQuoteDmsLifecycleExecuting={isQuoteDmsLifecycleExecuting}
              onEdit={openEditEditor}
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
    </div>
  );
}

function Breadcrumb({ items }: { items: string[] }) {
  return (
    <nav className="flex items-center gap-2 text-xs text-muted-foreground">
      {items.map((item, index) => (
        <span key={item} className={index === items.length - 1 ? 'font-semibold text-ssoo-primary' : ''}>
          {item}{index < items.length - 1 ? <span className="mx-2 text-muted-foreground">/</span> : null}
        </span>
      ))}
    </nav>
  );
}

function DashboardOverview({
  data,
  isLoading,
  onRefresh,
  sourceOnly = false,
}: {
  data: CrmDashboardResponse;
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
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardMetric label="전체 건수" value={`${sourceSummary.totalGroupCount}건`} sub={`확정 ${sourceSummary.confirmedLatestCount}건`} semanticLabel />
          <DashboardMetric label="확정 매출액" value={formatSourceEok(sourceSummary.revenueTotal)} sub={`${sourceSummary.revenueTotal.toLocaleString('ko-KR')}원`} semanticLabel />
          <DashboardMetric label="확정 이익" value={formatSourceEok(sourceSummary.marginTotal)} sub={`${sourceSummary.marginTotal.toLocaleString('ko-KR')}원`} semanticLabel />
          <DashboardMetric label="확정 이익률" value={`${sourceSummary.marginRate}%`} sub="확정 기준" semanticLabel />
        </div>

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
          <div className="grid gap-3 md:grid-cols-4">
            <DashboardMetric label="영업기회" value={`${data.opportunitySummary.totalCount}건`} sub={formatWon(data.opportunitySummary.totalRevenue)} />
            <DashboardMetric label="제안/수주" value={`${data.opportunitySummary.proposalCount}/${data.opportunitySummary.wonCount}건`} sub={`손익률 ${data.opportunitySummary.grossMarginRate}%`} />
            <DashboardMetric label="계약 원장" value={`${data.contractSummary.totalCount}건`} sub={formatWon(data.contractSummary.totalRevenue)} />
            <DashboardMetric label="계약 손익" value={`${data.contractSummary.grossMarginRate}%`} sub={formatWon(data.contractSummary.totalMargin)} />
          </div>

          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
            <div>
              <div className="mb-2 flex items-center justify-between text-xs text-muted-foreground">
                <span>파이프라인</span>
                <span>활성 단계 {activePipeline.reduce((sum, stage) => sum + stage.count, 0)}건</span>
              </div>
              <div className="grid gap-2 md:grid-cols-3 xl:grid-cols-6">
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

function DashboardMetric({ label, value, sub, semanticLabel = false }: { label: string; value: string; sub: string; semanticLabel?: boolean }) {
  return (
    <div className="rounded-md border border-border px-3 py-2">
      {semanticLabel
        ? <label className="text-xs font-medium text-muted-foreground">{label}</label>
        : <div className="text-xs font-medium text-muted-foreground">{label}</div>}
      <div className="mt-1 text-base font-semibold text-foreground">{value}</div>
      <div className="mt-1 truncate text-xs text-muted-foreground">{sub}</div>
    </div>
  );
}

function SourceOpportunityListSummary({ items }: { items: CrmOpportunity[] }) {
  const revenueTotal = items.reduce((sum, item) => sum + getSourceOpportunityRevenue(item), 0);
  const costTotal = items.reduce((sum, item) => sum + getSourceOpportunityCost(item), 0);
  const marginTotal = revenueTotal - costTotal;
  const marginRate = revenueTotal > 0 ? Math.round((marginTotal / revenueTotal) * 100) : 0;

  return (
    <section className="space-y-3" data-source-compatibility="opportunity-list-summary">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <DashboardMetric label="전체 건수" value={`${items.length}건`} sub="영업기회 그룹 기준" semanticLabel />
        <DashboardMetric label="예상매출액" value={formatSourceEok(revenueTotal)} sub={`${revenueTotal.toLocaleString('ko-KR')}원`} semanticLabel />
        <DashboardMetric label="예상이익" value={formatSourceEok(marginTotal)} sub={`${marginTotal.toLocaleString('ko-KR')}원`} semanticLabel />
        <DashboardMetric label="평균 이익률" value={`${marginRate}%`} sub="최신차수 기준" semanticLabel />
      </div>
    </section>
  );
}

function SourceOpportunityListFilters({ query }: { query: OpportunityWorkspaceQuery }) {
  const router = useRouter();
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
    <div className="flex flex-wrap gap-3 rounded-lg border border-border bg-card p-3" data-source-compatibility="opportunity-list-filters">
      <SsooSearchInput
        id="list-search"
        name="crm-opportunity-live-filter-query"
        ariaLabel="고객명, 영업기회명, 담당자 검색"
        intent="data-filter"
        value={searchValue}
        placeholder="고객명, 영업기회명, 담당자 검색"
        className="min-w-[260px] flex-1"
        onChange={(event) => { submittedSearch.current = event.currentTarget.value; setSearchValue(event.currentTarget.value); update({ search: event.currentTarget.value }); }}
      />
      <NativeSelect
        id="list-status"
        value={query.sourceStatus}
        aria-label="영업기회 상태"
        className="w-[150px]"
        onChange={(event) => update({ sourceStatus: event.currentTarget.value })}
      >
        <option value="all">전체 상태</option>
        {sourceStatusLabels.map((status) => <option key={status} value={status}>{status}</option>)}
      </NativeSelect>
      <NativeSelect
        id="list-sort"
        value={query.sort}
        aria-label="영업기회 정렬"
        className="w-[150px]"
        onChange={(event) => update({ sort: event.currentTarget.value })}
      >
        <option value="customer-asc">고객명순</option>
        <option value="revenue-desc">매출액순</option>
        <option value="profit-desc">이익순</option>
      </NativeSelect>
    </div>
  );
}

function getSourceStatusClass(status: CrmSourceOpportunityStatus) {
  if (status === '진행중') return 'bg-ssoo-success-bg text-ssoo-success';
  if (status === '계약완료') return 'bg-ssoo-info-bg text-ssoo-info';
  if (status === '실패') return 'bg-ssoo-danger-bg text-ssoo-danger';
  return 'bg-ssoo-warning-bg text-ssoo-warning';
}

function getSourceStatusBarClass(status: CrmSourceOpportunityStatus) {
  if (status === '진행중') return 'bg-ssoo-success';
  if (status === '계약완료') return 'bg-ssoo-info';
  if (status === '실패') return 'bg-ssoo-danger';
  return 'bg-ssoo-warning';
}

function toSourceOpportunityStatus(status: CrmOpportunityStatus): CrmSourceOpportunityStatus {
  if (status === 'proposal') return '진행중';
  if (status === 'won') return '계약완료';
  if (status === 'lost') return '실패';
  return '검토중';
}

function getPipelineStatusClass(status: CrmOpportunityStatus) {
  return statusTone[status] ?? 'bg-muted text-muted-foreground';
}

function getQueueStateLabel(state: CrmDashboardResponse['queues'][number]['state']) {
  if (state === 'ready') {
    return '준비';
  }
  if (state === 'watch') {
    return '확인';
  }
  return '차단';
}

function getQueueStateClass(state: CrmDashboardResponse['queues'][number]['state']) {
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
  selected: CrmOpportunity | null;
  canDelete: boolean;
  isAccessLoading: boolean;
  isWorkflowSaving: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCreate: () => void;
  onDelete: (item: CrmOpportunity) => void;
}) {
  return (
    <section className="bg-card border border-border rounded-lg overflow-hidden">
      <div className="flex items-center justify-between px-4 py-2 min-h-[52px] border-b border-border bg-muted">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            disabled={!canCreate || isAccessLoading}
            onClick={onCreate}
            title={isAccessLoading ? 'CRM 영업기회 권한 확인 중입니다.' : canCreate ? '영업기회 등록 패널 열기' : 'CRM 영업기회 등록 권한이 없습니다.'}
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
                    : 'CRM 영업기회 삭제 권한이 없습니다.'}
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
        <form className="flex min-h-[52px] items-center gap-3 bg-muted px-4 py-2" method="get">
          <div className="w-[200px]">
            <SsooSearchInput id="crm-opportunity-search-input" name="search" ariaLabel="영업기회 검색" intent="data-filter" key={`search-${query.search}`} defaultValue={query.search} placeholder="고객사, 건명, 담당자" />
          </div>
          <div className="w-[150px]">
            <NativeSelect key={`source-status-${query.sourceStatus}`} name="sourceStatus" defaultValue={query.sourceStatus}>
              <option value="all">전체 상태</option>
              {sourceStatusLabels.map((status) => <option key={status} value={status}>{status}</option>)}
            </NativeSelect>
          </div>
          <div className="w-[150px]">
            <NativeSelect key={`sort-${query.sort}`} name="sort" defaultValue={query.sort}>
              {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <Button type="submit">
              <Search className="h-4 w-4" /> 검색
            </Button>
            <Link href={CRM_OPPORTUNITY_WORKSPACE_PATH} className="inline-flex h-control-h items-center justify-center gap-2 rounded-md border border-ssoo-content-border bg-card px-4 py-2 text-sm font-medium text-ssoo-primary shadow-sm transition-colors hover:bg-ssoo-sitemap-bg">
              <RotateCcw className="h-4 w-4" /> 초기화
            </Link>
          </div>
        </form>
      )}
    </section>
  );
}

function OpportunityTable({
  items,
  pageSize,
  selectedId,
  query,
  isLoading,
  sourceCompatible = false,
}: {
  items: CrmOpportunity[];
  pageSize: number;
  selectedId: string | null;
  query: OpportunityWorkspaceQuery;
  isLoading: boolean;
  sourceCompatible?: boolean;
}) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [versionsByGroup, setVersionsByGroup] = useState<Record<string, CrmOpportunityVersionSummary[]>>({});
  const [loadingGroups, setLoadingGroups] = useState<Record<string, boolean>>({});
  const [versionErrors, setVersionErrors] = useState<Record<string, string>>({});
  const reservedStateRows = isLoading || items.length === 0 ? 1 : 0;
  const fillerRows = sourceCompatible ? 0 : Math.max(0, pageSize - items.length - reservedStateRows);

  const togglePreviousVersions = async (item: CrmOpportunity) => {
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
      const response = await fetch(`/api/crm/opportunities/${encodeURIComponent(item.id)}/versions`, {
        cache: 'no-store',
        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmOpportunityVersionListResponse> | BackendErrorResponse | null;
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
    <div className="flex h-full flex-col rounded-md border">
      <div className="min-h-0 flex-1 [&>div]:h-full">
        <Table className="w-full min-w-[1440px] caption-bottom text-sm" data-source-compatibility="opportunity-list">
          <TableHeader className="sticky top-0 z-10 bg-ssoo-content-bg text-left text-sm font-medium text-muted-foreground shadow-sm [&_tr]:border-b">
            <TableRow className="h-9">
              <TableHead className="w-[150px] px-2 py-2">고객명</TableHead>
              <TableHead className="w-[260px] px-2 py-2">영업기회명</TableHead>
              <TableHead className="w-[130px] px-2 py-2">영업담당자</TableHead>
              <TableHead className="w-[130px] px-2 py-2 text-right">예상매출액</TableHead>
              <TableHead className="w-[130px] px-2 py-2 text-right">예상원가</TableHead>
              <TableHead className="w-[120px] px-2 py-2 text-right">예상이익</TableHead>
              <TableHead className="w-[90px] px-2 py-2 text-right">이익률</TableHead>
              <TableHead className="w-[180px] px-2 py-2">계약기간</TableHead>
              <TableHead className="w-[100px] px-2 py-2">상태</TableHead>
              <TableHead className="w-[100px] px-2 py-2">확정</TableHead>
              <TableHead className="w-[100px] px-2 py-2">차수</TableHead>
              <TableHead className="w-[56px] px-2 py-2 text-center">{sourceCompatible ? null : <span className="sr-only">상세</span>}</TableHead>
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
                  />
                  {isExpanded && loadingGroups[item.groupId] ? (
                    <TableRow className="bg-muted">
                      <TableCell className="h-9 px-4 py-2 text-sm text-ssoo-info" colSpan={12}>이전 차수를 조회하는 중입니다.</TableCell>
                    </TableRow>
                  ) : null}
                  {isExpanded && versionErrors[item.groupId] ? (
                    <TableRow className="bg-ssoo-danger-bg">
                      <TableCell className="h-9 px-4 py-2 text-sm text-ssoo-danger" colSpan={12}><SsooErrorNotice compact error={versionErrors[item.groupId]} /></TableCell>
                    </TableRow>
                  ) : null}
                  {isExpanded ? previousVersions.map((version) => (
                    <PreviousOpportunityVersionRow
                      sourceCompatible={sourceCompatible}
                      key={version.id}
                      version={version}
                      selected={version.id === selectedId}
                      href={buildHref(query, { selected: version.id })}
                    />
                  )) : null}
                </Fragment>
              );
            })}
            {isLoading ? (
              <TableRow>
                <TableCell className="h-9 px-2 py-2 text-center text-ssoo-info" colSpan={12}>
                  인증된 CRM 원장 데이터를 조회하는 중입니다.
                </TableCell>
              </TableRow>
            ) : null}
            {!isLoading && items.length === 0 ? <TableRow><TableCell className="h-9 px-2 py-2 text-center text-muted-foreground" colSpan={12}>검색 결과가 없습니다.</TableCell></TableRow> : null}
            {Array.from({ length: fillerRows }).map((_, index) => (
              <TableRow key={`empty-${index}`} className="h-9 border-b bg-card" aria-hidden="true">
                <TableCell colSpan={12}>&nbsp;</TableCell>
              </TableRow>
            ))}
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
}: {
  item: CrmOpportunity;
  selected: boolean;
  href: string;
  isExpanded: boolean;
  isVersionLoading: boolean;
  onTogglePreviousVersions: () => void;
  sourceCompatible: boolean;
}) {
  const router = useRouter();
  const openRow = () => router.push(href);
  const linkClass = 'block h-full w-full px-2 py-2 text-inherit no-underline';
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
  const cellContent = (children: ReactNode, ariaLabel?: string) => sourceCompatible
    ? children
    : <Link className={linkClass} href={href} aria-label={ariaLabel}>{children}</Link>;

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
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2 text-muted-foreground' : 'whitespace-nowrap p-0 text-muted-foreground'}>{cellContent(item.customerName)}</TableCell>
      <TableCell className="whitespace-nowrap p-0">
        {cellContent(<span className="block max-w-[244px] truncate px-2 py-2 font-medium text-foreground">{item.opportunityName}</span>)}
      </TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2 text-muted-foreground' : 'whitespace-nowrap p-0 text-muted-foreground'}>
                  {/* design/source-fidelity-override:start ref=CRM-REF-01 evidence=BT-27 */}
                  {cellContent(sourceCompatible ? <><span className="mr-1 inline-flex h-[18px] w-[18px] items-center justify-center rounded-full bg-ssoo-success-bg text-[9px] text-ssoo-success">{ownerInitial}</span>{' '}{item.ownerName || '-'}</> : item.ownerName || '-')}
                  {/* design/source-fidelity-override:end */}
      </TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2 text-right font-medium text-foreground' : 'whitespace-nowrap p-0 text-right font-medium text-foreground'}>{cellContent(formatAmount(revenueTotal))}</TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2 text-right text-muted-foreground' : 'whitespace-nowrap p-0 text-right text-muted-foreground'}>{cellContent(formatAmount(costTotal))}</TableCell>
      <TableCell className={`whitespace-nowrap ${sourceCompatible ? 'px-2 py-2' : 'p-0'} text-right font-medium ${marginTotal >= 0 ? 'text-ssoo-info' : 'text-ssoo-danger'}`}>{cellContent(formatAmount(marginTotal))}</TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2 text-right font-medium text-ssoo-secondary' : 'whitespace-nowrap p-0 text-right font-medium text-ssoo-secondary'}>{cellContent(`${marginRate}%`)}</TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2 text-muted-foreground' : 'whitespace-nowrap p-0 text-muted-foreground'}>{cellContent(formatSourceDateRange(item.expectedStartDate, item.expectedEndDate))}</TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2' : 'whitespace-nowrap p-0'}>{cellContent(<span className={`rounded px-2 py-1 text-xs font-medium ${getSourceStatusClass(sourceStatus)}`}>{sourceStatus}</span>)}</TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2' : 'whitespace-nowrap p-0'}>{cellContent(<span className={`rounded px-2 py-1 text-xs font-medium ${item.confirmed ? 'bg-ssoo-info-bg text-ssoo-info' : 'bg-muted text-muted-foreground'}`}>{confirmationLabel}</span>)}</TableCell>
      <TableCell className="whitespace-nowrap px-2 py-1 text-muted-foreground">
        {item.versionCount > 1 ? (
          <Button variant="outline" size="sm" type="button" disabled={isVersionLoading} aria-expanded={isExpanded} onClick={(event) => { event.stopPropagation(); onTogglePreviousVersions(); }}>
            {isExpanded ? '▲' : '▼'} {item.versionCount}차
          </Button>
        ) : `${item.version}차`}
      </TableCell>
      <TableCell className={sourceCompatible ? 'whitespace-nowrap px-2 py-2 text-center text-muted-foreground' : 'whitespace-nowrap p-0 text-center text-muted-foreground'}>{cellContent('→', `${item.opportunityName} 상세 조회`)}</TableCell>
    </TableRow>
  );
}

function PreviousOpportunityVersionRow({ version, selected, href, sourceCompatible }: { version: CrmOpportunityVersionSummary; selected: boolean; href: string; sourceCompatible: boolean }) {
  const totals = sourceCompatible ? version.sourceTotals ?? version : version;
  const formatAmount = sourceCompatible ? formatSourceListAmount : formatSourceAmount;
  const sourceStatus = toSourceOpportunityStatus(version.status);
  const linkClass = 'block h-full w-full px-2 py-2 text-inherit no-underline';
  const confirmationLabel = version.contractCreated ? '계약확정' : version.confirmed ? '확정' : '작성중';

  return (
    <TableRow className={selected ? 'h-9 border-b bg-ssoo-content-border' : 'h-9 border-b bg-muted'}>
      <TableCell className="whitespace-nowrap p-0 pl-3 text-xs text-muted-foreground"><Link className={linkClass} href={href}>↳ {version.customerName}</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-xs text-muted-foreground"><Link className={linkClass} href={href}>{version.opportunityName}</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-xs text-muted-foreground"><Link className={linkClass} href={href}>{version.ownerName || '-'}</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-right text-xs text-muted-foreground"><Link className={linkClass} href={href}>{formatAmount(totals.revenueTotal)}</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-right text-xs text-muted-foreground"><Link className={linkClass} href={href}>{formatAmount(totals.costTotal)}</Link></TableCell>
      <TableCell className={`whitespace-nowrap p-0 text-right text-xs ${totals.marginTotal >= 0 ? 'text-ssoo-info' : 'text-ssoo-danger'}`}><Link className={linkClass} href={href}>{formatAmount(totals.marginTotal)}</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-right text-xs text-muted-foreground"><Link className={linkClass} href={href}>{totals.marginRate}%</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-xs text-muted-foreground"><Link className={linkClass} href={href}>{formatSourceDateRange(version.expectedStartDate, version.expectedEndDate)}</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0"><Link className={linkClass} href={href}><span className={`rounded px-2 py-1 text-xs font-medium ${getSourceStatusClass(sourceStatus)}`}>{sourceStatus}</span></Link></TableCell>
      <TableCell className="whitespace-nowrap p-0"><Link className={linkClass} href={href}><span className="rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">{confirmationLabel}</span></Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-xs text-muted-foreground"><Link className={linkClass} href={href}>{version.version}차 (이전)</Link></TableCell>
      <TableCell className="whitespace-nowrap p-0 text-center text-xs text-ssoo-info"><Link className={linkClass} href={href}>조회 →</Link></TableCell>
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
  item: CrmOpportunity | null;
  query: OpportunityWorkspaceQuery;
  versionData: CrmOpportunityVersionListResponse | null;
  isVersionLoading: boolean;
  historyData: CrmOpportunityHistoryListResponse | null;
  isHistoryLoading: boolean;
  quotePreview: CrmOpportunityQuotePreview | null;
  isQuotePreviewLoading: boolean;
  opportunityAccess: CrmOpportunityAccessSnapshot | null;
  isAccessLoading: boolean;
  isWorkflowSaving: boolean;
  isQuoteWorkflowSaving: boolean;
  isQuoteDmsDraftSaving: boolean;
  isQuoteDmsLifecycleExecuting: boolean;
  onEdit: (item: CrmOpportunity) => void;
  onConfirm: (item: CrmOpportunity) => void;
  onReopen: (item: CrmOpportunity) => void;
  onRevokeContract: (item: CrmOpportunity) => void;
  onConvertToContract: (item: CrmOpportunity) => void;
  onAddVersion: (item: CrmOpportunity) => void;
  onSaveQuoteWorkflow: (item: CrmOpportunity, request: CrmQuoteWorkflowUpdateRequest) => void;
  onCreateQuoteDmsDraft: (item: CrmOpportunity, templateKey: string) => void;
  onExecuteQuoteDmsLifecycle: (item: CrmOpportunity) => void;
}) {
  const codeLabel = useCrmCodeLabel(['payment_term']);
  const accessFeatures = item && opportunityAccess?.opportunityId === item.id ? opportunityAccess.features : null;
  const canConfirm = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && !item.confirmed && item.status !== 'lost' && item.status !== 'hold' && item.revenueTotal > 0 : false;
  const canReopen = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && item.confirmed : false;
  const canRevokeContract = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && item.confirmed && item.contractCreated && Boolean(item.contractCode) : false;
  const canConvertToContract = item ? Boolean(accessFeatures?.canConfirmOpportunity) && item.isLatest && item.confirmed && !item.contractCreated && item.revenueTotal > 0 : false;
  const canAddVersion = item ? Boolean(accessFeatures?.canAddVersion) && item.isLatest && item.confirmed && !item.contractCreated : false;
  const canEdit = item ? Boolean(accessFeatures?.canEditOpportunity) && !item.confirmed && item.isLatest : false;
  const canEditQuote = item ? Boolean(accessFeatures?.canEditOpportunity) && item.isLatest && !item.contractCreated : false;
  const accessPendingTitle = isAccessLoading ? 'CRM 영업기회 권한 확인 중입니다.' : 'CRM 영업기회 권한이 없습니다.';

  return (
    <aside className="min-h-0 overflow-auto bg-card">
      <div className="flex h-9 items-center justify-between border-b border-ssoo-content-border bg-ssoo-content-bg px-2 shadow-sm">
        <h2 className="text-sm font-medium text-muted-foreground">상세 정보</h2>
        {item ? (
          <div className="flex items-center gap-1">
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
        <div className="flex h-full min-h-[280px] items-center justify-center text-sm text-muted-foreground">행을 선택하세요.</div>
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
  preview: CrmOpportunityQuotePreview | null;
  isLoading: boolean;
  canEdit: boolean;
  isSaving: boolean;
  isDmsDraftSaving: boolean;
  isDmsLifecycleExecuting: boolean;
  onSave: (request: CrmQuoteWorkflowUpdateRequest) => void;
  onCreateDmsDraft: (templateKey: string) => void;
  onExecuteDmsLifecycle: () => void;
}) {
  const [workflowStatus, setWorkflowStatus] = useState<CrmQuoteWorkflowStatus>('draft');
  const [clientContactName, setClientContactName] = useState('');
  const [issuedAt, setIssuedAt] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [quoteMemo, setQuoteMemo] = useState('');
  const [selectedTemplateKey, setSelectedTemplateKey] = useState('');

  useEffect(() => {
    if (!preview) {
      setWorkflowStatus('draft');
      setClientContactName('');
      setIssuedAt('');
      setValidUntil('');
      setQuoteMemo('');
      setSelectedTemplateKey('');
      return;
    }

    setWorkflowStatus(preview.workflow.workflowStatus);
    setClientContactName(preview.party.clientContactName ?? '');
    setIssuedAt(preview.workflow.issuedAt.slice(0, 10));
    setValidUntil(preview.workflow.validUntil);
    setQuoteMemo(preview.workflow.quoteMemo ?? '');
    setSelectedTemplateKey(preview.dmsDocument.templateKey);
  }, [preview]);

  if (isLoading) {
    return (
      <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-xs text-ssoo-info">
        견적 후보를 구성하는 중입니다.
      </div>
    );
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
  const dmsDraftDisabled = !canEdit
    || isDmsDraftSaving
    || dmsDocument.readiness !== 'ready'
    || !selectedTemplate?.selectable;
  const dmsLifecycleBlockedReason = dmsDocument.lifecycle.find((step) => step.owner === 'dms' && step.status === 'blocked')?.blockingReasons?.[0];
  const dmsLifecycleDisabled = !canEdit
    || isDmsLifecycleExecuting
    || isDmsDraftSaving
    || !dmsDocument.latestHandoff
    || Boolean(dmsLifecycleBlockedReason);
  const canPrintQuote = preview.workflow.previewStatus === 'candidate' && preview.summary.quoteTotal > 0;

  return (
    <div className="space-y-3">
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
              disabled={!canEdit || isSaving}
              onChange={(event) => setWorkflowStatus(event.target.value as CrmQuoteWorkflowStatus)}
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
              disabled={!canEdit || isSaving}
              maxLength={120}
              onChange={(event) => setClientContactName(event.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            <span className="font-medium">발행 기준일</span>
            <Input
              type="date"
              value={issuedAt}
              disabled={!canEdit || isSaving}
              onChange={(event) => setIssuedAt(event.target.value)}
            />
          </label>
          <label className="space-y-1 text-xs text-muted-foreground">
            <span className="font-medium">유효기한</span>
            <Input
              type="date"
              value={validUntil}
              disabled={!canEdit || isSaving}
              onChange={(event) => setValidUntil(event.target.value)}
            />
          </label>
        </div>
        <label className="space-y-1 text-xs text-muted-foreground">
          <span className="font-medium">견적 메모</span>
          <Textarea
            value={quoteMemo}
            disabled={!canEdit || isSaving}
            maxLength={1000}
            rows={3}
            onChange={(event) => setQuoteMemo(event.target.value)}
          />
        </label>
        <div className="flex justify-end">
          <Button
            type="button"
            size="sm"
            disabled={!canEdit || isSaving || !hasWorkflowChanges}
            onClick={() => onSave({
              status: workflowStatus,
              clientContactName: clientContactName.trim() || undefined,
              issuedAt: issuedAt || undefined,
              validUntil: validUntil || undefined,
              quoteMemo: quoteMemo.trim() || undefined,
            })}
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
          title={canPrintQuote ? '인쇄용 견적서를 열어 인쇄하거나 PDF로 저장합니다.' : '매출이 있는 활성 영업기회만 견적서를 인쇄할 수 있습니다.'}
          onClick={() => openQuotePrintPreview(preview)}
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
          <label className="block space-y-1">
            <span className="font-medium text-foreground">DOCX 템플릿 선택</span>
            <NativeSelect
              value={selectedTemplateKey}
              disabled={!canEdit || isDmsDraftSaving || dmsDocument.templateOptions.length === 0}
              onChange={(event) => setSelectedTemplateKey(event.target.value)}
            >
              {dmsDocument.templateOptions.map((option) => (
                <option key={option.templateKey} value={option.templateKey} disabled={!option.selectable}>
                  {option.templateName}{option.selectable ? '' : ` · ${option.unavailableReason ?? '사용 불가'}`}
                </option>
              ))}
            </NativeSelect>
            {selectedTemplate ? (
              <span className="block text-caption-2xs text-muted-foreground">
                {selectedTemplate.docxFileName ?? 'DOCX binary 없음'} · {selectedTemplate.docxOrigin === 'uploaded' ? '업로드 템플릿' : '자동 생성 템플릿'} · {selectedTemplate.reviewStatus === 'confirmed' ? '검토 확정' : '검토 대기'}
              </span>
            ) : null}
          </label>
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
                      href={`/api/crm/opportunities/${encodeURIComponent(dmsDocument.opportunityId)}/quote-dms-artifacts/${step.key}`}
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
            onClick={() => onCreateDmsDraft(selectedTemplateKey)}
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

function formatQuoteTemplateEvidence(templateEvidence: CrmQuoteDmsDocumentPreview['templateEvidence']): string {
  if (templateEvidence.state === 'available') {
    return `${templateEvidence.templateName ?? templateEvidence.templateKey} · ${templateEvidence.status ?? '상태 미확인'}`;
  }
  return `${templateEvidence.templateKey} · ${templateEvidence.state}`;
}

function formatQuoteLifecycleStatus(status: CrmQuoteDmsDocumentPreview['lifecycle'][number]['status']): string {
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
  lines: CrmQuotePreviewLine[];
}) {
  return (
    <div className="rounded-md border border-border">
      <div className="border-b border-border px-3 py-2 text-xs font-semibold text-muted-foreground">{title}</div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="px-2 py-2 text-left text-caption-2xs">항목</TableHead>
            <TableHead className="w-[64px] px-2 py-2 text-right text-caption-2xs">수량</TableHead>
            <TableHead className="w-[92px] px-2 py-2 text-right text-caption-2xs">단가</TableHead>
            <TableHead className="w-[92px] px-2 py-2 text-right text-caption-2xs">금액</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="px-2 py-3 text-center text-xs text-muted-foreground">{emptyLabel}</TableCell>
            </TableRow>
          ) : lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell className="px-2 py-2 text-xs text-muted-foreground">
                <div className="font-medium text-foreground">{line.label}</div>
                {line.section === 'service' ? (
                  <div className="mt-1 text-caption-2xs text-muted-foreground">
                    {[line.department, line.memberName, line.grade].filter(Boolean).join(' / ') || '-'}
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="px-2 py-2 text-right text-xs text-muted-foreground">{line.quantity ?? '-'}</TableCell>
              <TableCell className="px-2 py-2 text-right text-xs text-muted-foreground">{line.unitPrice ? formatWon(line.unitPrice) : '-'}</TableCell>
              <TableCell className="px-2 py-2 text-right text-xs font-medium text-foreground">{formatWon(line.amount)}</TableCell>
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
  saveError,
  isSaving,
  ownerLookupItems,
  ownerLookupSearch,
  ownerLookupError,
  isOwnerLookupLoading,
  onCancel,
  onSave,
  onTextFieldChange,
  onSelectFieldChange,
  onOwnerUserIdChange,
  onOwnerLookupSearchChange,
  onOwnerLookupReload,
  onLineChange,
  onAddLine,
  onRemoveLine,
  formId,
}: {
  mode: OpportunityEditorMode;
  draft: OpportunityDraft;
  opportunity?: CrmOpportunity;
  readOnly?: boolean;
  sourceCompatible?: boolean;
  saveError: string | null;
  isSaving: boolean;
  ownerLookupItems: CrmOpportunityOwnerLookupItem[];
  ownerLookupSearch: string;
  ownerLookupError: string | null;
  isOwnerLookupLoading: boolean;
  onCancel: () => void;
  onSave: () => Promise<void>;
  onTextFieldChange: (field: OpportunityDraftTextField, value: string) => void;
  onSelectFieldChange: (field: OpportunityDraftSelectField, value: string) => void;
  onOwnerUserIdChange: (ownerUserId: string, ownerName?: string) => void;
  onOwnerLookupSearchChange: (value: string) => void;
  onOwnerLookupReload: () => void;
  onLineChange: (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => void;
  onAddLine: (kind: OpportunityDraftLineKind, category?: CrmOpportunityLineCategory) => void;
  onRemoveLine: (kind: OpportunityDraftLineKind, index: number) => void;
  /** Source form id, so the page toolbar's 저장 can submit it (keeps native required checks). */
  formId?: string;
}) {
  const fieldId = useId();
  const commonCodes = useCrmCommonCodeOptions(['biz_type', 'group_type', 'payment_term', 'labor_grade']);
  const gradeOptions = commonCodes.options.labor_grade ?? [];
  const laborPrices = useLaborUnitPriceLookup(draft.expectedContractDate, '예상 계약일자', !readOnly);
  const [laborPriceNotice, setLaborPriceNotice] = useState<string | null>(null);
  const addLine = (kind: OpportunityDraftLineKind, category?: CrmOpportunityLineCategory) => {
    if (!laborPrices.hasBaseDate) {
      window.alert('예상 계약일자를 먼저 작성해야 합니다.');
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
  const selectedOwnerInLookup = Boolean(draft.ownerUserId && ownerLookupItems.some((item) => item.userId === draft.ownerUserId));
  const ownerLookupStateText = isOwnerLookupLoading
    ? '조회 중'
    : `${ownerLookupItems.length.toLocaleString('ko-KR')}명`;
  const [ownerDialogOpen, setOwnerDialogOpen] = useState(false);
  const [pendingOwnerId, setPendingOwnerId] = useState('');
  const [pendingOwnerName, setPendingOwnerName] = useState('');
  const ownerSearchInput = <SsooSearchInput id={`crm-source-opportunity-owner-lookup-${fieldId}`} name="crm-source-opportunity-owner-lookup-query" ariaLabel="원본 영업기회 담당 사용자 검색" intent="entity-lookup" value={ownerLookupSearch} placeholder="이름, 계정, 이메일, 부서" onChange={(event) => onOwnerLookupSearchChange(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onOwnerLookupReload(); } }} />;

  if (sourceCompatible) {
    return (
      <aside className="min-h-0 bg-card">
        <form
          id={formId}
          className="flex min-h-full flex-col"
          onSubmit={(event) => {
            event.preventDefault();
            if (!readOnly) void onSave();
          }}
        >
          <div className="border-b border-border bg-ssoo-content-bg px-4 py-3">
            <p className="text-sm text-muted-foreground">
              {opportunity && !opportunity.isLatest ? '이전 차수는 조회만 가능합니다.' : opportunity?.contractCreated ? '계약확정 상태입니다. 계약취소 후에도 영업기회 확정은 유지됩니다.' : opportunity?.confirmed ? '확정된 영업기회입니다. 확정취소 후 수정할 수 있습니다.' : readOnly ? '조회 권한으로 열람 중입니다.' : '영업기회의 기본 정보와 매출·원가를 입력하세요.'}
            </p>
          </div>

          <fieldset disabled={readOnly} className="min-w-0 space-y-5 p-5 disabled:opacity-100">
            {saveError ? (
              <SsooErrorNotice className="gap-2 px-3 py-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{saveError}</span>
              </SsooErrorNotice>
            ) : null}

            <section className="space-y-4 rounded-lg border border-border bg-card p-5">
              <BusinessOrganizationField value={draft.ownerOrganizationId} onChange={value => onTextFieldChange('ownerOrganizationId', value)} readOnly={readOnly || mode !== 'create'} />
              <SourceEditorField label="고객명 *" htmlFor={`${fieldId}-customer`}>
                <Input id={`${fieldId}-customer`} required placeholder="고객사명 입력" value={draft.customerName} onChange={(event) => onTextFieldChange('customerName', event.target.value)} />
              </SourceEditorField>
              <SourceEditorField label="고객사 담당자" htmlFor={`${fieldId}-client-contact`}>
                <Input id={`${fieldId}-client-contact`} placeholder="고객사 담당자명 입력" value={draft.clientContactName} onChange={(event) => onTextFieldChange('clientContactName', event.target.value)} />
              </SourceEditorField>
              <SourceEditorField label="영업기회명 *" htmlFor={`${fieldId}-opportunity-name`}>
                <Input id={`${fieldId}-opportunity-name`} required placeholder="영업기회 제목 입력" value={draft.opportunityName} onChange={(event) => onTextFieldChange('opportunityName', event.target.value)} />
              </SourceEditorField>
              <SourceEditorField label="영업담당자 *">
                {readOnly ? (
                  <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                    <div className="flex min-h-10 items-center justify-between gap-2 rounded-md border border-border bg-muted px-3 text-sm text-foreground">
                      <span>{draft.ownerName || '-'}</span>
                      <Button variant="plain" size="plain" type="button" disabled className="text-xs text-muted-foreground" aria-label="영업담당자 제거">✕</Button>
                    </div>
                    <Button variant="outline" type="button" disabled><Search className="h-3.5 w-3.5" /> 도움창</Button>
                  </div>
                ) : (
                  <Fragment>
                    <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                      {ownerDialogOpen ? <span className="truncate text-sm text-muted-foreground">{ownerLookupSearch}</span> : ownerSearchInput}
                      <Button variant="outline" type="button" onClick={() => { setPendingOwnerId(draft.ownerUserId); setPendingOwnerName(draft.ownerName); setOwnerDialogOpen(true); onOwnerLookupReload(); }}><Search className="h-3.5 w-3.5" /> 도움창</Button>
                    </div>
                    <NativeSelect
                      className="mt-2"
                      value={draft.ownerUserId || OWNER_LOOKUP_EMPTY_VALUE}
                      onChange={(event) => onOwnerUserIdChange(event.target.value === OWNER_LOOKUP_EMPTY_VALUE ? '' : event.target.value)}
                    >
                      <option value={OWNER_LOOKUP_EMPTY_VALUE}>선택 안함</option>
                      {draft.ownerUserId && !selectedOwnerInLookup ? <option value={draft.ownerUserId}>{draft.ownerName} · #{draft.ownerUserId}</option> : null}
                      {ownerLookupItems.map((item) => <option key={item.userId} value={item.userId}>{formatOwnerLookupLabel(item)}</option>)}
                    </NativeSelect>
                    {ownerLookupError ? <SsooErrorNotice as="p" compact className="mt-1" error={ownerLookupError} /> : <p className="mt-1 text-xs text-muted-foreground">{ownerLookupStateText}</p>}
                    <Dialog open={ownerDialogOpen} onOpenChange={setOwnerDialogOpen}>
                      <DialogContent aria-describedby={undefined}>
                        <DialogTitle>영업담당자 선택</DialogTitle>
                        <div className="flex gap-2">
                          {ownerSearchInput}
                          <Button type="button" variant="outline" disabled={isOwnerLookupLoading} onClick={onOwnerLookupReload}>검색</Button>
                        </div>
                        {ownerLookupError ? <SsooErrorNotice error={ownerLookupError} /> : null}
                        <NativeSelect aria-label="담당자 후보" value={pendingOwnerId || OWNER_LOOKUP_EMPTY_VALUE} onChange={(event) => { const id = event.target.value === OWNER_LOOKUP_EMPTY_VALUE ? '' : event.target.value; setPendingOwnerId(id); const owner = ownerLookupItems.find((item) => item.userId === id); setPendingOwnerName(owner ? getOwnerLookupDisplayName(owner) : ''); }}>
                          <option value={OWNER_LOOKUP_EMPTY_VALUE}>선택 안함</option>
                          {pendingOwnerId && !ownerLookupItems.some((item) => item.userId === pendingOwnerId) ? <option value={pendingOwnerId}>{pendingOwnerName} · #{pendingOwnerId}</option> : null}
                          {ownerLookupItems.map((item) => <option key={item.userId} value={item.userId}>{formatOwnerLookupLabel(item)}</option>)}
                        </NativeSelect>
                        <p className="text-sm text-muted-foreground">{isOwnerLookupLoading ? '조회 중' : ownerLookupItems.length ? ownerLookupStateText : '검색 결과가 없습니다.'}</p>
                        <div className="flex justify-end gap-2">
                          <Button type="button" variant="outline" onClick={() => setOwnerDialogOpen(false)}>취소</Button>
                          <Button type="button" disabled={isOwnerLookupLoading || Boolean(ownerLookupError)} onClick={() => { onOwnerUserIdChange(pendingOwnerId, pendingOwnerName); setOwnerDialogOpen(false); }}>선택 확인</Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </Fragment>
                )}
              </SourceEditorField>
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
            </section>

            <SourceEditorField label="예상 계약일자 *" htmlFor={`${fieldId}-expected-contract-date`}>
              <Input id={`${fieldId}-expected-contract-date`} type="date" required className="sm:max-w-[240px]" value={draft.expectedContractDate} onChange={(event) => onTextFieldChange('expectedContractDate', event.target.value)} />
            </SourceEditorField>

            <EditorSection title="예상계약기간" semanticLabel>
              <div className="grid items-center gap-2 sm:grid-cols-[1fr_auto_1fr]">
                <Input id={`${fieldId}-expected-start`} type="date" value={draft.expectedStartDate} onChange={(event) => onTextFieldChange('expectedStartDate', event.target.value)} />
                <span className="text-center text-muted-foreground">~</span>
                <Input id={`${fieldId}-expected-end`} type="date" value={draft.expectedEndDate} onChange={(event) => onTextFieldChange('expectedEndDate', event.target.value)} />
              </div>
              {draft.expectedStartDate && draft.expectedEndDate && draft.expectedEndDate < draft.expectedStartDate
                ? <SsooErrorNotice compact className="mt-2" error={formatDraftDuration(draft.expectedStartDate, draft.expectedEndDate)} />
                : <p className="mt-2 text-sm text-muted-foreground" aria-live="polite">기간: {formatDraftDuration(draft.expectedStartDate, draft.expectedEndDate)}</p>}
            </EditorSection>

            <SourceEditorField label="다음 행동" htmlFor={`${fieldId}-next-action`}>
              <Textarea id={`${fieldId}-next-action`} value={draft.nextAction} onChange={(event) => onTextFieldChange('nextAction', event.target.value)} />
            </SourceEditorField>

            {laborPriceNoticeView}
            <LineEditorGroups
              title="예상원가"
              kind="costLines"
              lines={draft.costLines}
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
              tabbed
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
              tabbed
            />

            <EditorSection title="Special DC 및 예상 손익">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">Special DC 방식</span>
                  <NativeSelect id={`${fieldId}-discount-type`} value={draft.specialDiscountType} onChange={(event) => onSelectFieldChange('specialDiscountType', event.target.value)}>
                    {Object.entries(discountTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </NativeSelect>
                </div>
                <div>
                  <span className="mb-1 block text-xs font-medium text-muted-foreground">{draft.specialDiscountType === 'rate' ? 'Special DC (%)' : 'Special DC (원)'}</span>
                  <Input id={`${fieldId}-discount-value`} type="number" min="0" max={draft.specialDiscountType === 'rate' ? 100 : undefined} step={draft.specialDiscountType === 'rate' ? '0.01' : '1'} value={draft.specialDiscountValue} onChange={(event) => onTextFieldChange('specialDiscountValue', event.target.value)} />
                </div>
              </div>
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
          if (!readOnly) void onSave();
        }}
      >
        <div className="flex h-9 items-center justify-between border-b border-ssoo-content-border bg-ssoo-content-bg px-2 shadow-sm">
          <h2 className="text-sm font-medium text-muted-foreground">{mode === 'create' ? '영업기회 등록' : readOnly ? '영업기회 조회' : '영업기회 수정'}</h2>
          <div className="flex items-center gap-1">
            <Button variant="plain" size="plain" type="button" className="h-7 px-2 text-xs" onClick={onCancel}>
              <X className="h-3.5 w-3.5" /> {readOnly ? '목록' : '취소'}
            </Button>
            {!readOnly ? <Button size="sm" type="submit" disabled={isSaving}>
              <Save className="h-3.5 w-3.5" /> {isSaving ? '저장 중' : '저장'}
            </Button> : null}
          </div>
        </div>

        <fieldset disabled={readOnly} className="min-w-0 space-y-4 p-4 disabled:opacity-100">
          {saveError ? (
            <SsooErrorNotice className="gap-2 px-3 py-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </SsooErrorNotice>
          ) : null}

          <EditorSection title="기본 정보">
            <BusinessOrganizationField value={draft.ownerOrganizationId} onChange={value => onTextFieldChange('ownerOrganizationId', value)} readOnly={readOnly || mode !== 'create'} />
            <div className="grid grid-cols-2 gap-2">
              <EditorField label="고객사">
                <Input required value={draft.customerName} onChange={(event) => onTextFieldChange('customerName', event.target.value)} />
              </EditorField>
              <EditorField label="담당자">
                <Input required value={draft.ownerName} onChange={(event) => onTextFieldChange('ownerName', event.target.value)} />
              </EditorField>
              <EditorField label="수신 담당자">
                <Input value={draft.clientContactName} onChange={(event) => onTextFieldChange('clientContactName', event.target.value)} />
              </EditorField>
              <div className="col-span-2">
                <span className="mb-1 block text-xs font-medium text-muted-foreground">담당 사용자</span>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <SsooSearchInput
                    id={`crm-opportunity-owner-lookup-${fieldId}`}
                    name="crm-opportunity-owner-lookup-query"
                    ariaLabel="영업기회 담당 사용자 검색"
                    intent="entity-lookup"
                    value={ownerLookupSearch}
                    placeholder="이름, 계정, 이메일"
                    onChange={(event) => onOwnerLookupSearchChange(event.target.value)}
                  />
                  <Button variant="outline" type="button" disabled={isOwnerLookupLoading} onClick={onOwnerLookupReload}>
                    <Search className="h-3.5 w-3.5" /> 조회
                  </Button>
                </div>
                <NativeSelect
                  className="mt-2"
                  value={draft.ownerUserId || OWNER_LOOKUP_EMPTY_VALUE}
                  onChange={(event) => onOwnerUserIdChange(event.target.value === OWNER_LOOKUP_EMPTY_VALUE ? '' : event.target.value)}
                >
                  <option value={OWNER_LOOKUP_EMPTY_VALUE}>선택 안함</option>
                  {draft.ownerUserId && !selectedOwnerInLookup ? (
                    <option value={draft.ownerUserId}>{draft.ownerName ? `${draft.ownerName} · #${draft.ownerUserId}` : `#${draft.ownerUserId}`}</option>
                  ) : null}
                  {ownerLookupItems.map((item) => (
                    <option key={item.userId} value={item.userId}>{formatOwnerLookupLabel(item)}</option>
                  ))}
                </NativeSelect>
                {ownerLookupError ? (
                  <SsooErrorNotice as="p" compact className="mt-1" error={ownerLookupError} />
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">{ownerLookupStateText}</p>
                )}
              </div>
              <EditorField label="영업기회명" className="col-span-2">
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
              {commonCodes.error ? <SsooErrorNotice as="p" compact className="col-span-2">{commonCodes.error} 기존 입력 방식을 유지합니다.</SsooErrorNotice> : null}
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
              <EditorField label="다음 행동" className="col-span-2">
                <Textarea value={draft.nextAction} onChange={(event) => onTextFieldChange('nextAction', event.target.value)} />
              </EditorField>
            </div>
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
    <section className="rounded-md border border-border bg-card">
      <div className="flex min-h-10 items-center justify-between border-b border-border bg-muted px-3 py-2">
        <h3 className="text-xs font-semibold text-muted-foreground">{semanticLabel ? <label>{title}</label> : title}</h3>
        {action}
      </div>
      <div className="p-3">{children}</div>
    </section>
  );
}

function EditorField({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  return (
    <label className={className}>
      <span className="mb-1 block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function SourceEditorField({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-muted-foreground" htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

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
}: {
  title: string;
  kind: OpportunityDraftLineKind;
  lines: OpportunityDraftLine[];
  groups: Array<{ category: CrmOpportunityLineCategory; label: string }>;
  onAddLine: (kind: OpportunityDraftLineKind, category?: CrmOpportunityLineCategory) => void;
  onLineChange: (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => void;
  onRemoveLine: (kind: OpportunityDraftLineKind, index: number) => void;
  gradeOptions: CrmCommonCodeOption[];
  sourceCompatible?: boolean;
  /** Show one group at a time behind segmented tabs (registration form). */
  tabbed?: boolean;
}) {
  const [activeCategory, setActiveCategory] = useState(groups[0]?.category);
  const visibleGroups = tabbed
    ? groups.filter((group) => group.category === activeCategory).slice(0, 1)
    : groups;
  return (
    <EditorSection title={title} semanticLabel={sourceCompatible}>
      {tabbed ? (
        <SegmentedControl aria-label={`${title} 구분`} className="mb-3">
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
  category: CrmOpportunityLineCategory;
  label: string;
  lines: OpportunityDraftLine[];
  onAddLine: (kind: OpportunityDraftLineKind, category?: CrmOpportunityLineCategory) => void;
  onLineChange: (
    kind: OpportunityDraftLineKind,
    index: number,
    patch: Partial<Pick<OpportunityDraftLine, OpportunityDraftLineField>>,
  ) => void;
  onRemoveLine: (kind: OpportunityDraftLineKind, index: number) => void;
  gradeOptions: CrmCommonCodeOption[];
  sourceCompatible: boolean;
  tabbed: boolean;
}) {
  const indexedLines = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => line.category === category);
  const isServiceLike = category !== 'product';
  const isCost = kind === 'costLines';
  // Cost tabs already separate internal/external service cost; serviceType keeps its category default.
  const showServiceType = isServiceLike && !(isCost && tabbed);
  const emptyColSpan = (isServiceLike ? isCost ? 12 : 11 : isCost ? 8 : 7) - (isServiceLike && !showServiceType ? 1 : 0);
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
        <Table className="w-full min-w-[860px] text-xs">
          <TableHeader className="bg-card text-left text-muted-foreground">
            <TableRow>
              <TableHead className="w-[160px] px-2 py-2">항목</TableHead>
              {isServiceLike ? <TableHead className="w-[100px] px-2 py-2">소속</TableHead> : null}
              {isServiceLike ? <TableHead className="w-[100px] px-2 py-2">성명/그룹</TableHead> : null}
              {isServiceLike ? <TableHead className="w-[82px] px-2 py-2">등급</TableHead> : null}
              {showServiceType ? <TableHead className="w-[74px] px-2 py-2">구분</TableHead> : null}
              <TableHead className="w-[82px] px-2 py-2 text-right">수량</TableHead>
              <TableHead className="w-[110px] px-2 py-2 text-right">단가</TableHead>
              <TableHead className="w-[86px] px-2 py-2 text-right">절사</TableHead>
              {kind === 'revenueLines' ? <TableHead className="w-[72px] px-2 py-2 text-right">이익률</TableHead> : null}
              {isCost ? <TableHead className="w-[72px] px-2 py-2 text-center">매출</TableHead> : null}
              {isCost ? <TableHead className="w-[112px] px-2 py-2 text-right">매출단가</TableHead> : null}
              <TableHead className="w-[120px] px-2 py-2 text-right">금액</TableHead>
              <TableHead className="w-[44px] px-2 py-2"><span className="sr-only">삭제</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody className="divide-y divide-border">
            {indexedLines.map(({ line, index }) => (
              <TableRow key={line.id}>
                <TableCell className="px-2 py-2">
                  <Input value={line.label} placeholder={category === 'product' ? '상품명' : '업무/역할'} onChange={(event) => onLineChange(kind, index, { label: event.target.value })} />
                </TableCell>
                {isServiceLike ? (
                  <TableCell className="px-2 py-2">
                    <Input value={line.department} placeholder="소속" onChange={(event) => onLineChange(kind, index, { department: event.target.value })} />
                  </TableCell>
                ) : null}
                {isServiceLike ? (
                  <TableCell className="px-2 py-2">
                    <Input value={line.memberName} placeholder="성명/그룹" onChange={(event) => onLineChange(kind, index, { memberName: event.target.value })} />
                  </TableCell>
                ) : null}
                {isServiceLike ? (
                  <TableCell className="px-2 py-2">
                    <LaborGradeSelect value={line.grade} options={gradeOptions} onChange={(grade) => onLineChange(kind, index, { grade })} />
                  </TableCell>
                ) : null}
                {showServiceType ? (
                  <TableCell className="px-2 py-2">
                    <NativeSelect value={line.serviceType} onChange={(event) => onLineChange(kind, index, { serviceType: event.target.value as CrmOpportunityServiceType })}>
                      {Object.entries(serviceTypeLabels).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
                    </NativeSelect>
                  </TableCell>
                ) : null}
                <TableCell className="px-2 py-2">
                  <Input type="number" min="0" step="0.01" value={line.quantity} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { quantity: event.target.value })} />
                </TableCell>
                <TableCell className="px-2 py-2">
                  <Input type="number" min="0" value={line.unitPrice} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { unitPrice: event.target.value })} />
                </TableCell>
                <TableCell className="px-2 py-2">
                  <Input type="number" min="0" value={line.truncUnit} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { truncUnit: event.target.value })} />
                </TableCell>
                {kind === 'revenueLines' ? (
                  <TableCell className="px-2 py-2">
                    <Input disabled={!line.linkedCostLineId} type="number" step="any" value={line.marginRate} className="text-right" placeholder="—" onChange={(event) => onLineChange(kind, index, { marginRate: event.target.value })} />
                  </TableCell>
                ) : null}
                {isCost ? (
                  <TableCell className="px-2 py-2 text-center">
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
                  <TableCell className="px-2 py-2">
                    <Input disabled={!line.revenueLinked} type="number" min="0" value={line.revenueUnitPrice} className="text-right" placeholder="0" onChange={(event) => onLineChange(kind, index, { revenueUnitPrice: event.target.value })} />
                  </TableCell>
                ) : null}
                <TableCell className="px-2 py-2 text-right font-medium text-foreground">{formatWon(getDraftLineAmount(line))}</TableCell>
                <TableCell className="px-2 py-2">
                  <Button variant="ghost" size="icon" type="button" disabled={kind === 'revenueLines' && Boolean(line.linkedCostLineId)} title={line.linkedCostLineId ? '원가 연동 행' : '라인 삭제'} onClick={() => onRemoveLine(kind, index)}>
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="sr-only">라인 삭제</span>
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {indexedLines.length === 0 ? (
              <TableRow>
                <TableCell className="px-3 py-4 text-center text-muted-foreground" colSpan={emptyColSpan}>{lineCategoryLabels[category]} 내역 없음</TableCell>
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

function LineTable({ lines }: { lines: CrmOpportunityLine[] }) {
  return (
    <div className="overflow-hidden rounded-md border border-border">
      <Table className="w-full text-xs">
        <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
          <TableRow>
            <TableHead className="px-3 py-2">구분/항목</TableHead>
            <TableHead className="w-[96px] px-3 py-2 text-right">수량</TableHead>
            <TableHead className="w-[112px] px-3 py-2 text-right">단가</TableHead>
            <TableHead className="w-[112px] px-3 py-2 text-right">금액</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="divide-y divide-border">
          {lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell className="px-3 py-2 text-muted-foreground">
                <div className="font-medium text-foreground">{lineCategoryLabels[line.category]} · {line.label}</div>
                {line.department || line.memberName || line.grade || line.serviceType ? (
                  <div className="mt-0.5 text-caption-2xs text-muted-foreground">
                    {[line.department, line.memberName, line.grade, line.serviceType ? serviceTypeLabels[line.serviceType] : undefined].filter(Boolean).join(' / ')}
                  </div>
                ) : null}
              </TableCell>
              <TableCell className="px-3 py-2 text-right text-muted-foreground">{line.quantity ?? '-'}</TableCell>
              <TableCell className="px-3 py-2 text-right text-muted-foreground">{line.unitPrice ? formatWon(line.unitPrice) : '-'}</TableCell>
              <TableCell className="px-3 py-2 text-right font-medium text-foreground">{formatCurrency(line.amount)}</TableCell>
            </TableRow>
          ))}
          {lines.length === 0 ? <TableRow><TableCell className="px-3 py-4 text-center text-muted-foreground" colSpan={4}>내역 없음</TableCell></TableRow> : null}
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
