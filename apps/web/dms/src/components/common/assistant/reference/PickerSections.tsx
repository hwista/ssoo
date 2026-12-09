'use client';

import { useState } from 'react';
import type { TemplateItem } from '@/types/template';
import type { DocReferenceItem } from './pickerUtils';
import { Button } from '@ssoo/web-ui';
import { SsooDataGrid } from '@ssoo/web-shell';

function ReferenceGrid({ items, attachedPaths, onToggle }: {
  items: DocReferenceItem[];
  attachedPaths: Set<string>;
  onToggle: (item: DocReferenceItem) => void;
}) {
  return <SsooDataGrid<DocReferenceItem, unknown> data={items} getRowId={item => item.path}
    heightMode="content" density="compact" fitViewport enableSorting={false} enableColumnTools={false} mobileRowAction={false}
    mobileSummaryColumns={['title', 'path', 'actions']}
    columns={[
      { id: 'title', header: '문서', accessorFn: item => item.title, minSize: 160, flex: 1, wrapText: true },
      { id: 'path', header: '경로', accessorFn: item => item.path, minSize: 200, flex: 1, wrapText: true },
      { id: 'actions', header: '선택', actions: 'single', enableSorting: false, enableHiding: false,
        cell: ({ row }) => <Button type="button" size="gridAction" variant={attachedPaths.has(row.original.path) ? 'default' : 'outline'}
          aria-pressed={attachedPaths.has(row.original.path)} aria-label={`${row.original.title} ${attachedPaths.has(row.original.path) ? '선택 해제' : '선택'}`}
          onClick={() => onToggle(row.original)}>{attachedPaths.has(row.original.path) ? '선택 해제' : '선택'}</Button> },
    ]} />;
}

function TemplateGrid({ templates, selectedTemplateIds, onSelect }: {
  templates: TemplateItem[];
  selectedTemplateIds: ReadonlySet<string>;
  onSelect: (template: TemplateItem) => void | Promise<void>;
}) {
  return <SsooDataGrid<TemplateItem, unknown> data={templates} getRowId={template => `${template.scope}:${template.id}`}
    heightMode="content" density="compact" fitViewport enableSorting={false} enableColumnTools={false} mobileRowAction={false}
    mobileSummaryColumns={['name', 'scope', 'kind', 'actions']}
    columns={[
      { id: 'name', header: '템플릿', accessorFn: template => template.name, minSize: 180, flex: 1, wrapText: true },
      { id: 'scope', header: '범위', accessorFn: template => template.scope === 'global' ? '공용' : '개인', size: 100 },
      { id: 'kind', header: '종류', accessorFn: template => template.kind === 'document' ? '문서 템플릿' : '폴더 템플릿', minSize: 140 },
      { id: 'actions', header: '선택', actions: 'single', enableSorting: false, enableHiding: false,
        cell: ({ row }) => <Button type="button" size="gridAction" variant={selectedTemplateIds.has(row.original.id) ? 'default' : 'outline'}
          aria-pressed={selectedTemplateIds.has(row.original.id)} aria-label={`${row.original.name} 선택`}
          onClick={() => { void onSelect(row.original); }}>{selectedTemplateIds.has(row.original.id) ? '선택됨' : '선택'}</Button> },
    ]} />;
}

function DocumentSections({
  query,
  isLoadingDocs,
  hasError,
  searchedDocs,
  openDocs,
  attachedPaths,
  onToggleReference,
}: {
  query: string;
  isLoadingDocs: boolean;
  hasError?: boolean;
  searchedDocs: DocReferenceItem[];
  openDocs: DocReferenceItem[];
  attachedPaths: Set<string>;
  onToggleReference: (item: DocReferenceItem) => void;
}) {
  const [limit, setLimit] = useState(20);
  return (
    <>
      <div className="space-y-1">
        {query.trim().length === 0 || hasError ? null : isLoadingDocs ? (
          <p className="px-1 py-1 text-caption text-ssoo-primary/60">문서 목록 불러오는 중...</p>
        ) : searchedDocs.length === 0 ? (
          <p className="px-1 py-1 text-caption text-ssoo-primary/60">검색 결과가 없습니다.</p>
        ) : (
          <ReferenceGrid items={searchedDocs.slice(0, limit)} attachedPaths={attachedPaths} onToggle={onToggleReference} />
        )}
      </div>

      {query.trim() && !isLoadingDocs && searchedDocs.length > 0 && <div className="flex flex-wrap items-center gap-2"><p role="status">문서 {Math.min(limit, searchedDocs.length)} / {searchedDocs.length}건</p>{limit < searchedDocs.length && <Button type="button" variant="outline" onClick={() => setLimit(value => value + 20)}>문서 더 보기</Button>}</div>}
      <div className="border-t border-ssoo-primary/20 pt-2">
        <p className="px-1 pb-1 text-badge text-ssoo-primary/70">열린 문서</p>
        <div className="space-y-1">
          {openDocs.length === 0 ? (
            <p className="px-1 py-1 text-caption text-ssoo-primary/60">현재 열린 문서가 없습니다.</p>
          ) : (
            <ReferenceGrid items={openDocs} attachedPaths={attachedPaths} onToggle={onToggleReference} />
          )}
        </div>
      </div>
    </>
  );
}

function TemplateSections({
  query,
  isLoadingTemplates,
  hasError,
  searchedTemplates,
  globalDocumentTemplates,
  selectedTemplateIds,
  onSelectTemplate,
}: {
  query: string;
  isLoadingTemplates: boolean;
  hasError?: boolean;
  searchedTemplates: TemplateItem[];
  globalDocumentTemplates: TemplateItem[];
  selectedTemplateIds: ReadonlySet<string>;
  onSelectTemplate: (template: TemplateItem) => void | Promise<void>;
}) {
  const [limit, setLimit] = useState(20);
  return (
    <>
      <div>
        <div className="space-y-1">
          {query.trim().length === 0 || hasError ? null : isLoadingTemplates ? (
            <p className="px-1 py-1 text-caption text-ssoo-primary/60">템플릿 불러오는 중...</p>
          ) : searchedTemplates.length === 0 ? (
            <p className="px-1 py-1 text-caption text-ssoo-primary/60">검색 결과가 없습니다.</p>
          ) : (
            <TemplateGrid templates={searchedTemplates.slice(0, limit)} selectedTemplateIds={selectedTemplateIds} onSelect={onSelectTemplate} />
          )}
        </div>
      </div>

      {query.trim() && !isLoadingTemplates && searchedTemplates.length > 0 && <div className="flex flex-wrap items-center gap-2"><p role="status">템플릿 {Math.min(limit, searchedTemplates.length)} / {searchedTemplates.length}건</p>{limit < searchedTemplates.length && <Button type="button" variant="outline" onClick={() => setLimit(value => value + 20)}>템플릿 더 보기</Button>}</div>}
      <div className="border-t border-ssoo-primary/20 pt-2">
        <p className="px-1 pb-1 text-badge text-ssoo-primary/70">공통 템플릿</p>
        <div className="space-y-1">
          {hasError ? null : isLoadingTemplates ? (
            <p className="px-1 py-1 text-caption text-ssoo-primary/60">템플릿 불러오는 중...</p>
          ) : globalDocumentTemplates.length === 0 ? (
            <p className="px-1 py-1 text-caption text-ssoo-primary/60">선택 가능한 공통 템플릿이 없습니다.</p>
          ) : (
            <TemplateGrid templates={globalDocumentTemplates} selectedTemplateIds={selectedTemplateIds} onSelect={onSelectTemplate} />
          )}
        </div>
      </div>
    </>
  );
}

export function AssistantReferenceDocSections(props: Parameters<typeof DocumentSections>[0]) {
  return <DocumentSections key={props.query} {...props} />;
}
export function InlineTemplateSections(props: Parameters<typeof TemplateSections>[0]) {
  return <TemplateSections key={props.query} {...props} />;
}
