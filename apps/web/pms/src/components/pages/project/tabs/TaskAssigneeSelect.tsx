'use client';
import { PmsEntityPicker } from '@/components/common/PmsEntityPicker';

import { SsooErrorNotice } from '@ssoo/web-shell';
import { useTaskAssignees } from '@/hooks/queries/usePmsSettings';
import { Button, NativeSelect } from '@ssoo/web-ui';

export function TaskAssigneeSelect({ projectId, value, label, disabled, onChange, variant = 'default' }: {
  variant?: 'default' | 'gridCell' | 'picker'; projectId: string; value?: string | null; label?: string; disabled?: boolean; onChange: (value: string | null) => void;
}) {
  const query = useTaskAssignees(projectId);
  const candidates = query.data ?? [];
  if (variant === 'picker') return <PmsEntityPicker label="작업 담당자" scopeKey={`project:${projectId}:task-assignee`} value={value} selectedLabel={label || '기존 담당자'}
    options={candidates.map(item => ({ value: item.userId, label: item.label }))} disabled={disabled} loading={query.isFetching}
    error={query.isError ? query.error : undefined} onRetry={() => { void query.refetch(); }} onChange={next => onChange(next || null)} />;
  return (
    <div className="min-w-28">
      <NativeSelect variant={variant} aria-label="작업 담당자" value={value || ''} disabled={disabled || query.isPending || query.isError} onChange={(event) => onChange(event.target.value || null)}>
        <option value="">미지정</option>
        {value && !candidates.some((item) => item.userId === value) && <option value={value}>{label || '기존 담당자'}</option>}
        {candidates.map((item) => <option key={item.userId} value={item.userId}>{item.label}</option>)}
      </NativeSelect>
      {query.isError && <SsooErrorNotice >담당자를 불러오지 못했습니다. <Button size={variant === 'gridCell' ? 'gridAction' : 'sm'} variant="ghost" onClick={() => query.refetch()}>다시 시도</Button></SsooErrorNotice>}
    </div>
  );
}
