'use client';
import { NativeSelect } from '@ssoo/web-ui';
import { useTabValue } from '@/hooks/useTabValue';
import { SsooDataGridPagination, SsooWorkspaceFilters, SsooWorkspaceFilterField } from '@ssoo/web-shell';
import { useEffect, useRef, type ReactNode } from 'react';
import { useCurrentTab } from '@/hooks/useCurrentTab';
import { useTabStore } from '@/stores';

export function useWorkRecordPage<T>(key: string, items: T[], pending: (item: T) => boolean, compare: (a: T, b: T) => number, itemKeys?: (item: T) => string[]) {
  const tab = useCurrentTab();
  const target = tab?.params?.targetItemCode;
  const appliedTarget = useRef<string | undefined>(undefined);
  const [scope, setScope] = useTabValue<'pending' | 'all'>(`${key}Scope`, 'pending');
  const [requestedPage, setPage] = useTabValue(`${key}Page`, 1);
  const filtered = items.filter(item => scope === 'all' || pending(item)).sort(compare);
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const page = Math.min(requestedPage, pages);
  useEffect(() => {
    if (!target) { appliedTarget.current = undefined; return; }
    if (!itemKeys || appliedTarget.current === target) return;
    const all = [...items].sort(compare);
    const index = all.findIndex(item => itemKeys(item).includes(target));
    if (index < 0) return;
    appliedTarget.current = target;
    const visible = scope === 'all' ? all : all.filter(pending);
    const visibleIndex = visible.findIndex(item => itemKeys(item).includes(target));
    if (visibleIndex < 0) setScope('all');
    setPage(Math.floor((visibleIndex < 0 ? index : visibleIndex) / 20) + 1);
  }, [target, items, itemKeys, compare, pending, scope, setScope, setPage]);
  const reveal = (itemId: string) => {
    if (!tab) return;
    appliedTarget.current = undefined;
    useTabStore.getState().updateTabParams(tab.id, { targetItemCode: itemId });
  };
  return { items: filtered.slice((page - 1) * 20, page * 20), scope, setScope, page, pages, setPage, reveal, total: filtered.length, allCount: items.length };
}

export function WorkRecordPages({ label, state, help }: { label: string; state: ReturnType<typeof useWorkRecordPage>; help?: ReactNode }) {
  return <SsooWorkspaceFilters label={`${label} 조회 조건`} actions={<SsooDataGridPagination page={state.page} pageSize={20} total={state.total} onPageChange={state.setPage} />}>
    <SsooWorkspaceFilterField label={`${label} 범위`}>
      <NativeSelect aria-label={`${label} 범위`} value={state.scope}
        onChange={event => { state.setScope(event.target.value as 'pending' | 'all'); state.setPage(1); }}>
        <option value="pending">미처리</option><option value="all">전체·완료 기록</option>
      </NativeSelect>
    </SsooWorkspaceFilterField>
    <span className="text-sm">전체 기록 {state.allCount}건</span>
    {help}
    {state.total === 0 && <span role="status">선택한 범위에 기록이 없습니다.</span>}
  </SsooWorkspaceFilters>;
}
