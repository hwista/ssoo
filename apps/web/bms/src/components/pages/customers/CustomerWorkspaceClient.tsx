'use client';

import { useSsooEditorExit, useSsooEditorDraft, useSsooUnsavedChanges, SsooWorkspaceDisclosure, useSsooMobileViewport, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePage, SsooWorkspaceSection, SsooWorkspaceResults, SsooWorkspaceSummary, SsooGridActions, SsooGridLink, SsooDataGrid, SsooErrorNotice, SsooSearchInput } from '@ssoo/web-shell';

import { CustomerOwnerField } from './CustomerOwnerField';
import { BusinessOrganizationField } from '@/components/common/BusinessOrganizationField';

import { createSharedHttpError } from '@ssoo/web-auth';

import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, CheckCircle2, Plus, RefreshCw, Save, Search } from 'lucide-react';
import type {
  BmsCustomer,
  BmsCustomerAccessSnapshot,
  BmsCustomerActivity,
  BmsCustomerActivityCreateRequest,
  BmsCustomerActivityStatus,
  BmsCustomerActivityType,
  BmsCustomerGlobalAccessSnapshot,
  BmsCustomerListResponse,
  BmsCustomerRegion,
  BmsCustomerSort,
  BmsCustomerType,
  BmsCustomerUpsertRequest,
} from '@ssoo/types/bms';
import {
  Button,
  Input,
  NativeSelect,
  Textarea,
  Badge,
} from '@ssoo/web-ui';

import { useAuthStore } from '@/stores/auth.store';

export interface CustomerWorkspaceQuery {
  search: string;
  type: BmsCustomerType | 'all' | 'current';
  sort: BmsCustomerSort;
  selected: string;
  create?: boolean;
  view?: 'list' | 'customer' | 'activity';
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

interface CustomerDraft {
  customerName: string;
  type: BmsCustomerType;
  industryLine: string;
  region: BmsCustomerRegion;
  ownerOrganizationId: string;
  ownerName: string;
  ownerUserId: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  latestOpportunityCode: string;
  lastInteractionSummary: string;
  nextAction: string;
}

interface ActivityDraft {
  type: BmsCustomerActivityType;
  status: BmsCustomerActivityStatus;
  subject: string;
  occurredAt: string;
  dueAt: string;
  ownerName: string;
  ownerUserId: string;
  summary: string;
  nextAction: string;
}

const customerTypeLabels: Record<BmsCustomerType, string> = {
  prospect: '잠재',
  active: '거래중',
  partner: '파트너',
  inactive: '비활성',
};

const customerTypeBadgeVariant = { prospect: 'info', active: 'success', partner: 'accent', inactive: 'muted' } as const;

const customerTypeTone: Record<BmsCustomerType, string> = {
  prospect: 'bg-ssoo-info-bg text-ssoo-info',
  active: 'bg-ssoo-success-bg text-ssoo-success',
  partner: 'bg-ssoo-accent-bg text-ssoo-accent',
  inactive: 'bg-muted text-muted-foreground',
};

const regionLabels: Record<BmsCustomerRegion, string> = {
  domestic: '국내',
  overseas: '해외',
};

const sortLabels: Record<BmsCustomerSort, string> = {
  'updated-desc': '최근 수정순',
  'activity-desc': '최근 활동순',
  'name-asc': '고객명순',
};

const activityTypeLabels: Record<BmsCustomerActivityType, string> = {
  call: '통화',
  meeting: '미팅',
  email: '이메일',
  proposal: '제안',
  contract: '계약',
  support: '지원',
  'opportunity-next-action': '영업기회 후속',
};

const activityStatusLabels: Record<BmsCustomerActivityStatus, string> = {
  planned: '예정',
  done: '완료',
  cancelled: '취소',
};

const activityStatusTone: Record<BmsCustomerActivityStatus, string> = {
  planned: 'bg-ssoo-warning-bg text-ssoo-warning',
  done: 'bg-ssoo-success-bg text-ssoo-success',
  cancelled: 'bg-muted text-muted-foreground',
};

function formatDate(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('ko-KR');
}

function formatDateTime(value?: string) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleString('ko-KR', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function toDateTimeInputValue(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const offsetMs = date.getTimezoneOffset() * 60 * 1000;
  return new Date(date.getTime() - offsetMs).toISOString().slice(0, 16);
}

function emptyCustomerDraft(): CustomerDraft {
  return {
    customerName: '',
    type: 'prospect',
    industryLine: '',
    region: 'domestic',
    ownerOrganizationId: '',
    ownerName: '',
    ownerUserId: '',
    contactName: '',
    contactEmail: '',
    contactPhone: '',
    latestOpportunityCode: '',
    lastInteractionSummary: '',
    nextAction: '',
  };
}

function toCustomerDraft(customer: BmsCustomer | null): CustomerDraft {
  if (!customer) {
    return emptyCustomerDraft();
  }

  return {
    customerName: customer.customerName,
    type: customer.type,
    industryLine: customer.industryLine,
    region: customer.region,
    ownerOrganizationId: customer.ownerOrganizationId ?? '',
    ownerName: customer.ownerName,
    ownerUserId: customer.ownerUserId ?? '',
    contactName: customer.contactName ?? '',
    contactEmail: customer.contactEmail ?? '',
    contactPhone: customer.contactPhone ?? '',
    latestOpportunityCode: customer.latestOpportunityCode ?? '',
    lastInteractionSummary: customer.lastInteractionSummary ?? '',
    nextAction: customer.nextAction,
  };
}

function emptyActivityDraft(customer: BmsCustomer | null): ActivityDraft {
  return {
    type: 'meeting',
    status: 'done',
    subject: '',
    occurredAt: toDateTimeInputValue(new Date().toISOString()),
    dueAt: '',
    ownerName: customer?.ownerName ?? '',
    ownerUserId: customer?.ownerUserId ?? '',
    summary: '',
    nextAction: customer?.nextAction ?? '',
  };
}

function optionalText(value: string) {
  const normalized = value.trim();
  return normalized ? normalized : undefined;
}

function toDateTimeRequestValue(value: string) {
  const normalized = optionalText(value);
  if (!normalized) return undefined;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? normalized : date.toISOString();
}

function buildHref(query: CustomerWorkspaceQuery, patch: Partial<CustomerWorkspaceQuery>) {
  const params = new URLSearchParams();
  const next = { ...query, ...patch };
  if (next.search) params.set('search', next.search);
  if (next.type && next.type !== 'current') params.set('type', next.type);
  if (next.sort && next.sort !== 'updated-desc') params.set('sort', next.sort);
  if (next.selected) params.set('selected', next.selected);
  if (next.create) params.set('create', 'customer');
  if (next.view) params.set('view', next.view);
  const suffix = params.toString();
  return suffix ? `/customers?${suffix}` : '/customers';
}

function buildApiHref(query: CustomerWorkspaceQuery) {
  const params = new URLSearchParams();
  if (query.search) params.set('search', query.search);
  params.set('type', query.type);
  if (query.sort && query.sort !== 'updated-desc') params.set('sort', query.sort);
  const suffix = params.toString();
  return suffix ? `/api/bms/customers?${suffix}` : '/api/bms/customers';
}

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (!responseBody || responseBody.success === true) {
    return 'BMS 고객 처리 중 오류가 발생했습니다.';
  }

  return responseBody.error?.message || responseBody.message || 'BMS 고객 처리 중 오류가 발생했습니다.';
}

export function CustomerWorkspaceClient({ data, query, active = true, onCreated, onViewChange }: {
  data: BmsCustomerListResponse;
  query: CustomerWorkspaceQuery;
  active?: boolean;
  onCreated?: (id: string) => void;
  onViewChange?: (view: NonNullable<CustomerWorkspaceQuery['view']>, selectedId: string) => void;
}) {
  const isMobileViewport = useSsooMobileViewport();
  const accessToken = useAuthStore((state) => state.accessToken);
  const currentUserId = useAuthStore((state) => state.user?.userId);
  const router = useRouter();
  const view = query.view ?? (query.selected ? 'customer' : 'list');
  const completionScope = query.create ? 'create' : query.selected;
  const completionContext = useRef({ currentUserId, accessToken, active, onCreated, scope: completionScope });
  completionContext.current = { currentUserId, accessToken, active, onCreated, scope: completionScope };
  const mutationOwner = useRef(0);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; mutationOwner.current += 1; };
  }, []);
  const [currentData, setCurrentData] = useState(data);
  const [hasListSnapshot, setHasListSnapshot] = useState(data.items.length > 0);
  const [filters, setFilters] = useState(() => ({ search: query.search, type: query.type, sort: query.sort }));
  const [isReloading, setIsReloading] = useState(data.items.length === 0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [workflowError, setWorkflowError] = useState<string | null>(null);
  const [workflowNotice, setWorkflowNotice] = useState<string | null>(null);
  const [pendingWorkflow, setPendingWorkflow] = useState<'customer' | 'activity' | null>(null);
  const pendingWorkflowRef = useRef(false);
  const [globalAccess, setGlobalAccess] = useState<BmsCustomerGlobalAccessSnapshot | null>(null);
  const [customerAccess, setCustomerAccess] = useState<BmsCustomerAccessSnapshot | null>(null);
  const [isGlobalAccessLoading, setIsGlobalAccessLoading] = useState(false);
  const [isAccessLoading, setIsAccessLoading] = useState(false);
  const [accessError, setAccessError] = useState<string | null>(null);
  const [globalAccessError, setGlobalAccessError] = useState<string | null>(null);
  const [accessReload, setAccessReload] = useState(0);
  const retryAccess = () => setAccessReload(version => version + 1);
  const apiHref = useMemo(() => buildApiHref(query), [query]);
  const listRequest = useRef(0);
  const listContext = useRef({ apiHref, accessToken, active });
  listContext.current = { apiHref, accessToken, active };
  const reloadCustomers = useRef<() => Promise<BmsCustomerListResponse | null>>(async () => null);
  const [requestedCustomer, setRequestedCustomer] = useState<{ target: string; customer: BmsCustomer | null; error: string | null }>({ target: '', customer: null, error: null });
  const listedCustomer = useMemo(() => currentData.items.find((item) => item.id === query.selected || item.code === query.selected), [currentData.items, query.selected]);
  const selected = query.create ? null : query.selected
    ? listedCustomer ?? (requestedCustomer.target === query.selected ? requestedCustomer.customer : null)
    : currentData.items[0] ?? null;
  const accessContext = useRef({ active, accessToken, selectedId: selected?.id, accessReload });
  accessContext.current = { active, accessToken, selectedId: selected?.id, accessReload };
  const requestedCustomerError = requestedCustomer.target === query.selected ? requestedCustomer.error : null;
  const customerEditor = useSsooEditorDraft({ target: selected?.id ?? '', fields: toCustomerDraft(selected) });
  const activityDefaults = useMemo(() => emptyActivityDraft(selected), [selected]);
  const activityEditor = useSsooEditorDraft({ target: selected?.id ?? '', fields: activityDefaults });
  const customerDraft = customerEditor.value.fields;
  const activityDraft = activityEditor.value.fields;
  const draftAdmission = useRef({ target: '', customerFields: false, create: false, update: false, activity: false });
  const setCustomerDraft = (fields: CustomerDraft) => {
    if (pendingWorkflowRef.current || !draftAdmission.current.customerFields || draftAdmission.current.target !== customerEditor.value.target) return;
    customerEditor.setField('fields', fields);
  };
  const setActivityDraft = (fields: ActivityDraft) => {
    if (pendingWorkflowRef.current || !draftAdmission.current.activity || draftAdmission.current.target !== activityEditor.value.target) return;
    activityEditor.setField('fields', fields);
  };
  const draftTargetMismatch = customerEditor.value.target !== (selected?.id ?? '') || activityEditor.value.target !== (selected?.id ?? '');
  const preservedDraftTarget = customerEditor.dirty ? customerEditor.value.target : activityEditor.value.target;
  useSsooUnsavedChanges(customerEditor.dirty || activityEditor.dirty, pendingWorkflow !== null);
  const { requestExit, dialog: exitConfirmation } = useSsooEditorExit({
    scopeKey: `customer:${query.create ? 'new' : query.selected || selected?.id || 'new'}:${customerEditor.value.target}:${activityEditor.value.target}`,
    dirty: customerEditor.dirty || activityEditor.dirty, busy: pendingWorkflow !== null,
    confirmation: { title: '고객 입력을 취소할까요?', description: '저장하지 않은 고객 정보와 활동 입력이 사라집니다.', confirmLabel: '입력 폐기', cancelLabel: '계속 입력', destructive: true },
  });
  const navigateCustomer = (href: string) => { void requestExit(() => {
    customerEditor.reset(); activityEditor.reset(); router.push(href);
  }); };

  useEffect(() => {
    setFilters({ search: query.search, type: query.type, sort: query.sort });
  }, [query.search, query.type, query.sort]);

  useEffect(() => {
    setCurrentData(data);
    if (data.items.length > 0) {
      setHasListSnapshot(true);
      setIsReloading(false);
    }
  }, [data]);

  const loadCustomers = useCallback(async (signal?: AbortSignal) => {
    if (!accessToken || !listContext.current.active || signal?.aborted
      || listContext.current.accessToken !== accessToken || listContext.current.apiHref !== apiHref) {
      return null;
    }

    const requestId = ++listRequest.current;
    const isCurrent = () => requestId === listRequest.current
      && listContext.current.apiHref === apiHref
      && listContext.current.accessToken === accessToken
      && listContext.current.active
      && !signal?.aborted;
    setIsReloading(true);
    setLoadError(null);
    try {
      const response = await fetch(apiHref, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${accessToken}` },
        signal,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCustomerListResponse> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (!isCurrent()) return null;
      setCurrentData(payload.data);
      setHasListSnapshot(true);
      return payload.data;
    } catch (error) {
      if (!isCurrent()) {
        return null;
      }
      setLoadError(error instanceof Error ? error.message : 'BMS 고객 원장 조회에 실패했습니다.');
      return null;
    } finally {
      if (isCurrent()) {
        setIsReloading(false);
      }
    }
  }, [accessToken, apiHref]);
  reloadCustomers.current = loadCustomers;

  useEffect(() => {
    if (!active) return;
    const abortController = new AbortController();
    void loadCustomers(abortController.signal);
    return () => { abortController.abort(); listRequest.current += 1; };
  }, [active, loadCustomers]);

  useEffect(() => {
    if (!active || query.create || !query.selected || listedCustomer || !accessToken || isReloading) return;
    const target = query.selected;
    const controller = new AbortController();
    setRequestedCustomer(previous => ({ target, customer: previous.target === target ? previous.customer : null, error: null }));
    void (async () => {
      try {
        const response = await fetch(`/api/bms/customers/${encodeURIComponent(target)}`, {
          cache: 'no-store', headers: { Authorization: `Bearer ${accessToken}` }, signal: controller.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCustomer> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, response.status === 403 || response.status === 404
            ? '선택한 고객을 찾을 수 없거나 조회 권한이 없습니다.' : getBackendErrorMessage(payload));
        }
        if (payload.data.id !== target && payload.data.code !== target) throw new Error('요청한 고객과 조회 결과가 일치하지 않습니다. 다시 조회해 주세요.');
        if (!controller.signal.aborted) setRequestedCustomer({ target, customer: payload.data, error: null });
      } catch (error) {
        if (!controller.signal.aborted) setRequestedCustomer({ target, customer: null, error: error instanceof Error ? error.message : '선택한 고객을 조회하지 못했습니다.' });
      }
    })();
    return () => controller.abort();
  }, [active, accessToken, currentData, isReloading, listedCustomer, query.create, query.selected]);

  useEffect(() => {
    if (!accessToken) {
      setGlobalAccess(null);
      setGlobalAccessError(null);
      setIsGlobalAccessLoading(false);
      return;
    }

    if (!active) return;
    const abortController = new AbortController();
    const isCurrent = () => !abortController.signal.aborted && accessContext.current.active
      && accessContext.current.accessToken === accessToken && accessContext.current.accessReload === accessReload;
    setIsGlobalAccessLoading(true);
    setGlobalAccessError(null);
    void (async () => {
      try {
        const response = await fetch('/api/bms/customers/access', {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCustomerGlobalAccessSnapshot> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        if (isCurrent()) setGlobalAccess(payload.data);
      } catch (error) {
        if (!isCurrent()) {
          return;
        }
        setGlobalAccess(null);
        setGlobalAccessError(error instanceof Error ? error.message : 'BMS 고객 권한 조회에 실패했습니다.');
      } finally {
        if (isCurrent()) {
          setIsGlobalAccessLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [active, accessToken, accessReload]);

  useEffect(() => {
    if (!selected || !accessToken) {
      setCustomerAccess(null);
      setAccessError(null);
      setIsAccessLoading(false);
      return;
    }

    if (!active) return;
    const abortController = new AbortController();
    const isCurrent = () => !abortController.signal.aborted && accessContext.current.active
      && accessContext.current.accessToken === accessToken && accessContext.current.accessReload === accessReload
      && accessContext.current.selectedId === selected.id;
    setIsAccessLoading(true);
    setAccessError(null);
    void (async () => {
      try {
        const response = await fetch(`/api/bms/customers/${encodeURIComponent(selected.id)}/access`, {
          cache: 'no-store',
          headers: { Authorization: `Bearer ${accessToken}` },
          signal: abortController.signal,
        });
        const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCustomerAccessSnapshot> | BackendErrorResponse | null;
        if (!response.ok || payload?.success !== true) {
          throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
        }
        if (payload.data.customerId !== selected.id && payload.data.customerCode !== selected.code) {
          throw new Error('선택한 고객의 권한 조회 결과가 일치하지 않습니다. 다시 조회해 주세요.');
        }
        if (isCurrent()) setCustomerAccess(payload.data);
      } catch (error) {
        if (!isCurrent()) {
          return;
        }
        setCustomerAccess(null);
        setAccessError(error instanceof Error ? error.message : 'BMS 고객 권한 조회에 실패했습니다.');
      } finally {
        if (isCurrent()) {
          setIsAccessLoading(false);
        }
      }
    })();

    return () => abortController.abort();
  }, [active, accessToken, selected, accessReload]);

  const selectedAccessMatches = Boolean(
    selected
    && customerAccess
    && (customerAccess.customerId === selected.id || customerAccess.customerCode === selected.code),
  );
  const selectedAccessFeatures = selectedAccessMatches ? customerAccess?.features ?? null : null;
  const canCreateCustomer = globalAccess?.features.canCreateCustomer === true && !isGlobalAccessLoading && !globalAccessError;
  const canEditCustomer = selectedAccessFeatures?.canEditCustomer === true && !isAccessLoading && !accessError;
  const canViewCustomerActivity = selectedAccessFeatures?.canViewCustomerActivity === true;
  const canCreateCustomerActivity = selectedAccessFeatures?.canCreateCustomerActivity === true && !isAccessLoading && !accessError;
  const isCustomerGlobalAccessPending = Boolean(accessToken && !globalAccess && !globalAccessError) || isGlobalAccessLoading;
  const isCustomerAccessPending = Boolean(accessToken && selected && !selectedAccessMatches && !accessError) || isAccessLoading;
  const customerGlobalAccessKnown = Boolean(accessToken && active && globalAccess && !isCustomerGlobalAccessPending && !globalAccessError);
  const customerObjectAccessKnown = Boolean(accessToken && active && selectedAccessMatches && !isCustomerAccessPending && !accessError);
  const inputContextReady = active && !isReloading && !loadError && !requestedCustomerError && !draftTargetMismatch && pendingWorkflow === null;
  draftAdmission.current = {
    target: selected?.id ?? '',
    customerFields: inputContextReady && (canCreateCustomer || canEditCustomer),
    create: inputContextReady && canCreateCustomer,
    update: inputContextReady && canEditCustomer,
    activity: inputContextReady && canCreateCustomerActivity,
  };

  const saveCustomer = useCallback(async (mode: 'create' | 'update') => {
    if (pendingWorkflowRef.current || draftTargetMismatch) return;
    if (!draftAdmission.current[mode] || draftAdmission.current.target !== (selected?.id ?? '')) return;
    if (mode === 'create' && activityEditor.dirty) {
      setWorkflowError('현재 고객의 활동 입력을 먼저 저장한 뒤 새 고객을 등록해 주세요.');
      return;
    }
    if (!accessToken) {
      setWorkflowError('로그인 후 고객 원장을 저장할 수 있습니다.');
      return;
    }
    if (mode === 'create' && !globalAccess?.features.canCreateCustomer) {
      setWorkflowError('BMS 고객 등록 권한이 없습니다.');
      return;
    }
    if (mode === 'update' && !selected) {
      setWorkflowError('수정할 고객을 선택하세요.');
      return;
    }
    if (mode === 'update' && (!selectedAccessMatches || !customerAccess?.features.canEditCustomer)) {
      setWorkflowError('BMS 고객 수정 권한이 없습니다.');
      return;
    }

    if (mode === 'update' && customerDraft.ownerOrganizationId !== (selected?.ownerOrganizationId ?? '')) {
      setWorkflowError('기존 고객의 업무 조직은 수정 저장으로 변경할 수 없습니다. 다른 조직의 새 고객으로 등록하려면 새 고객으로 복사 저장을 사용해 주세요.');
      return;
    }

    const body: BmsCustomerUpsertRequest = {
      customerName: customerDraft.customerName.trim(),
      type: customerDraft.type,
      industryLine: customerDraft.industryLine.trim(),
      region: customerDraft.region,
      ownerOrganizationId: customerDraft.ownerOrganizationId || undefined,
      ownerName: customerDraft.ownerName.trim(),
      ownerUserId: optionalText(customerDraft.ownerUserId),
      contactName: optionalText(customerDraft.contactName),
      contactEmail: optionalText(customerDraft.contactEmail),
      contactPhone: optionalText(customerDraft.contactPhone),
      latestOpportunityCode: optionalText(customerDraft.latestOpportunityCode),
      lastInteractionSummary: optionalText(customerDraft.lastInteractionSummary),
      nextAction: customerDraft.nextAction.trim(),
    };

    pendingWorkflowRef.current = true;
    setPendingWorkflow('customer');
    const requestOwner = ++mutationOwner.current;
    const ownsCompletion = () => mounted.current && mutationOwner.current === requestOwner
      && currentUserId !== undefined && completionContext.current.currentUserId === currentUserId
      && completionContext.current.scope === completionScope
      && Boolean(completionContext.current.accessToken);
    setWorkflowError(null);
    setWorkflowNotice(null);
    try {
      const response = await fetch(mode === 'create' ? '/api/bms/customers' : `/api/bms/customers/${selected?.id}`, {
        method: mode === 'create' ? 'POST' : 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCustomer> | BackendErrorResponse | null;
      if (!ownsCompletion()) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      customerEditor.accept({ target: payload.data.id, fields: toCustomerDraft(payload.data) });
      if (mode === 'create') activityEditor.accept({ target: payload.data.id, fields: emptyActivityDraft(payload.data) });
      setWorkflowNotice(mode === 'create' ? '고객을 등록했습니다.' : '고객 정보를 저장했습니다.');
      await reloadCustomers.current();
      if (mode === 'create' && ownsCompletion()) {
        const current = completionContext.current;
        if (current.onCreated) current.onCreated(payload.data.id);
        else if (current.active) router.push(buildHref(query, { selected: payload.data.id, create: false, view: 'customer' }));
      }
    } catch (error) {
      if (!ownsCompletion()) return;
      setWorkflowError(error instanceof Error ? error.message : 'BMS 고객 저장에 실패했습니다.');
    } finally {
      if (mounted.current && mutationOwner.current === requestOwner) {
        pendingWorkflowRef.current = false;
        setPendingWorkflow(null);
      }
    }
  }, [accessToken, activityEditor, completionScope, currentUserId, customerAccess, customerDraft, customerEditor, draftTargetMismatch, globalAccess, query, router, selected, selectedAccessMatches]);

  const saveActivity = useCallback(async () => {
    if (pendingWorkflowRef.current || draftTargetMismatch) return;
    if (!draftAdmission.current.activity || draftAdmission.current.target !== (selected?.id ?? '')) return;
    if (!accessToken) {
      setWorkflowError('로그인 후 고객 활동을 등록할 수 있습니다.');
      return;
    }
    if (!selected) {
      setWorkflowError('활동을 등록할 고객을 선택하세요.');
      return;
    }
    if (!selectedAccessMatches || !customerAccess?.features.canCreateCustomerActivity) {
      setWorkflowError('BMS 고객 활동 등록 권한이 없습니다.');
      return;
    }

    if (!activityDraft.subject.trim() || !activityDraft.ownerName.trim() || !activityDraft.summary.trim()) {
      setWorkflowError('활동 제목, 담당자, 요약을 모두 입력해 주세요.');
      return;
    }

    const body: BmsCustomerActivityCreateRequest = {
      type: activityDraft.type,
      status: activityDraft.status,
      subject: activityDraft.subject.trim(),
      occurredAt: toDateTimeRequestValue(activityDraft.occurredAt),
      dueAt: toDateTimeRequestValue(activityDraft.dueAt),
      ownerName: activityDraft.ownerName.trim(),
      ownerUserId: optionalText(activityDraft.ownerUserId),
      summary: activityDraft.summary.trim(),
      nextAction: optionalText(activityDraft.nextAction),
    };

    pendingWorkflowRef.current = true;
    setPendingWorkflow('activity');
    const requestOwner = ++mutationOwner.current;
    const ownsCompletion = () => mounted.current && mutationOwner.current === requestOwner
      && currentUserId !== undefined && completionContext.current.currentUserId === currentUserId
      && completionContext.current.scope === completionScope
      && Boolean(completionContext.current.accessToken);
    setWorkflowError(null);
    setWorkflowNotice(null);
    try {
      const response = await fetch(`/api/bms/customers/${selected.id}/activities`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<BmsCustomerActivity> | BackendErrorResponse | null;
      if (!ownsCompletion()) return;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      await reloadCustomers.current();
      if (!ownsCompletion()) return;
      activityEditor.accept({ target: selected.id, fields: emptyActivityDraft(selected) });
      setWorkflowNotice('고객 활동을 등록했습니다.');
    } catch (error) {
      if (!ownsCompletion()) return;
      setWorkflowError(error instanceof Error ? error.message : 'BMS 고객 활동 등록에 실패했습니다.');
    } finally {
      if (mounted.current && mutationOwner.current === requestOwner) {
        pendingWorkflowRef.current = false;
        setPendingWorkflow(null);
      }
    }
  }, [accessToken, activityDraft, activityEditor, completionScope, currentUserId, customerAccess, draftTargetMismatch, selected, selectedAccessMatches]);

  const customerOwnerLookupHref = selected
    ? canEditCustomer ? `/api/bms/customers/${encodeURIComponent(selected.id)}/owners/lookup`
      : selectedAccessMatches && !isCustomerAccessPending && !accessError
        && selectedAccessFeatures?.canEditCustomer === false && canCreateCustomer
          ? '/api/bms/customers/owners/lookup' : null
    : canCreateCustomer ? '/api/bms/customers/owners/lookup' : null;
  const customerForm = <CustomerEditor
    selected={selected}
    draft={customerDraft}
    onDraftChange={setCustomerDraft}
    disabled={!accessToken || !inputContextReady}
    canCreate={canCreateCustomer}
    canUpdate={canEditCustomer}
    permissionDenied={customerGlobalAccessKnown && globalAccess?.features.canCreateCustomer === false
      && (!selected || customerObjectAccessKnown && selectedAccessFeatures?.canEditCustomer === false)}
    isAccessLoading={isCustomerGlobalAccessPending || isCustomerAccessPending}
    isAuthenticated={Boolean(accessToken)}
    ownerLookupHref={customerOwnerLookupHref}
    ownerScope={query.create ? 'create' : selected?.id ?? query.selected}
  />;
  const readStatus = loadError ? hasListSnapshot ? '이전 조회 결과 · 갱신 실패' : '조회 결과 미확인' : !hasListSnapshot ? '고객 조회 중' : null;
  const notices = <>
    {loadError ? <SsooErrorNotice error={loadError} actions={[{ label: '고객 목록 다시 조회', onClick: () => void loadCustomers() }]} /> : null}
    {globalAccessError ? <SsooErrorNotice error={globalAccessError} actions={[{ label: '고객 등록 권한 다시 조회', onClick: retryAccess }]} /> : null}
    {globalAccess && !globalAccessError && !isGlobalAccessLoading && !globalAccess.features.canCreateCustomer ? <SsooErrorNotice error={query.create ? '고객 등록 권한이 없습니다. 입력은 보존되어 있습니다.' : '새 고객 등록·복사 권한이 없습니다. 기존 고객의 수정·활동 권한은 별도로 적용됩니다.'} actions={[{ label: '고객 등록 권한 다시 조회', onClick: retryAccess }]} /> : null}
    {accessError ? <SsooErrorNotice error={accessError} actions={[{ label: '선택 고객 권한 다시 조회', onClick: retryAccess }]} /> : null}
    {selectedAccessMatches && !isAccessLoading && !accessError && (!selectedAccessFeatures?.canEditCustomer || !selectedAccessFeatures?.canCreateCustomerActivity) ? <Button type="button" variant="outline" onClick={retryAccess}>선택 고객 권한 다시 조회</Button> : null}
    {workflowError ? <SsooErrorNotice error={workflowError} /> : null}
    {workflowNotice ? <p role="status">{workflowNotice}</p> : null}
  </>;
  if (query.create) {
    return <SsooWorkspacePage compact title="새 고객 등록" headerSlot={notices} status={customerEditor.dirty ? '미저장 입력' : undefined}
      headerActions={{ viewerRightSlot: <>
        <Button type="button" size="pageAction" onClick={() => void saveCustomer('create')} disabled={!draftAdmission.current.create || pendingWorkflow !== null}>{pendingWorkflow === 'customer' ? '등록 중' : '고객 등록'}</Button>
        <Button type="button" size="pageAction" variant="outline" disabled={pendingWorkflow !== null} onClick={() => navigateCustomer(buildHref(query, { create: false }))}>고객·활동으로 돌아가기</Button>
      </> }}>
      <SsooWorkspaceSection layout="scroll" aria-label="새 고객 입력">
        {draftTargetMismatch ? (customerEditor.dirty || activityEditor.dirty
          ? <SsooErrorNotice error="다른 고객의 미저장 입력을 보존하고 있습니다." actions={[{ label: '편집 중인 고객으로 돌아가기', onClick: () => router.push(buildHref(query, { selected: preservedDraftTarget, create: !preservedDraftTarget, view: 'customer' })) }]} />
          : <p role="status">새 고객 입력을 준비하고 있습니다.</p>) : customerForm}
      </SsooWorkspaceSection>
      {exitConfirmation}
    </SsooWorkspacePage>;
  }

  const viewActions = view === 'list'
    ? <Button type="button" size="pageAction" onClick={() => navigateCustomer(buildHref(query, { create: true }))} disabled={!canCreateCustomer || isCustomerGlobalAccessPending || pendingWorkflow !== null}><Plus className="mr-2 h-4 w-4" />새 고객 등록</Button>
    : view === 'customer' ? <>
      <Button type="button" size="pageAction" onClick={() => void saveCustomer('update')} disabled={!draftAdmission.current.update || !selected || pendingWorkflow !== null}><Save className="mr-2 h-4 w-4" />{pendingWorkflow === 'customer' ? '저장 중' : '수정 저장'}</Button>
      <Button type="button" size="pageAction" variant="outline" onClick={() => void saveCustomer('create')} disabled={!draftAdmission.current.create || !selected || pendingWorkflow !== null}>새 고객으로 복사 저장</Button>
    </> : <Button type="button" size="pageAction" onClick={() => void saveActivity()} disabled={!draftAdmission.current.activity || !selected || pendingWorkflow !== null}><Plus className="mr-2 h-4 w-4" />{pendingWorkflow === 'activity' ? '등록 중' : '활동 등록'}</Button>;
  const viewStatus = <>
    {view !== 'list' && selected ? <span className="min-w-0 break-all">{selected.customerName} · {customerTypeLabels[selected.type]}</span> : null}
    {readStatus ? <span>{readStatus}</span> : null}
    {customerEditor.dirty ? <span>고객 정보 미저장</span> : null}
    {activityEditor.dirty ? <span>활동 미저장</span> : null}
  </>;
  const changeView = (next: string) => {
    if (pendingWorkflowRef.current || pendingWorkflow !== null || (next !== 'list' && next !== 'customer' && next !== 'activity')) return;
    const selectedId = query.selected || selected?.id || '';
    if (onViewChange) onViewChange(next, selectedId);
    else router.push(buildHref(query, { view: next, selected: selectedId }));
  };

  return <SsooWorkspacePage compact scrollBody={view === 'list'} title="고객·활동" headerSlot={notices}
    description="고객 정보와 활동을 각각 저장하고 후속 업무를 확인합니다."
    status={view !== 'list' || readStatus || customerEditor.dirty || activityEditor.dirty ? viewStatus : undefined}
    viewTabs={{ ariaLabel: '고객 업무 보기', activeItemId: view, onItemSelect: item => changeView(item.id), items: [
      { id: 'list', label: '목록', disabled: pendingWorkflow !== null },
      { id: 'customer', label: '고객 정보', meta: customerEditor.dirty ? '미저장' : undefined, disabled: pendingWorkflow !== null || !selected && !query.selected },
      { id: 'activity', label: '활동', meta: activityEditor.dirty ? '미저장' : undefined, disabled: pendingWorkflow !== null || !selected && !query.selected },
    ] }}
    headerActions={{ viewerRightSlot: <>{viewActions}<Button type="button" size="pageAction" variant="outline" onClick={() => { retryAccess(); void loadCustomers(); }} disabled={isReloading || pendingWorkflow !== null}><RefreshCw className="mr-2 h-4 w-4" />{isReloading ? '조회 중' : '새로고침'}</Button></> }}>
    {view === 'list' ? <>
      <SsooWorkspaceSection layout="workspace" aria-label="고객 목록">


        <SsooWorkspaceDisclosure open={!isMobileViewport} summary={'조회 조건 · ' + ([query.search || '전체 고객', query.type === 'current' ? '현재 고객' : query.type === 'all' ? '전체 유형' : customerTypeLabels[query.type], sortLabels[query.sort]].join(' · '))}>
          <form action="/customers" onSubmit={event => {
            event.preventDefault();
            if (filters.search === query.search && filters.type === query.type && filters.sort === query.sort) {
              if (pendingWorkflow !== null) void requestExit(() => undefined); else void loadCustomers();
              return;
            }
            navigateCustomer(buildHref(query, { ...filters, selected: '', view: 'list' }));
          }}><SsooWorkspaceFilters>
            <SsooWorkspaceFilterField label="검색" size="wide"><SsooSearchInput id="bms-customer-search-input" name="search" ariaLabel="고객과 활동 검색" intent="data-filter" value={filters.search} onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value }))} placeholder="고객명, 산업, 담당자, 활동 요약" /></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="유형"><NativeSelect name="type" value={filters.type} onChange={(event) => setFilters((current) => ({ ...current, type: event.target.value as CustomerWorkspaceQuery['type'] }))} >
                <option value="current">현재 고객 (비활성 제외)</option>
                <option value="all">전체 (비활성 포함)</option>
                {Object.entries(customerTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <SsooWorkspaceFilterField label="정렬"><NativeSelect name="sort" value={filters.sort} onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value as BmsCustomerSort }))} >
                {Object.entries(sortLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect></SsooWorkspaceFilterField>
            <Button type="submit">
              <Search className="mr-2 h-4 w-4" />
              조회
            </Button>
          </SsooWorkspaceFilters></form>
        </SsooWorkspaceDisclosure>


        {hasListSnapshot || !loadError ? <SsooWorkspaceResults>
            <CustomerTable items={currentData.items} query={query} selectedId={selected?.id ?? ''} isLoading={isReloading} onNavigate={navigateCustomer} />
        </SsooWorkspaceResults> : null}
      </SsooWorkspaceSection>
      {hasListSnapshot ? <SsooWorkspaceSummary label="업무 요약" items={[
        { id: 'metric-1', label: "전체 고객", value: `${currentData.summary.totalCount.toLocaleString('ko-KR')}건`, description: `조회 ${currentData.summary.filteredCount.toLocaleString('ko-KR')}건` },
        { id: 'metric-2', label: "거래중", value: `${currentData.summary.activeCount.toLocaleString('ko-KR')}건`, description: `잠재 ${currentData.summary.prospectCount.toLocaleString('ko-KR')}건` },
        { id: 'metric-3', label: "파트너", value: `${currentData.summary.partnerCount.toLocaleString('ko-KR')}건`, description: `비활성 ${currentData.summary.inactiveCount.toLocaleString('ko-KR')}건` },
        { id: 'metric-4', label: "영업기회 후속 활동", value: `${currentData.summary.activityBackfillCount.toLocaleString('ko-KR')}건`, description: "영업기회에서 연결된 활동" }
      ]} /> : null}
    </> : query.selected && !selected ? <SsooWorkspaceSection layout="scroll" title="선택한 고객">
      {requestedCustomerError ? <SsooErrorNotice error={requestedCustomerError} actions={[{ label: '고객 다시 조회', onClick: () => void loadCustomers() }]} /> : <p role="status">선택한 고객을 확인하고 있습니다.</p>}
      <Button type="button" variant="outline" onClick={() => router.push(buildHref(query, { selected: '', view: 'list' }))}>고객 목록으로 돌아가기</Button>
    </SsooWorkspaceSection> : draftTargetMismatch ? <SsooWorkspaceSection layout="scroll" title="편집 중인 고객 확인">
      <p role="status">이전 고객의 입력을 보존하고 있습니다. 해당 고객으로 돌아가 저장하거나 입력을 취소해 주세요.</p>
      <Button type="button" variant="outline" onClick={() => router.push(buildHref(query, { selected: preservedDraftTarget, create: !preservedDraftTarget, view: 'customer' }))}>편집 중인 고객으로 돌아가기</Button>
    </SsooWorkspaceSection> : selected ? <SsooWorkspaceSection layout="scroll" aria-label={view === 'customer' ? '고객 정보 입력' : '고객 활동 입력'}>
      <InfoList items={[
        ['최근 활동', [formatDateTime(selected.latestActivityAt), selected.lastInteractionSummary].filter(Boolean).join(' · ')],
        ['다음 조치', selected.nextAction || '-'],
      ]} />
      {(customerEditor.dirty || activityEditor.dirty) ? <Button type="button" variant="outline" disabled={pendingWorkflow !== null} onClick={() => void requestExit(() => { customerEditor.reset(); activityEditor.reset(); })}>고객·활동 입력 취소</Button> : null}
      {view === 'customer' ? customerForm : <ActivityPanel
        customer={selected} draft={activityDraft} onDraftChange={setActivityDraft}
        disabled={!accessToken || !inputContextReady || isCustomerAccessPending}
        canView={canViewCustomerActivity} canCreate={canCreateCustomerActivity} isAccessLoading={isCustomerAccessPending}
        createDenied={customerObjectAccessKnown && selectedAccessFeatures?.canCreateCustomerActivity === false}
        viewDenied={customerObjectAccessKnown && selectedAccessFeatures?.canViewCustomerActivity === false}
        ownerLookupHref={canCreateCustomerActivity ? `/api/bms/customers/${encodeURIComponent(selected.id)}/activities/owners/lookup` : null}
      />}
      <SsooWorkspaceDisclosure summary="저장된 고객 정보" open={false}><CustomerDetail customer={selected} /></SsooWorkspaceDisclosure>
    </SsooWorkspaceSection> : <SsooWorkspaceSection layout="scroll"><p>목록에서 고객을 선택해 주세요.</p><Button type="button" variant="outline" onClick={() => changeView('list')}>고객 목록 보기</Button></SsooWorkspaceSection>}
    {exitConfirmation}
  </SsooWorkspacePage>;
}

function CustomerTable({
  items,
  query,
  selectedId,
  isLoading,
  onNavigate,
}: {
  items: BmsCustomer[];
  query: CustomerWorkspaceQuery;
  selectedId: string;
  isLoading: boolean;
  onNavigate: (href: string) => void;
}) {
  const gridPreferenceScope = useAuthStore((state) => state.user?.userId);
  const followCustomer = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); onNavigate(event.currentTarget.getAttribute('href') ?? '/customers');
  };

  return (
    <SsooDataGrid<BmsCustomer, unknown> fitViewport heightMode="fill" density="compact" gridId="bms-customers" dataScopeLabel="조회 조건의 최대 50건" preferenceScope={gridPreferenceScope} getRowId={(item) => item.id} selectionScopeKey={JSON.stringify(query)} data={items} columns={[
        { id: 'code', dataType: 'text', header: "고객코드", size: 140, accessorFn: (item) => item.code, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id, view: 'customer' }); const linkClass = 'w-full'; return (<div className="font-medium text-foreground"><SsooGridLink asChild><Link onClick={followCustomer} className={linkClass} href={href}>{item.code}</Link></SsooGridLink></div>); } },
        { id: 'customerName', dataType: 'text', header: "고객명", size: 180, minSize: 180, flex: 1, accessorFn: (item) => item.customerName, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id, view: 'customer' }); const linkClass = 'w-full'; return (<div className="text-foreground"><SsooGridLink asChild><Link onClick={followCustomer} className={linkClass} href={href}>{item.customerName}</Link></SsooGridLink></div>); } },
        { id: 'type', dataType: 'text', header: "유형", size: 120, minSize: 110, accessorFn: (item) => customerTypeLabels[item.type], cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id, view: 'customer' }); const linkClass = 'w-full'; return (<div><SsooGridLink asChild><Link onClick={followCustomer} className={linkClass} href={href}><Badge variant={customerTypeBadgeVariant[item.type]}>{customerTypeLabels[item.type]}</Badge></Link></SsooGridLink></div>); } },
        { id: 'ownerName', dataType: 'text', header: "담당자", size: 150, accessorFn: (item) => item.ownerName, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id, view: 'customer' }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild><Link onClick={followCustomer} className={linkClass} href={href}>{item.ownerName}</Link></SsooGridLink></div>); } },
        { id: 'industryLine', dataType: 'text', header: "산업", size: 140, accessorFn: (item) => item.industryLine, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id, view: 'customer' }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild><Link onClick={followCustomer} className={linkClass} href={href}>{item.industryLine}</Link></SsooGridLink></div>); } },
        { id: 'latestActivityAt', dataType: 'dateString', header: "최근 활동", size: 140, accessorFn: (item) => item.latestActivityAt, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id, view: 'customer' }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild><Link onClick={followCustomer} className={linkClass} href={href}>{formatDate(item.latestActivityAt)}</Link></SsooGridLink></div>); } },
        { id: 'nextAction', dataType: 'text', header: "다음 액션", size: 220, minSize: 220, flex: 1, accessorFn: (item) => item.nextAction, cell: ({ row: { original: item } }) => { const href = buildHref(query, { selected: item.id, view: 'customer' }); const linkClass = 'w-full'; return (<div className="text-muted-foreground"><SsooGridLink asChild><Link onClick={followCustomer} className={linkClass} href={href}>{item.nextAction || '-'}</Link></SsooGridLink></div>); } },
        { id: 'actions', align: 'left', header: "작업", size: 120, enableSorting: false, enableHiding: false, cell: ({ row: { original: item } }) => {
                const href = buildHref(query, { selected: item.id, view: 'customer' });
                const linkClass = 'w-full';
                return (<SsooGridActions>
        <SsooGridLink asChild><Link onClick={followCustomer} className={`${linkClass} text-ssoo-info`} href={href}>
          상세 보기
        </Link></SsooGridLink>
      </SsooGridActions>);
            } }
    ]} loading={isLoading} enableColumnFilters={false} mobileSummaryColumns={["customerName", "type", "nextAction", "actions"]} selectedRowId={selectedId} emptyState="조회된 고객이 없습니다."/>
  );
}

function CustomerDetail({ customer }: { customer: BmsCustomer | null }) {
  if (!customer) {
    return <div className="min-w-0 rounded-md border bg-card p-6 text-sm text-muted-foreground">선택된 고객이 없습니다.</div>;
  }

  return (
    <div className="min-w-0 rounded-md border bg-card">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded px-2 py-1 text-xs font-medium ${customerTypeTone[customer.type]}`}>{customerTypeLabels[customer.type]}</span>
            <span className="rounded bg-muted px-2 py-1 text-xs font-medium text-muted-foreground">{regionLabels[customer.region]}</span>
            <span className="rounded bg-ssoo-content-bg px-2 py-1 text-xs font-medium text-muted-foreground">{customer.adminBoundary === 'shared-admin' ? '공용 Admin 경계' : customer.adminBoundary}</span>
          </div>
          <h2 className="mt-2 break-words text-lg font-semibold text-foreground">{customer.customerName}</h2>
          <p className="mt-1 text-sm text-muted-foreground">{customer.code} · {customer.ownerName} · {customer.industryLine}</p>
        </div>
        <div className="text-right text-sm">
          <div className="font-semibold text-foreground">{customer.activityCount.toLocaleString('ko-KR')}건</div>
          <div className="text-xs text-muted-foreground">활동 원장</div>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-4 p-4 xl:grid-cols-2">
        <InfoList
          items={[
            ['담당자', customer.ownerName],
            ['담당자 ID', customer.ownerUserId ?? '-'],
            ['연락처', customer.contactName ?? '-'],
            ['이메일', customer.contactEmail ?? '-'],
            ['전화', customer.contactPhone ?? '-'],
          ]}
        />
        <InfoList
          items={[
            ['원천 영업기회', customer.latestOpportunityCode ?? '-'],
            ['최근 활동', formatDateTime(customer.latestActivityAt)],
            ['최근 요약', customer.lastInteractionSummary ?? '-'],
            ['다음 액션', customer.nextAction || '-'],
            ['수정일', formatDateTime(customer.updatedAt)],
          ]}
        />
      </div>
    </div>
  );
}

function ActivityPanel({
  customer,
  draft,
  onDraftChange,
  disabled,
  canView,
  canCreate,
  createDenied,
  viewDenied,
  isAccessLoading,
  ownerLookupHref,
}: {
  customer: BmsCustomer | null;
  draft: ActivityDraft;
  onDraftChange: (draft: ActivityDraft) => void;
  disabled: boolean;
  canView: boolean;
  canCreate: boolean;
  createDenied: boolean;
  viewDenied: boolean;
  isAccessLoading: boolean;
  ownerLookupHref: string | null;
}) {
  const controlsDisabled = disabled || !canCreate || !customer;
  return (
    <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
        <div className="min-w-0 space-y-3">
          <div className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-2">
            <label className="min-w-0 text-xs font-medium text-muted-foreground">
              유형
              <NativeSelect
                value={draft.type}
                onChange={(event) => onDraftChange({ ...draft, type: event.target.value as BmsCustomerActivityType })}
                className="mt-1 min-w-0"
                disabled={controlsDisabled}
              >
                {Object.entries(activityTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </NativeSelect>
            </label>
            <label className="min-w-0 text-xs font-medium text-muted-foreground">
              상태
              <NativeSelect
                value={draft.status}
                onChange={(event) => onDraftChange({ ...draft, status: event.target.value as BmsCustomerActivityStatus })}
                className="mt-1 min-w-0"
                disabled={controlsDisabled}
              >
                {Object.entries(activityStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </NativeSelect>
            </label>
          </div>
          <label className="block min-w-0 text-xs font-medium text-muted-foreground">
            제목 <span aria-hidden="true">*</span>
            <Input required aria-required="true" maxLength={300} value={draft.subject} onChange={(event) => onDraftChange({ ...draft, subject: event.target.value })} className="mt-1 min-w-0" disabled={controlsDisabled} />
          </label>
          <div className="grid min-w-0 grid-cols-1 gap-2">
            <label className="min-w-0 text-xs font-medium text-muted-foreground">
              발생일시
              <Input type="datetime-local" value={draft.occurredAt} onChange={(event) => onDraftChange({ ...draft, occurredAt: event.target.value })} className="mt-1 min-w-0" disabled={controlsDisabled} />
            </label>
            <label className="min-w-0 text-xs font-medium text-muted-foreground">
              예정일시
              <Input type="datetime-local" value={draft.dueAt} onChange={(event) => onDraftChange({ ...draft, dueAt: event.target.value })} className="mt-1 min-w-0" disabled={controlsDisabled} />
            </label>
          </div>
          <CustomerOwnerField label="활동 담당자" scopeKey={`activity:${customer?.id ?? ''}`} lookupHref={ownerLookupHref}
            value={draft} disabled={controlsDisabled} onChange={owner => onDraftChange({ ...draft, ...owner })} />
          <label className="block min-w-0 text-xs font-medium text-muted-foreground">
            요약 <span aria-hidden="true">*</span>
            <Textarea required aria-required="true" maxLength={1000} value={draft.summary} onChange={(event) => onDraftChange({ ...draft, summary: event.target.value })} className="mt-1 min-h-[76px]" disabled={controlsDisabled} />
          </label>
          <label className="block min-w-0 text-xs font-medium text-muted-foreground">
            다음 액션
            <Textarea value={draft.nextAction} onChange={(event) => onDraftChange({ ...draft, nextAction: event.target.value })} className="mt-1 min-h-[64px]" disabled={controlsDisabled} />
          </label>
          {createDenied && customer ? (
            <SsooErrorNotice as="div" compact className="flex items-center gap-2 rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-xs text-ssoo-warning">
              <AlertCircle className="h-4 w-4" />
              고객 활동 등록 권한이 없습니다.
            </SsooErrorNotice>
          ) : null}
        </div>
        <div className="min-w-0 space-y-2">
          <h2 className="text-base font-semibold">최근 활동 {customer?.recentActivities.length ?? 0}건</h2>
          {isAccessLoading && customer ? (
            <div className="rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-4 text-center text-sm text-ssoo-info">활동 권한을 확인하는 중입니다.</div>
          ) : null}
          {viewDenied && customer ? (
            <SsooErrorNotice as="div" compact className="rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-4 text-center text-sm text-ssoo-warning">고객 활동 조회 권한이 없습니다.</SsooErrorNotice>
          ) : null}
          {!isAccessLoading && canView && customer?.recentActivities.map((activity) => (
            <ActivityItem key={activity.id} activity={activity} />
          ))}
          {!isAccessLoading && canView && customer && customer.recentActivities.length === 0 ? (
            <div className="rounded-md border px-3 py-4 text-center text-sm text-muted-foreground">활동 원장이 없습니다.</div>
          ) : null}
          {!customer ? (
            <div className="rounded-md border px-3 py-4 text-center text-sm text-muted-foreground">활동을 표시할 고객을 선택하세요.</div>
          ) : null}
        </div>
    </div>
  );
}

function ActivityItem({ activity }: { activity: BmsCustomerActivity }) {
  return (
    <div className="min-w-0 rounded-md border px-3 py-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={`rounded px-2 py-1 text-xs font-medium ${activityStatusTone[activity.status]}`}>{activityStatusLabels[activity.status]}</span>
          <span className="rounded bg-ssoo-content-bg px-2 py-1 text-xs font-medium text-muted-foreground">{activityTypeLabels[activity.type]}</span>
          <span className="break-words font-medium text-foreground">{activity.subject}</span>
        </div>
        <span className="text-xs text-muted-foreground">{formatDateTime(activity.occurredAt)}</span>
      </div>
      <p className="mt-2 break-words text-muted-foreground">{activity.summary}</p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs text-muted-foreground">
        <span>{activity.ownerName}</span>
        {activity.sourceOpportunityCode ? <span>원천 {activity.sourceOpportunityCode}</span> : null}
        {activity.nextAction ? <span>다음 {activity.nextAction}</span> : null}
      </div>
    </div>
  );
}

function CustomerEditor({
  selected,
  draft,
  onDraftChange,
  disabled,
  canCreate,
  canUpdate,
  permissionDenied,
  isAccessLoading,
  isAuthenticated,
  ownerLookupHref,
  ownerScope,
}: {
  selected: BmsCustomer | null;
  draft: CustomerDraft;
  onDraftChange: (draft: CustomerDraft) => void;
  disabled: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  permissionDenied: boolean;
  isAccessLoading: boolean;
  isAuthenticated: boolean;
  ownerLookupHref: string | null;
  ownerScope: string;
}) {
  const formDisabled = disabled || (!canCreate && !canUpdate);
  return (
    <div className="min-w-0 space-y-3">
        <BusinessOrganizationField value={draft.ownerOrganizationId} onChange={value => onDraftChange({ ...draft, ownerOrganizationId: value })} readOnly={formDisabled || !canCreate} autoSelect={!selected} />
        <label className="block min-w-0 text-xs font-medium text-muted-foreground">
          고객명 <span aria-hidden="true">*</span>
          <Input required aria-required="true" maxLength={200} value={draft.customerName} onChange={(event) => onDraftChange({ ...draft, customerName: event.target.value })} className="mt-1 min-w-0" disabled={formDisabled} />
        </label>
        <div className="grid min-w-0 grid-cols-1 gap-2 md:grid-cols-2">
          <label className="min-w-0 text-xs font-medium text-muted-foreground">
            유형
            <NativeSelect value={draft.type} onChange={(event) => onDraftChange({ ...draft, type: event.target.value as BmsCustomerType })} className="mt-1 min-w-0" disabled={formDisabled}>
              {Object.entries(customerTypeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </label>
          <label className="min-w-0 text-xs font-medium text-muted-foreground">
            지역
            <NativeSelect value={draft.region} onChange={(event) => onDraftChange({ ...draft, region: event.target.value as BmsCustomerRegion })} className="mt-1 min-w-0" disabled={formDisabled}>
              {Object.entries(regionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </NativeSelect>
          </label>
        </div>
        <label className="block min-w-0 text-xs font-medium text-muted-foreground">
          산업/계열 <span aria-hidden="true">*</span>
          <Input required aria-required="true" maxLength={120} value={draft.industryLine} onChange={(event) => onDraftChange({ ...draft, industryLine: event.target.value })} className="mt-1 min-w-0" disabled={formDisabled} />
        </label>
        <CustomerOwnerField label="고객 담당자" scopeKey={`customer:${ownerScope}`} lookupHref={ownerLookupHref}
          value={draft} disabled={formDisabled} onChange={owner => onDraftChange({ ...draft, ...owner })} />
        <div className="grid min-w-0 grid-cols-1 gap-2">
          <label className="min-w-0 text-xs font-medium text-muted-foreground">
            연락처
            <Input value={draft.contactName} onChange={(event) => onDraftChange({ ...draft, contactName: event.target.value })} className="mt-1 min-w-0" disabled={formDisabled} />
          </label>
          <label className="min-w-0 text-xs font-medium text-muted-foreground">
            이메일
            <Input value={draft.contactEmail} onChange={(event) => onDraftChange({ ...draft, contactEmail: event.target.value })} className="mt-1 min-w-0" disabled={formDisabled} />
          </label>
          <label className="min-w-0 text-xs font-medium text-muted-foreground">
            전화
            <Input value={draft.contactPhone} onChange={(event) => onDraftChange({ ...draft, contactPhone: event.target.value })} className="mt-1 min-w-0" disabled={formDisabled} />
          </label>
        </div>
        <label className="block min-w-0 text-xs font-medium text-muted-foreground">
          최근 영업기회 코드
          <Input value={draft.latestOpportunityCode} onChange={(event) => onDraftChange({ ...draft, latestOpportunityCode: event.target.value })} className="mt-1 min-w-0" disabled={formDisabled} />
        </label>
        <label className="block min-w-0 text-xs font-medium text-muted-foreground">
          최근 상호작용
          <Textarea value={draft.lastInteractionSummary} onChange={(event) => onDraftChange({ ...draft, lastInteractionSummary: event.target.value })} className="mt-1 min-h-[72px]" disabled={formDisabled} />
        </label>
        <label className="block min-w-0 text-xs font-medium text-muted-foreground">
          다음 액션 <span aria-hidden="true">*</span>
          <Textarea required aria-required="true" maxLength={1000} value={draft.nextAction} onChange={(event) => onDraftChange({ ...draft, nextAction: event.target.value })} className="mt-1 min-h-[72px]" disabled={formDisabled} />
        </label>
        {!isAuthenticated ? (
          <div className="flex items-center gap-2 rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-xs text-ssoo-warning">
            <AlertCircle className="h-4 w-4" />
            저장은 인증된 세션에서만 가능합니다.
          </div>
        ) : isAccessLoading ? (
          <div className="flex items-center gap-2 rounded-md border border-ssoo-info-border bg-ssoo-info-bg px-3 py-2 text-xs text-ssoo-info">
            <AlertCircle className="h-4 w-4" />
            고객 저장 권한을 확인하는 중입니다.
          </div>
        ) : permissionDenied ? (
          <SsooErrorNotice as="div" compact className="flex items-center gap-2 rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-xs text-ssoo-warning">
            <AlertCircle className="h-4 w-4" />
            고객 등록/수정 권한이 없습니다.
          </SsooErrorNotice>
        ) : canCreate || canUpdate ? (
          <div className="flex items-center gap-2 rounded-md border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-xs text-ssoo-success">
            <CheckCircle2 className="h-4 w-4" />
            고객 저장 권한이 확인됐습니다.
          </div>
        ) : null}
    </div>
  );
}

function InfoList({ items }: { items: Array<[string, string]> }) {
  return (
    <dl className="grid min-w-0 grid-cols-[112px_minmax(0,1fr)] gap-y-2 text-sm">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words font-medium text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
