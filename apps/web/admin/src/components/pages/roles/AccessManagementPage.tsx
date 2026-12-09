'use client';
import { SsooFormGrid, SsooEntityPickerField } from '@ssoo/web-shell';
import { SsooContextHelp, SsooProgramLink, useSsooWorkspaceConfirm, useSsooUnsavedChanges, useSsooWorkspaceView } from '@ssoo/web-shell';
import { SharedApplicationAccess, SharedApplicationAccessDecisions } from '@ssoo/web-auth';
import { SsooField, SsooDataWorkspaceToolbar, SsooWorkspaceResults } from '@ssoo/web-shell';
import { SsooWorkspacePicker, SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { SsooWorkspaceDisclosure } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';
import { ProgramContext } from '../access/ProgramContext';
import { readProgramContext } from '../access/program-context';
import { getAdminBreadcrumb } from '@/components/layout/navigation';

import { SsooGridText, SsooDataGrid, type SsooDataGridColumnDef, SsooErrorNotice } from '@ssoo/web-shell';
import { getAdminTabOptions } from '@/components/layout/navigation';
import { useTabStore } from '@/stores/tab.store';
import { ApprovalAuthoritiesTab } from './ApprovalAuthoritiesTab';
import { CommonPermissionsPanel } from './CommonPermissionsPanel';
import { InspectTargetPicker } from './InspectTargetPicker';
import { PlatformAccessDiagnosisPanel } from './PlatformAccessDiagnosisPanel';
import { OperationHistoryButton } from '../access/OperationHistoryButton';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { RefreshCcw, Search, Shield, AlertTriangle, Users, Save, ScrollText } from 'lucide-react';
import { SsooSearchInput, SsooWorkspacePage, SsooWorkspaceSection, SsooWorkspaceSummary } from '@ssoo/web-shell';
import type {
  AccessInspectionResult,
  PermissionCatalogGroup,
  PermissionExceptionRecord,
  PermissionResolutionTrace,
} from '@ssoo/types/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  useAccessAudit,
  useInspectAccess,
  useListExceptions,
  usePermissionCatalog,
  useRolePermissions,
  useUpdateRolePermissions,
} from '@/hooks/queries/useAccessOps';
import { useUserList } from '@/hooks/queries/useUsers';
import type { InspectAccessParams, ListExceptionsParams } from '@/lib/api/endpoints/accessOps';
import { Badge, Checkbox, NativeSelect, Textarea } from '@ssoo/web-ui';

type TabId = 'application-access' | 'approval-authorities' | 'grants' | 'catalog' | 'inspect' | 'exceptions' | 'audit' | 'organization-permissions' | 'user-permissions';

interface InspectDraft {
  objectIdKind?: 'registry';
  targetObjectType: string;
  targetObjectId: string;
  domainPermissionCodes: string;
  includeInactive: boolean;
}

const INITIAL_DRAFT: InspectDraft = {
  targetObjectType: '',
  targetObjectId: '',
  domainPermissionCodes: '',
  includeInactive: false,
};

function formatDateTime(value?: string | null): string {
  if (!value) return '-';
  return new Date(value).toLocaleString('ko-KR', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const OWNER_LABELS: Record<PermissionCatalogGroup['owner'], { title: string; description: string }> = {
  'admin-platform': { title: '플랫폼 공통 관리', description: '사용자·조직·역할과 플랫폼 관리 기능' },
  dms: { title: 'DMS · 문서 관리', description: '문서 조회·작성·검색·공유와 문서 관리 기능' },
  bms: { title: 'BMS · 사업관리 시스템', description: '고객·영업 업무와 관리 기능' },
  pms: { title: 'PMS · 프로젝트 관리', description: '프로젝트 업무와 관리 기능' },
  sns: { title: 'SNS · 협업', description: '협업 업무와 관리 기능' },
  cms: { title: 'CMS · 콘텐츠 관리', description: '콘텐츠 업무와 관리 기능' },
  unknown: { title: '미분류 기능', description: '관리 책임 분류 확인이 필요한 기능' },
};
const CATALOG_STATUS_LABELS = { 'launch-active': '사용 중', foundation: '기반 기능', planned: '준비 중' };

function CodeList({
  title,
  codes,
  emptyText = '적용된 항목이 없습니다.',
}: {
  title: string;
  codes: string[];
  emptyText?: string;
}) {
  const catalog = usePermissionCatalog();
  const names = new Map(catalog.data?.groups.flatMap(group => group.items.map(item => [item.permissionCode, item.permissionCode === 'system.override' ? '플랫폼 전체 관리' : item.permissionName] as const)) ?? []);
  return (
    <SsooWorkspaceSection as="div" surface="panel">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-sm font-medium">{title}</h4>
        <span className="text-xs text-muted-foreground">{codes.length}개</span>
      </div>
      {codes.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {codes.map((code) => (
            <span
              key={code}
              className="rounded-full border bg-muted/50 px-2 py-0.5 text-caption-2xs font-medium"
            >
              {names.get(code) ?? code}
            </span>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      )}
      {codes.length ? <details className="text-xs text-muted-foreground"><summary className="cursor-pointer py-1">권한 코드 보기</summary><p className="mt-1 break-all">{codes.join(', ')}</p></details> : null}
    </SsooWorkspaceSection>
  );
}

function PolicyTraceSection({
  title,
  snapshot,
}: {
  title: string;
  snapshot: AccessInspectionResult['action'] | NonNullable<AccessInspectionResult['object']>;
}) {
  const policy = snapshot.policy as PermissionResolutionTrace;

  return (
    <SsooWorkspaceSection surface="panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold">{title}</h3>
          <p className="text-xs text-muted-foreground">
            허용 기능 {snapshot.grantedPermissionCodes.length}개 · 관리자 전체 권한{' '}
            {policy.hasSystemOverride ? '적용' : '미적용'}
          </p>
        </div>
        {'targetObjectType' in snapshot && snapshot.targetObjectType ? (
          <span className="rounded-full border px-2 py-1 text-xs text-muted-foreground">
            {snapshot.targetObjectType}:{snapshot.targetObjectId}
          </span>
        ) : null}
      </div>

      <CodeList title="최종 허용 기능" codes={snapshot.grantedPermissionCodes} />
      <SharedApplicationAccessDecisions decisions={policy.scopedDecisions} />

      {'targetObjectType' in snapshot ? (
        <CodeList
          title="입력한 업무 권한"
          codes={snapshot.domainPermissionCodes}
          emptyText="추가 업무 권한 입력이 없습니다."
        />
      ) : null}

      <SsooWorkspaceDisclosure summary="권한 출처별 상세">
      <div className="grid gap-3 lg:grid-cols-2">
        <CodeList title="기본 역할 권한" codes={policy.rolePermissionCodes} />
        <CodeList title="조직 기본 권한" codes={policy.organizationPermissionCodes} />
        <CodeList title="사용자 허용 예외" codes={policy.userGrantedPermissionCodes} />
        <CodeList title="사용자 차단 예외" codes={policy.userRevokedPermissionCodes} />
        <CodeList title="업무 허용 권한" codes={policy.domainGrantedPermissionCodes} />
        <CodeList title="자료 허용 권한" codes={policy.objectGrantedPermissionCodes} />
        <CodeList title="자료 차단 권한" codes={policy.objectRevokedPermissionCodes} />
      </div>
      </SsooWorkspaceDisclosure>
    </SsooWorkspaceSection>
  );
}

const exceptionColumns: SsooDataGridColumnDef<PermissionExceptionRecord>[] = [
  { id: 'permission', accessorFn: item => `${item.permissionName} ${item.permissionCode}`, dataType: 'text', header: '기능 권한', size: 220, minSize: 180, flex: 1, cell: ({ row: { original: item } }) => <SsooGridText primary={item.permissionCode === 'system.override' ? '플랫폼 전체 관리' : item.permissionName} secondary={item.permissionCode} /> },
  { id: 'user', accessorFn: item => `${item.userName} ${item.loginId}`, dataType: 'text', header: '사용자', size: 150, cell: ({ row: { original: item } }) => <SsooGridText primary={item.userName} secondary={item.loginId} /> },
  { id: 'effect', accessorFn: item => item.effectType === 'grant' ? '허용' : '차단', dataType: 'text', header: '효과', size: 100, cell: ({ row: { original: item } }) => <>
        <Badge variant={item.effectType === 'grant' ? 'success' : 'danger'}>
          {item.effectType === 'grant' ? '허용' : '차단'}
        </Badge>
      </> },
  { id: 'status', accessorFn: item => !item.isActive ? '회수됨' : item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now() ? '만료' : '미회수', dataType: 'text', header: '상태', size: 100, cell: ({ row: { original: item } }) => <>
        <Badge variant={!item.isActive || (item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now()) ? 'muted' : 'success'}>
          {!item.isActive ? '회수됨' : item.expiresAt && new Date(item.expiresAt).getTime() <= Date.now() ? '만료' : '미회수'}
        </Badge>
      </> },
  { id: 'scope', header: '적용 범위', size: 150, cell: ({ row: { original: item } }) => <>
        {item.exceptionAxis === 'action' ? '기능' : item.exceptionAxis === 'object' ? '자료' : item.exceptionAxis}
      </> },
  { id: 'target', header: '대상', size: 150, cell: ({ row: { original: item } }) => <>
        {item.targetObjectType && item.targetObjectId
          ? `${item.targetObjectType}:${item.targetObjectId}`
          : item.targetOrgName ?? '-'}
      </> },
  { id: 'reason', header: '사유', size: 220, cell: ({ row: { original: item } }) => <>
        {item.reason ?? item.memo ?? '-'}
      </> },
  { id: 'expiresAt', header: '만료', size: 150, cell: ({ row: { original: item } }) => <>
        {formatDateTime(item.expiresAt)}
      </> },

];

function ExceptionTable({
  title,
  kind,
  items,
}: {
  title: string;
  kind: 'action' | 'object';
  items: PermissionExceptionRecord[];
}) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  return (
    <SsooWorkspaceSection surface="panel">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <span className="text-xs text-muted-foreground">{items.length}건</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">기록이 없습니다.</p>
      ) : (
        <div className="overflow-x-auto">
          <SsooDataGrid fitViewport heightMode="bounded" density="comfortable" gridId={`admin.diagnosis.exceptions.${kind}`} preferenceScope={gridUserId} getRowId={(row) => row.id}
            data={items} columns={exceptionColumns
              .filter(column => column.id !== 'user' && column.id !== 'scope')
              .map(column => column.id === 'effect' ? { ...column, size: 80 } : column.id === 'status' ? { ...column, size: 100 } : column)}
            enableSorting={false} enableColumnFilters={false} enableColumnTools mobileSummaryColumns={['permission', 'effect', 'target', 'status']} />
        </div>
      )}
    </SsooWorkspaceSection>
  );
}



function CatalogGroupCard({ group }: { group: PermissionCatalogGroup }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  return (
    <SsooWorkspaceSection>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2"><h3 className="text-sm font-semibold">{OWNER_LABELS[group.owner].title}</h3><SsooContextHelp label={`${OWNER_LABELS[group.owner].title} 권한 안내`}><p>{OWNER_LABELS[group.owner].description}</p>{[...new Set(group.items.map(item => item.operationSurface))].map(description => <p key={description}>{description}</p>)}</SsooContextHelp></div>
        </div>
        <span
          className={
            group.launchFocus
              ? 'rounded-full border border-ssoo-success-border bg-ssoo-success-bg px-2 py-0.5 text-xs font-medium text-ssoo-success'
              : 'rounded-full border px-2 py-0.5 text-xs text-muted-foreground'
          }
        >
          {group.launchFocus ? '운영 검증 대상' : '준비 중인 기능 포함'}
        </span>
      </div>
      <SsooDataGrid fitViewport heightMode="content" density="comfortable" gridId={`admin.roles.catalog.${group.owner}`} preferenceScope={gridUserId} getRowId={(row) => row.permissionCode} enableColumnFilters enableSorting defaultColumnVisibility={{ capability: false }} mobileSummaryColumns={['permission', 'status']}
        data={group.items} columns={[
          { id: 'permission', accessorFn: item => `${item.permissionName} ${item.permissionCode}`, dataType: 'text', header: '기능 권한', size: 220, minSize: 180, flex: 1, cell: ({row:{original:item}}) => <SsooGridText primary={item.permissionCode === 'system.override' ? '플랫폼 전체 관리' : item.permissionName} secondary={item.permissionCode} /> },
          { accessorKey: 'capability', header: '기능 식별자', size: 220, minSize: 180, flex: 1, dataType: 'text' },
          { accessorKey: 'menuSurface', wrapText: true, header: '메뉴 위치', size: 220 },
          { id: 'status', accessorFn: item => CATALOG_STATUS_LABELS[item.status], dataType: 'text', filterValues: Object.values(CATALOG_STATUS_LABELS).map(label => ({ label, value: label })), header: '상태', size: 100, cell: ({row:{original:item}}) => CATALOG_STATUS_LABELS[item.status] },
        ]} />
    </SsooWorkspaceSection>
  );
}

function CatalogTab() {
  const catalogQuery = usePermissionCatalog();
  const catalog = catalogQuery.data;

  return (
    <div className="space-y-4">
      <SsooWorkspaceSection>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2"><h3 className="text-sm font-semibold">플랫폼·앱별 기능 권한</h3><SsooContextHelp label="기능 권한 명세 안내">플랫폼과 앱별 기능 권한의 운영 범위를 조회합니다. 허용 기능은 역할 편집에서 변경하며, 실제 접근은 앱 이용 자격과 자료별 권한을 함께 적용합니다.</SsooContextHelp></div>
          </div>
          <Button variant="outline" size="sm" onClick={() => catalogQuery.refetch()}>
            <RefreshCcw className="mr-1 h-3 w-3" />
            새로고침
          </Button>
        </div>
        {catalog ? (
          <SsooWorkspaceSummary compactOnMobile label="권한 기능 현황" items={[
            { id: 'total', label: '전체 권한', value: catalog.summary.total, icon: <Shield className="h-4 w-4" /> },
            { id: 'active', label: '사용 중인 기능', value: catalog.summary.launchActive, icon: <Shield className="h-4 w-4" /> },
            { id: 'foundation', label: '기반 기능', value: catalog.summary.foundation, icon: <Users className="h-4 w-4" /> },
            { id: 'planned', label: '준비 중', value: catalog.summary.planned, icon: <AlertTriangle className="h-4 w-4" /> },
          ]} />
        ) : null}
      </SsooWorkspaceSection>

      {catalogQuery.isLoading ? (
        <p className="text-sm text-muted-foreground">권한 명세를 불러오는 중...</p>
      ) : catalogQuery.isError ? (
        <SsooErrorNotice className="p-4">
          권한 명세를 불러오지 못했습니다.
        </SsooErrorNotice>
      ) : catalog ? (
        <div className="space-y-4">
          {catalog.groups.map((group) => (
            <CatalogGroupCard key={group.owner} group={group} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

/* ────────────── Inspect Tab ────────────── */
function InspectTab({ initialUserId = '' }: { initialUserId?: string }) {
  const fieldId = useId();
  const [selectedUserId, setSelectedUserId] = useState(initialUserId);
  const [selectingUser, setSelectingUser] = useState(!initialUserId);
  useEffect(() => { if (initialUserId) setSelectedUserId(initialUserId); }, [initialUserId]);
  const [userSearch, setUserSearch] = useState('');
  const [draft, setDraft] = useState<InspectDraft>(INITIAL_DRAFT);
  const [inspectParams, setInspectParams] = useState<InspectAccessParams | null>(null);

  const usersQuery = useUserList({ page: 1, limit: 100 }, true);
  const users = useMemo(() => usersQuery.data?.data ?? [], [usersQuery.data?.data]);

  const filteredUsers = useMemo(() => {
    if (!userSearch) return users;
    const q = userSearch.toLowerCase();
    return users.filter(
      (u) =>
        u.userName.toLowerCase().includes(q) ||
        u.loginId.toLowerCase().includes(q),
    );
  }, [users, userSearch]);

  const selectedUser = useMemo(
    () => users.find((u) => u.id === selectedUserId) ?? null,
    [users, selectedUserId],
  );

  useEffect(() => {
    if (selectedUserId) {
      setDraft(INITIAL_DRAFT);
      setInspectParams({ userId: selectedUserId });
    } else {
      setInspectParams(null);
    }
  }, [selectedUserId]);

  const inspectQuery = useInspectAccess(inspectParams, !!inspectParams);
  const result = inspectQuery.data;

  const applyInspect = () => {
    if (!selectedUserId) return;
    setInspectParams({
      userId: selectedUserId,
      ...(draft.objectIdKind ? { objectIdKind: draft.objectIdKind } : {}),
      ...(draft.targetObjectType ? { targetObjectType: draft.targetObjectType } : {}),
      ...(draft.targetObjectId ? { targetObjectId: draft.targetObjectId } : {}),
      ...(draft.domainPermissionCodes
        ? { domainPermissionCodes: draft.domainPermissionCodes }
        : {}),
      ...(draft.includeInactive ? { includeInactive: true } : {}),
    });
  };

  return (
    <SsooWorkspaceSection layout={selectedUser ? 'flow' : 'workspace'}>
      {/* User selector */}
      <SsooWorkspaceDisclosure layout={selectedUser ? 'flow' : 'workspace'} open={selectingUser} onToggle={event => setSelectingUser(event.currentTarget.open)} summary={<>{selectedUser ? `대상: ${selectedUser.userName} · ${selectedUser.loginId} — 사용자 변경` : '대상 사용자 선택'}</>}>


        <SsooWorkspacePicker columnLabels={{ title: '사용자', detail: '로그인 ID', status: '플랫폼 역할' }} viewport={selectedUser ? 'choices' : 'workspace'} label="권한 대상 사용자" items={filteredUsers} itemKey={user => user.id}
          selectedKey={selectedUserId} onSelect={user => { setSelectedUserId(user.id); setSelectingUser(false); }}
          describe={user => ({ title: user.userName, detail: user.loginId,
            status: ({ admin: '플랫폼 관리자', manager: '매니저', user: '사용자', viewer: '조회자' } as Record<string, string>)[user.roleCode] ?? user.roleCode,
            selectLabel: `${user.userName} 권한 진단 대상 선택` })}
          filters={<SsooWorkspaceFilters><SsooWorkspaceFilterField label="사용자 검색" size="wide">
            <SsooSearchInput id="admin-access-user-lookup-input" name="admin-access-user-lookup-query" ariaLabel="권한 대상 사용자 검색" intent="entity-lookup"
              placeholder="이름 또는 로그인 ID 검색..." value={userSearch} onChange={event => setUserSearch(event.target.value)} />
          </SsooWorkspaceFilterField></SsooWorkspaceFilters>}
          loading={usersQuery.isLoading} error={usersQuery.error} errorActions={[{ label: '다시 시도', onClick: () => usersQuery.refetch() }]}
          empty={{ message: '조건에 맞는 사용자가 없습니다.', actions: userSearch ? <Button variant="outline" onClick={() => setUserSearch('')}>사용자 검색 초기화</Button> : null }}
        />
      </SsooWorkspaceDisclosure>

      {/* Inspect parameters */}
      {selectedUser ? <PlatformAccessDiagnosisPanel user={selectedUser} /> : null}
      {selectedUser && (
        <SsooWorkspaceDisclosure summary={<>세부 자료 권한 조회 (선택)</>}><div className="pt-3">
          <div className="mb-3 flex items-center gap-2">
            <Shield className="h-4 w-4 text-muted-foreground" />
            <h3 className="text-sm font-semibold">
              {selectedUser.userName} ({selectedUser.loginId})
            </h3>
            <span className="rounded-full border px-2 py-0.5 text-caption-xs text-muted-foreground">
              {({ admin: '플랫폼 관리자', manager: '매니저', user: '사용자', viewer: '조회자' } as Record<string, string>)[selectedUser.roleCode] ?? selectedUser.roleCode}
            </span>
          </div>

          <InspectTargetPicker type={draft.targetObjectType} id={draft.targetObjectId} onChange={(targetObjectType, targetObjectId) => setDraft(previous => ({ ...previous, targetObjectType, targetObjectId, objectIdKind: targetObjectId ? 'registry' : undefined }))} />
          <SsooWorkspaceDisclosure summary="식별자 직접 입력·권한 가정 (고급)">
            <p className="text-xs text-muted-foreground">직접 입력은 권한 예외에 사용하는 식별자만 조회하며 자료 소유 조직은 자동으로 확인하지 않습니다. 추가 업무 권한은 실제 부여가 아닌 가정 입력입니다.</p>
            <SsooFormGrid columns={3}>
              <SsooField label="자료 유형" htmlFor={`${fieldId}-object-type`}>
                <Input
                  id={`${fieldId}-object-type`} value={draft.targetObjectType}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, objectIdKind: undefined, targetObjectType: e.target.value }))
                  }
                  placeholder="예: dms.document"
                />
              </SsooField>
              <SsooField label="자료 식별자" htmlFor={`${fieldId}-object-id`}>
                <Input
                  id={`${fieldId}-object-id`} value={draft.targetObjectId}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, objectIdKind: undefined, targetObjectId: e.target.value }))
                  }
                  placeholder="예: 123"
                />
              </SsooField>
              <SsooField label="가정할 업무 권한 코드" htmlFor={`${fieldId}-domain-codes`}>
                <Input
                  id={`${fieldId}-domain-codes`} value={draft.domainPermissionCodes}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, domainPermissionCodes: e.target.value }))
                  }
                  placeholder="여러 코드는 쉼표로 구분"
                />
              </SsooField>
            </SsooFormGrid>
          </SsooWorkspaceDisclosure>
            <div className="mt-3 flex items-end gap-2">
              <label className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm">
                <Input
                  type="checkbox"
                  checked={draft.includeInactive}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, includeInactive: e.target.checked }))
                  }
                  className="h-4 w-4 rounded border-muted-foreground"
                />
                비활성 포함
              </label>
              <Button onClick={applyInspect}>
                <Search className="mr-1 h-4 w-4" />
                조회
              </Button>
            </div>
        </div></SsooWorkspaceDisclosure>
      )}

      {/* Results */}
      {inspectQuery.isLoading && (
        <SsooWorkspaceSection as="div" surface="panel">
          권한 정보를 불러오는 중...
        </SsooWorkspaceSection>
      )}

      {inspectQuery.isError && (
        <SsooErrorNotice className="space-y-3 p-4">
          <p className="text-sm text-destructive">
            {inspectQuery.error instanceof Error
              ? inspectQuery.error.message
              : '권한 진단 조회에 실패했습니다.'}
          </p>
          <Button variant="outline" onClick={() => inspectQuery.refetch()}>
            <RefreshCcw className="mr-1 h-4 w-4" />
            다시 시도
          </Button>
        </SsooErrorNotice>
      )}

      {result && (
        <div className="space-y-4">
          <SsooWorkspaceSummary compactOnMobile label="권한 진단 대상과 기준" items={[
            { id: 'subject', label: '대상 사용자', value: result.subject.userName, description: result.subject.loginId },
            { id: 'organizations', label: '조직 수', value: `${result.organizationIds.length}개`, description: '현재 판정에 포함된 조직' },
            { id: 'role', label: '기본 역할 권한', value: ({ admin: '플랫폼 관리자', manager: '매니저', user: '사용자', viewer: '조회자' } as Record<string, string>)[result.subject.roleCode] ?? result.subject.roleCode },
            { id: 'override', label: '관리자 전체 권한', value: result.action.policy.hasSystemOverride ? '허용' : '미허용', description: `비활성 기록 ${result.input.includeInactive ? '포함' : '제외'}` },
          ]} />

          <PolicyTraceSection title="기능 권한 판정" snapshot={result.action} />
          {result.object ? (
            <PolicyTraceSection title={result.input.domainPermissionCodes.length ? "가정 입력을 포함한 자료 권한 판정" : inspectParams?.objectIdKind === "registry" ? "공통 자료 권한 판정" : "식별자 기준 권한 조회"} snapshot={result.object} />
          ) : null}

          <SsooWorkspaceDisclosure summary={`권한 예외 기록 · 기능 ${result.permissionExceptions.action.length}건 / 자료 ${result.permissionExceptions.object.length}건`}><div className="grid gap-4 xl:grid-cols-2">
            <ExceptionTable
              title="기능 권한 예외" kind="action"
              items={result.permissionExceptions.action}
            />
            <ExceptionTable
              title="자료 권한 예외" kind="object"
              items={result.permissionExceptions.object}
            />
          </div></SsooWorkspaceDisclosure>
        </div>
      )}
    </SsooWorkspaceSection>
  );
}

/* ────────────── Exceptions Tab ────────────── */
function ExceptionsTab({ userId }: { userId?: string }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const [filters, setFilters] = useState<ListExceptionsParams>({
    userId,
    includeInactive: false,
    limit: 100,
  });
  const [loginIdSearch, setLoginIdSearch] = useState('');

  const exceptionsQuery = useListExceptions(filters);
  const result = exceptionsQuery.data;

  const applySearch = () => {
    setFilters((prev) => ({
      ...prev,
      loginId: loginIdSearch || undefined,
    }));
  };

  return (
    <SsooWorkspaceSection layout="workspace">
      {userId && <ProgramContext context={{ userId }} basePath="/user-permissions?tab=exceptions" />}
      <SsooDataWorkspaceToolbar collapseOnMobile filterSummary={`${filters.loginId || '전체 사용자'} · ${filters.exceptionAxis === 'action' ? '기능 권한' : filters.exceptionAxis === 'object' ? '자료 권한' : '전체 적용 범위'} · ${filters.includeInactive ? '비활성 포함' : '활성 기록'} · 최대 ${filters.limit ?? 100}건`} filterSlot={<SsooWorkspaceFilters>
          <SsooWorkspaceFilterField label="로그인 ID" size="wide"><SsooSearchInput
            id="admin-access-login-id-filter-input"
            name="admin-access-login-id-filter-query"
            ariaLabel="권한 예외 로그인 ID 필터"
            disabled={Boolean(userId)}
            intent="data-filter"
            placeholder="로그인 ID 필터..."
            value={loginIdSearch}
            onChange={(e) => setLoginIdSearch(e.target.value)}
          /></SsooWorkspaceFilterField>
          <SsooWorkspaceFilterField label="적용 범위"><NativeSelect
            value={filters.exceptionAxis ?? ''}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                exceptionAxis: (e.target.value as 'action' | 'object') || undefined,
              }))
            }
          >
            <option value="">전체 적용 범위</option>
            <option value="action">기능 권한</option>
            <option value="object">자료 권한</option>
          </NativeSelect></SsooWorkspaceFilterField>
          <label className="flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm">
            <Input
              type="checkbox"
              checked={filters.includeInactive ?? false}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, includeInactive: e.target.checked }))
              }
              className="h-4 w-4 rounded border-muted-foreground"
            />
            비활성 포함
          </label>
          <Button onClick={applySearch}>
            <Search className="mr-1 h-4 w-4" />
            검색
          </Button>
        </SsooWorkspaceFilters>} />

      <SsooWorkspaceSection layout="workspace" aria-label="예외 내역">
        <SsooWorkspaceResults><SsooDataGrid heightMode="fill" density="comfortable" gridId="admin.exceptions" preferenceScope={gridUserId}
          selectionScopeKey={JSON.stringify(filters)} getRowId={row => row.id} enableSorting={false} enableColumnFilters={false}
          data={result?.items ?? []} columns={exceptionColumns} mobileSummaryColumns={['permission', 'user', 'effect', 'status']}
          loading={exceptionsQuery.isLoading} error={exceptionsQuery.error} onRetry={() => { void exceptionsQuery.refetch(); }} emptyState="예외 기록이 없습니다." /></SsooWorkspaceResults>
      </SsooWorkspaceSection>
    </SsooWorkspaceSection>
  );
}

/* ────────────── Role Grants Tab ────────────── */
function RoleGrantsTab({ initialRoleId, onInspect }: { initialRoleId?: string; onInspect: (userId: string) => void }) {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const openTab = useTabStore(state => state.openTab);
  const rolesQuery = useRolePermissions();
  const catalogQuery = usePermissionCatalog();
  const updateMutation = useUpdateRolePermissions();
  const [selectedRoleCode, setSelectedRoleCode] = useState('');
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [roleSearch, setRoleSearch] = useState('');
  const [roleQuery, setRoleQuery] = useState('');
  const mounted = useRef(false);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [draftCodes, setDraftCodes] = useState<string[]>([]);
  const [baseCodes, setBaseCodes] = useState<string[]>([]);
  const [draftRevision, setDraftRevision] = useState('');
  const edited = useRef(false);
  const loadedRole = useRef('');
  const [searchText, setSearchText] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [reason, setReason] = useState('');
  const [impactPage, setImpactPage] = useState(1);
  const { confirm, dialog } = useSsooWorkspaceConfirm();

  const roles = rolesQuery.data ?? [];
  const selectedRole = roles.find((role) => role.roleCode === selectedRoleCode && role.isActive)
    ?? (initialRoleId ? roles.find(role => role.roleId === initialRoleId && role.isActive)
      : roles.find(role => role.roleCode === 'user' && role.isActive) ?? roles.find(role => role.isActive));

  const impactUsers = useUserList({ roleCode: selectedRole?.roleCode, page: impactPage, limit: 20 });

  useEffect(() => {
    if (!selectedRole || (edited.current && loadedRole.current === selectedRole.roleCode)) return;
    loadedRole.current = selectedRole.roleCode;
    setBaseCodes(selectedRole.permissionCodes);
    setDraftRevision(selectedRole.revision);
    setSelectedRoleCode(selectedRole.roleCode);
    setDraftCodes(selectedRole.permissionCodes);
    setReason('');
    setImpactPage(1);
  }, [selectedRole]);

  const catalogGroups = useMemo(() => {
    const query = searchText.trim().toLowerCase();
    return (catalogQuery.data?.groups ?? [])
      .map((group) => ({
        ...group,
        items: group.items.filter((item) => (
          !query
          || item.permissionCode.toLowerCase().includes(query)
          || item.permissionName.toLowerCase().includes(query)
        )),
      }))
      .filter((group) => group.items.length > 0);
  }, [catalogQuery.data, searchText]);

  const isDirty = selectedRole
    ? [...draftCodes].sort().join('|') !== [...baseCodes].sort().join('|')
    : false;
  const hasDraft = isDirty || Boolean(reason.trim());
  useSsooUnsavedChanges(hasDraft, updateMutation.isPending);

  const roleChoiceOwner = useMemo(() => ({ gridUserId, initialRoleId, selectedRole, draftCodes, reason, roles: rolesQuery.data, fetching: rolesQuery.isFetching, saving: updateMutation.isPending, open: rolePickerOpen }), [gridUserId, initialRoleId, selectedRole, draftCodes, reason, rolesQuery.data, rolesQuery.isFetching, updateMutation.isPending, rolePickerOpen]);
  const latestRoleChoiceOwner = useRef(roleChoiceOwner);
  latestRoleChoiceOwner.current = roleChoiceOwner;

  const addedCodes = draftCodes.filter(code => !baseCodes.includes(code));
  const removedCodes = baseCodes.filter(code => !draftCodes.includes(code));
  const permissionName = (code: string) => catalogQuery.data?.groups.flatMap(group => group.items).find(item => item.permissionCode === code)?.permissionName ?? code;

  const togglePermission = (permissionCode: string, checked: boolean) => {
    edited.current = true;
    setDraftCodes((current) => (
      checked
        ? Array.from(new Set([...current, permissionCode]))
        : current.filter((code) => code !== permissionCode)
    ));
    setSuccessMessage('');
  };

  const save = async () => {
    if (!selectedRole || !isDirty || !reason.trim()) return;
    const confirmed = await confirm({ title: `${selectedRole.roleName} 역할 권한 저장`, description: `허용 기능을 ${draftCodes.length}개로 변경합니다. 이 역할을 가진 ${selectedRole.assignedUserCount}명(활성 ${selectedRole.activeUserCount}명)에 영향을 줍니다.`, confirmLabel: '역할 권한 저장' });
    if (!confirmed) return;
    try {
      const saved = await updateMutation.mutateAsync({
        roleCode: selectedRole.roleCode,
        permissionCodes: draftCodes,
        reason: reason.trim(),
        expectedRevision: draftRevision,
      });
      edited.current = false;
      setBaseCodes(saved.permissionCodes);
      setDraftCodes(saved.permissionCodes);
      setDraftRevision(saved.revision);
      setReason('');
      setSuccessMessage(`${selectedRole.roleName} 역할 권한을 저장했습니다.`);
    } catch {
      setSuccessMessage('');
    }
  };

  if (rolesQuery.isLoading || catalogQuery.isLoading) {
    return <SsooWorkspaceSection as="div" surface="panel">역할 권한을 불러오는 중...</SsooWorkspaceSection>;
  }

  if ((rolesQuery.isError && !rolesQuery.data) || (catalogQuery.isError && !catalogQuery.data)) {
    const error = rolesQuery.error ?? catalogQuery.error;
    return (
      <SsooErrorNotice className="space-y-3 p-4">
        <p className="text-sm text-destructive">
          {error instanceof Error ? error.message : '역할 권한을 불러오지 못했습니다.'}
        </p>
        <Button variant="outline" onClick={() => Promise.all([rolesQuery.refetch(), catalogQuery.refetch()])}>
          <RefreshCcw className="mr-1 h-4 w-4" /> 다시 시도
        </Button>
      </SsooErrorNotice>
    );
  }

  if (initialRoleId && !selectedRole) {
    const requested = roles.find(role => role.roleId === initialRoleId);
    return <SsooWorkspaceSection surface="panel" aria-label="요청한 역할 상태"><h2 className="font-semibold">{requested?.roleName ?? `역할 #${initialRoleId}`}</h2><p className="text-sm">{requested ? '비활성 역할입니다. 변경 이력은 확인할 수 있습니다.' : '요청한 역할을 찾을 수 없습니다.'}</p><div className="flex flex-wrap gap-2"><OperationHistoryButton filter={{ roleId: initialRoleId }} label="역할 변경 이력" /><SsooProgramLink href="/roles" onNavigate={() => openTab(getAdminTabOptions('/roles'))}>역할 대상 조건 해제</SsooProgramLink></div></SsooWorkspaceSection>;
  }

  return (
    <SsooWorkspaceSection layout="scroll" aria-label="역할 권한 편집" footer={<>
        {isDirty && <SsooWorkspaceDisclosure summary={<>저장 전 변경 확인 · 추가 {addedCodes.length}개 / 제거 {removedCodes.length}개</>}>{addedCodes.length > 0 && <p>추가: {addedCodes.map(permissionName).join(", ")}</p>}{removedCodes.length > 0 && <p>제거: {removedCodes.map(permissionName).join(", ")}</p>}</SsooWorkspaceDisclosure>}
        <SsooField label="역할 권한 변경 사유" required>
          <Textarea rows={1} value={reason} onChange={event => { edited.current = true; setReason(event.target.value); }} maxLength={1000} disabled={updateMutation.isPending || rolesQuery.isFetching} />
        </SsooField>
        {successMessage && <p className="mt-3 text-sm text-ssoo-success">{successMessage}</p>}
        {updateMutation.isError && (
          <SsooErrorNotice as="p" compact className="mt-3" error={updateMutation.error instanceof Error ? updateMutation.error.message : '역할 권한 저장에 실패했습니다.'} />
        )}
          <Button onClick={save} disabled={!isDirty || !reason.trim() || updateMutation.isPending || rolesQuery.isFetching}>
            <Save className="mr-1 h-4 w-4" />
            {updateMutation.isPending ? '저장 중...' : '변경 저장'}
          </Button>
      </>}>
      {rolesQuery.error || catalogQuery.error ? <SsooErrorNotice error={rolesQuery.error ?? catalogQuery.error} message="새로 조회하지 못했습니다. 현재 입력은 유지됩니다." /> : null}
      <SsooWorkspaceSection>
        <SsooWorkspaceFilters label="역할 선택과 기능 검색">
          <SsooEntityPickerField layout="filter" label="편집할 역할"
            scopeKey={`platform-role:${gridUserId ?? ''}:${initialRoleId ?? ''}`}
            open={rolePickerOpen} onOpenChange={value => { setRolePickerOpen(value); if (value) { setRoleSearch(''); setRoleQuery(''); } }}
            disabled={updateMutation.isPending || rolesQuery.isFetching}
            selection={selectedRole ? { key: selectedRole.roleCode, title: `${selectedRole.roleName} (${selectedRole.roleCode}) · ${selectedRole.permissionCodes.length}개` } : null}
            query={roleSearch} onQueryChange={setRoleSearch} onSearch={setRoleQuery} placeholder="역할 이름 또는 코드"
            onSelect={async role => {
              if (!role.isActive || updateMutation.isPending || rolesQuery.isFetching) return false;
              if (role.roleCode === selectedRole?.roleCode) return;
              if (hasDraft && !await confirm({ title: '편집할 역할 변경', description: '저장하지 않은 권한 선택과 변경 사유를 버립니다.', confirmLabel: '입력 버리고 역할 변경', cancelLabel: '계속 편집', destructive: true })) return false;
              if (!mounted.current || latestRoleChoiceOwner.current !== roleChoiceOwner || !rolesQuery.data?.some(item => item.roleCode === role.roleCode && item.isActive)) return false;
              edited.current = false; setSuccessMessage(''); updateMutation.reset(); setSelectedRoleCode(role.roleCode);
            }}
            picker={{
              items: roles.filter(role => `${role.roleName} ${role.roleCode}`.toLocaleLowerCase().includes(roleQuery.toLocaleLowerCase())),
              itemKey: role => role.roleCode, columnLabels: { title: '플랫폼 역할', detail: '코드·권한 수', status: '역할 상태' },
              describe: role => ({ title: role.roleName, detail: `${role.roleCode} · ${role.permissionCodes.length}개`, status: role.isActive ? '활성' : '중지', disabled: !role.isActive, selectLabel: `${role.roleName} 선택` }),
              loading: rolesQuery.isFetching, error: rolesQuery.error, errorActions: [{ label: '역할 다시 조회', onClick: () => rolesQuery.refetch() }],
              empty: { message: '검색 조건에 맞는 역할이 없습니다.' },
            }}
          />
          <SsooWorkspaceFilterField label="기능 권한 검색" size="wide">
            <SsooSearchInput
              id="admin-permission-catalog-filter-input"
              name="admin-permission-catalog-filter-query"
              ariaLabel="Permission 코드 또는 이름 검색"
              intent="data-filter"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder="기능 이름 또는 권한 코드"
            />
          </SsooWorkspaceFilterField>

        </SsooWorkspaceFilters>
        {selectedRole?.roleCode === 'admin' && (
          <p className="mt-3 rounded-md bg-ssoo-warning-bg px-3 py-2 text-xs text-ssoo-warning">
            관리자 계정의 전체 관리 권한은 운영 복구를 위해 해제할 수 없습니다.
          </p>
        )}
      </SsooWorkspaceSection>



      {catalogGroups.map((group) => (
        <SsooWorkspaceSection key={group.owner} surface="panel">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold">{OWNER_LABELS[group.owner].title}</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{OWNER_LABELS[group.owner].description}</p>
            </div>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={updateMutation.isPending || rolesQuery.isFetching}
                onClick={() => { edited.current = true; setDraftCodes((current) => Array.from(new Set([
                  ...current,
                  ...group.items.map((item) => item.permissionCode),
                ]))); }}
              >
                표시 항목 전체 선택
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={updateMutation.isPending || rolesQuery.isFetching}
                onClick={() => {
                  edited.current = true;
                  const removable = new Set(group.items
                    .map((item) => item.permissionCode)
                    .filter((code) => !(selectedRole?.roleCode === 'admin' && code === 'system.override')));
                  setDraftCodes((current) => current.filter((code) => !removable.has(code)));
                }}
              >
                표시 항목 해제
              </Button>
            </div>
          </div>
          <div className="grid gap-2 lg:grid-cols-2">
            {group.items.map((item) => {
              const locked = selectedRole?.roleCode === 'admin' && item.permissionCode === 'system.override';
              return (
                <label key={item.permissionCode} className="flex gap-3 rounded-md border p-3 text-sm">
                  <Checkbox
                    checked={draftCodes.includes(item.permissionCode)}
                    disabled={locked || updateMutation.isPending || rolesQuery.isFetching}
                    onCheckedChange={(checked) => togglePermission(item.permissionCode, checked === true)}
                    aria-label={`${item.permissionCode} 권한`}
                  />
                  <span className="min-w-0">
                    <span className="block font-medium">{item.permissionCode === 'system.override' ? '플랫폼 전체 관리' : item.permissionName}</span>
                    <span title={item.permissionCode} className="block text-xs text-muted-foreground">{CATALOG_STATUS_LABELS[item.status]}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </SsooWorkspaceSection>
      ))}
        <div className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
          <span>선택 {draftCodes.length}개</span>
          <span>범위 {selectedRole?.roleScopeCode === 'system' ? '플랫폼 공통' : selectedRole?.roleScopeCode ?? '-'}</span>
          <span>{selectedRole?.description ?? '설명 없음'}</span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button variant="outline" disabled={rolesQuery.isFetching || updateMutation.isPending} onClick={async () => { if (!hasDraft || await confirm({ title: '역할 권한 다시 조회', description: '저장하지 않은 권한 선택과 변경 사유를 버리고 최신 상태를 조회합니다.', confirmLabel: '입력 버리고 다시 조회', cancelLabel: '계속 편집', destructive: true })) { edited.current = false; updateMutation.reset(); void rolesQuery.refetch().then(result => { const current = result.data?.find(role => role.roleCode === selectedRole?.roleCode); if (current) { setDraftCodes(current.permissionCodes); setBaseCodes(current.permissionCodes); setDraftRevision(current.revision); setReason(''); } }); void impactUsers.refetch(); } }}>역할 권한 새로고침</Button>
          {selectedRole && <OperationHistoryButton label="역할 변경 이력" filter={{ roleId: selectedRole.roleId }} />}
        </div>
      {dialog}
      <SsooWorkspaceDisclosure summary={<>변경 영향: {selectedRole?.assignedUserCount ?? 0}명 · 사용자 확인</>} aria-label="역할 변경 영향 사용자">

        <p className="text-xs text-muted-foreground">플랫폼 기본 역할이 같은 사용자입니다. 실제 허용 권한은 조직 권한·개인 예외·서비스 이용 자격을 함께 조회해 확인하세요.</p>
        {impactUsers.isLoading ? <p>사용자를 불러오는 중...</p> : impactUsers.isError ? <SsooErrorNotice error={impactUsers.error} ><Button variant="outline" onClick={() => impactUsers.refetch()}>사용자 다시 조회</Button></SsooErrorNotice> : <>
          <div className="overflow-x-auto"><SsooDataGrid fitViewport heightMode="bounded" density="comfortable" gridId="admin.roles.impact" preferenceScope={gridUserId} selectionScopeKey={`${selectedRoleCode}:${impactPage}`} getRowId={(row) => row.id} enableSorting={false} enableColumnFilters={false}
            data={impactUsers.data?.data ?? []} mobileSummaryColumns={['user', 'state', 'actions']} columns={[
              { id: 'user', accessorFn: user => `${user.displayName || user.userName} ${user.loginId}`, dataType: 'text', header: '사용자', size: 240, minSize: 200, flex: 1, cell: ({row:{original:user}}) => <>{user.displayName || user.userName} ({user.loginId})</> },
              { id: 'state', accessorFn: user => user.isActive ? '활성' : '중지', dataType: 'text', header: '계정', size: 100, cell: ({row:{original:user}}) => user.isActive ? '활성' : '중지' },
              { id: 'actions', actions: 'single', header: '확인', enableHiding: false, cell: ({row:{original:user}}) => <Button variant="outline" size="gridAction" onClick={() => onInspect(user.id)}>권한·이용 자격 조회</Button> },
            ]} /></div>
          {!impactUsers.data?.data.length && <p className="text-sm text-muted-foreground">이 역할을 가진 사용자가 없습니다.</p>}
          <div className="flex items-center justify-end gap-2"><span className="text-xs">{impactPage}페이지 · 총 {impactUsers.data?.meta.total ?? 0}명</span><Button variant="outline" size="sm" disabled={impactPage === 1} onClick={() => setImpactPage(page => page - 1)}>영향 사용자 이전</Button><Button variant="outline" size="sm" disabled={impactPage * 20 >= (impactUsers.data?.meta.total ?? 0)} onClick={() => setImpactPage(page => page + 1)}>영향 사용자 다음</Button></div>
        </>}
      </SsooWorkspaceDisclosure>
    </SsooWorkspaceSection>
  );
}

/* ────────────── Audit Tab ────────────── */
export function AuditTab() {
  const gridUserId = useAuthStore((state) => state.user?.userId);
  const auditQuery = useAccessAudit(100);
  const [category, setCategory] = useState('');
  const categoryLabels: Record<string, string> = { user: '사용자', 'auth-account': '로그인 계정', session: '로그인 세션', organization: '조직', 'role-permission': '역할 기능 권한' };
  const eventLabels: Record<string, string> = { I: '등록', U: '변경', D: '삭제' };
  const events = (auditQuery.data ?? []).filter(event => !category || event.category === category);

  return (
    <SsooWorkspaceSection layout="workspace" as="div" surface="panel">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold">플랫폼 운영 감사 이벤트</h3>
          <p className="mt-0.5 text-xs text-muted-foreground">사용자·로그인·세션·조직·역할 권한 이력의 최신 100건</p>
          <div className="mt-2"><OperationHistoryButton label="기간·대상별 이력 조회" /></div>
        </div>
        <Button variant="outline" size="sm" onClick={() => auditQuery.refetch()} disabled={auditQuery.isFetching}>
          <RefreshCcw className={`mr-1 h-4 w-4 ${auditQuery.isFetching ? 'animate-spin' : ''}`} /> 새로고침
        </Button>
      </div>
      <SsooWorkspaceFilters><SsooWorkspaceFilterField label="감사 대상"><NativeSelect value={category} onChange={event => setCategory(event.target.value)}><option value="">전체 대상</option>{Object.entries(categoryLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</NativeSelect></SsooWorkspaceFilterField></SsooWorkspaceFilters>
          <SsooWorkspaceResults><SsooDataGrid loading={auditQuery.isLoading} error={auditQuery.error} onRetry={() => { void auditQuery.refetch(); }} emptyState="기록된 감사 이벤트가 없습니다." heightMode="fill" density="comfortable" gridId="admin.audit" preferenceScope={gridUserId} getRowId={(row) => row.id} enableSorting={false} enableColumnFilters={false} data={events} mobileSummaryColumns={['time', 'event', 'summary']} columns={[{ id: 'time', accessorFn: event => event.eventAt ?? null, dataType: 'dateString', header: '시각', size: 180, cell: ({ row: { original: event } }) => <>{formatDateTime(event.eventAt)}</> },{ id: 'event', header: '분류/이벤트', size: 180, cell: ({ row: { original: event } }) => <SsooGridText primary={categoryLabels[event.category] ?? event.category} secondary={eventLabels[event.eventType] ?? event.eventType} /> },{ id: 'subject', header: '대상', size: 180, cell: ({ row: { original: event } }) => <>{event.subjectId}</> },{ id: 'summary', accessorFn: event => event.summary, dataType: 'text', header: '요약', size: 280, minSize: 220, flex: 1, cell: ({ row: { original: event } }) => <>{event.summary}</> },{ id: 'operator', header: '운영자', size: 180, cell: ({ row: { original: event } }) => <>{event.operatorUserId ?? '-'}</> },{ id: 'source', header: '출처/활동', size: 180, cell: ({ row: { original: event } }) => <SsooWorkspaceDisclosure summary="기록 식별 정보"><p>출처: {event.source ?? '-'}</p><p>활동: {event.activity ?? '-'}</p><p>트랜잭션: {event.transactionId ?? '-'}</p></SsooWorkspaceDisclosure> }]} /></SsooWorkspaceResults>
    </SsooWorkspaceSection>
  );
}

/* ────────────── Main Page ────────────── */
export function AccessManagementPage({ path = '/roles', section = 'grants' }: { path?: string; section?: TabId }) {
  const openTab = useTabStore(state => state.openTab);
  const requestedTab = new URLSearchParams(path.split('?')[1] ?? '').get('tab');
  const context = readProgramContext(path);
  const inspectUserId = new URLSearchParams(path.split('?')[1] ?? '').get('userId') ?? '';
  const requestedSection = ['application-access', 'approval-authorities', 'grants', 'catalog', 'inspect', 'exceptions', 'audit', 'organization-permissions', 'user-permissions'].includes(requestedTab ?? '') ? requestedTab as TabId : null;

  const tabItems: Array<{ id: TabId; label: string; icon: typeof Shield }> = [
    { id: 'grants', label: '플랫폼 기준 역할', icon: Shield },
    { id: 'application-access', label: '앱 역할·범위', icon: Shield },
    { id: 'organization-permissions', label: '조직 공통 권한', icon: Users },
    { id: 'user-permissions', label: '사용자 공통 예외', icon: Users },
    { id: 'approval-authorities', label: '승인 권한 위임', icon: Users },
    { id: 'catalog', label: '권한 기능 명세', icon: Shield },
    { id: 'inspect', label: '권한 조회', icon: Search },
    { id: 'exceptions', label: '예외 내역', icon: Users },
    { id: 'audit', label: '감사 이벤트', icon: ScrollText },
  ];

  const visibleTabs = tabItems.filter(item => item.id === section
    || (section === 'grants' && (item.id === 'catalog' || item.id === 'application-access'))
    || (section === 'user-permissions' && item.id === 'exceptions')
    || item.id === requestedSection);
  const [activeTab, setActiveTab] = useSsooWorkspaceView<TabId>('view', requestedSection ?? section, visibleTabs.map(item => item.id));
  const titles: Record<TabId, string> = {
    'application-access': '앱 메뉴·역할 관리', grants: '역할·기능 권한', catalog: '권한 기능 명세',
    'organization-permissions': '조직 공통 권한', 'user-permissions': '사용자 권한 예외',
    'approval-authorities': '승인 담당자·위임', inspect: '유효 권한 진단',
    exceptions: '예외 내역', audit: '감사 이벤트',
  };
  if (activeTab === 'organization-permissions' || activeTab === 'user-permissions') {
    return <CommonPermissionsPanel key={`${activeTab}:${context.organizationId}:${context.userId}`} fixedTargetId={activeTab === 'organization-permissions' ? context.organizationId : context.userId} standalone kind={activeTab === 'organization-permissions' ? 'organization' : 'user'}
      viewTabs={visibleTabs.length > 1 ? { ariaLabel: '권한 보기', items: visibleTabs, activeItemId: activeTab, onItemSelect: item => setActiveTab(item.id as TabId) } : undefined} />;
  }
  return (
    <SsooWorkspacePage compact
      title={titles[section]}
      description={section === 'inspect' ? '사용자를 선택해 앱 이용 자격과 실제 권한의 판정 근거를 확인합니다.' : section === 'grants' ? '역할별 허용 기능을 편집하고 변경 영향과 이력을 확인합니다.' : section === 'approval-authorities' ? '승인 담당자의 조직·서비스 범위와 위임 기간을 관리합니다.' : '공통 권한의 적용 대상·효과·기간과 변경 이력을 관리합니다.'}
      breadcrumbItems={getAdminBreadcrumb(path)}
      scrollBody
      viewTabs={visibleTabs.length > 1 ? { ariaLabel: '권한 보기', items: visibleTabs, activeItemId: activeTab, onItemSelect: item => setActiveTab(item.id as TabId) } : undefined}
    >
      <SsooWorkspaceSection layout={activeTab === 'application-access' || activeTab === 'grants' || activeTab === 'inspect' || activeTab === 'exceptions' || activeTab === 'audit' || activeTab === 'approval-authorities' ? 'workspace' : 'flow'} id={`admin-roles-${activeTab}`}>
        {activeTab === 'application-access'
          ? <SharedApplicationAccess />
        : activeTab === 'grants'
          ? <RoleGrantsTab key={new URLSearchParams(path.split('?')[1]).get('roleId') ?? 'roles'} initialRoleId={new URLSearchParams(path.split('?')[1]).get('roleId') ?? undefined} onInspect={userId => { openTab(getAdminTabOptions(`/access-diagnosis?userId=${encodeURIComponent(userId)}`)); }} />
        : activeTab === 'approval-authorities'
          ? <ApprovalAuthoritiesTab key={path} organizationFilter={context.organizationId} />
        : activeTab === 'catalog'
          ? <CatalogTab />
        : activeTab === 'inspect'
          ? <InspectTab initialUserId={inspectUserId} />
        : activeTab === 'exceptions'
          ? <ExceptionsTab key={context.userId} userId={context.userId} />
          : <AuditTab />}
      </SsooWorkspaceSection>
    </SsooWorkspacePage>
  );
}
