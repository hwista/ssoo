'use client';

import { useRef, useState } from 'react';
import { ORGANIZATION_TYPES } from '@ssoo/types';
import { Button } from '@ssoo/web-ui';
import { SsooFormRegion, SsooReadonlyField, SsooSearchInput, SsooWorkspaceDisclosure, SsooWorkspaceFilters, SsooWorkspaceFilterField, SsooWorkspacePicker } from '@ssoo/web-shell';
import { useParentOrganizationCandidates } from '@/hooks/queries/useOrganizations';
import type { ParentOrganizationOption } from '@/lib/api/endpoints/organizations';

export function ParentOrganizationPicker({ selected, parentId, scope, excludeId, disabled, onSelect }: {
  selected: ParentOrganizationOption | null;
  parentId: string | null;
  scope: 'internal' | 'external';
  excludeId?: string;
  disabled: boolean;
  onSelect: (parent: ParentOrganizationOption | null) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const [request, setRequest] = useState({ query: '', page: 1 });
  const opener = useRef<HTMLElement>(null);
  const candidates = useParentOrganizationCandidates(scope, request.query, request.page, excludeId, expanded);
  const choose = (item: ParentOrganizationOption | null) => {
    if (disabled || (item && item.scope !== scope)) return;
    onSelect(item);
    setExpanded(false);
    requestAnimationFrame(() => opener.current?.focus());
  };
  return <>
    <SsooReadonlyField label="상위 조직"
      value={selected ? `${selected.name} (${selected.code})` : parentId ? '이름 확인 필요' : null}
      hint={<><span className="sr-only" aria-live="polite">{selected ? `${selected.name} (${selected.code})` : parentId ? '이름 확인 필요' : '없음'}</span>{selected ? `${selected.path.join(' › ')} · ${selected.scope === 'external' ? '외부' : '내부'}` : null}</>}
      actions={parentId ? <Button type="button" variant="outline" disabled={disabled} onClick={() => choose(null)}>상위 조직 해제</Button> : undefined} />
    <SsooFormRegion>
    <SsooWorkspaceDisclosure layout="inline" summaryRef={opener} disabled={disabled} open={expanded}
      onToggle={event => setExpanded(event.currentTarget.open)} summary={expanded ? '조직 검색 닫기' : parentId ? '상위 조직 변경' : '상위 조직 찾기'}>
    {expanded ? <SsooWorkspacePicker
      viewport="choices"
      columnLabels={{ title: '조직명·코드', detail: '조직 경로', status: '유형·범위' }}
      label="상위 조직 검색 결과" items={candidates.isError ? undefined : candidates.data?.items}
      itemKey={item => item.id} selectedKey={selected?.id}
      onSelect={choose} disabled={disabled || candidates.isFetching || candidates.isError || search.trim() !== request.query}
      describe={item => ({ title: `${item.name} (${item.code})`, detail: item.path.join(' › '),
        status: `${ORGANIZATION_TYPES.find(type => type.value === item.type)?.label ?? item.type} · ${item.scope === 'external' ? '외부' : '내부'}`,
        disabled: item.scope !== scope,
        selectLabel: `${item.name} (${item.code}) 상위 조직 선택` })}
      filters={<SsooWorkspaceFilters label="상위 조직 검색" onSubmit={event => {
        event.preventDefault();
        if (disabled) return;
        const query = search.trim();
        setRequest({ query, page: 1 });
        if (query === request.query && request.page === 1) void candidates.refetch();
      }} actions={<Button type="submit" variant="outline" disabled={disabled}>조직 검색</Button>}>
        <SsooWorkspaceFilterField label="조직명·코드" size="wide"><SsooSearchInput
          id="admin-parent-org-search" name="admin-parent-org-query" ariaLabel="상위 조직 검색어" intent="entity-lookup"
          placeholder="조직명 또는 조직 코드" value={search} maxLength={200} disabled={disabled} onChange={event => setSearch(event.target.value)}
        /></SsooWorkspaceFilterField>
      </SsooWorkspaceFilters>}
      loading={candidates.isFetching} error={candidates.error}
      errorActions={[{ label: '상위 조직 다시 조회', onClick: () => candidates.refetch() }]}
      empty={{ message: `선택할 수 있는 ${scope === 'external' ? '외부' : '내부'} 조직이 없습니다.`, description: '다른 조직명이나 코드로 검색해 주세요.' }}
      pagination={{ page: request.page, pageSize: 20, total: candidates.data?.total ?? 0,
        disabled: disabled || candidates.isFetching || search.trim() !== request.query,
        onPageChange: page => setRequest(current => ({ ...current, page })) }}
    /> : null}
    </SsooWorkspaceDisclosure>
    </SsooFormRegion>
  </>;
}
