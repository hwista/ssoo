'use client';

import { createSharedHttpError } from '@ssoo/web-auth';
import { SsooErrorNotice } from '@ssoo/web-shell';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { AlertCircle, Building2, FileText, RefreshCw, Save, Stamp, Upload } from 'lucide-react';
import type {
  CrmQuoteSellerCiStatus,
  CrmQuoteSellerProfile,
  CrmQuoteSellerProfileUpsertRequest,
} from '@ssoo/types/crm';
import { Button, Input, NativeSelect, Textarea } from '@ssoo/web-ui';
import { SSOO_CONTENT_PAGE_METRICS, SSOO_PAGE_CHROME_METRICS } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { useCrmDomainAccess } from '@/lib/useCrmDomainAccess';

interface BackendSuccessResponse<T> {
  success: true;
  data: T;
}

interface BackendErrorResponse {
  success: false;
  error?: {
    message?: string;
  };
}

interface ImageUploadResult {
  fileName: string;
  size: number;
  mimeType: string;
  storageRef: string;
  checksum: string;
  provider: string;
}

interface DraftProfile {
  companyName: string;
  ceoName: string;
  businessRegistrationNo: string;
  address: string;
  tel: string;
  fax: string;
  website: string;
  email: string;
  ciStatus: CrmQuoteSellerCiStatus;
  ciStorageRef: string;
  sealStorageRef: string;
  memo: string;
}

const ciStatusLabels: Record<CrmQuoteSellerCiStatus, string> = {
  'not-configured': '미설정',
  'dms-planned': 'DMS 연결 예정',
  configured: '설정됨',
};

type SellerImageKind = 'ci' | 'seal';

const sellerImageUploads: Record<SellerImageKind, { label: string }> = {
  ci: { label: 'CI 이미지' },
  seal: { label: '직인 이미지' },
};

const SELLER_IMAGE_ACCEPT = 'image/png,image/jpeg,image/gif,image/webp';

function getBackendErrorMessage(responseBody: BackendSuccessResponse<unknown> | BackendErrorResponse | null): string {
  if (responseBody?.success === false && responseBody.error?.message) {
    return responseBody.error.message;
  }
  return '요청 처리 중 오류가 발생했습니다.';
}

function valueOrEmpty(value: string | undefined): string {
  return value ?? '';
}

function toDraft(profile: CrmQuoteSellerProfile): DraftProfile {
  return {
    companyName: profile.id ? profile.companyName : '',
    ceoName: valueOrEmpty(profile.ceoName),
    businessRegistrationNo: valueOrEmpty(profile.businessRegistrationNo),
    address: valueOrEmpty(profile.address),
    tel: valueOrEmpty(profile.tel),
    fax: valueOrEmpty(profile.fax),
    website: valueOrEmpty(profile.website),
    email: valueOrEmpty(profile.email),
    ciStatus: profile.ciStatus,
    ciStorageRef: valueOrEmpty(profile.ciStorageRef),
    sealStorageRef: valueOrEmpty(profile.sealStorageRef),
    memo: valueOrEmpty(profile.memo),
  };
}

function toPayload(draft: DraftProfile): CrmQuoteSellerProfileUpsertRequest {
  return {
    companyName: draft.companyName.trim(),
    ceoName: draft.ceoName.trim() || undefined,
    businessRegistrationNo: draft.businessRegistrationNo.trim() || undefined,
    address: draft.address.trim() || undefined,
    tel: draft.tel.trim() || undefined,
    fax: draft.fax.trim() || undefined,
    website: draft.website.trim() || undefined,
    email: draft.email.trim() || undefined,
    ciStatus: draft.ciStatus,
    ciStorageRef: draft.ciStorageRef.trim() || undefined,
    sealStorageRef: draft.sealStorageRef.trim() || undefined,
    memo: draft.memo.trim() || undefined,
  };
}

function formatDateTime(value: string): string {
  if (value === '1970-01-01T00:00:00.000Z') {
    return '-';
  }
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

export function QuoteSellerProfileWorkspaceClient({ initialProfile }: { initialProfile: CrmQuoteSellerProfile }) {
  const searchParams = useSearchParams();
  const accessToken = useAuthStore((state) => state.accessToken);
  const { access: domainAccess, error: domainAccessError, retry: retryDomainAccess } = useCrmDomainAccess(accessToken);
  const canManage = domainAccess?.features.canManageQuoteSettings === true;
  const [profile, setProfile] = useState(initialProfile);
  const [draft, setDraft] = useState(() => toDraft(initialProfile));
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const loadController = useRef<AbortController | null>(null);
  const mutationPending = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<SellerImageKind | null>(null);
  const [selectedImageFileNames, setSelectedImageFileNames] = useState<Partial<Record<SellerImageKind, string>>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [noticeMessage, setNoticeMessage] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    if (!accessToken || mutationPending.current) return;
    loadController.current?.abort();
    const controller = new AbortController();
    loadController.current = controller;
    setHasLoaded(false);
    setLoadError(null);
    setIsLoading(true);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const response = await fetch('/api/crm/quote-seller-profile', {
        cache: 'no-store',
        signal: controller.signal,
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmQuoteSellerProfile> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      if (controller.signal.aborted) return;
      setProfile(payload.data);
      setDraft(toDraft(payload.data));
      setSelectedImageFileNames({});
      setHasLoaded(true);
    } catch (error) {
      if (controller.signal.aborted) return;
      setLoadError(error instanceof Error ? error.message : '견적 공급자 정보를 불러오지 못했습니다.');
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void loadProfile();
    return () => loadController.current?.abort();
  }, [loadProfile]);

  const isDirty = useMemo(() => {
    const source = toPayload(toDraft(profile));
    const current = toPayload(draft);
    return JSON.stringify(source) !== JSON.stringify(current);
  }, [draft, profile]);

  const busy = isLoading || isSaving || uploadingImage !== null;
  const canEdit = Boolean(canManage && accessToken && hasLoaded && !busy && !loadError);
  const canSave = Boolean(canEdit && draft.companyName.trim() && isDirty);

  const saveProfile = async () => {
    if (mutationPending.current || busy || !hasLoaded || loadError) return;
    if (!accessToken) {
      setErrorMessage('인증 세션을 확인할 수 없습니다.');
      return;
    }
    if (!canManage) {
      setErrorMessage('CRM 공급자 설정을 변경할 권한이 없습니다.');
      return;
    }
    if (!draft.companyName.trim()) {
      setErrorMessage('회사명은 필수입니다.');
      return;
    }

    mutationPending.current = true;
    setIsSaving(true);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const response = await fetch('/api/crm/quote-seller-profile', {
        method: 'PUT',
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(toPayload(draft)),
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<CrmQuoteSellerProfile> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) {
        throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      }
      setProfile(payload.data);
      setDraft(toDraft(payload.data));
      setNoticeMessage('견적서 공급자 정보가 저장되었습니다.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : '견적 공급자 정보 저장에 실패했습니다.');
    } finally {
      mutationPending.current = false;
      setIsSaving(false);
    }
  };

  const updateDraft = <K extends keyof DraftProfile>(field: K, value: DraftProfile[K]) => {
    setDraft((current) => ({ ...current, [field]: value }));
  };

  const uploadImage = async (kind: SellerImageKind, file: File | undefined) => {
    if (!file || mutationPending.current || busy || !hasLoaded || loadError) return;
    const { label } = sellerImageUploads[kind];
    if (!accessToken) {
      setErrorMessage('인증 세션을 확인할 수 없습니다.');
      return;
    }
    if (!canManage) {
      setErrorMessage(`CRM 공급자 ${label}을 변경할 권한이 없습니다.`);
      return;
    }

    mutationPending.current = true;
    setUploadingImage(kind);
    setErrorMessage(null);
    setNoticeMessage(null);
    try {
      const body = new FormData();
      body.set('file', file);
      const response = await fetch(`/api/crm/quote-seller-profile/${kind}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
        body,
      });
      const payload = await response.json().catch(() => null) as BackendSuccessResponse<ImageUploadResult> | BackendErrorResponse | null;
      if (!response.ok || payload?.success !== true) throw createSharedHttpError(response, payload, getBackendErrorMessage(payload));
      const { fileName, storageRef } = payload.data;
      setSelectedImageFileNames((current) => ({ ...current, [kind]: fileName }));
      setDraft((current) => (kind === 'ci'
        ? { ...current, ciStatus: 'configured', ciStorageRef: storageRef }
        : { ...current, sealStorageRef: storageRef }));
      setNoticeMessage(`${label} “${fileName}” 업로드를 확인했습니다. 저장을 눌러 회사 정보에 적용하세요.`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : `${label} 업로드에 실패했습니다.`);
    } finally {
      mutationPending.current = false;
      setUploadingImage(null);
    }
  };

  const recovery = <>
    {loadError ? <SsooErrorNotice error={loadError} actions={[{ label: '회사정보 다시 조회', onClick: () => void loadProfile(), disabled: busy }]} /> : null}
    {domainAccessError ? <SsooErrorNotice error={domainAccessError} actions={[{ label: '접근 권한 다시 확인', onClick: retryDomainAccess }]} /> : null}
    {!canManage && domainAccess ? <div className="rounded-md border border-ssoo-warning-border bg-ssoo-warning-bg px-3 py-2 text-sm text-ssoo-warning">공급자 설정 변경 권한이 없어 조회 전용으로 표시합니다.</div> : null}
  </>;

  if (searchParams.get('mode') === 'source-compatible') {
    return (
      <main className="min-h-full min-w-0 bg-ssoo-content-bg p-4" data-source-surface="company-profile">
        <div className="mx-auto w-full min-w-0" style={{ maxWidth: SSOO_CONTENT_PAGE_METRICS.mainContentWidthPx }}>
          <h1 className="text-xl font-semibold text-foreground">회사 정보</h1>
          <p className="mt-1 text-sm text-muted-foreground">견적서 등에 표시되는 회사 정보를 관리합니다.</p>
          <div className="mt-4 space-y-3">{recovery}</div>
          {errorMessage ? <SsooErrorNotice className="mt-4 gap-2 px-3 py-2"><AlertCircle className="h-4 w-4" />{errorMessage}</SsooErrorNotice> : null}
          {noticeMessage ? <div className="mt-4 rounded-md bg-ssoo-success-bg px-3 py-2 text-sm text-ssoo-success">{noticeMessage}</div> : null}
          <section className="mt-6 rounded-xl border bg-card p-6">
            <div className="grid min-w-0 grid-cols-1 gap-4 xl:grid-cols-2">
              <SourceCompanyField label="회사명 *"><Input required disabled={!canEdit} maxLength={200} value={draft.companyName} onChange={(event) => updateDraft('companyName', event.target.value)} /></SourceCompanyField>
              <SourceCompanyField label="대표이사"><Input disabled={!canEdit} maxLength={120} value={draft.ceoName} onChange={(event) => updateDraft('ceoName', event.target.value)} /></SourceCompanyField>
              <SourceCompanyField label="사업자번호"><Input disabled={!canEdit} maxLength={80} value={draft.businessRegistrationNo} onChange={(event) => updateDraft('businessRegistrationNo', event.target.value)} /></SourceCompanyField>
              <SourceCompanyField label="회사 주소"><Input disabled={!canEdit} maxLength={500} value={draft.address} onChange={(event) => updateDraft('address', event.target.value)} /></SourceCompanyField>
              <SourceCompanyField label="대표 전화"><Input disabled={!canEdit} maxLength={80} value={draft.tel} onChange={(event) => updateDraft('tel', event.target.value)} /></SourceCompanyField>
              <SourceCompanyField label="팩스"><Input disabled={!canEdit} maxLength={80} value={draft.fax} onChange={(event) => updateDraft('fax', event.target.value)} /></SourceCompanyField>
              <SourceCompanyField label="웹사이트"><Input disabled={!canEdit} maxLength={200} value={draft.website} onChange={(event) => updateDraft('website', event.target.value)} /></SourceCompanyField>
              <SourceCompanyField label="CI 이미지 경로"><Input disabled={!canEdit} maxLength={300} value={draft.ciStorageRef} onChange={(event) => { const ciStorageRef = event.target.value; setDraft((current) => ({ ...current, ciStorageRef, ciStatus: ciStorageRef.trim() ? 'configured' : 'not-configured' })); }} /></SourceCompanyField>
              <SourceCompanyField label="직인 이미지"><Input type="file" accept={SELLER_IMAGE_ACCEPT} disabled={!canEdit} onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void uploadImage('seal', file); }} data-testid="seller-seal-file-input" /><span className="text-xs text-muted-foreground">{uploadingImage === 'seal' ? '직인 업로드 중' : selectedImageFileNames.seal ?? (draft.sealStorageRef ? '직인 연결됨' : '등록된 직인 없음')}</span></SourceCompanyField>
            </div>
            <div className="mt-5 flex justify-end"><Button type="button" onClick={() => void saveProfile()} disabled={!canSave}>{isSaving ? '저장 중' : '저장'}</Button></div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-full min-w-0 bg-muted">
      <div className="mx-auto flex w-full min-w-0 flex-col gap-5 p-4" style={{ maxWidth: SSOO_CONTENT_PAGE_METRICS.mainContentWidthPx + SSOO_PAGE_CHROME_METRICS.stackPaddingPx * 2 }}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground">
              <Building2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-foreground">견적 설정</h1>
              <p className="mt-1 text-sm text-muted-foreground">견적서에 표시할 공급자 회사 정보</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" type="button" onClick={() => void loadProfile()} disabled={!accessToken || busy}>
              <RefreshCw className="h-4 w-4" /> 새로고침
            </Button>
            <Button size="sm" type="button" onClick={() => void saveProfile()} disabled={!canSave}>
              <Save className="h-4 w-4" /> {isSaving ? '저장 중' : '저장'}
            </Button>
          </div>
        </div>

        {errorMessage ? (
          <SsooErrorNotice className="gap-2 px-3 py-2">
            <AlertCircle className="h-4 w-4" />
            <span>{errorMessage}</span>
          </SsooErrorNotice>
        ) : null}
        {noticeMessage ? (
          <div className="rounded-md border border-ssoo-success-border bg-ssoo-success-bg px-3 py-2 text-sm text-ssoo-success">{noticeMessage}</div>
        ) : null}
        {recovery}

        <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
          <section className="rounded-md border border-border bg-card">
            <div className="border-b border-border px-5 py-4">
              <div className="text-sm font-semibold text-foreground">회사 정보</div>
            </div>
            <div className="grid min-w-0 grid-cols-1 gap-4 px-5 py-5 xl:grid-cols-2">
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                <span className="font-medium text-muted-foreground">회사명</span>
                <Input
                  required
                  disabled={!canEdit}
                  value={draft.companyName}
                  maxLength={200}
                  placeholder="회사명 입력"
                  onChange={(event) => updateDraft('companyName', event.target.value)}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                <span className="font-medium text-muted-foreground">대표이사</span>
                <Input
                  value={draft.ceoName}
                  disabled={!canEdit}
                  maxLength={120}
                  placeholder="대표이사명"
                  onChange={(event) => updateDraft('ceoName', event.target.value)}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                <span className="font-medium text-muted-foreground">사업자번호</span>
                <Input
                  value={draft.businessRegistrationNo}
                  disabled={!canEdit}
                  maxLength={80}
                  placeholder="000-00-00000"
                  onChange={(event) => updateDraft('businessRegistrationNo', event.target.value)}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                <span className="font-medium text-muted-foreground">대표 전화</span>
                <Input
                  value={draft.tel}
                  disabled={!canEdit}
                  maxLength={80}
                  placeholder="02-0000-0000"
                  onChange={(event) => updateDraft('tel', event.target.value)}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                <span className="font-medium text-muted-foreground">팩스</span>
                <Input
                  value={draft.fax}
                  disabled={!canEdit}
                  maxLength={80}
                  placeholder="02-0000-0000"
                  onChange={(event) => updateDraft('fax', event.target.value)}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                <span className="font-medium text-muted-foreground">대표 이메일</span>
                <Input
                  value={draft.email}
                  disabled={!canEdit}
                  maxLength={200}
                  placeholder="sales@example.com"
                  onChange={(event) => updateDraft('email', event.target.value)}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground xl:col-span-2">
                <span className="font-medium text-muted-foreground">회사 주소</span>
                <Input
                  value={draft.address}
                  disabled={!canEdit}
                  maxLength={500}
                  placeholder="회사 주소"
                  onChange={(event) => updateDraft('address', event.target.value)}
                />
              </label>
              <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground xl:col-span-2">
                <span className="font-medium text-muted-foreground">웹사이트</span>
                <Input
                  value={draft.website}
                  disabled={!canEdit}
                  maxLength={200}
                  placeholder="https://www.company.com"
                  onChange={(event) => updateDraft('website', event.target.value)}
                />
              </label>
            </div>
          </section>

          <aside className="min-w-0 space-y-5">
            <section className="rounded-md border border-border bg-card">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <FileText className="h-4 w-4 text-muted-foreground" />
                <div className="text-sm font-semibold text-foreground">CI 연결</div>
              </div>
              <div className="space-y-4 px-4 py-4">
                <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                  <span className="font-medium text-muted-foreground">CI 상태</span>
                  <NativeSelect
                    value={draft.ciStatus}
                    disabled={!canEdit}
                    onChange={(event) => updateDraft('ciStatus', event.target.value as CrmQuoteSellerCiStatus)}
                  >
                    {Object.entries(ciStatusLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </NativeSelect>
                </label>
                <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                  <span className="font-medium text-muted-foreground">CI 저장소 참조</span>
                  <Input
                    value={draft.ciStorageRef}
                    disabled={!canEdit}
                    maxLength={300}
                    placeholder="DMS 연결 예정"
                    onChange={(event) => updateDraft('ciStorageRef', event.target.value)}
                  />
                </label>
                <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                  <span className="font-medium text-muted-foreground">CI 이미지 선택·업로드</span>
                  <Input
                    type="file"
                    accept={SELLER_IMAGE_ACCEPT}
                    disabled={!canEdit}
                    onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void uploadImage('ci', file); }}
                    data-testid="seller-ci-file-input"
                  />
                </label>
                <Button type="button" variant="outline" size="sm" disabled className="w-full justify-start">
                  <Upload className="h-4 w-4" /> {uploadingImage === 'ci' ? 'CI 업로드 중' : selectedImageFileNames.ci ?? (draft.ciStorageRef ? '저장소 CI 연결됨' : '선택된 CI 없음')}
                </Button>
                <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                  현재 상태: {ciStatusLabels[draft.ciStatus]}
                </div>
              </div>
            </section>

            <section className="rounded-md border border-border bg-card">
              <div className="flex items-center gap-2 border-b border-border px-4 py-3">
                <Stamp className="h-4 w-4 text-muted-foreground" />
                <div className="text-sm font-semibold text-foreground">직인</div>
              </div>
              <div className="space-y-4 px-4 py-4">
                <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                  <span className="font-medium text-muted-foreground">직인 저장소 참조</span>
                  <Input
                    value={draft.sealStorageRef}
                    disabled={!canEdit}
                    maxLength={300}
                    placeholder="직인 이미지를 업로드하세요"
                    onChange={(event) => updateDraft('sealStorageRef', event.target.value)}
                  />
                </label>
                <label className="block min-w-0 space-y-1.5 text-sm text-muted-foreground">
                  <span className="font-medium text-muted-foreground">직인 이미지 선택·업로드</span>
                  <Input
                    type="file"
                    accept={SELLER_IMAGE_ACCEPT}
                    disabled={!canEdit}
                    onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; void uploadImage('seal', file); }}
                    data-testid="seller-seal-file-input"
                  />
                </label>
                <Button type="button" variant="outline" size="sm" disabled className="w-full justify-start">
                  <Upload className="h-4 w-4" /> {uploadingImage === 'seal' ? '직인 업로드 중' : selectedImageFileNames.seal ?? (draft.sealStorageRef ? '저장소 직인 연결됨' : '선택된 직인 없음')}
                </Button>
                <div className="rounded-md border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
                  견적서의 대표이사 이름 옆에 표시됩니다. 배경이 투명한 PNG를 권장합니다.
                </div>
              </div>
            </section>

            <section className="rounded-md border border-border bg-card">
              <div className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">상태</div>
              <div className="space-y-2 px-4 py-4 text-sm text-muted-foreground">
                <StatusRow label="프로필 코드" value={profile.profileCode} />
                <StatusRow label="마지막 저장" value={formatDateTime(profile.updatedAt)} />
                <StatusRow label="저장 상태" value={isDirty ? '변경 있음' : '저장됨'} />
              </div>
            </section>
          </aside>
        </div>

        <section className="rounded-md border border-border bg-card">
          <div className="border-b border-border px-5 py-4 text-sm font-semibold text-foreground">관리 메모</div>
          <div className="px-5 py-5">
            <Textarea
              value={draft.memo}
              disabled={!canEdit}
              rows={4}
              placeholder="견적서 표시 정보 관리 메모"
              onChange={(event) => updateDraft('memo', event.target.value)}
            />
          </div>
        </section>
      </div>
    </div>
  );
}

function SourceCompanyField({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block min-w-0 space-y-1.5 text-sm"><span className="font-medium text-muted-foreground">{label}</span>{children}</label>;
}

function StatusRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="min-w-0 break-words text-right font-medium text-foreground">{value}</span>
    </div>
  );
}
