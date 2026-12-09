'use client';

import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { FileUp, Plus } from 'lucide-react';
import { useAssistantContextStore, useTabStore } from '@/stores';
import type { TemplateItem } from '@/types/template';
import { useFileTreeQuery } from '@/hooks/queries/useFileTree';
import { useTemplateList } from '@/hooks/queries/useTemplates';
import { Dialog, DialogTrigger, DialogTitle, DialogDescription, Button, Input } from '@ssoo/web-ui';
import {
  AssistantReferenceDocSections,
  InlineTemplateSections,
} from './PickerSections';
import {
  collectOpenDocs,
  filterDocReferences,
  filterPersonalDocumentTemplates,
  flattenFileTreeDocs,
  type DocReferenceItem,
} from './pickerUtils';
import { createPendingSummaryFile, extractSummaryFile } from './summaryFileExtraction';
import { armProtectedAppLifecycleCheckSkip } from '@/lib/protectedAppLifecycleCheck';

import { SsooSearchInput, SsooField, SsooErrorNotice, SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter } from '@ssoo/web-shell';

export interface ExtractedImageItem {
  base64: string;
  mimeType: string;
  name: string;
  size: number;
}

export interface InlineSummaryFileItem {
  id: string;
  name: string;
  type?: string;
  size: number;
  textContent: string;
  images?: ExtractedImageItem[];
  warningReason?: string;
  unsupportedReason?: string;
  protectedMarkerDetected?: boolean;
  rawFile?: File;
  extractionState?: 'extracting' | 'ready' | 'failed';
}

export interface PickerSectionsConfig {
  documentSearch?: boolean;
  openDocuments?: boolean;
  fileUpload?: boolean;
  templateSelection?: boolean;
}

interface InlineContextProps {
  selectedTemplate: TemplateItem | null;
  summaryFiles: InlineSummaryFileItem[];
  onSelectTemplate: (template: TemplateItem) => void | Promise<void>;
  onUpsertSummaryFiles: (files: InlineSummaryFileItem[]) => void;
}

export function AssistantReferencePicker({
  disabled,
  mode = 'assistant',
  sections,
  inlineContext,
  overrideToggleReference,
  overrideAttachedPaths,
  selectedReferenceMetadata,
  onRemoveSelectedReference,
  onRestoreSelectedReference,
  onRemoveSelectedTemplate,
  onRestoreSelectedTemplate,
  selectedTemplateDeleted = false,
}: {
  disabled?: boolean;
  mode?: 'assistant' | 'inline';
  sections?: PickerSectionsConfig;
  inlineContext?: InlineContextProps;
  overrideToggleReference?: (ref: DocReferenceItem) => void;
  overrideAttachedPaths?: Set<string>;
  selectedReferenceMetadata?: Array<{path: string; title: string; isDeleted?: boolean}>;
  onRemoveSelectedReference?: (path: string) => void;
  onRestoreSelectedReference?: (path: string) => void;
  onRemoveSelectedTemplate?: () => void;
  onRestoreSelectedTemplate?: () => void;
  selectedTemplateDeleted?: boolean;
}) {
  const resolved: Required<PickerSectionsConfig> = sections
    ? {
        documentSearch: sections.documentSearch ?? false,
        openDocuments: sections.openDocuments ?? false,
        fileUpload: sections.fileUpload ?? false,
        templateSelection: sections.templateSelection ?? false,
      }
    : mode === 'inline'
      ? { documentSearch: false, openDocuments: false, fileUpload: true, templateSelection: true }
      : { documentSearch: true, openDocuments: true, fileUpload: false, templateSelection: false };

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const searchInputUid = useId().replace(/:/g, '');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeSummaryFileIdsRef = useRef<Set<string>>(new Set());
  const extractionControllersRef = useRef<Map<string, AbortController>>(new Map());

  const tabs = useTabStore((state) => state.tabs);
  const assistantReferences = useAssistantContextStore((state) => state.attachedReferences);
  const assistantToggleReference = useAssistantContextStore((state) => state.toggleReference);
  const assistantToggleTemplate = useAssistantContextStore((state) => state.toggleTemplate);
  const assistantSelectedTemplates = useAssistantContextStore((state) => state.selectedTemplates);

  const selectedTemplates = inlineContext
    ? (inlineContext.selectedTemplate ? [inlineContext.selectedTemplate] : [])
    : assistantSelectedTemplates;
  const selectedTemplateIds = new Set(selectedTemplates.map(template => template.id));

  const attachedPaths = useMemo(
    () => new Set(assistantReferences.map((reference) => reference.path)),
    [assistantReferences]
  );
  const effectiveAttachedPaths = overrideAttachedPaths ?? attachedPaths;
  const effectiveToggleReference = overrideToggleReference ?? assistantToggleReference;

  const openDocs = useMemo(() => collectOpenDocs(tabs), [tabs]);

  const fileTreeQuery = useFileTreeQuery({
    enabled: resolved.documentSearch && open,
  });
  const templateListQuery = useTemplateList({
    enabled: resolved.templateSelection && open,
  });

  const allDocs = useMemo(
    () => flattenFileTreeDocs(fileTreeQuery.data?.data ?? []),
    [fileTreeQuery.data?.data],
  );
  const templates = useMemo<TemplateItem[]>(
    () => [
      ...(templateListQuery.data?.data?.personal ?? []),
      ...(templateListQuery.data?.data?.global ?? []),
    ],
    [templateListQuery.data?.data?.global, templateListQuery.data?.data?.personal],
  );
  const selectedDocuments = Array.from(effectiveAttachedPaths, path => {
    const known = selectedReferenceMetadata?.find(item => item.path === path)
      ?? assistantReferences.find(item => item.path === path)
      ?? allDocs.find(item => item.path === path)
      ?? openDocs.find(item => item.path === path);
    return { path, title: known?.title ?? path.split('/').pop() ?? path, isDeleted: known && 'isDeleted' in known ? Boolean(known.isDeleted) : false };
  });
  const showSelectedDocuments = resolved.documentSearch || resolved.openDocuments;
  const visibleSelectedDocuments = showSelectedDocuments ? selectedDocuments : [];
  const visibleSelectedTemplates = resolved.templateSelection ? selectedTemplates : [];

  const isLoadingDocs = fileTreeQuery.isLoading || fileTreeQuery.isFetching;
  const isLoadingTemplates = templateListQuery.isLoading || templateListQuery.isFetching;

  const searchedAllDocs = useMemo(() => filterDocReferences(allDocs, query), [allDocs, query]);

  const personalDocumentTemplates = useMemo(
    () => templates.filter((item) => item.kind === 'document' && item.scope !== 'global'),
    [templates]
  );
  const globalDocumentTemplates = useMemo(
    () => templates.filter((item) => item.kind === 'document' && item.scope === 'global'),
    [templates]
  );
  const searchedTemplates = useMemo(
    () => filterPersonalDocumentTemplates(personalDocumentTemplates, query),
    [personalDocumentTemplates, query]
  );

  useEffect(() => {
    const activeIds = new Set(inlineContext?.summaryFiles.map((file) => file.id) ?? []);
    activeSummaryFileIdsRef.current = activeIds;
    for (const [id, controller] of extractionControllersRef.current.entries()) {
      if (!activeIds.has(id)) {
        controller.abort();
        extractionControllersRef.current.delete(id);
      }
    }
  }, [inlineContext?.summaryFiles]);

  useEffect(() => () => {
    for (const controller of extractionControllersRef.current.values()) {
      controller.abort();
    }
    extractionControllersRef.current.clear();
  }, []);

  const handleOpenSummaryFilePicker = () => {
    if (!resolved.fileUpload || !inlineContext) {
      return;
    }

    armProtectedAppLifecycleCheckSkip();
    fileInputRef.current?.click();
    setOpen(false);
  };

  const handlePickSummaryFiles = (event: ChangeEvent<HTMLInputElement>) => {
    if (!resolved.fileUpload) return;
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;
    if (!inlineContext) {
      event.target.value = '';
      return;
    }

    const pendingFiles = files.map(createPendingSummaryFile);
    const nextIds = new Set(activeSummaryFileIdsRef.current);
    for (const pendingFile of pendingFiles) {
      nextIds.add(pendingFile.id);
    }
    activeSummaryFileIdsRef.current = nextIds;
    inlineContext.onUpsertSummaryFiles(pendingFiles);
    event.target.value = '';
    setOpen(false);

    void Promise.all(pendingFiles.map(async (pendingFile) => {
      const rawFile = pendingFile.rawFile;
      if (!rawFile) return;

      const existingController = extractionControllersRef.current.get(pendingFile.id);
      existingController?.abort();

      const controller = new AbortController();
      extractionControllersRef.current.set(pendingFile.id, controller);

      try {
        const extracted = await extractSummaryFile(rawFile, { signal: controller.signal });
        if (!activeSummaryFileIdsRef.current.has(extracted.id)) {
          return;
        }
        inlineContext.onUpsertSummaryFiles([extracted]);
      } catch {
        if (!controller.signal.aborted) {
          inlineContext.onUpsertSummaryFiles([{
            ...pendingFile,
            unsupportedReason: 'extraction-error',
            extractionState: 'failed',
          }]);
        }
      } finally {
        if (extractionControllersRef.current.get(pendingFile.id) === controller) {
          extractionControllersRef.current.delete(pendingFile.id);
        }
      }
    }));
  };

  const handleTemplateSelect = (template: TemplateItem) => {
    if (inlineContext) {
      void inlineContext.onSelectTemplate(template);
      return;
    }
    assistantToggleTemplate(template);
    if (template.referenceDocuments?.length) {
      const store = useAssistantContextStore.getState();
      const currentPaths = new Set(store.attachedReferences.map((r) => r.path));
      for (const doc of template.referenceDocuments) {
        if (doc.path && !currentPaths.has(doc.path)) {
          store.toggleReference({
            path: doc.path,
            title: doc.title || doc.path.split('/').pop() || doc.path,
          });
        }
      }
    }
  };

  const searchLabel = resolved.templateSelection && !resolved.documentSearch
    ? '내 템플릿 검색'
    : resolved.documentSearch && resolved.templateSelection
      ? '문서 및 템플릿 검색'
      : '문서 검색';

  const searchDescription = resolved.templateSelection && !resolved.documentSearch
    ? '검색어를 입력하면 내 문서 템플릿에서 찾습니다.'
    : resolved.documentSearch && resolved.templateSelection
      ? '검색어를 입력하면 전체 문서와 템플릿에서 찾습니다.'
      : '검색어를 입력하면 전체 문서에서 찾습니다.';

  const searchPlaceholder = resolved.templateSelection && !resolved.documentSearch
    ? '문서 템플릿 검색...'
    : resolved.documentSearch && resolved.templateSelection
      ? '문서 또는 템플릿 검색...'
      : '전체 문서 검색...';

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="plain" size="plain"
          type="button"
          disabled={disabled}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ssoo-primary text-primary-foreground shadow-sm transition-colors hover:bg-ssoo-primary/90 focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-60 [&_svg]:h-4 [&_svg]:w-4"
          title="컨텍스트 첨부"
          aria-label="컨텍스트 첨부"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <SsooWorkspaceDialogContent size="workspace" data-assistant-dropdown="true">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>컨텍스트 첨부</DialogTitle>
          <DialogDescription>{searchDescription}</DialogDescription>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
        <div className="space-y-2">
          {resolved.fileUpload && (
            <div className="rounded-md border border-ssoo-primary/20 bg-ssoo-content-bg/40 px-2 py-2">
              <p className="mb-1 flex items-center gap-1 text-badge text-ssoo-primary/80">
                <FileUp className="h-3.5 w-3.5" /> 참조 파일 첨부
              </p>
              {mode === 'inline' ? (
                <Input
                  variant="filePicker"
                  type="file"
                  multiple
                  onClick={armProtectedAppLifecycleCheckSkip}
                  onChange={handlePickSummaryFiles}
                  accept=".md,.txt,.json,.csv,.pdf,.docx,.pptx,.xlsx"
                />
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={handleOpenSummaryFilePicker}
                  className="w-full gap-1.5 hover:border-ssoo-primary/40 hover:bg-ssoo-content-bg/40"
                >
                  <FileUp className="h-3.5 w-3.5" />
                  파일 선택
                </Button>
              )}
            </div>
          )}

          <SsooField label={searchLabel} htmlFor={`dms-assistant-reference-search-${searchInputUid}`} span="full">
            <SsooSearchInput
              id={`dms-assistant-reference-search-${searchInputUid}`}
              name={`dms-assistant-reference-query-${searchInputUid}`}
              ariaLabel={searchLabel}
              intent="entity-lookup"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={searchPlaceholder}

            />
          </SsooField>

          <section aria-label="현재 선택" className="space-y-2 rounded-md border border-ssoo-content-border p-3">
            <h3 className="text-label-sm">현재 선택 · {visibleSelectedDocuments.length + visibleSelectedTemplates.length}건</h3>
            {visibleSelectedDocuments.map(reference => (
              <div key={reference.path} className="flex min-w-0 items-start gap-2">
                <div className="min-w-0 flex-1 break-words text-caption"><p>{reference.title}</p><p className="text-ssoo-primary/70">문서 · {reference.path}{reference.isDeleted ? ' · 해제됨' : ''}</p></div>
                <Button type="button" variant="outline" size="sm" disabled={disabled || (reference.isDeleted && !onRestoreSelectedReference)} aria-label={`문서 ${reference.title} ${reference.isDeleted ? '선택 복구' : '선택 해제'}`} onClick={() => {
                  if (disabled) return;
                  if (reference.isDeleted) { onRestoreSelectedReference?.(reference.path); return; }
                  if (onRemoveSelectedReference) { onRemoveSelectedReference(reference.path); return; }
                  if (overrideToggleReference) { overrideToggleReference(reference); return; }
                  useAssistantContextStore.getState().removeReference(reference.path);
                }}>{reference.isDeleted ? '복구' : '해제'}</Button>
              </div>
            ))}
            {visibleSelectedTemplates.map(template => (
              <div key={template.id} className="flex min-w-0 items-start gap-2">
                <div className="min-w-0 flex-1 break-words text-caption"><p>{template.name}</p><p className="text-ssoo-primary/70">{template.scope === 'global' ? '공용' : '개인'} 템플릿{inlineContext && selectedTemplateDeleted ? ' · 해제됨' : ''}</p></div>
                <Button type="button" variant="outline" size="sm" disabled={disabled || Boolean(inlineContext && (selectedTemplateDeleted ? !onRestoreSelectedTemplate : !onRemoveSelectedTemplate))} aria-label={`템플릿 ${template.name} ${inlineContext && selectedTemplateDeleted ? '선택 복구' : '선택 해제'}`} onClick={() => {
                  if (disabled) return;
                  if (inlineContext) { if (selectedTemplateDeleted) onRestoreSelectedTemplate?.(); else onRemoveSelectedTemplate?.(); return; }
                  useAssistantContextStore.getState().removeTemplate(template.id);
                }}>{inlineContext && selectedTemplateDeleted ? '복구' : '해제'}</Button>
              </div>
            ))}
            {visibleSelectedDocuments.length === 0 && visibleSelectedTemplates.length === 0 && <p className="text-caption text-ssoo-primary/70">선택한 문서나 템플릿이 없습니다.</p>}
          </section>

          <div className="space-y-2">
            {resolved.documentSearch && (fileTreeQuery.isError || fileTreeQuery.data?.success === false) && <SsooErrorNotice error={fileTreeQuery.error ?? fileTreeQuery.data} message="문서 목록을 불러오지 못했습니다." actions={[{label: '문서 다시 조회', onClick: () => void fileTreeQuery.refetch()}]} />}
            {resolved.templateSelection && (templateListQuery.isError || templateListQuery.data?.success === false) && <SsooErrorNotice error={templateListQuery.error ?? templateListQuery.data} message="템플릿 목록을 불러오지 못했습니다." actions={[{label: '템플릿 다시 조회', onClick: () => void templateListQuery.refetch()}]} />}
            {(resolved.documentSearch || resolved.openDocuments) && (
              <AssistantReferenceDocSections
                query={query}
                isLoadingDocs={isLoadingDocs}
                hasError={fileTreeQuery.isError || fileTreeQuery.data?.success === false}
                searchedDocs={resolved.documentSearch && fileTreeQuery.data?.success ? searchedAllDocs : []}
                openDocs={resolved.openDocuments ? openDocs : []}
                attachedPaths={effectiveAttachedPaths}
                onToggleReference={effectiveToggleReference}
              />
            )}
            {resolved.templateSelection && (
              <InlineTemplateSections
                query={query}
                isLoadingTemplates={isLoadingTemplates}
                hasError={templateListQuery.isError || templateListQuery.data?.success === false}
                searchedTemplates={templateListQuery.data?.success ? searchedTemplates : []}
                globalDocumentTemplates={templateListQuery.data?.success ? globalDocumentTemplates : []}
                selectedTemplateIds={selectedTemplateIds}
                onSelectTemplate={handleTemplateSelect}
              />
            )}
          </div>
        </div>
        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter><Button type="button" variant="outline" onClick={() => setOpen(false)}>닫기</Button></SsooWorkspaceDialogFooter>
      </SsooWorkspaceDialogContent>
      {resolved.fileUpload && mode !== 'inline' ? (
        <Input
          ref={fileInputRef}
          type="file"
          multiple
          onClick={armProtectedAppLifecycleCheckSkip}
          onChange={handlePickSummaryFiles}
          className="hidden"
          accept=".md,.txt,.json,.csv,.pdf,.docx,.pptx,.xlsx"
          tabIndex={-1}
          aria-hidden="true"
        />
      ) : null}
    </Dialog>
  );
}
