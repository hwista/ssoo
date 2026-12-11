'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { BmsOrganizationUnit } from '@ssoo/types/bms';
import { ORGANIZATION_TYPES } from '@ssoo/types/common';
import { Button, NativeSelect } from '@ssoo/web-ui';
import { SsooDataGrid, SsooErrorNotice, SsooGridActions, SsooWorkspaceSection } from '@ssoo/web-shell';
import { useAuthStore } from '@/stores/auth.store';

const NOT_USED = '';
const typeLabel = (type: string) => ORGANIZATION_TYPES.find(option => option.value === type)?.label ?? type;

async function call<T>(token: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`/api/bms/organization-units${path}`, {
    method: body === undefined ? 'GET' : 'PUT', cache: 'no-store',
    headers: { Authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success !== true) throw new Error(payload?.error?.message || payload?.message || 'BMS 조직 매핑을 처리하지 못했습니다.');
  return payload.data as T;
}

/**
 * BMS 조직 매핑 (2026-12-11): which internal organization uses BMS and which organization acts as its BMS division.
 * A division maps to itself; teams, centres or offices map to the division that owns their BMS data. Organizations without
 * a mapping own no BMS data; their leaders read the divisions below them. Each row is saved on its own.
 */
export function BmsOrganizationMapping({ canManage, gridPreferenceScope }: { canManage: boolean; gridPreferenceScope?: string }) {
  const token = useAuthStore(state => state.accessToken);
  const [rows, setRows] = useState<BmsOrganizationUnit[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<string, string>>({});
  const loadTicket = useRef(0);
  const load = useCallback(async () => {
    if (!token) return;
    const ticket = ++loadTicket.current;
    setError(null);
    try {
      const data = await call<BmsOrganizationUnit[]>(token, '');
      if (ticket === loadTicket.current) { setRows(data); setChoices({}); }
    } catch (cause) {
      if (ticket === loadTicket.current) setError(cause);
    }
  }, [token]);
  useEffect(() => { void load(); }, [load]);
  const divisions = useMemo(() => (rows ?? []).filter(row => row.isDivision), [rows]);
  const choiceOf = (row: BmsOrganizationUnit) => choices[row.orgId] ?? row.divisionOrgId ?? NOT_USED;
  const save = async (row: BmsOrganizationUnit) => {
    if (!token || !canManage) return;
    const divisionOrgId = choiceOf(row) || null;
    setBusyId(row.orgId); setError(null); setNotice('');
    try {
      const data = await call<BmsOrganizationUnit[]>(token, `/${encodeURIComponent(row.orgId)}`, { divisionOrgId });
      loadTicket.current += 1;
      setRows(data);
      setChoices(current => { const next = { ...current }; delete next[row.orgId]; return next; });
      setNotice(`${row.orgName}의 BMS 매핑을 저장했습니다.`);
    } catch (cause) {
      setError(cause);
    } finally { setBusyId(null); }
  };
  return <SsooWorkspaceSection surface="panel">
    <div className="border-b px-5 py-4">
      <h2 className="text-sm font-semibold text-foreground">BMS 조직 매핑</h2>
      <p className="mt-1 text-xs text-muted-foreground">조직마다 BMS 사업부를 정합니다. 사업부 역할 조직은 자기 자신을, 팀·센터·사무국은 자료를 소유할 사업부를 고릅니다. 매핑이 없는 조직은 BMS 자료를 소유하지 않으며, 그 조직장은 아래 사업부를 조회만 합니다.</p>
    </div>
    <div className="space-y-2 px-5 py-3">
      {error ? <SsooErrorNotice as="p" compact error={error} actions={[{ label: '매핑 다시 조회', onClick: () => void load() }]} /> : null}
      {notice ? <p role="status" className="text-sm text-ssoo-success">{notice}</p> : null}
      {!canManage ? <p className="text-sm text-muted-foreground">현재 계정은 매핑을 조회만 합니다. 변경은 BMS 관리자에게 요청하세요.</p> : null}
    </div>
    <div className="overflow-x-auto">
      <SsooDataGrid<BmsOrganizationUnit, unknown> fitViewport heightMode="content" density="compact" gridId="bms-organization-units" preferenceScope={gridPreferenceScope}
        dataScopeLabel={rows ? `사용 중인 내부 조직 ${rows.length}개` : undefined} getRowId={row => row.orgId} selectionScopeKey="bms-organization-units" data={rows ?? []}
        loading={!rows && !error} enableColumnFilters={false} mobileSummaryColumns={['orgName', 'division', 'actions']} emptyState="사용 중인 내부 조직이 없습니다."
        columns={[
          { id: 'orgName', dataType: 'text', header: '조직', size: 200, minSize: 160, flex: 1, accessorFn: row => row.orgName, cell: ({ row: { original } }) => <div className="break-words">{original.orgName}</div> },
          { id: 'orgType', dataType: 'text', header: '유형', size: 90, accessorFn: row => typeLabel(row.orgType), cell: ({ row: { original } }) => <div>{typeLabel(original.orgType)}</div> },
          { id: 'parent', dataType: 'text', header: '상위 조직', size: 160, accessorFn: row => rows?.find(item => item.orgId === row.parentOrgId)?.orgName ?? '', cell: ({ row: { original } }) => <div>{rows?.find(item => item.orgId === original.parentOrgId)?.orgName ?? '최상위'}</div> },
          { id: 'division', dataType: 'text', header: 'BMS 사업부', size: 240, minSize: 220, enableSorting: false, accessorFn: row => row.divisionName ?? '', cell: ({ row: { original } }) => {
            const choice = choiceOf(original);
            return <NativeSelect aria-label={`${original.orgName} BMS 사업부`} value={choice} disabled={!canManage || busyId !== null}
              onChange={event => setChoices(current => ({ ...current, [original.orgId]: event.target.value }))}>
              <option value={NOT_USED}>BMS 미사용</option>
              <option value={original.orgId}>사업부 (자기 자신)</option>
              {divisions.filter(division => division.orgId !== original.orgId).map(division => <option key={division.orgId} value={division.orgId}>{division.orgName}</option>)}
            </NativeSelect>;
          } },
          { id: 'members', dataType: 'number', align: 'right', header: '연결 조직', size: 90, accessorFn: row => row.memberCount, cell: ({ row: { original } }) => <div>{original.isDivision ? original.memberCount : '-'}</div> },
          { id: 'actions', align: 'left', header: '저장', size: 100, minSize: 100, enableSorting: false, enableHiding: false, cell: ({ row: { original } }) => <SsooGridActions>
            <Button variant="outline" size="gridAction" disabled={!canManage || busyId !== null || choiceOf(original) === (original.divisionOrgId ?? NOT_USED)} onClick={() => void save(original)}>{busyId === original.orgId ? '저장 중' : '저장'}</Button>
          </SsooGridActions> },
        ]} />
    </div>
  </SsooWorkspaceSection>;
}
