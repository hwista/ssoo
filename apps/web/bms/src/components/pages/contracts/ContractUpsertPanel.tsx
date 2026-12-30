'use client';
import { SsooFormGrid, SsooFormRegion } from '@ssoo/web-shell';

import { SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody, SsooWorkspaceDialogHeader, useSsooEditorExit, useSsooUnsavedChanges, useSsooWorkspaceConfirm, SsooWorkspaceDialogContent, SsooWorkspacePage, SsooWorkspaceSection, SsooWorkspacePicker, SsooWorkspaceDisclosure, SsooErrorNotice, SsooEntitySearch, SsooField, ssooToast, showSsooErrorAlert } from '@ssoo/web-shell';

import { formatOwnerLookupLabel, getOwnerLookupDisplayName } from '@/lib/bmsOwnerLookup';

import { useAuthStore } from '@/stores/auth.store';
import { BusinessOrganizationField } from '@/components/common/BusinessOrganizationField';
import { ExecutionTeamField } from '@/components/common/ExecutionTeamField';
import { VendorQuoteImportButton } from '@/components/common/VendorQuoteImport';
import type { VendorQuoteCostLine } from '@/lib/vendorQuoteLines';

import { createSharedHttpError } from '@ssoo/web-auth';

import { useCallback, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, FilePlus2, PencilLine, Plus, Save, Trash2, Wand2 } from 'lucide-react';
import type {
  BmsBillingSplitPreviewResponse,
  BmsBillingSplitTarget,
  BmsContract,
  BmsContractStatus,
  BmsContractUpsertLine,
  BmsContractUpsertRequest,
  BmsOpportunityOwnerLookupItem,
  BmsOpportunityDiscountType,
  BmsOpportunityLineCategory,
  BmsOpportunityServiceType,
} from '@ssoo/types/bms';
import { Button, Checkbox, Dialog, DialogDescription, DialogTitle, Input, NativeSelect, SegmentedControl, SegmentedControlItem, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, Textarea } from '@ssoo/web-ui';
import { type BmsCommonCodeOption, useBmsCommonCodeOptions, withCurrentCodeOption } from '@/hooks/queries/useCommonCodes';
import { useBmsLaborUnitPriceLookup } from '@/hooks/queries/useLaborUnitPrices';
import { LaborGradeSelect } from '@/components/common/LaborGradeSelect';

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

type RevenueCategory = Extract<BmsOpportunityLineCategory, 'product' | 'service'>;
type CostCategory = Extract<BmsOpportunityLineCategory, 'product' | 'internal-cost' | 'external-cost'>;

interface ContractHeaderDraft {
  sourceOpportunityCode: string;
  customerName: string;
  contractName: string;
  ownerOrganizationId: string;
  /** Execution team of a stand-alone contract on creation; a contract from an opportunity follows the opportunity. */
  executionOrgId: string;
  ownerName: string;
  clientContactName: string;
  ownerUserId: string;
  businessType: string;
  industryLine: string;
  region: 'domestic' | 'overseas' | 'unspecified';
  status: BmsContractStatus;
  /** 계약일자(YYYY-MM-DD). 필수이며 내부인력 단가 적용 연도의 기준이다. */
  contractDate: string;
  contractStartDate: string;
  contractEndDate: string;
  wbsCode: string;
  paymentTermCode: string;
  specialDiscountType: BmsOpportunityDiscountType;
  specialDiscountValue: string;
  nextAction: string;
}

interface RevenueLineDraft {
  id: string;
  category: RevenueCategory;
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
  linkedCostLineId: string;
}

interface CostLineDraft {
  id: string;
  category: CostCategory;
  label: string;
  quantity: string;
  unitPrice: string;
  amount: string;
  department: string;
  memberName: string;
  grade: string;
  serviceType: BmsOpportunityServiceType;
  revenueLinked: boolean;
  revenueUnitPrice: string;
  /** 라인 메모(예: 출처 업체 견적서) */
  memo: string;
}

interface BillingLineDraft {
  id: string;
  billingYm: string;
  revenueAmount: string;
  externalCostAmount: string;
}

interface SplitOptions {
  target: BmsBillingSplitTarget;
  periodMonths: string;
  truncUnit: string;
  includeLastMonth: boolean;
}

export interface ContractEditorState {
  dirty: boolean;
  busy: boolean;
  target?: { id: string | null; name: string; mode: 'create' | 'edit' };
}

export interface ContractUpsertPanelProps {
  selected: BmsContract | null;
  accessToken: string | null;
  canWrite: boolean;
  onSaved: (contract: BmsContract) => void;
  saveScope: { readonly key: string };
  onDeleted: (contractId: string, contractName: string) => void;
  variant?: 'workspace' | 'source';
  canConfirm?: boolean;
  onWorkflow?: (action: 'confirm' | 'reopen') => void;
  workflowPending?: boolean;
  readBlocked?: boolean;
  notices?: ReactNode;
  onCancel?: () => void;
  onEditorStateChange?: (state: ContractEditorState) => void;
}

let draftSequence = 0;

function createDraftId(prefix: string) {
  draftSequence += 1;
  return `${prefix}-${Date.now()}-${draftSequence}`;
}

function createBlankHeader(source = false): ContractHeaderDraft {
  return {
    sourceOpportunityCode: '',
    customerName: '',
    contractName: '',
    ownerOrganizationId: '',
    executionOrgId: '',
    ownerName: '',
    clientContactName: '',
    ownerUserId: '',
    businessType: '',
    industryLine: '',
    region: 'unspecified',
    status: source ? 'active' : 'review',
    contractDate: '',
    contractStartDate: '',
    contractEndDate: '',
    wbsCode: '',
    paymentTermCode: '',
    specialDiscountType: 'amount',
    specialDiscountValue: '',
    nextAction: '계약 조건과 청구계획 검토',
  };
}

function createBlankRevenueLine(patch: Partial<RevenueLineDraft> = {}): RevenueLineDraft {
  return {
    id: createDraftId('rev'),
    category: 'service',
    label: '',
    quantity: '',
    unitPrice: '',
    amount: '',
    marginRate: '',
    truncUnit: '',
    department: '',
    memberName: '',
    grade: '',
    serviceType: 'internal',
    linkedCostLineId: '',
    ...patch,
  };
}

function createBlankCostLine(patch: Partial<CostLineDraft> = {}): CostLineDraft {
  return {
    id: createDraftId('cost'),
    category: 'external-cost',
    label: '',
    quantity: '',
    unitPrice: '',
    amount: '',
    department: '',
    memberName: '',
    grade: '',
    serviceType: 'external',
    revenueLinked: false,
    revenueUnitPrice: '',
    memo: '',
    ...patch,
  };
}

function createBlankBillingLine(patch: Partial<BillingLineDraft> = {}): BillingLineDraft {
  return {
    id: createDraftId('bill'),
    billingYm: '',
    revenueAmount: '',
    externalCostAmount: '',
    ...patch,
  };
}

function normalizeNumericText(value: string, allowDecimal = false) {
  const normalized = allowDecimal ? value.replace(/[^0-9.]/g, '') : value.replace(/[^0-9]/g, '');
  if (!allowDecimal) {
    return normalized;
  }
  const [head, ...tail] = normalized.split('.');
  return tail.length > 0 ? `${head}.${tail.join('')}` : head;
}

function normalizeBillingYm(value: string) {
  const digits = value.replace(/[^0-9]/g, '').slice(0, 6);
  return digits.length > 4 ? `${digits.slice(0, 4)}/${digits.slice(4)}` : digits;
}

function parseNumber(value: string) {
  const normalized = value.replace(/,/g, '').trim();
  if (!normalized) {
    return 0;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

function optionalNumber(value: string) {
  const parsed = parseNumber(value);
  return parsed > 0 ? parsed : undefined;
}

function formatWon(value: number) {
  return `${Math.round(value).toLocaleString('ko-KR')}원`;
}

function formatSourceCompactWon(value: number) {
  const rounded = Math.round(value);
  if (Math.abs(rounded) >= 100000000) {
    return `${(rounded / 100000000).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}억`;
  }
  if (Math.abs(rounded) >= 10000) {
    return `${Math.round(rounded / 10000).toLocaleString('ko-KR')}만`;
  }
  return rounded.toLocaleString('ko-KR');
}

function calculateLineAmount(line: { quantity: string; unitPrice: string; amount: string; truncUnit?: string }) {
  const quantity = Math.round(Math.max(0, parseNumber(line.quantity)) * 100) / 100;
  const unitPrice = Math.round(Math.max(0, parseNumber(line.unitPrice)));
  if (!Number.isFinite(quantity * 100)) return 0;
  const scaledAmount = line.quantity !== '' || line.unitPrice !== ''
    ? BigInt(Math.round(quantity * 100)) * BigInt(unitPrice)
    : BigInt(Math.round(Math.max(0, parseNumber(line.amount)))) * BigInt(100);
  const truncUnit = BigInt(Math.round(Math.max(0, parseNumber(line.truncUnit ?? ''))));
  return Number(truncUnit > BigInt(0)
    ? scaledAmount / (BigInt(100) * truncUnit) * truncUnit
    : (scaledAmount + BigInt(50)) / BigInt(100));
}

function calculateDiscountAmount(subtotal: number, type: BmsOpportunityDiscountType, valueText: string) {
  const rawValue = Math.max(0, parseNumber(valueText));
  const value = type === 'rate' ? Math.round(rawValue * 100) / 100 : Math.round(rawValue);
  if (value <= 0 || subtotal <= 0 || !Number.isFinite(value * 100)) {
    return 0;
  }
  const discount = type === 'rate' ? Number((BigInt(Math.round(subtotal)) * BigInt(Math.round(value * 100)) + BigInt(5000)) / BigInt(10000)) : Math.round(value);
  return Math.min(Math.max(discount, 0), subtotal);
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return 'BMS 계약 처리 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || 'BMS 계약 처리 중 오류가 발생했습니다.';
}

function createHeaderFromContract(contract: BmsContract): ContractHeaderDraft {
  return {
    sourceOpportunityCode: contract.sourceOpportunityCode ?? '',
    customerName: contract.customerName,
    contractName: contract.contractName,
    ownerOrganizationId: contract.ownerOrganizationId ?? '',
    executionOrgId: '',
    ownerName: contract.ownerName,
    clientContactName: contract.clientContactName ?? '',
    ownerUserId: contract.ownerUserId ?? '',
    businessType: contract.businessType,
    industryLine: contract.industryLine,
    region: contract.region,
    status: contract.status,
    contractDate: contract.contractDate ?? '',
    contractStartDate: contract.contractStartDate,
    contractEndDate: contract.contractEndDate,
    wbsCode: contract.wbsCode ?? '',
    paymentTermCode: contract.paymentTermCode ?? '',
    specialDiscountType: contract.specialDiscountType,
    specialDiscountValue: contract.specialDiscountValue > 0 ? String(contract.specialDiscountValue) : '',
    nextAction: contract.nextAction,
  };
}

function createRevenueLineFromContractLine(line: BmsContract['revenueLines'][number]): RevenueLineDraft {
  return createBlankRevenueLine({
    id: line.id,
    category: line.category === 'product' ? 'product' : 'service',
    label: line.label,
    quantity: line.quantity === undefined ? '' : String(line.quantity),
    unitPrice: line.unitPrice === undefined ? '' : String(line.unitPrice),
    amount: line.quantity !== undefined && line.unitPrice !== undefined ? '' : String(line.amount),
    marginRate: line.marginRate === undefined ? '' : String(line.marginRate),
    truncUnit: line.truncUnit === undefined || line.truncUnit === 0 ? '' : String(line.truncUnit),
    department: line.department ?? '',
    memberName: line.memberName ?? '',
    grade: line.grade ?? '',
    serviceType: line.serviceType ?? 'internal',
    linkedCostLineId: line.linkedCostLineId ?? '',
  });
}

function createCostLineFromContractLine(line: BmsContract['costLines'][number]): CostLineDraft {
  const category: CostCategory = line.category === 'product'
    ? 'product'
    : line.category === 'external-cost'
      ? 'external-cost'
      : 'internal-cost';
  return createBlankCostLine({
    id: line.id,
    category,
    label: line.label,
    quantity: line.quantity === undefined ? '' : String(line.quantity),
    unitPrice: line.unitPrice === undefined ? '' : String(line.unitPrice),
    amount: line.quantity !== undefined && line.unitPrice !== undefined ? '' : String(line.amount),
    department: line.department ?? '',
    memberName: line.memberName ?? '',
    grade: line.grade ?? '',
    serviceType: line.serviceType ?? (category === 'external-cost' ? 'external' : 'internal'),
    revenueLinked: line.revenueLinked ?? false,
    revenueUnitPrice: line.revenueUnitPrice === undefined ? '' : String(line.revenueUnitPrice),
    memo: line.memo ?? '',
  });
}

function toUpsertLine(line: RevenueLineDraft | CostLineDraft): BmsContractUpsertLine {
  const amount = calculateLineAmount(line);
  const base: BmsContractUpsertLine = {
    id: line.id,
    category: line.category,
    label: line.label.trim(),
    quantity: line.quantity.trim() ? Math.max(0, parseNumber(line.quantity)) : undefined,
    unitPrice: line.unitPrice.trim() ? Math.max(0, parseNumber(line.unitPrice)) : undefined,
    amount,
    department: line.department.trim() || undefined,
    memberName: line.memberName.trim() || undefined,
    grade: line.grade.trim() || undefined,
    serviceType: line.category === 'product' ? undefined : line.serviceType,
  };

  if ('marginRate' in line) {
    base.marginRate = line.marginRate.trim() ? parseNumber(line.marginRate) : undefined;
    base.truncUnit = optionalNumber(line.truncUnit);
    base.linkedCostLineId = line.linkedCostLineId || undefined;
  } else {
    base.revenueLinked = line.revenueLinked;
    base.revenueUnitPrice = line.revenueUnitPrice.trim() ? parseNumber(line.revenueUnitPrice) : undefined;
    base.memo = line.memo.trim() || undefined;
  }

  return base;
}

export function ContractUpsertPanel({
  selected,
  accessToken,
  canWrite,
  onSaved,
  saveScope,
  onDeleted,
  variant = 'workspace',
  canConfirm = false,
  onWorkflow,
  workflowPending = false,
  readBlocked = false,
  notices,
  onCancel,
  onEditorStateChange,
}: ContractUpsertPanelProps) {
  const ownerActorId = useAuthStore(state => state.user?.userId);
  const [mode, setMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [header, setHeader] = useState<ContractHeaderDraft>(() => createBlankHeader(variant === 'source'));
  const [revenueLines, setRevenueLines] = useState<RevenueLineDraft[]>(() => [createBlankRevenueLine()]);
  const [costLines, setCostLines] = useState<CostLineDraft[]>(() => [createBlankCostLine()]);
  const laborGradeCodes = useBmsCommonCodeOptions(['labor_grade']);
  const gradeOptions = laborGradeCodes.options.labor_grade ?? [];
  const laborPrices = useBmsLaborUnitPriceLookup(header.contractDate, '계약일자', canWrite);
  const [laborPriceNotice, setLaborPriceNotice] = useState<string | null>(null);
  const [billingLines, setBillingLines] = useState<BillingLineDraft[]>([]);
  const [splitOptions, setSplitOptions] = useState<SplitOptions>({
    target: 'both',
    periodMonths: '1',
    truncUnit: '1000',
    includeLastMonth: true,
  });
  const [splitPreview, setSplitPreview] = useState<BmsBillingSplitPreviewResponse | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const draftKey = JSON.stringify({ header, revenueLines, costLines, billingLines });
  const [draftBaseline, setDraftBaseline] = useState(draftKey);
  const draftIsDirty = draftKey !== draftBaseline;
  const draftIsDirtyRef = useRef(draftIsDirty);
  draftIsDirtyRef.current = draftIsDirty;
  useSsooUnsavedChanges(draftIsDirty, isSaving || isDeleting || workflowPending);
  const editorBusy = isSaving || isDeleting || workflowPending;
  const isLocked = !canWrite || (mode === 'edit' && selected?.id === editingId && selected.confirmed);
  const isReadOnly = isLocked || editorBusy || readBlocked;
  const mutationInFlight = useRef(false);
  const authenticated = Boolean(accessToken);
  const saveOwner = useMemo(() => ({ scope: saveScope, userId: ownerActorId, authenticated, mode, editingId }),
    [saveScope, ownerActorId, authenticated, mode, editingId]);
  const saveContext = useRef({ owner: saveOwner, accessToken, readOnly: isReadOnly, selection: { id: selected?.id, confirmed: selected?.confirmed } });
  saveContext.current = { owner: saveOwner, accessToken, readOnly: isReadOnly, selection: { id: selected?.id, confirmed: selected?.confirmed } };
  const saveOperation = useRef<{ owner: typeof saveOwner } | null>(null);
  const deleteOperation = useRef<{ owner: typeof saveOwner } | null>(null);
  const saveMounted = useRef(false);
  useEffect(() => {
    saveMounted.current = true;
    return () => { saveMounted.current = false; saveOperation.current = null; deleteOperation.current = null; };
  }, []);
  useEffect(() => {
    if (saveOperation.current && saveOperation.current.owner !== saveOwner) {
      saveOperation.current = null;
      mutationInFlight.current = false;
      setIsSaving(false);
    }
    if (deleteOperation.current && deleteOperation.current.owner !== saveOwner) {
      deleteOperation.current = null;
      mutationInFlight.current = false;
      setIsDeleting(false);
    }
  }, [saveOwner]);
  const actionScope = JSON.stringify([mode, editingId, selected?.updatedAt, draftKey]);
  const currentActionScope = useRef({ key: actionScope, readOnly: isReadOnly });
  currentActionScope.current = { key: actionScope, readOnly: isReadOnly };
  const { confirm: confirmAction, dialog: actionConfirmation } = useSsooWorkspaceConfirm();
  useEffect(() => {
    onEditorStateChange?.({ dirty: draftIsDirty, busy: editorBusy, target: { id: editingId, name: header.contractName, mode } });
  }, [draftIsDirty, editingId, editorBusy, header.contractName, mode, onEditorStateChange]);
  useEffect(() => () => { onEditorStateChange?.({ dirty: false, busy: false }); }, [onEditorStateChange]);
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: `contract:${mode}:${editingId ?? 'new'}:${selected?.updatedAt ?? ''}`,
    dirty: draftIsDirty, busy: isSaving || isDeleting || workflowPending,
    confirmation: { title: '계약 입력을 취소할까요?', description: '저장하지 않은 계약 정보와 금액·청구계획이 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true },
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [formMessage, setFormMessageState] = useState<string | null>(null);
  const feedbackActor = useMemo(() => ({ userId: ownerActorId, authenticated }), [ownerActorId, authenticated]);
  const savedFeedbackTransition = useRef<{
    actor: typeof feedbackActor;
    draftKey: string;
    from: { id: string | undefined; confirmed: boolean | undefined };
    to: { id: string; confirmed: boolean };
  } | null>(null);
  const setFormMessage = useCallback((message: string | null) => {
    savedFeedbackTransition.current = null;
    setFormMessageState(message);
  }, []);
  useEffect(() => {
    const transition = savedFeedbackTransition.current;
    if (transition && (transition.actor !== feedbackActor || transition.draftKey !== draftKey)) {
      savedFeedbackTransition.current = null;
    }
  }, [draftKey, feedbackActor]);
  const [ownerLookupItems, setOwnerLookupItems] = useState<BmsOpportunityOwnerLookupItem[]>([]);
  const [ownerLookupError, setOwnerLookupError] = useState<string | null>(null);
  const [isOwnerLookupLoading, setIsOwnerLookupLoading] = useState(false);
  const [ownerSearch, setOwnerSearch] = useState('');
  const [submittedOwnerSearch, setSubmittedOwnerSearch] = useState('');
  const ownerLookupPending = useRef(false);
  const [ownerReload, setOwnerReload] = useState(0);
  const ownerScope = JSON.stringify([ownerActorId, selected?.id ?? null, mode, editingId]);
  const ownerLookupKey = JSON.stringify([ownerScope, accessToken, canWrite, submittedOwnerSearch, ownerReload]);
  const [ownerLookupResultKey, setOwnerLookupResultKey] = useState('');
  const ownerLookupBlocked = isOwnerLookupLoading || Boolean(ownerLookupError) || ownerLookupResultKey !== ownerLookupKey;
  const ownerAdmission = useRef({ scope: ownerScope, readOnly: isReadOnly, blocked: ownerLookupBlocked, items: ownerLookupItems, currentId: header.ownerUserId });
  ownerAdmission.current = { scope: ownerScope, readOnly: isReadOnly, blocked: ownerLookupBlocked, items: ownerLookupItems, currentId: header.ownerUserId };
  const [splitOpen, setSplitOpen] = useState(false);
  const splitRequest = useRef(0);
  const savedPayload = useRef('');
  const loadedHeader = useRef<ContractHeaderDraft | null>(null);

  useEffect(() => {
    if (!accessToken || !canWrite) {
      setOwnerLookupItems([]);
      setOwnerLookupResultKey('');
      setOwnerLookupError(null);
      setIsOwnerLookupLoading(false);
      ownerLookupPending.current = false;
      return;
    }

    const abortController = new AbortController();
    ownerLookupPending.current = true;
    setIsOwnerLookupLoading(true);
    setOwnerLookupResultKey('');
    setOwnerLookupError(null);
    const ownerLookupPath = selected?.id
      ? `/api/bms/contracts/${encodeURIComponent(selected.id)}/owners/lookup`
      : '/api/bms/contracts/owners/lookup';
    void fetch(`${ownerLookupPath}?limit=50&search=${encodeURIComponent(submittedOwnerSearch)}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal: abortController.signal,
    })
      .then(async (response) => {
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsOpportunityOwnerLookupItem[]> | BackendErrorResponse | null;
        if (!response.ok || !payload || payload.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        if (!abortController.signal.aborted) { setOwnerLookupItems(payload.data); setOwnerLookupResultKey(ownerLookupKey); }
      })
      .catch((error: unknown) => {
        if (!abortController.signal.aborted) {
          setOwnerLookupItems([]);
          setOwnerLookupResultKey('');
          setOwnerLookupError(error instanceof Error ? error.message : '담당 사용자 목록을 불러오지 못했습니다.');
        }
      })
      .finally(() => {
        if (!abortController.signal.aborted) {
          setIsOwnerLookupLoading(false);
          ownerLookupPending.current = false;
        }
      });

    return () => { abortController.abort(); ownerLookupPending.current = false; };
  }, [accessToken, canWrite, selected?.id, submittedOwnerSearch, ownerReload, ownerLookupKey]);

  const searchOwners = (query: string) => {
    if (!accessToken || !canWrite || isReadOnly || isOwnerLookupLoading || ownerLookupPending.current) return;
    ownerLookupPending.current = true;
    setSubmittedOwnerSearch(query.trim());
    setOwnerReload(value => value + 1);
  };

  const totals = useMemo(() => {
    const revenueSubtotal = revenueLines.reduce((sum, line) => sum + calculateLineAmount(line), 0);
    const specialDiscountAmount = calculateDiscountAmount(revenueSubtotal, header.specialDiscountType, header.specialDiscountValue);
    const revenueTotal = Math.max(revenueSubtotal - specialDiscountAmount, 0);
    const costTotal = costLines.reduce((sum, line) => sum + calculateLineAmount(line), 0);
    const externalCostTotal = costLines.reduce((sum, line) => {
      if (line.category === 'product' || line.category === 'external-cost' || line.serviceType === 'external') {
        return sum + calculateLineAmount(line);
      }
      return sum;
    }, 0);
    const billingRevenueTotal = billingLines.reduce((sum, line) => sum + parseNumber(line.revenueAmount), 0);
    const billingExternalCostTotal = billingLines.reduce((sum, line) => sum + parseNumber(line.externalCostAmount), 0);
    const marginTotal = revenueTotal - costTotal;

    return {
      revenueSubtotal,
      specialDiscountAmount,
      revenueTotal,
      costTotal,
      externalCostTotal,
      billingRevenueTotal,
      billingExternalCostTotal,
      revenueDelta: billingRevenueTotal - revenueTotal,
      externalCostDelta: billingExternalCostTotal - externalCostTotal,
      marginRate: revenueTotal > 0 ? Math.round((marginTotal / revenueTotal) * 10000) / 100 : 0,
    };
  }, [billingLines, costLines, header.specialDiscountType, header.specialDiscountValue, revenueLines]);

  useEffect(() => {
    splitRequest.current += 1;
    setSplitPreview(null);
    setIsPreviewLoading(false);
  }, [header.contractStartDate, header.contractEndDate, totals.revenueTotal, totals.externalCostTotal, splitOptions]);

  const feedbackState = useRef({ id: selected?.id, confirmed: selected?.confirmed });
  useEffect(() => {
    const previous = feedbackState.current;
    if (previous.id !== selected?.id || previous.confirmed !== selected?.confirmed) {
      const transition = savedFeedbackTransition.current;
      savedFeedbackTransition.current = null;
      const acceptedSaveSelection = transition?.actor === feedbackActor && feedbackActor.authenticated
        && transition.draftKey === draftKey
        && transition.from.id === previous.id && transition.from.confirmed === previous.confirmed
        && transition.to.id === selected?.id && transition.to.confirmed === selected?.confirmed
        && editingId === transition.to.id;
      if (!acceptedSaveSelection) setFormMessage(null);
    }
    feedbackState.current = { id: selected?.id, confirmed: selected?.confirmed };
  }, [draftKey, editingId, feedbackActor, selected?.id, selected?.confirmed, setFormMessage]);

  const loadSelected = useCallback((preserveFeedback = false) => {
    if (!selected) {
      return;
    }

    setMode('edit');
    setEditingId(selected.id);
    const persistedHeader = createHeaderFromContract(selected);
    loadedHeader.current = persistedHeader;
    setHeader(persistedHeader);
    const nextRevenue = selected.revenueLines.length > 0 ? selected.revenueLines.map(createRevenueLineFromContractLine) : [createBlankRevenueLine()];
    const nextCost = selected.costLines.length > 0 ? selected.costLines.map(createCostLineFromContractLine) : [createBlankCostLine()];
    const nextBilling = selected.billingPlan.map((line) => createBlankBillingLine({
      id: line.id,
      billingYm: line.billingYm,
      revenueAmount: String(line.revenueAmount),
      externalCostAmount: String(line.externalCostAmount),
    }));
    setRevenueLines(nextRevenue);
    setCostLines(nextCost);
    setBillingLines(nextBilling);
    setDraftBaseline(JSON.stringify({ header: persistedHeader, revenueLines: nextRevenue, costLines: nextCost, billingLines: nextBilling }));
    setSplitPreview(null);
    if (!preserveFeedback) {
      setFormError(null);
      setFormMessage(null);
    }
  }, [selected, setFormMessage]);

  useEffect(() => {
    if (selected && mode === 'edit' && editingId === selected.id && !draftIsDirtyRef.current) {
      loadSelected(true);
    }
  }, [editingId, loadSelected, mode, selected]);

  useEffect(() => {
    if (variant === 'source' && selected && editingId !== selected.id) {
      loadSelected();
    }
  }, [editingId, loadSelected, selected, variant]);

  const resetCreate = useCallback(() => {
    setMode('create');
    setEditingId(null);
    const nextHeader = createBlankHeader(variant === 'source');
    const nextRevenue = [createBlankRevenueLine()];
    const nextCost = [createBlankCostLine()];
    setHeader(nextHeader);
    setRevenueLines(nextRevenue);
    setCostLines(nextCost);
    setBillingLines([]);
    setDraftBaseline(JSON.stringify({ header: nextHeader, revenueLines: nextRevenue, costLines: nextCost, billingLines: [] }));
    setSplitPreview(null);
    setFormError(null);
    setFormMessage(null);
  }, [variant, setFormMessage]);

  const setHeaderField = useCallback(<K extends keyof ContractHeaderDraft>(key: K, value: ContractHeaderDraft[K]) => {
    setHeader((current) => ({ ...current, [key]: value }));
    setFormError(null);
    setFormMessage(null);
  }, [setFormMessage]);
  const setExecutionOrgId = useCallback((value: string) => setHeaderField('executionOrgId', value), [setHeaderField]);
  const showExecutionTeam = mode !== 'edit' && !header.sourceOpportunityCode.trim();

  const setOwnerUserId = useCallback((ownerUserId: string, expectedScope = ownerScope) => {
    const current = ownerAdmission.current;
    if (current.scope !== expectedScope || current.readOnly || mutationInFlight.current) return false;
    if (ownerUserId === current.currentId) return true;
    const owner = current.items.find(item => item.userId === ownerUserId);
    if (ownerUserId && (current.blocked || !owner)) return false;
    setHeader(header => ({
      ...header,
      ownerUserId,
      ownerName: owner ? (owner.displayName?.trim() || owner.userName) : '',
    }));
    setFormError(null);
    setFormMessage(null);
    return true;
  }, [ownerScope, setFormMessage]);

  const updateRevenueLine = useCallback((id: string, patch: Partial<RevenueLineDraft>) => {
    setRevenueLines((current) => current.map((line) => {
      if (line.id !== id) return line;
      const next = { ...line, ...patch };
      const cost = costLines.find((item) => item.id === line.linkedCostLineId);
      const costPrice = cost ? parseNumber(cost.unitPrice) : 0;
      if (costPrice > 0 && patch.marginRate !== undefined && patch.marginRate.trim() && parseNumber(patch.marginRate) < 100) {
        next.unitPrice = String(Math.round(costPrice / (1 - parseNumber(patch.marginRate) / 100)));
      } else if (costPrice > 0 && patch.unitPrice !== undefined) {
        const price = parseNumber(patch.unitPrice);
        next.marginRate = price > 0 ? ((price - costPrice) / price * 100).toFixed(1) : '';
      }
      return next;
    }));
    setFormError(null);
    setFormMessage(null);
  }, [costLines, setFormMessage]);

  const updateCostLine = useCallback((id: string, patch: Partial<CostLineDraft>) => {
    const existing = costLines.find((line) => line.id === id);
    if (!existing) return;
    const next = { ...existing, ...patch };
    setCostLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line));
    setRevenueLines((current) => {
      if (!next.revenueLinked) return current.filter((line) => line.linkedCostLineId !== id);
      const linked = current.find((line) => line.linkedCostLineId === id);
      const price = next.revenueUnitPrice || linked?.unitPrice || '';
      const costPrice = parseNumber(next.unitPrice);
      const revenuePrice = parseNumber(price);
      const revenue = { ...(linked ?? createBlankRevenueLine()), linkedCostLineId: id,
        category: next.category === 'product' ? 'product' as const : 'service' as const,
        label: next.label, department: next.department, memberName: next.memberName, grade: next.grade,
        quantity: next.quantity, unitPrice: price, serviceType: next.serviceType,
        marginRate: costPrice > 0 && revenuePrice > 0 ? ((revenuePrice - costPrice) / revenuePrice * 100).toFixed(1) : '',
      };
      return linked ? current.map((line) => line.id === linked.id ? revenue : line) : [...current, revenue];
    });
    setFormError(null);
    setFormMessage(null);
  }, [costLines, setFormMessage]);

  const removeCostLine = useCallback((id: string) => {
    setCostLines((current) => current.filter((line) => line.id !== id));
    setRevenueLines((current) => current.filter((line) => line.linkedCostLineId !== id));
  }, []);

  // 등급을 바꾸면 계약일자 연도의 내부인력 단가로 단가를 다시 채운다(직접 고친 단가도 덮어씀).
  const withGradePrice = <T extends { grade: string; category: string; serviceType: string }>(kind: 'revenue' | 'cost', line: T | undefined, patch: Partial<T>): Partial<T> => {
    if (!line || patch.grade === undefined || patch.grade === line.grade) return patch;
    const gradeLabel = gradeOptions.find((option) => option.value === patch.grade)?.label ?? patch.grade;
    const resolved = laborPrices.resolveGradePrice(kind, line, patch.grade, gradeLabel);
    setLaborPriceNotice(resolved.notice);
    return { ...patch, ...resolved.patch };
  };
  const changeRevenueLine = (id: string, patch: Partial<RevenueLineDraft>) => {
    updateRevenueLine(id, withGradePrice('revenue', revenueLines.find((line) => line.id === id), patch));
  };
  const changeCostLine = (id: string, patch: Partial<CostLineDraft>) => {
    updateCostLine(id, withGradePrice('cost', costLines.find((line) => line.id === id), patch));
  };
  // 내부인력 단가 연도를 정하려면 계약일자가 먼저 있어야 한다.
  const hasContractDate = () => {
    if (laborPrices.hasBaseDate) return true;
    showSsooErrorAlert('계약일자를 먼저 작성해야 합니다.');
    return false;
  };
  const addRevenueLine = (patch?: Partial<RevenueLineDraft>) => {
    if (hasContractDate()) setRevenueLines((current) => [...current, createBlankRevenueLine(patch)]);
  };
  const addCostLine = (patch?: Partial<CostLineDraft>) => {
    if (hasContractDate()) setCostLines((current) => [...current, createBlankCostLine(patch)]);
  };
  // 업체 견적서에서 확인한 품목을 원가 라인 뒤에 붙인다(내용 없는 빈 행은 정리). 저장은 화면의 '저장'으로 한다.
  const importCostLines = (lines: VendorQuoteCostLine[]) => {
    if (!hasContractDate()) return;
    setCostLines((current) => [
      ...current.filter((line) => line.label.trim() || line.quantity.trim() || line.unitPrice.trim() || line.amount.trim() || line.memberName.trim() || line.department.trim()),
      ...lines.map((line) => createBlankCostLine({
        category: line.category,
        label: line.label,
        quantity: line.quantity === undefined ? '' : String(line.quantity),
        unitPrice: line.unitPrice === undefined ? '' : String(line.unitPrice),
        amount: line.quantity !== undefined && line.unitPrice !== undefined ? '' : String(line.amount),
        serviceType: 'external',
        memo: line.memo,
      })),
    ]);
  };
  const laborPriceNoticeView = laborPriceNotice ? <SsooErrorNotice as="p" compact error={laborPriceNotice} /> : null;
  const vendorQuoteImport = isReadOnly ? undefined : <VendorQuoteImportButton endpoint="/bms/contracts/vendor-quote-extract" onApply={importCostLines} />;

  const updateBillingLine = useCallback((id: string, patch: Partial<BillingLineDraft>) => {
    setBillingLines((current) => current.map((line) => line.id === id ? { ...line, ...patch } : line));
    setFormError(null);
    setFormMessage(null);
  }, [setFormMessage]);

  const validateForm = useCallback(() => {
    if (!accessToken) {
      return '로그인 세션을 확인해 주세요.';
    }
    if (mode === 'edit' && selected?.confirmed) {
      return '확정된 계약은 수정할 수 없습니다. 확정 해제 후 수정해 주세요.';
    }
    if (!header.customerName.trim() || !header.contractName.trim()) {
      return '고객사명과 계약명은 필수입니다.';
    }
    if (variant === 'source' && !header.ownerUserId) return '영업담당자를 선택해 주세요.';
    if (!header.ownerName.trim()) {
      return '담당자명은 필수입니다.';
    }
    if (!header.businessType.trim()) return '사업구분은 필수입니다.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(header.contractDate)) return '계약일자는 필수입니다.';
    if (new Date(header.contractEndDate).getTime() < new Date(header.contractStartDate).getTime()) {
      return '계약 종료일은 시작일 이후여야 합니다.';
    }

    const discountValue = parseNumber(header.specialDiscountValue);
    if ((header.specialDiscountType === 'rate' && discountValue > 100) || (header.specialDiscountType === 'amount' && discountValue > totals.revenueSubtotal)) return 'Special DC는 매출액 또는 100%를 초과할 수 없습니다.';
    const normalizedRevenueLines = revenueLines
      .filter((line) => line.label.trim() || calculateLineAmount(line) > 0);
    if (normalizedRevenueLines.some((line) => !line.label.trim())) {
      return '매출 라인은 항목명이 필요합니다.';
    }
    const invalidCostLine = costLines
      .filter((line) => line.label.trim() || calculateLineAmount(line) > 0)
      .some((line) => !line.label.trim());
    if (invalidCostLine) {
      return '원가 라인은 항목명이 필요합니다.';
    }

    const activeBillingLines = billingLines
      .filter((line) => line.billingYm.trim() || parseNumber(line.revenueAmount) > 0 || parseNumber(line.externalCostAmount) > 0);
    const seenBillingYm = new Set<string>();
    for (const line of activeBillingLines) {
      if (!/^\d{4}\/(0[1-9]|1[0-2])$/.test(line.billingYm)) {
        return '청구 예정월은 YYYY/MM 형식이어야 합니다.';
      }
      if (seenBillingYm.has(line.billingYm)) {
        return `청구 예정월이 중복되었습니다: ${line.billingYm}`;
      }
      seenBillingYm.add(line.billingYm);
    }
    if (activeBillingLines.length > 0 && (totals.revenueDelta !== 0 || totals.externalCostDelta !== 0)) {
      return `청구계획 합계가 계약금액과 일치하지 않습니다. 매출 차이 ${formatWon(Math.abs(totals.revenueDelta))}, 외부원가 차이 ${formatWon(Math.abs(totals.externalCostDelta))}`;
    }

    return null;
  }, [accessToken, billingLines, costLines, header, mode, revenueLines, selected?.confirmed, totals.externalCostDelta, totals.revenueDelta, totals.revenueSubtotal, variant]);

  const buildPayload = useCallback((): BmsContractUpsertRequest => {
    return {
      sourceOpportunityCode: header.sourceOpportunityCode.trim() || undefined,
      customerName: header.customerName.trim(),
      contractName: header.contractName.trim(),
      ownerOrganizationId: header.ownerOrganizationId || undefined,
      executionOrgId: header.sourceOpportunityCode.trim() ? undefined : header.executionOrgId || undefined,
      ownerName: header.ownerName.trim(),
      clientContactName: header.clientContactName.trim() || undefined,
      ownerUserId: header.ownerUserId || undefined,
      businessType: header.businessType.trim(),
      industryLine: header.industryLine.trim(),
      region: header.region,
      status: header.status,
      contractDate: header.contractDate,
      contractStartDate: header.contractStartDate,
      contractEndDate: header.contractEndDate,
      wbsCode: header.wbsCode.trim() || undefined,
      paymentTermCode: header.paymentTermCode.trim() || undefined,
      specialDiscountType: header.specialDiscountType,
      specialDiscountValue: optionalNumber(header.specialDiscountValue),
      revenueLines: revenueLines
        .filter((line) => line.label.trim() || calculateLineAmount(line) > 0)
        .map(toUpsertLine),
      costLines: costLines
        .filter((line) => line.label.trim() || calculateLineAmount(line) > 0)
        .map(toUpsertLine),
      billingPlan: billingLines
        .filter((line) => line.billingYm.trim() || parseNumber(line.revenueAmount) > 0 || parseNumber(line.externalCostAmount) > 0)
        .map((line) => ({
          billingYm: line.billingYm,
          revenueAmount: parseNumber(line.revenueAmount),
          externalCostAmount: parseNumber(line.externalCostAmount),
        })),
      nextAction: header.nextAction.trim() || undefined,
    };
  }, [billingLines, costLines, header, revenueLines]);

  useEffect(() => {
    // loadSelected updates the draft in an effect. Capture its persisted shape on the next render.
    if (selected && editingId === selected.id && header === loadedHeader.current) { savedPayload.current = JSON.stringify(buildPayload()); loadedHeader.current = null; }
  }, [buildPayload, editingId, header, selected]);

  const previewSplit = useCallback(async () => {
    const baseError = !accessToken
      ? '로그인 세션을 확인해 주세요.'
      : !header.contractStartDate || !header.contractEndDate
        ? '계약 시작일과 종료일을 먼저 입력해 주세요.'
        : null;
    if (baseError) {
      setFormError(baseError);
      return;
    }

    const requestId = ++splitRequest.current;
    setSplitPreview(null);
    setIsPreviewLoading(true);
    setFormError(null);
    setFormMessage(null);
    try {
      const response = await fetch('/api/bms/contracts/billing-split-preview', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          startDate: header.contractStartDate,
          endDate: header.contractEndDate,
          totalRevenue: totals.revenueTotal,
          totalExternalCost: totals.externalCostTotal,
          target: splitOptions.target,
          periodMonths: optionalNumber(splitOptions.periodMonths) ?? 1,
          truncUnit: optionalNumber(splitOptions.truncUnit) ?? 1,
          includeLastMonth: splitOptions.includeLastMonth,
        }),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsBillingSplitPreviewResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (requestId === splitRequest.current) setSplitPreview(payload.data);
    } catch (error) {
      if (requestId !== splitRequest.current) return;
      setSplitPreview(null);
      setFormError(error instanceof Error ? error.message : '청구계획 자동분할 미리보기에 실패했습니다.');
    } finally {
      if (requestId === splitRequest.current) setIsPreviewLoading(false);
    }
  }, [accessToken, header.contractEndDate, header.contractStartDate, splitOptions, totals.externalCostTotal, totals.revenueTotal, setFormMessage]);

  const applySplitPreview = useCallback(async () => {
    if (!splitPreview || isReadOnly) {
      return;
    }
    const requestedPreview = splitRequest.current;
    if (billingLines.length && !await confirmAction({ title: '청구계획을 교체할까요?', description: `입력된 청구계획 ${billingLines.length}건을 자동분할 결과로 교체합니다. 계약에 저장하려면 변경 내용을 저장해 주세요.`, confirmLabel: '청구계획 교체' })) return;
    if (currentActionScope.current.key !== actionScope || currentActionScope.current.readOnly || requestedPreview !== splitRequest.current) return;
    setBillingLines(splitPreview.lines.map((line) => createBlankBillingLine({
      billingYm: line.billingYm,
      revenueAmount: line.revenueAmount > 0 ? String(line.revenueAmount) : '',
      externalCostAmount: line.externalCostAmount > 0 ? String(line.externalCostAmount) : '',
    })));
    setFormError(null);
    setFormMessage(`${splitPreview.lines.length}건의 청구계획을 적용했습니다.`);
    setSplitOpen(false);
  }, [actionScope, billingLines.length, confirmAction, isReadOnly, splitPreview, setFormMessage]);

  const saveContract = useCallback(async () => {
    const current = saveContext.current;
    if (!saveMounted.current || current.owner !== saveOwner || !current.accessToken
      || !saveOwner.userId || current.readOnly || mutationInFlight.current) return;
    const validationMessage = validateForm();
    if (validationMessage) {
      setFormError(validationMessage);
      setFormMessage(null);
      return;
    }

    const operation = { owner: saveOwner };
    saveOperation.current = operation;
    const ownsCompletion = () => saveMounted.current && saveOperation.current === operation
      && saveContext.current.owner === operation.owner && Boolean(saveContext.current.accessToken);
    const finishSave = () => {
      if (saveOperation.current !== operation) return;
      saveOperation.current = null;
      mutationInFlight.current = false;
      if (saveMounted.current) setIsSaving(false);
    };
    mutationInFlight.current = true;
    setIsSaving(true);
    setFormError(null);
    setFormMessage(null);
    let accepted: BmsContract | null = null;
    try {
      const payload = buildPayload();
      const endpoint = mode === 'edit' && editingId
        ? `/api/bms/contracts/${encodeURIComponent(editingId)}`
        : '/api/bms/contracts';
      const response = await fetch(endpoint, {
        method: mode === 'edit' && editingId ? 'PUT' : 'POST',
        headers: {
          Authorization: `Bearer ${current.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      const responseBody = await response.json().catch(() => null) as BackendSuccessResponse<BmsContract> | BackendErrorResponse | null;
      if (!response.ok || responseBody?.success !== true) {
        throw createSharedHttpError(response, responseBody, getBackendErrorMessage(responseBody));
      }
      if (!ownsCompletion()) return;
      if (!responseBody.data?.id || (mode === 'edit' && responseBody.data.id !== editingId)) {
        throw new Error('저장 응답의 계약을 확인할 수 없습니다. 계약을 다시 조회해 주세요.');
      }
      setMode('edit');
      setEditingId(responseBody.data.id);
      setDraftBaseline(draftKey);
      savedPayload.current = JSON.stringify(payload);
      setFormMessage(mode === 'create' ? null : '계약이 저장되었습니다.');
      if (mode === 'edit' && saveContext.current.selection.id !== responseBody.data.id) {
        savedFeedbackTransition.current = {
          actor: feedbackActor,
          draftKey,
          from: saveContext.current.selection,
          to: { id: responseBody.data.id, confirmed: responseBody.data.confirmed },
        };
      }
      if (mode === 'create') ssooToast.success(`${responseBody.data.contractName} 계약을 등록했습니다.`);
      accepted = responseBody.data;
    } catch (error) {
      if (ownsCompletion()) setFormError(error instanceof Error ? error.message : '계약 저장에 실패했습니다.');
    } finally {
      finishSave();
    }
    // The server result is already accepted. Navigation/reload failures are not PUT failures.
    if (accepted) onSaved(accepted);
  }, [buildPayload, draftKey, editingId, mode, onSaved, saveOwner, validateForm, setFormMessage, feedbackActor]);

  const deleteContract = useCallback(async () => {
    if (isReadOnly || mutationInFlight.current) return;
    if (!accessToken || mode !== 'edit' || !editingId) {
      setFormError('삭제할 계약을 먼저 불러와 주세요.');
      return;
    }
    if (selected?.confirmed) {
      setFormError('확정된 계약은 삭제할 수 없습니다. 확정 해제 후 삭제해 주세요.');
      return;
    }
    const deletedName = header.contractName;
    if (!await confirmAction({ title: '계약을 삭제할까요?', description: `${deletedName} 계약을 삭제합니다.`, confirmLabel: '계약 삭제', destructive: true })) {
      return;
    }
    if (currentActionScope.current.key !== actionScope || currentActionScope.current.readOnly || mutationInFlight.current) return;
    const current = saveContext.current;
    if (!saveMounted.current || current.owner !== saveOwner || !current.accessToken || !saveOwner.userId) return;
    const operation = { owner: saveOwner };
    deleteOperation.current = operation;
    const ownsCompletion = () => saveMounted.current && deleteOperation.current === operation
      && saveContext.current.owner === operation.owner && Boolean(saveContext.current.accessToken);
    const requestToken = current.accessToken;

    mutationInFlight.current = true;
    setIsDeleting(true);
    setFormError(null);
    setFormMessage(null);
    let deletedId: string | null = null;
    try {
      const response = await fetch(`/api/bms/contracts/${encodeURIComponent(editingId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${requestToken}` },
      });
      const responseBody = await response.json().catch(() => null) as BackendSuccessResponse<{ id: string; deleted: true }> | BackendErrorResponse | null;
      if (!response.ok || responseBody?.success !== true) {
        throw createSharedHttpError(response, responseBody, getBackendErrorMessage(responseBody));
      }
      if (!ownsCompletion()) return;
      if (responseBody.data?.id !== editingId || responseBody.data.deleted !== true) {
        throw new Error('삭제 응답의 계약을 확인할 수 없습니다. 현재 계약을 다시 조회해 주세요.');
      }
      deletedId = editingId;
      ssooToast.success(`${deletedName} 계약을 삭제했습니다.`);
      resetCreate();
    } catch (error) {
      if (ownsCompletion()) setFormError(error instanceof Error ? error.message : '계약 삭제에 실패했습니다.');
    } finally {
      if (deleteOperation.current === operation) {
        deleteOperation.current = null;
        mutationInFlight.current = false;
        if (saveMounted.current) setIsDeleting(false);
      }
    }
    if (deletedId) onDeleted(deletedId, deletedName);
  }, [accessToken, actionScope, confirmAction, editingId, header.contractName, isReadOnly, mode, onDeleted, resetCreate, saveOwner, selected?.confirmed, setFormMessage]);

  const ownerPicker = <ContractOwnerPicker
    label={variant === 'source' ? '영업담당자 *' : '담당 사용자'}
    header={header} isReadOnly={isReadOnly}
    ownerLookupItems={ownerLookupItems} ownerLookupError={ownerLookupError}
    isOwnerLookupLoading={isOwnerLookupLoading || (!ownerLookupError && ownerLookupResultKey !== ownerLookupKey)}
    ownerScope={ownerScope} ownerSearch={ownerSearch} submittedOwnerSearch={submittedOwnerSearch}
    onOwnerSearch={setOwnerSearch} onOwnerSearchSubmit={searchOwners}
    onOwnerReload={() => searchOwners(submittedOwnerSearch)} onOwnerUserIdChange={setOwnerUserId}
  />;

  if (variant === 'source') {

    const leaveSource = () => { void requestExit(() => {
      if (mode === 'edit' && selected) loadSelected(); else resetCreate();
      onCancel?.();
    }); };
    const sourceTitle = mode === 'create' ? '계약 등록' : selected?.confirmed || !canWrite ? '계약 조회' : '계약 수정';
    return (
      <SsooWorkspacePage compact title={sourceTitle}
        description="계약 기본정보와 매출·원가·청구계획을 입력합니다. 청구계획 합계는 계약금액과 일치해야 합니다."
        status={<div className="flex min-w-0 max-w-full flex-wrap gap-x-3 gap-y-1"><span className="min-w-0 max-w-full">{selected?.contractName || header.contractName || '새 계약'}</span><span>{readBlocked ? '상태 확인 전 · 변경 잠김' : selected?.confirmed ? '확정' : '작성 중'}{draftIsDirty ? ' · 미저장 입력 있음' : ''}</span></div>}
        contentDataAttributes={{ 'data-source-surface': 'contract-form' }}
        headerActions={{ viewerRightSlot: <>
          {/* '목록'이 계약현황으로 돌아간다(미저장 확인 유지). 계약을 열 수 없을 때의 돌아가기 링크는 ContractWorkspaceClient가 둔다. */}
          <Button variant="outline" size="pageAction" type="button" onClick={leaveSource} disabled={editorBusy}>목록</Button>
          {selected?.confirmed ? (
            <Button variant="outline" size="pageAction" type="button" onClick={() => onWorkflow?.('reopen')} disabled={!canConfirm || readBlocked || editorBusy}>확정취소</Button>
          ) : mode === 'edit' ? (
            <Button variant="outline" size="pageAction" type="button" onClick={() => { if (selected && JSON.stringify(buildPayload()) !== savedPayload.current) { setFormError('변경한 계약 내용을 먼저 저장한 후 확정해 주세요.'); return; } onWorkflow?.('confirm'); }} disabled={!canConfirm || readBlocked || editorBusy}>확정</Button>
          ) : null}
          {mode === 'edit' && !isLocked ? <Button variant="outline" size="pageAction" type="button" onClick={() => void deleteContract()} disabled={isReadOnly}>{isDeleting ? '삭제 중' : '삭제'}</Button> : null}
          {!isLocked ? <Button size="pageAction" type="button" onClick={() => void saveContract()} disabled={isReadOnly}><Save className="mr-2 h-4 w-4" />{isSaving ? '저장 중' : mode === 'create' ? '등록' : '저장'}</Button> : null}
        </> }}>
        <SsooWorkspaceSection layout="scroll" aria-label="계약 입력">
          {notices}
          {readBlocked ? <p role="status">입력은 보존되어 있습니다. 계약 상태를 다시 확인한 후 변경할 수 있습니다.</p> : null}
          {isLocked && canWrite ? (
            <div className="mb-5 flex items-center gap-2 rounded-md bg-ssoo-warning-bg px-4 py-3 text-sm text-ssoo-warning">
              <AlertCircle className="h-4 w-4" />
              확정된 계약입니다. 수정하려면 먼저 확정취소를 진행하세요.
            </div>
          ) : null}
          {formError ? (
            <SsooErrorNotice className="mb-5 gap-2 px-4 py-3">
              <AlertCircle className="h-4 w-4" />{formError}
            </SsooErrorNotice>
          ) : null}
          {formMessage ? (
            <div className="mb-5 flex items-center gap-2 rounded-md bg-ssoo-success-bg px-4 py-3 text-sm text-ssoo-success" role="status">
              <CheckCircle2 className="h-4 w-4" />{formMessage}
            </div>
          ) : null}

          <SsooFormGrid>
            <BusinessOrganizationField value={header.ownerOrganizationId} onChange={value => setHeaderField('ownerOrganizationId', value)} readOnly={isReadOnly || mode === 'edit'} autoSelect={mode !== 'edit'} />
            {showExecutionTeam ? <ExecutionTeamField divisionId={header.ownerOrganizationId} value={header.executionOrgId} onChange={setExecutionOrgId} readOnly={isReadOnly} /> : null}
          </SsooFormGrid>
          <SourceHeaderFields header={header} isReadOnly={isReadOnly} onChange={setHeaderField} ownerPicker={ownerPicker} />

          <div className="my-6 border-t" />
          <div className="space-y-4">
            {laborPriceNoticeView}
            {/* 원가 행의 매출 연동이 매출 행을 만들므로 원가를 먼저 입력한다. */}
            <SourceLineGroups
              title="원가"
              groups={[
                { category: 'product', label: '상품원가' },
                { category: 'internal-cost', label: '내부용역원가' },
                { category: 'external-cost', label: '외부용역원가' },
              ]}
              lines={costLines}
              isReadOnly={isReadOnly}
              action={vendorQuoteImport}
              onAdd={(category: CostCategory) => addCostLine({ category, serviceType: category === 'external-cost' ? 'external' : 'internal' })}
              renderTable={(category, lines) => <SourceCostLineTable category={category} lines={lines} isReadOnly={isReadOnly} onRemove={removeCostLine} onUpdate={changeCostLine} gradeOptions={gradeOptions} />}
            />
            <SourceLineGroups
              title="매출액"
              groups={[
                { category: 'product', label: '상품매출' },
                { category: 'service', label: '용역매출' },
              ]}
              lines={revenueLines}
              isReadOnly={isReadOnly}
              onAdd={(category: RevenueCategory) => addRevenueLine({ category })}
              renderTable={(category, lines) => <SourceRevenueLineTable category={category} lines={lines} isReadOnly={isReadOnly} onRemove={(id) => setRevenueLines((current) => current.filter((line) => line.id !== id))} onUpdate={changeRevenueLine} gradeOptions={gradeOptions} />}
            />

            <BillingLineEditor lines={billingLines} isReadOnly={isReadOnly} onAdd={() => setBillingLines((current) => [...current, createBlankBillingLine()])} onRemove={(id) => setBillingLines((current) => current.filter((line) => line.id !== id))} onUpdate={updateBillingLine} sourceCompatible />
          </div>

          <div className="mt-5"><TotalsPanel totals={totals} billingCount={billingLines.length} /></div>
          <Dialog open={splitOpen} onOpenChange={setSplitOpen}>
            <SsooWorkspaceDialogContent size="workspace">
              <SsooWorkspaceDialogHeader><DialogTitle>청구계획 자동스플릿</DialogTitle><DialogDescription>분할 조건과 금액을 확인한 후 청구계획에 적용하세요.</DialogDescription></SsooWorkspaceDialogHeader>
              <SsooWorkspaceDialogBody>
                <SplitPanel options={splitOptions} preview={splitPreview} isLoading={isPreviewLoading} isReadOnly={isReadOnly} onOptionsChange={setSplitOptions} onPreview={() => void previewSplit()} onApply={applySplitPreview} showActions={false} />
              </SsooWorkspaceDialogBody>
              <SsooWorkspaceDialogFooter feedback={formError ? <SsooErrorNotice error={formError} /> : null}>
                <Button type="button" variant="outline" onClick={() => setSplitOpen(false)}>닫기</Button>
                <SplitActions isLoading={isPreviewLoading} isReadOnly={isReadOnly} canApply={Boolean(splitPreview)} onPreview={() => void previewSplit()} onApply={applySplitPreview} />
              </SsooWorkspaceDialogFooter>
            </SsooWorkspaceDialogContent>
          </Dialog>
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <div className="text-sm text-muted-foreground">최종 매출 {formatWon(totals.revenueTotal)} · 원가 {formatWon(totals.costTotal)} · 이익률 {totals.marginRate}%</div>
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" type="button" onClick={() => { setSplitOpen(true); void previewSplit(); }} disabled={isPreviewLoading || isReadOnly}>
                자동스플릿
              </Button>
            </div>
          </div>
        </SsooWorkspaceSection>
        {exitConfirmation}
        {actionConfirmation}
      </SsooWorkspacePage>
    );
  }

  return (
    <SsooWorkspaceSection surface="panel" >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">{mode === 'edit' ? '계약 수정' : '계약 등록'}</h2>
          <p className="mt-1 text-sm text-muted-foreground">계약 기본정보, 매출/원가 라인, 청구계획을 한 번에 저장합니다.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" type="button" onClick={() => void requestExit(resetCreate)}>
            <FilePlus2 className="mr-2 h-4 w-4" />
            신규
          </Button>
          <Button variant="outline" size="sm" type="button" onClick={() => void requestExit(loadSelected)} disabled={!selected || readBlocked}>
            <PencilLine className="mr-2 h-4 w-4" />
            선택 계약 불러오기
          </Button>
          <Button size="sm" type="button" onClick={() => void saveContract()} disabled={isSaving || isReadOnly}>
            <Save className="mr-2 h-4 w-4" />
            {isSaving ? '저장 중' : '저장'}
          </Button>
          <Button variant="outline" size="sm" type="button" onClick={() => void deleteContract()} disabled={mode !== 'edit' || isReadOnly || isDeleting}>
            <Trash2 className="mr-2 h-4 w-4" />
            {isDeleting ? '삭제 중' : '삭제'}
          </Button>
        </div>
      </div>

      {readBlocked ? <p role="status">입력은 보존되어 있습니다. 계약 상태를 다시 확인한 후 변경할 수 있습니다.</p> : null}
      {isLocked && canWrite ? (
        <div className="flex items-center gap-2 border-b bg-ssoo-warning-bg px-4 py-3 text-sm text-ssoo-warning">
          <AlertCircle className="h-4 w-4" />
          확정된 계약입니다. 수정하려면 먼저 확정 해제를 진행하세요.
        </div>
      ) : null}

      {formError ? (
        <SsooErrorNotice className="gap-2 px-4 py-3">
          <AlertCircle className="h-4 w-4" />
          {formError}
        </SsooErrorNotice>
      ) : null}
      {formMessage ? (
        <div className="flex items-center gap-2 border-b bg-ssoo-success-bg px-4 py-3 text-sm text-ssoo-success">
          <CheckCircle2 className="h-4 w-4" />
          {formMessage}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-4">
          <SsooFormGrid>
            <BusinessOrganizationField value={header.ownerOrganizationId} onChange={value => setHeaderField('ownerOrganizationId', value)} readOnly={isReadOnly || mode === 'edit'} autoSelect={mode !== 'edit'} />
            {showExecutionTeam ? <ExecutionTeamField divisionId={header.ownerOrganizationId} value={header.executionOrgId} onChange={setExecutionOrgId} readOnly={isReadOnly} /> : null}
          </SsooFormGrid>
          <HeaderFields header={header} isReadOnly={isReadOnly} onChange={setHeaderField} ownerPicker={ownerPicker} />
          {laborPriceNoticeView}
          <RevenueLineEditor lines={revenueLines} isReadOnly={isReadOnly} onAdd={() => addRevenueLine()} onRemove={(id) => setRevenueLines((current) => current.filter((line) => line.id !== id))} onUpdate={changeRevenueLine} gradeOptions={gradeOptions} />
          <CostLineEditor lines={costLines} isReadOnly={isReadOnly} action={vendorQuoteImport} onAdd={() => addCostLine()} onRemove={removeCostLine} onUpdate={changeCostLine} gradeOptions={gradeOptions} />
          <BillingLineEditor lines={billingLines} isReadOnly={isReadOnly} onAdd={() => setBillingLines((current) => [...current, createBlankBillingLine()])} onRemove={(id) => setBillingLines((current) => current.filter((line) => line.id !== id))} onUpdate={updateBillingLine} />
        </div>

        <aside className="space-y-4">
          <TotalsPanel totals={totals} billingCount={billingLines.length} />
          <SplitPanel
            options={splitOptions}
            preview={splitPreview}
            isLoading={isPreviewLoading}
            isReadOnly={isReadOnly}
            onOptionsChange={setSplitOptions}
            onPreview={() => void previewSplit()}
            onApply={applySplitPreview}
          />
        </aside>
      </div>
    {exitConfirmation}{actionConfirmation}</SsooWorkspaceSection>
  );
}

interface ContractOwnerPickerProps {
  label: string;
  header: ContractHeaderDraft;
  isReadOnly: boolean;
  ownerLookupItems: BmsOpportunityOwnerLookupItem[];
  ownerLookupError: string | null;
  isOwnerLookupLoading: boolean;
  ownerScope: string;
  ownerSearch: string;
  submittedOwnerSearch: string;
  onOwnerSearch: (value: string) => void;
  onOwnerSearchSubmit: (value: string) => void;
  onOwnerReload: () => void;
  onOwnerUserIdChange: (ownerUserId: string, expectedScope?: string) => boolean;
}

function ContractOwnerPicker({ label, header, isReadOnly, ownerLookupItems, ownerLookupError, isOwnerLookupLoading, ownerScope, ownerSearch, submittedOwnerSearch, onOwnerSearch, onOwnerSearchSubmit, onOwnerReload, onOwnerUserIdChange }: ContractOwnerPickerProps) {
  const ownerFieldId = useId();
  const ownerTrigger = useRef<HTMLButtonElement>(null);
  const [ownerOpen, setOwnerOpen] = useState(false);
  const [openedOwnerScope, setOpenedOwnerScope] = useState('');
  const ownerScopeChanged = openedOwnerScope !== ownerScope;
  const [pendingOwnerId, setPendingOwnerId] = useState('');
  const selectedOwner = ownerLookupItems.find(item => item.userId === header.ownerUserId);
  const missingOwnerState = isOwnerLookupLoading ? '담당자 조회 중' : ownerLookupError ? '담당자 조회 미확인' : '검색 결과 밖';
  const displayValue = header.ownerUserId
    ? selectedOwner ? formatOwnerLookupLabel(selectedOwner) : `${header.ownerName || '현재 담당자'} · ${missingOwnerState}`
    : header.ownerName ? `${header.ownerName} · 사용자 연결 없음` : '연결 안 함';
  return <>
    <SsooField label={label} htmlFor={ownerFieldId} group
      actions={<div className="flex flex-wrap gap-2">
      <Button ref={ownerTrigger} variant="outline" type="button" disabled={isReadOnly} onClick={() => { setOpenedOwnerScope(ownerScope); setPendingOwnerId(header.ownerUserId); setOwnerOpen(true); onOwnerReload(); }}>담당자 선택</Button>
      <Button type="button" variant="outline" disabled={isReadOnly || !header.ownerUserId} onClick={() => onOwnerUserIdChange('')}>사용자 연결 해제</Button>
    </div>}
      hint={<>
        {isOwnerLookupLoading ? <span role="status" className="block">담당자를 조회 중입니다.</span> : null}
        {ownerLookupError ? <SsooErrorNotice as="span" compact error={ownerLookupError} actions={[{ label: '담당자 다시 조회', onClick: onOwnerReload }]} /> : null}
      </>}>
      {control => <Input {...control} readOnly value={displayValue} title={displayValue} data-testid="contract-owner-user" />}
    </SsooField>
        <Dialog open={ownerOpen} onOpenChange={setOwnerOpen}>
          <SsooWorkspaceDialogContent size="detail" returnFocus={() => ownerTrigger.current}>
            <SsooWorkspaceDialogHeader><DialogTitle>계약 영업담당자 선택</DialogTitle><DialogDescription>이름·계정·이메일·부서로 검색하고 선택을 확인하세요.</DialogDescription></SsooWorkspaceDialogHeader>
            <SsooWorkspaceDialogBody layout="picker">
            <SsooWorkspacePicker columnLabels={{ title: '담당자', detail: '소속·계정·이메일', status: '상태' }}
              label="계약 영업담당자 후보" items={ownerLookupItems} itemKey={item => item.userId}
              filters={<SsooEntitySearch label="계약 담당자" query={ownerSearch} onQueryChange={onOwnerSearch} onSearch={onOwnerSearchSubmit} disabled={isReadOnly || ownerScopeChanged || isOwnerLookupLoading} placeholder="이름, 계정, 이메일, 소속" />}
              footer={<div className="space-y-1 text-sm text-muted-foreground"><p>한 번에 최대 50명까지 조회합니다.</p>{!isOwnerLookupLoading && !ownerLookupError ? <><p>조회 조건: {submittedOwnerSearch || '검색어 없음'}</p>{ownerLookupItems.length === 50 ? <p>조건에 맞는 다른 담당자가 있을 수 있습니다. 계정이나 이메일로 범위를 좁혀 검색하세요.</p> : null}</> : null}</div>}
              showSelection selectionSummary={pendingOwnerId === header.ownerUserId ? { title: header.ownerName || '담당자', status: !ownerLookupItems.some(item => item.userId === pendingOwnerId) ? '검색 결과 밖' : undefined } : undefined}
              selectedKey={pendingOwnerId} onSelect={item => { if (!isReadOnly && !ownerScopeChanged && !isOwnerLookupLoading && !ownerLookupError) setPendingOwnerId(item.userId); }}
              loading={isOwnerLookupLoading} error={ownerLookupError}
              errorActions={[{ label: '담당자 다시 조회', onClick: onOwnerReload }]}
              disabled={isReadOnly || ownerScopeChanged || isOwnerLookupLoading || Boolean(ownerLookupError)}
              empty={{ message: '검색 조건에 맞는 담당자가 없습니다.', description: '이름·계정·이메일·부서 조건을 바꿔 조회해 주세요.' }}
              describe={item => ({ title: getOwnerLookupDisplayName(item), detail: [item.primaryOrganizationName || item.departmentCode, item.loginId ? `@${item.loginId}` : '', item.email].filter(Boolean).join(' · '), selectLabel: `${formatOwnerLookupLabel(item)} 선택` })}
            />
            <Button type="button" variant="outline" disabled={isReadOnly || ownerScopeChanged} onClick={() => setPendingOwnerId('')}>담당자 선택 해제</Button>
            {header.ownerUserId ? <SsooWorkspaceDisclosure summary="현재 담당자 연결 정보"><p>{header.ownerName || '담당자'} · 사용자 번호 {header.ownerUserId}</p></SsooWorkspaceDisclosure> : null}
            </SsooWorkspaceDialogBody>
            <SsooWorkspaceDialogFooter feedback={ownerScopeChanged ? <SsooErrorNotice error="담당자를 선택할 계약이 바뀌었습니다. 선택을 취소하고 대상을 확인해 주세요." /> : null}><Button type="button" variant="outline" onClick={() => setOwnerOpen(false)}>취소</Button><Button type="button" disabled={isReadOnly || ownerScopeChanged || Boolean(pendingOwnerId && pendingOwnerId !== header.ownerUserId && (isOwnerLookupLoading || ownerLookupError || !ownerLookupItems.some((item) => item.userId === pendingOwnerId)))} onClick={() => { if (isReadOnly || ownerScopeChanged) return; if (onOwnerUserIdChange(pendingOwnerId, openedOwnerScope)) setOwnerOpen(false); }}>선택 확인</Button></SsooWorkspaceDialogFooter>
          </SsooWorkspaceDialogContent>
        </Dialog>
  </>;
}

function HeaderFields({ header, isReadOnly, onChange, ownerPicker }: {
  header: ContractHeaderDraft;
  isReadOnly: boolean;
  onChange: <K extends keyof ContractHeaderDraft>(key: K, value: ContractHeaderDraft[K]) => void;
  ownerPicker: ReactNode;
}) {
  const commonCodes = useBmsCommonCodeOptions(['biz_type', 'group_type', 'payment_term']);
  const businessTypeOptions = withCurrentCodeOption(commonCodes.options.biz_type ?? [], header.businessType, commonCodes.allOptions.biz_type?.find((item) => item.value === header.businessType)?.label);
  const groupTypeOptions = withCurrentCodeOption(commonCodes.options.group_type ?? [], header.industryLine, commonCodes.allOptions.group_type?.find((item) => item.value === header.industryLine)?.label);
  const paymentOptions = withCurrentCodeOption(commonCodes.options.payment_term ?? [], header.paymentTermCode, commonCodes.allOptions.payment_term?.find((item) => item.value === header.paymentTermCode)?.label);
  return (
    <div className="rounded-md border p-4">
      <h3 className="text-sm font-semibold text-foreground">기본 정보</h3>
      {commonCodes.error ? <SsooErrorNotice className="mt-3" error={commonCodes.error} actions={[{ label: '공통코드 다시 조회', onClick: () => commonCodes.reload() }]} /> : null}
      <SsooFormGrid columns={2}>
        <Field label="고객사명">
          <Input value={header.customerName} disabled={isReadOnly} onChange={(event) => onChange('customerName', event.currentTarget.value)} />
        </Field>
        <Field label="계약명">
          <Input value={header.contractName} disabled={isReadOnly} onChange={(event) => onChange('contractName', event.currentTarget.value)} />
        </Field>
        <Field label="담당자">
          <Input value={header.ownerName} disabled={isReadOnly} onChange={(event) => onChange('ownerName', event.currentTarget.value)} />
        </Field>
        {ownerPicker}
        <Field label="고객사 계약 담당자">
          <Input value={header.clientContactName} disabled={isReadOnly} onChange={(event) => onChange('clientContactName', event.currentTarget.value)} />
        </Field>
        <Field label="원천 영업기회">
          <Input value={header.sourceOpportunityCode} disabled={isReadOnly} placeholder="bms-opp-..." onChange={(event) => onChange('sourceOpportunityCode', event.currentTarget.value)} />
        </Field>
        <Field label="사업구분">
          {businessTypeOptions.length ? <NativeSelect value={header.businessType} disabled={isReadOnly} onChange={(event) => onChange('businessType', event.currentTarget.value)} data-testid="contract-business-type-code"><option value="">선택</option>{businessTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect>
            : <Input value={header.businessType} disabled={isReadOnly} onChange={(event) => onChange('businessType', event.currentTarget.value)} />}
        </Field>
        <Field label="계열/산업">
          {groupTypeOptions.length ? <NativeSelect value={header.industryLine} disabled={isReadOnly} onChange={(event) => onChange('industryLine', event.currentTarget.value)} data-testid="contract-group-type-code"><option value="">선택</option>{groupTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect>
            : <Input value={header.industryLine} disabled={isReadOnly} onChange={(event) => onChange('industryLine', event.currentTarget.value)} />}
        </Field>
        <Field label="국내/해외">
          <NativeSelect value={header.region} disabled={isReadOnly} onChange={(event) => onChange('region', event.currentTarget.value as ContractHeaderDraft['region'])}>
            <option value="unspecified">미선택</option><option value="domestic">국내</option>
            <option value="overseas">해외</option>
          </NativeSelect>
        </Field>
        <Field label="상태">
          <NativeSelect value={header.status} disabled={isReadOnly} onChange={(event) => onChange('status', event.currentTarget.value as BmsContractStatus)}>
            <option value="review">검토</option>
            <option value="active">계약중</option>
            <option value="completed">계약완료</option>
            <option value="terminated">해지</option>
          </NativeSelect>
        </Field>
        <Field label="계약일자 *">
          <Input type="date" required value={header.contractDate} disabled={isReadOnly} onChange={(event) => onChange('contractDate', event.currentTarget.value)} />
        </Field>
        <Field label="시작일">
          <Input type="date" value={header.contractStartDate} disabled={isReadOnly} onChange={(event) => onChange('contractStartDate', event.currentTarget.value)} />
        </Field>
        <Field label="종료일">
          <Input type="date" value={header.contractEndDate} disabled={isReadOnly} onChange={(event) => onChange('contractEndDate', event.currentTarget.value)} />
        </Field>
        <Field label="WBS">
          <Input value={header.wbsCode} disabled={isReadOnly} onChange={(event) => onChange('wbsCode', event.currentTarget.value)} />
        </Field>
        <Field label="수금조건">
          {paymentOptions.length ? <NativeSelect value={header.paymentTermCode} disabled={isReadOnly} onChange={(event) => onChange('paymentTermCode', event.currentTarget.value)} data-testid="contract-payment-term-code"><option value="">선택</option>{paymentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</NativeSelect>
            : <Input value={header.paymentTermCode} disabled={isReadOnly} placeholder="NET30" onChange={(event) => onChange('paymentTermCode', event.currentTarget.value)} />}
        </Field>
        <Field label="Special DC 유형">
          <NativeSelect value={header.specialDiscountType} disabled={isReadOnly} onChange={(event) => onChange('specialDiscountType', event.currentTarget.value as BmsOpportunityDiscountType)}>
            <option value="amount">금액</option>
            <option value="rate">율</option>
          </NativeSelect>
        </Field>
        <Field label={header.specialDiscountType === 'rate' ? 'Special DC (%)' : 'Special DC 금액'}>
          <Input value={header.specialDiscountValue} disabled={isReadOnly} onChange={(event) => onChange('specialDiscountValue', normalizeNumericText(event.currentTarget.value, header.specialDiscountType === 'rate'))} />
        </Field>
        <SsooField label="다음 행동" span="full">
            <Textarea value={header.nextAction} disabled={isReadOnly} onChange={(event) => onChange('nextAction', event.currentTarget.value)} />
        </SsooField>
      </SsooFormGrid>
    </div>
  );
}

function SourceHeaderFields({ header, isReadOnly, onChange, ownerPicker }: {
  header: ContractHeaderDraft;
  isReadOnly: boolean;
  onChange: <K extends keyof ContractHeaderDraft>(key: K, value: ContractHeaderDraft[K]) => void;
  ownerPicker: ReactNode;
}) {
  const fieldScope = useId();
  const fieldId = (name: string) => `${fieldScope}-${name}`;
  const commonCodes = useBmsCommonCodeOptions(['biz_type', 'group_type', 'payment_term']);
  const businessTypeOptions = withCurrentCodeOption(commonCodes.options.biz_type ?? [], header.businessType, commonCodes.allOptions.biz_type?.find((item) => item.value === header.businessType)?.label);
  const groupTypeOptions = withCurrentCodeOption(commonCodes.options.group_type ?? [], header.industryLine, commonCodes.allOptions.group_type?.find((item) => item.value === header.industryLine)?.label);
  const paymentOptions = withCurrentCodeOption(commonCodes.options.payment_term ?? [], header.paymentTermCode, commonCodes.allOptions.payment_term?.find((item) => item.value === header.paymentTermCode)?.label);
  return (
    <SsooFormGrid columns={2}>
      {commonCodes.error ? <SsooFormRegion><SsooErrorNotice error={commonCodes.error} actions={[{ label: '공통코드 다시 조회', onClick: () => commonCodes.reload() }]} /></SsooFormRegion> : null}
      <SourceField label="고객명 *" htmlFor={fieldId('ct-customer')}><Input id={fieldId('ct-customer')} value={header.customerName} placeholder="고객사명 입력" disabled={isReadOnly} onChange={(event) => onChange('customerName', event.currentTarget.value)} /></SourceField>
      <SourceField label="계약명 *" htmlFor={fieldId('ct-name')}><Input id={fieldId('ct-name')} value={header.contractName} placeholder="계약명 입력" disabled={isReadOnly} onChange={(event) => onChange('contractName', event.currentTarget.value)} /></SourceField>
      <SourceField label="고객사 담당자" htmlFor={fieldId('ct-client-contact')}><Input id={fieldId('ct-client-contact')} value={header.clientContactName} placeholder="고객사 담당자명 입력" disabled={isReadOnly} onChange={(event) => onChange('clientContactName', event.currentTarget.value)} /></SourceField>
      {ownerPicker}
      <SourceField label="상태" htmlFor={fieldId('ct-status')}>
        <NativeSelect id={fieldId('ct-status')} value={header.status} disabled={isReadOnly} onChange={(event) => onChange('status', event.currentTarget.value as BmsContractStatus)}>
          <option value="review">검토중</option><option value="active">계약중</option><option value="completed">계약완료</option><option value="terminated">해지</option>
        </NativeSelect>
      </SourceField>
      <SourceField label="수금조건" htmlFor={fieldId('ct-payment')}>
        <NativeSelect id={fieldId('ct-payment')} value={header.paymentTermCode} disabled={isReadOnly} onChange={(event) => onChange('paymentTermCode', event.currentTarget.value)}>
          <option value="">선택</option>{paymentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </NativeSelect>
      </SourceField>
      <SourceField label="WBS 코드" htmlFor={fieldId('ct-wbs')}><Input id={fieldId('ct-wbs')} value={header.wbsCode} placeholder="WBS 코드 입력 (선택)" disabled={isReadOnly} onChange={(event) => onChange('wbsCode', event.currentTarget.value)} /></SourceField>
      <SourceField label="사업구분 *" htmlFor={fieldId('ct-biz-type')}>
        <NativeSelect id={fieldId('ct-biz-type')} value={header.businessType} disabled={isReadOnly} onChange={(event) => onChange('businessType', event.currentTarget.value)}>
          <option value="">선택</option>{businessTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </NativeSelect>
      </SourceField>
      <SourceField label="계열구분" htmlFor={fieldId('ct-group-type')}>
        <NativeSelect id={fieldId('ct-group-type')} value={header.industryLine} disabled={isReadOnly} onChange={(event) => onChange('industryLine', event.currentTarget.value)}>
          <option value="">선택</option>{groupTypeOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </NativeSelect>
      </SourceField>
      <SourceField label="국내/해외" htmlFor={fieldId('ct-domestic')}>
        <NativeSelect id={fieldId('ct-domestic')} value={header.region} disabled={isReadOnly} onChange={(event) => onChange('region', event.currentTarget.value as ContractHeaderDraft['region'])}>
          <option value="unspecified">미선택</option><option value="domestic">국내</option><option value="overseas">해외</option>
        </NativeSelect>
      </SourceField>
      <SourceField label="계약일자 *" htmlFor={fieldId('ct-contract-date')}><Input id={fieldId('ct-contract-date')} type="date" required value={header.contractDate} disabled={isReadOnly} onChange={(event) => onChange('contractDate', event.currentTarget.value)} /></SourceField>
      <SsooFormRegion><fieldset>
        <legend className="text-sm font-medium text-muted-foreground"><label>계약기간</label></legend>
        <SsooFormGrid>
          <SsooField label="계약 시작일" htmlFor={fieldId('ct-start')}><Input id={fieldId('ct-start')} aria-label="계약 시작일" type="date" value={header.contractStartDate} disabled={isReadOnly} onChange={(event) => onChange('contractStartDate', event.currentTarget.value)} /></SsooField>
          <SsooField label="계약 종료일" htmlFor={fieldId('ct-end')}><Input id={fieldId('ct-end')} aria-label="계약 종료일" type="date" value={header.contractEndDate} disabled={isReadOnly} onChange={(event) => onChange('contractEndDate', event.currentTarget.value)} /></SsooField>
        </SsooFormGrid>
      </fieldset></SsooFormRegion>
      <SsooFormRegion><SsooFormGrid>
        <SsooField label="Special DC 유형" htmlFor={fieldId('ct-dc-type')}>
        <NativeSelect id={fieldId('ct-dc-type')} aria-label="Special DC 유형" value={header.specialDiscountType} disabled={isReadOnly} onChange={(event) => onChange('specialDiscountType', event.currentTarget.value as BmsOpportunityDiscountType)}>
          <option value="amount">Special DC 금액</option><option value="rate">Special DC 율</option>
        </NativeSelect>
        </SsooField><SsooField label={header.specialDiscountType === 'rate' ? 'Special DC 율' : 'Special DC 금액'} htmlFor={fieldId('ct-dc-value')}>
        <Input id={fieldId('ct-dc-value')} aria-label={header.specialDiscountType === 'rate' ? 'Special DC 율' : 'Special DC 금액'} value={header.specialDiscountValue} placeholder="0" disabled={isReadOnly} onChange={(event) => onChange('specialDiscountValue', normalizeNumericText(event.currentTarget.value, header.specialDiscountType === 'rate'))} /></SsooField>
      </SsooFormGrid></SsooFormRegion>
    </SsooFormGrid>
  );
}

function SourceField({ label, htmlFor, children }: { label: string; htmlFor: string; children: ReactNode }) { return <SsooField group label={<label htmlFor={htmlFor}>{label}</label>} span={label === '영업담당자 *' ? 'full' : 1}>{children}</SsooField>; }

// 영업기회 등록의 원가·매출 영역과 같은 UI: 제목 막대 → 구분 세그먼트(행 수·금액) → 선택한 구분의 '행 추가'와 표.
function SourceLineGroups<C extends string, L extends { category: string; quantity: string; unitPrice: string; amount: string; truncUnit?: string }>({
  title,
  groups,
  lines,
  isReadOnly,
  onAdd,
  renderTable,
  action,
}: {
  title: string;
  groups: Array<{ category: C; label: string }>;
  lines: L[];
  isReadOnly: boolean;
  onAdd: (category: C) => void;
  renderTable: (category: C, lines: L[]) => ReactNode;
  /** 섹션 머리 오른쪽 버튼(예: 업체 견적서 불러오기) */
  action?: ReactNode;
}) {
  const [activeCategory, setActiveCategory] = useState<C>(groups[0].category);
  const active = groups.find((group) => group.category === activeCategory) ?? groups[0];
  const linesOf = (category: C) => lines.filter((line) => line.category === category);
  const amountOf = (items: L[]) => items.reduce((sum, line) => sum + calculateLineAmount(line), 0);
  const activeLines = linesOf(active.category);
  const activeAmount = amountOf(activeLines);

  return (
    <SsooWorkspaceSection surface="panel">
      <div className="flex min-h-10 items-center justify-between border-b border-border bg-muted px-3 py-2">
        <h2 className="text-xs font-semibold text-muted-foreground"><label>{title}</label></h2>
        {action}
      </div>
      <div className="p-3">
        <SegmentedControl aria-label={`${title} 구분`} className="mb-3">
          {groups.map((group) => {
            const groupLines = linesOf(group.category);
            const groupAmount = amountOf(groupLines);
            return (
              <SegmentedControlItem
                key={group.category}
                selected={group.category === active.category}
                badge={String(groupLines.length)}
                onClick={() => setActiveCategory(group.category)}
              >
                {group.label}{groupAmount > 0 ? ` · ${formatSourceCompactWon(groupAmount)}` : ''}
              </SegmentedControlItem>
            );
          })}
        </SegmentedControl>
        <div className="overflow-hidden rounded-md border border-border">
          <div className="flex min-h-9 items-center justify-between border-b border-border bg-ssoo-content-bg px-2">
            <span className="text-xs font-semibold text-muted-foreground">
              {active.label} {activeLines.length}{activeAmount > 0 ? ` · ${formatSourceCompactWon(activeAmount)}` : ''}
            </span>
            <Button variant="outline" size="sm" type="button" disabled={isReadOnly} onClick={() => onAdd(active.category)}>
              <Plus className="h-3.5 w-3.5" /> 행 추가
            </Button>
          </div>
          <div className="overflow-x-auto">{renderTable(active.category, activeLines)}</div>
        </div>
      </div>
    </SsooWorkspaceSection>
  );
}

const SOURCE_LINE_CATEGORY_LABELS: Record<RevenueCategory | CostCategory, string> = {
  product: '상품',
  service: '용역',
  'internal-cost': '내부용역',
  'external-cost': '외부용역',
};

function SourceRevenueLineTable({
  category,
  lines,
  isReadOnly,
  onRemove,
  onUpdate,
  gradeOptions,
}: {
  category: RevenueCategory;
  lines: RevenueLineDraft[];
  isReadOnly: boolean;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<RevenueLineDraft>) => void;
  gradeOptions: BmsCommonCodeOption[];
}) {
  const isService = category === 'service';
  return (
    <Table density="compact" className="w-full min-w-[860px]">
      <TableHeader className="bg-card text-left text-muted-foreground">
        <TableRow>
          <TableHead className="w-[160px] min-w-[160px]">항목</TableHead>
          {isService ? <TableHead className="w-[100px] min-w-[100px]">소속</TableHead> : null}
          {isService ? <TableHead className="w-[100px] min-w-[100px]">성명/그룹</TableHead> : null}
          {isService ? <TableHead className="w-[100px] min-w-[100px]">등급</TableHead> : null}
          {isService ? <TableHead className="w-[80px] min-w-[80px]">구분</TableHead> : null}
          <TableHead align="right" className="w-[82px] min-w-[82px]">수량</TableHead>
          <TableHead align="right" className="w-[120px] min-w-[120px]">단가</TableHead>
          <TableHead align="right" className="w-[120px] min-w-[120px]">직접금액</TableHead>
          <TableHead align="right" className="w-[86px] min-w-[86px]">절사</TableHead>
          <TableHead align="right" className="w-[76px] min-w-[76px]">이익률</TableHead>
          <TableHead align="right" className="w-[128px] min-w-[128px]">금액</TableHead>
          <TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="divide-y divide-border">
        {lines.map((line) => (
          <TableRow key={line.id} data-line-id={line.id}>
            <TableCell layout="control"><Input variant="gridCell" aria-label="항목명" value={line.label} placeholder={isService ? '업무/역할' : '상품명'} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { label: event.currentTarget.value })} /></TableCell>
            {isService ? <TableCell layout="control"><Input variant="gridCell" aria-label="소속" value={line.department} placeholder="소속" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { department: event.currentTarget.value })} /></TableCell> : null}
            {isService ? <TableCell layout="control"><Input variant="gridCell" aria-label="성명/그룹" value={line.memberName} placeholder="성명/그룹" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { memberName: event.currentTarget.value })} /></TableCell> : null}
            {isService ? <TableCell layout="control"><LaborGradeSelect value={line.grade} options={gradeOptions} disabled={isReadOnly} onChange={(grade) => onUpdate(line.id, { grade })} /></TableCell> : null}
            {isService ? (
              <TableCell layout="control">
                <NativeSelect variant="gridCell" aria-label="용역 구분" value={line.serviceType} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { serviceType: event.currentTarget.value as BmsOpportunityServiceType })}>
                  <option value="internal">내부</option>
                  <option value="external">외부</option>
                </NativeSelect>
              </TableCell>
            ) : null}
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="수량" value={line.quantity} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { quantity: normalizeNumericText(event.currentTarget.value, true) })} /></TableCell>
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="단가" value={line.unitPrice} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { unitPrice: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="직접금액" value={line.amount} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { amount: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="절사 단위" value={line.truncUnit} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { truncUnit: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="마진율" value={line.marginRate} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { marginRate: (event.currentTarget.value.startsWith('-') ? '-' : '') + normalizeNumericText(event.currentTarget.value, true) })} /></TableCell>
            <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(calculateLineAmount(line))}</TableCell>
            <TableCell layout="control">
              <Button variant="ghost" size="gridIcon" type="button" onClick={() => onRemove(line.id)} aria-label="매출 행 삭제" title={line.linkedCostLineId ? '원가 연동 행' : '라인 삭제'} disabled={isReadOnly || Boolean(line.linkedCostLineId)}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
        {lines.length === 0 ? (
          <TableRow>
            <TableCell layout="empty" className="text-center text-muted-foreground" colSpan={isService ? 12 : 8}>{SOURCE_LINE_CATEGORY_LABELS[category]} 내역 없음</TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  );
}

function SourceCostLineTable({
  category,
  lines,
  isReadOnly,
  onRemove,
  onUpdate,
  gradeOptions,
}: {
  category: CostCategory;
  lines: CostLineDraft[];
  isReadOnly: boolean;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<CostLineDraft>) => void;
  gradeOptions: BmsCommonCodeOption[];
}) {
  // 내부/외부 용역원가는 탭으로 나뉘므로 '구분' 열이 없다. 새 행은 탭의 serviceType을 그대로 쓴다.
  const isService = category !== 'product';
  return (
    <Table density="compact" className="w-full min-w-[860px]">
      <TableHeader className="bg-card text-left text-muted-foreground">
        <TableRow>
          <TableHead className="w-[160px] min-w-[160px]">항목</TableHead>
          {isService ? <TableHead className="w-[100px] min-w-[100px]">소속</TableHead> : null}
          {isService ? <TableHead className="w-[100px] min-w-[100px]">성명/그룹</TableHead> : null}
          {isService ? <TableHead className="w-[100px] min-w-[100px]">등급</TableHead> : null}
          <TableHead align="right" className="w-[82px] min-w-[82px]">수량</TableHead>
          <TableHead align="right" className="w-[120px] min-w-[120px]">단가</TableHead>
          <TableHead align="right" className="w-[120px] min-w-[120px]">직접금액</TableHead>
          <TableHead align="center" className="w-[72px] min-w-[72px]">매출</TableHead>
          <TableHead align="right" className="w-[120px] min-w-[120px]">매출단가</TableHead>
          <TableHead align="right" className="w-[128px] min-w-[128px]">금액</TableHead>
          <TableHead className="w-[160px] min-w-[160px]">메모</TableHead>
          <TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead>
        </TableRow>
      </TableHeader>
      <TableBody className="divide-y divide-border">
        {lines.map((line) => (
          <TableRow key={line.id} data-line-id={line.id}>
            <TableCell layout="control"><Input variant="gridCell" aria-label="항목명" value={line.label} placeholder={isService ? '업무/역할' : '상품명'} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { label: event.currentTarget.value })} /></TableCell>
            {isService ? <TableCell layout="control"><Input variant="gridCell" aria-label="소속" value={line.department} placeholder="소속" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { department: event.currentTarget.value })} /></TableCell> : null}
            {isService ? <TableCell layout="control"><Input variant="gridCell" aria-label="성명/그룹" value={line.memberName} placeholder="성명/그룹" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { memberName: event.currentTarget.value })} /></TableCell> : null}
            {isService ? <TableCell layout="control"><LaborGradeSelect value={line.grade} options={gradeOptions} disabled={isReadOnly} onChange={(grade) => onUpdate(line.id, { grade })} /></TableCell> : null}
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="수량" value={line.quantity} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { quantity: normalizeNumericText(event.currentTarget.value, true) })} /></TableCell>
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="단가" value={line.unitPrice} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { unitPrice: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="직접금액" value={line.amount} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { amount: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
            <TableCell layout="control" className="text-center"><Checkbox aria-label="매출연동" checked={line.revenueLinked} disabled={isReadOnly} onCheckedChange={(checked) => onUpdate(line.id, { revenueLinked: checked === true })} /></TableCell>
            <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="매출단가" value={line.revenueUnitPrice} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { revenueUnitPrice: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
            <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(calculateLineAmount(line))}</TableCell>
            <TableCell layout="control"><Input variant="gridCell" aria-label="메모" value={line.memo} placeholder="메모" title={line.memo || undefined} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { memo: event.currentTarget.value })} /></TableCell>
            <TableCell layout="control">
              <Button variant="ghost" size="gridIcon" type="button" onClick={() => onRemove(line.id)} aria-label="원가 행 삭제" title="라인 삭제" disabled={isReadOnly}>
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </TableCell>
          </TableRow>
        ))}
        {lines.length === 0 ? (
          <TableRow>
            <TableCell layout="empty" className="text-center text-muted-foreground" colSpan={isService ? 12 : 9}>{SOURCE_LINE_CATEGORY_LABELS[category]} 내역 없음</TableCell>
          </TableRow>
        ) : null}
      </TableBody>
    </Table>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) { return <SsooField label={label}>{children}</SsooField>; }

function RevenueLineEditor({
  lines,
  isReadOnly,
  onAdd,
  onRemove,
  onUpdate,
  gradeOptions,
}: {
  gradeOptions: BmsCommonCodeOption[];
  lines: RevenueLineDraft[];
  isReadOnly: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<RevenueLineDraft>) => void;
}) {
  return (
    <LineSection title="매출 라인" onAdd={onAdd} isReadOnly={isReadOnly}>
      <Table density="compact" className="min-w-[1180px]">
        <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
          <TableRow>
            <TableHead className="w-[104px] min-w-[104px]">구분</TableHead>
            <TableHead className="w-[220px] min-w-[220px]">항목</TableHead>
            <TableHead align="right" className="w-[92px] min-w-[92px]">수량</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">단가</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">직접금액</TableHead>
            <TableHead align="right" className="w-[92px] min-w-[92px]">마진율</TableHead>
            <TableHead align="right" className="w-[104px] min-w-[104px]">절사</TableHead>
            <TableHead className="w-[120px] min-w-[120px]">소속</TableHead>
            <TableHead className="w-[120px] min-w-[120px]">성명/그룹</TableHead>
            <TableHead className="w-[100px] min-w-[100px]">등급</TableHead>
            <TableHead className="w-[104px] min-w-[104px]">용역 구분</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">금액</TableHead>
            <TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.id} data-line-id={line.id}>
              <TableCell layout="control">
                <NativeSelect variant="gridCell" value={line.category} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { category: event.currentTarget.value as RevenueCategory })}>
                  <option value="product">상품</option>
                  <option value="service">용역</option>
                </NativeSelect>
              </TableCell>
              <TableCell layout="control"><Input variant="gridCell" aria-label="항목명" value={line.label} placeholder="상품명" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { label: event.currentTarget.value })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="수량" value={line.quantity} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { quantity: normalizeNumericText(event.currentTarget.value, true) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="단가" value={line.unitPrice} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { unitPrice: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" value={line.amount} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { amount: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="마진율" value={line.marginRate} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { marginRate: (event.currentTarget.value.startsWith('-') ? '-' : '') + normalizeNumericText(event.currentTarget.value, true) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="절사 단위" value={line.truncUnit} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { truncUnit: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control"><Input variant="gridCell" value={line.department} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { department: event.currentTarget.value })} /></TableCell>
              <TableCell layout="control"><Input variant="gridCell" value={line.memberName} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { memberName: event.currentTarget.value })} /></TableCell>
              <TableCell layout="control"><LaborGradeSelect value={line.grade} options={gradeOptions} disabled={isReadOnly || line.category === 'product'} onChange={(grade) => onUpdate(line.id, { grade })} /></TableCell>
              <TableCell layout="control"><NativeSelect variant="gridCell" aria-label="용역 구분" value={line.serviceType} disabled={isReadOnly || line.category !== 'service'} onChange={(event) => onUpdate(line.id, { serviceType: event.currentTarget.value as BmsOpportunityServiceType })}><option value="internal">내부</option><option value="external">외부</option></NativeSelect></TableCell>
              <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(calculateLineAmount(line))}</TableCell>
              <TableCell layout="control">
                <Button variant="ghost" size="gridIcon" type="button" onClick={() => onRemove(line.id)} aria-label="매출 행 삭제" disabled={isReadOnly || Boolean(line.linkedCostLineId)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </LineSection>
  );
}

function CostLineEditor({
  lines,
  isReadOnly,
  onAdd,
  onRemove,
  onUpdate,
  gradeOptions,
  action,
}: {
  gradeOptions: BmsCommonCodeOption[];
  lines: CostLineDraft[];
  isReadOnly: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<CostLineDraft>) => void;
  action?: ReactNode;
}) {
  return (
    <LineSection title="원가 라인" onAdd={onAdd} isReadOnly={isReadOnly} action={action}>
      <Table density="compact" className="min-w-[1220px]">
        <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
          <TableRow>
            <TableHead className="w-[90px] min-w-[90px]">매출연동</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">매출단가</TableHead>
            <TableHead className="w-[132px] min-w-[132px]">구분</TableHead>
            <TableHead className="w-[220px] min-w-[220px]">항목</TableHead>
            <TableHead align="right" className="w-[92px] min-w-[92px]">수량</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">단가</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">직접금액</TableHead>
            <TableHead className="w-[120px] min-w-[120px]">소속</TableHead>
            <TableHead className="w-[120px] min-w-[120px]">성명/그룹</TableHead>
            <TableHead className="w-[100px] min-w-[100px]">등급</TableHead>
            <TableHead className="w-[104px] min-w-[104px]">용역 구분</TableHead>
            <TableHead align="right" className="w-[128px] min-w-[128px]">금액</TableHead>
            <TableHead className="w-[160px] min-w-[160px]">메모</TableHead>
            <TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.map((line) => (
            <TableRow key={line.id} data-line-id={line.id}>
              <TableCell layout="control"><Checkbox aria-label="매출연동" checked={line.revenueLinked} disabled={isReadOnly} onCheckedChange={(checked) => onUpdate(line.id, { revenueLinked: checked === true })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="매출단가" value={line.revenueUnitPrice} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { revenueUnitPrice: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control">
                <NativeSelect variant="gridCell"
                  value={line.category}
                  disabled={isReadOnly}
                  onChange={(event) => {
                    const category = event.currentTarget.value as CostCategory;
                    onUpdate(line.id, {
                      category,
                      serviceType: category === 'external-cost' ? 'external' : 'internal',
                    });
                  }}
                >
                  <option value="product">상품원가</option>
                  <option value="internal-cost">내부용역</option>
                  <option value="external-cost">외부용역</option>
                </NativeSelect>
              </TableCell>
              <TableCell layout="control"><Input variant="gridCell" aria-label="항목명" value={line.label} placeholder="상품명" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { label: event.currentTarget.value })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="수량" value={line.quantity} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { quantity: normalizeNumericText(event.currentTarget.value, true) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="단가" value={line.unitPrice} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { unitPrice: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" aria-label="직접금액" value={line.amount} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { amount: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control"><Input variant="gridCell" value={line.department} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { department: event.currentTarget.value })} /></TableCell>
              <TableCell layout="control"><Input variant="gridCell" value={line.memberName} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { memberName: event.currentTarget.value })} /></TableCell>
              <TableCell layout="control"><LaborGradeSelect value={line.grade} options={gradeOptions} disabled={isReadOnly || line.category === 'product'} onChange={(grade) => onUpdate(line.id, { grade })} /></TableCell>
              <TableCell layout="control"><NativeSelect variant="gridCell" aria-label="용역 구분" value={line.serviceType} disabled={isReadOnly || true} onChange={(event) => onUpdate(line.id, { serviceType: event.currentTarget.value as BmsOpportunityServiceType })}><option value="internal">내부</option><option value="external">외부</option></NativeSelect></TableCell>
              <TableCell className="text-right font-medium text-foreground whitespace-nowrap">{formatWon(calculateLineAmount(line))}</TableCell>
              <TableCell layout="control"><Input variant="gridCell" aria-label="메모" value={line.memo} placeholder="메모" title={line.memo || undefined} disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { memo: event.currentTarget.value })} /></TableCell>
              <TableCell layout="control">
                <Button variant="ghost" size="gridIcon" type="button" onClick={() => onRemove(line.id)} aria-label="원가 행 삭제" disabled={isReadOnly}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </LineSection>
  );
}

function BillingLineEditor({
  lines,
  isReadOnly,
  onAdd,
  onRemove,
  onUpdate,
  sourceCompatible = false,
}: {
  lines: BillingLineDraft[];
  isReadOnly: boolean;
  onAdd: () => void;
  onRemove: (id: string) => void;
  onUpdate: (id: string, patch: Partial<BillingLineDraft>) => void;
  sourceCompatible?: boolean;
}) {
  return (
    <LineSection title={sourceCompatible ? '청구계획 (매출액·외부원가 합계가 계약금액과 일치해야 저장됩니다)' : '청구계획'} onAdd={onAdd} isReadOnly={isReadOnly}>
      <Table density="compact" className="min-w-[680px]">
        <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
          <TableRow>
            <TableHead className="w-[140px] min-w-[140px]">예정월</TableHead>
            <TableHead className="w-[180px] min-w-[180px]">매출</TableHead>
            <TableHead className="w-[180px] min-w-[180px]">외부원가</TableHead>
            <TableHead className="w-[64px] min-w-[64px]"><span className="sr-only">삭제</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {lines.length === 0 ? (
            <TableRow>
              <TableCell layout="empty" className="text-center text-muted-foreground" colSpan={4}>청구계획을 추가하거나 자동분할을 적용하세요.</TableCell>
            </TableRow>
          ) : null}
          {lines.map((line) => (
            <TableRow key={line.id}>
              <TableCell layout="control"><Input variant="gridCell" value={line.billingYm} disabled={isReadOnly} placeholder="YYYY/MM" onChange={(event) => onUpdate(line.id, { billingYm: normalizeBillingYm(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" value={line.revenueAmount} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { revenueAmount: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control"><Input className="text-right" variant="gridCell" value={line.externalCostAmount} placeholder="0" disabled={isReadOnly} onChange={(event) => onUpdate(line.id, { externalCostAmount: normalizeNumericText(event.currentTarget.value) })} /></TableCell>
              <TableCell layout="control">
                <Button variant="ghost" size="gridIcon" type="button" aria-label="청구계획 행 삭제" onClick={() => onRemove(line.id)} disabled={isReadOnly}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </LineSection>
  );
}

function LineSection({
  title,
  children,
  onAdd,
  isReadOnly,
  action,
}: {
  title: string;
  children: ReactNode;
  onAdd: () => void;
  isReadOnly: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-md border">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <h3 className="text-sm font-semibold text-foreground"><label>{title}</label></h3>
        <div className="flex items-center gap-2">
          {action}
          <Button variant="outline" size="sm" type="button" onClick={onAdd} disabled={isReadOnly}>
            <Plus className="mr-2 h-4 w-4" />
            행 추가
          </Button>
        </div>
      </div>
      <div className="overflow-auto">{children}</div>
    </div>
  );
}

function TotalsPanel({
  totals,
  billingCount,
}: {
  totals: {
    revenueSubtotal: number;
    specialDiscountAmount: number;
    revenueTotal: number;
    costTotal: number;
    externalCostTotal: number;
    billingRevenueTotal: number;
    billingExternalCostTotal: number;
    revenueDelta: number;
    externalCostDelta: number;
    marginRate: number;
  };
  billingCount: number;
}) {
  const matched = billingCount > 0 && totals.revenueDelta === 0 && totals.externalCostDelta === 0;
  return (
    <div className="rounded-md border p-4">
      <h3 className="text-sm font-semibold text-foreground">계약 합계</h3>
      <dl className="mt-3 space-y-2 text-sm">
        <TotalRow label="매출 subtotal" value={formatWon(totals.revenueSubtotal)} />
        <TotalRow label="Special DC" value={`-${formatWon(totals.specialDiscountAmount)}`} />
        <TotalRow label="최종 매출" value={formatWon(totals.revenueTotal)} strong />
        <TotalRow label="원가" value={formatWon(totals.costTotal)} />
        <TotalRow label="외부원가" value={formatWon(totals.externalCostTotal)} />
        <TotalRow label="손익률" value={`${totals.marginRate}%`} strong />
      </dl>
      <div className={`mt-4 rounded-md px-3 py-2 text-xs ${matched ? 'bg-ssoo-success-bg text-ssoo-success' : 'bg-ssoo-warning-bg text-ssoo-warning'}`}>
        {billingCount === 0
          ? '청구계획은 저장 전 선택 입력이며, 확정 전에는 1건 이상 필요합니다.'
          : matched
            ? '청구계획 합계가 계약금액과 일치합니다.'
            : `청구계획 차이: 매출 ${formatWon(Math.abs(totals.revenueDelta))}, 외부원가 ${formatWon(Math.abs(totals.externalCostDelta))}`}
      </div>
    </div>
  );
}

function TotalRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? 'font-semibold text-foreground' : 'font-medium text-foreground'}>{value}</dd>
    </div>
  );
}

function SplitPanel({
  options,
  preview,
  isLoading,
  isReadOnly,
  onOptionsChange,
  onPreview,
  onApply,
  showActions = true,
}: {
  options: SplitOptions;
  preview: BmsBillingSplitPreviewResponse | null;
  isLoading: boolean;
  isReadOnly: boolean;
  onOptionsChange: (options: SplitOptions) => void;
  onPreview: () => void;
  onApply: () => void;
  showActions?: boolean;
}) {
  return (
    <div className="rounded-md border p-4">
      <h3 className="text-sm font-semibold text-foreground">청구 자동분할</h3>
      <div className="mt-3 grid gap-3">
        <Field label="분할 대상">
          <NativeSelect aria-label="분할 대상" value={options.target} disabled={isReadOnly} onChange={(event) => onOptionsChange({ ...options, target: event.currentTarget.value as BmsBillingSplitTarget })}>
            <option value="both">매출+외부원가</option>
            <option value="revenue">매출만</option>
            <option value="external-cost">외부원가만</option>
          </NativeSelect>
        </Field>
        <Field label="분할 주기(개월)">
          <Input aria-label="분할 주기" value={options.periodMonths} disabled={isReadOnly} onChange={(event) => onOptionsChange({ ...options, periodMonths: normalizeNumericText(event.currentTarget.value) })} />
        </Field>
        <Field label="절사 단위">
          <NativeSelect aria-label="분할 절사 단위" value={options.truncUnit} disabled={isReadOnly} onChange={(event) => onOptionsChange({ ...options, truncUnit: event.currentTarget.value })}>
            <option value="1">절사 없음</option>
            <option value="1000">1,000</option>
            <option value="10000">10,000</option>
            <option value="100000">100,000</option>
          </NativeSelect>
        </Field>
        <label className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <Checkbox checked={options.includeLastMonth} disabled={isReadOnly} onCheckedChange={(checked) => onOptionsChange({ ...options, includeLastMonth: checked === true })} />
          종료월 포함
        </label>
        {showActions ? <div className="flex flex-wrap gap-2"><SplitActions isLoading={isLoading} isReadOnly={isReadOnly} canApply={Boolean(preview)} onPreview={onPreview} onApply={onApply} /></div> : null}
      </div>

      {preview ? (
        <div className="mt-4 overflow-auto rounded-md border">
          <Table density="compact" className="w-full">
            <TableHeader className="bg-ssoo-content-bg text-left text-muted-foreground">
              <TableRow>
                <TableHead className="min-w-[80px]">예정월</TableHead>
                <TableHead align="right" className="min-w-[128px]">매출</TableHead>
                <TableHead align="right" className="min-w-[128px]">외부원가</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {preview.lines.map((line) => (
                <TableRow key={line.billingYm}>
                  <TableCell className="font-medium text-foreground whitespace-nowrap">{line.billingYm}</TableCell>
                  <TableCell className="text-right text-muted-foreground whitespace-nowrap">{formatWon(line.revenueAmount)}</TableCell>
                  <TableCell className="text-right text-muted-foreground whitespace-nowrap">{formatWon(line.externalCostAmount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : null}
    </div>
  );
}

function SplitActions({ isLoading, isReadOnly, canApply, onPreview, onApply }: {
  isLoading: boolean; isReadOnly: boolean; canApply: boolean; onPreview: () => void; onApply: () => void;
}) {
  return <>
    <Button variant="outline" size="sm" type="button" onClick={onPreview} disabled={isLoading || isReadOnly}>
      <Wand2 className="mr-2 h-4 w-4" />{isLoading ? '계산 중' : '미리보기'}
    </Button>
    <Button size="sm" type="button" onClick={onApply} disabled={!canApply || isLoading || isReadOnly}>적용</Button>
  </>;
}
