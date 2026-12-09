'use client';

import { useState, useId } from 'react';
import { SsooSearchInput, SsooDataGrid } from '@ssoo/web-shell';
import { EditorDialog } from '@/components/common/editor-dialog';
import type { TemplateItem } from '@/types/template';
import { Button } from '@ssoo/web-ui';

interface TemplatePickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: TemplateItem[];
  title?: string;
  description?: string;
  confirmLabel?: string;
  actionLabel?: string;
  coveredByPreview?: boolean;
  onSelectTemplate: (item: TemplateItem) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function TemplatePickerDialog({
  open,
  onOpenChange,
  templates,
  title = '이 문서로 만들어진 템플릿',
  description = '기존 템플릿을 미리 보거나, 현재 문서를 기준으로 새 AI 템플릿을 생성할 수 있습니다.',
  confirmLabel = 'AI 템플릿 작성',
  actionLabel = '미리보기',
  coveredByPreview = false,
  onSelectTemplate,
  onConfirm,
  onCancel,
}: TemplatePickerDialogProps) {
  const [query, setQuery] = useState('');
  const searchId = useId();
  const visibleTemplates = templates.filter(item => `${item.name} ${item.ownerId ?? ''}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  return (
    <EditorDialog
      size="workspace"
      bodyLayout="picker"
      inactive={coveredByPreview}
      open={open}
      onOpenChange={(nextOpen) => {
        onOpenChange(nextOpen);
        if (!nextOpen) {
          setQuery('');
          onCancel();
        }
      }}
      title={title}
      description={description}
      confirmLabel={confirmLabel}
      cancelLabel="취소"
      onConfirm={() => { setQuery(''); onConfirm(); }}
      isValid
    >
      <SsooSearchInput id={searchId} name="template-picker-query" intent="entity-lookup" ariaLabel="연결된 템플릿 검색" onKeyDown={event => { if (event.key === 'Enter') event.preventDefault(); }} value={query} onChange={event => setQuery(event.target.value)} placeholder="템플릿 이름 또는 작성자 검색" />
      <p role="status">{visibleTemplates.length}건</p>
      <SsooDataGrid<TemplateItem, unknown>
        data={visibleTemplates} getRowId={template => `${template.scope}:${template.id}`}
        heightMode="bounded" density="compact" fitViewport enableSorting={false} enableColumnTools={false} mobileRowAction={false}
        mobileSummaryColumns={['name', 'owner', 'updatedAt', 'scope', 'actions']}
        columns={[
          { id: 'name', header: '템플릿', accessorFn: template => template.name, minSize: 180, flex: 1, wrapText: true },
          { id: 'owner', header: '작성자', accessorFn: template => template.ownerId || 'Unknown', minSize: 110, wrapText: true },
          { id: 'updatedAt', header: '수정일', accessorFn: template => template.updatedAt, minSize: 150, wrapText: true },
          { id: 'scope', header: '범위', accessorFn: template => template.scope === 'global' ? '공통' : '개인', size: 90 },
          { id: 'actions', header: '작업', actions: 'single', enableSorting: false, enableHiding: false,
            cell: ({ row }) => <Button type="button" variant="outline" size="gridAction" onClick={() => onSelectTemplate(row.original)} aria-label={`${row.original.name} ${actionLabel}`}>{actionLabel}</Button> },
        ]}
        emptyState={<span>{query.trim() ? '검색 결과가 없습니다.' : '연결된 템플릿이 없습니다.'}</span>}
      />
    </EditorDialog>
  );
}
