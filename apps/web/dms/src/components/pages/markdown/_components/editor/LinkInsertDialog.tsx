'use client';

import { SsooFormGrid, SsooField, SsooFormRegion } from '@ssoo/web-shell';

import * as React from 'react';
import { Link2 } from 'lucide-react';
import { EditorDialog } from '@/components/common/editor-dialog';
import { PickerTree } from '@/components/common/picker-tree';
import { useAuthStore, useFileStore } from '@/stores';
import { SsooSearchInput } from '@ssoo/web-shell';

export interface LinkInsertDialogProps {
  open: boolean;
  /** 현재 편집 중인 파일 경로 (상대 경로 계산용) */
  currentFilePath?: string | null;
  onConfirm: (url: string) => void;
  onCancel: () => void;
}

export function LinkInsertDialog({ open, currentFilePath, onConfirm, onCancel }: LinkInsertDialogProps) {
  const [inputValue, setInputValue] = React.useState('');
  const [selectedFilePath, setSelectedFilePath] = React.useState('');
  const currentUserId = useAuthStore((state) => state.user?.userId ?? null);
  const { files, filesOwnerUserId, isLoading, error, refreshFileTree } = useFileStore();
  const scopedFiles = currentUserId && filesOwnerUserId === currentUserId ? files : [];

  React.useEffect(() => {
    if (open) {
      setInputValue('');
      setSelectedFilePath('');
    }
  }, [open]);

  const handleFileSelect = (path: string) => {
    setSelectedFilePath(path);
    setInputValue(path);
  };

  const handleConfirm = () => {
    const trimmed = inputValue.trim();
    if (!trimmed) return;

    if (/^(https?:|mailto:|tel:)/i.test(trimmed)) {
      onConfirm(trimmed);
      return;
    }

    const relativePath = toRelativePath(trimmed, currentFilePath);
    onConfirm(relativePath);
  };

  const dialogTitle = (
    <span className="flex items-center gap-2">
      <Link2 className="h-4 w-4" />
      링크 삽입
    </span>
  );

  return (
    <EditorDialog
      open={open}
      onOpenChange={(nextOpen) => { if (!nextOpen) onCancel(); }}
      title={dialogTitle}
      description="외부 URL을 입력하거나, 아래 파일 트리에서 내부 문서를 선택하세요."
      confirmLabel="삽입"
      onConfirm={handleConfirm}
      isValid={inputValue.trim().length > 0}
    >
      <SsooFormGrid columns={1}>
      <SsooField label="링크 URL" htmlFor="link-url-input">
        <SsooSearchInput
          id="link-url-input"
          name="dms-link-url-or-document-query"
          ariaLabel="링크 URL 또는 문서 검색"
          intent="hybrid-input"
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            setSelectedFilePath('');
          }}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleConfirm(); } }}
          placeholder="https://example.com 또는 문서 검색..."
          className="h-control-h rounded-md border border-ssoo-content-border px-3 text-body-sm outline-none focus:border-ssoo-primary"
          autoFocus
        />
      </SsooField>

      {/* 내부 문서 선택 트리 */}
      <SsooFormRegion>
        <p className="text-label-md text-ssoo-primary/70">내부 문서 선택</p>
        <PickerTree
          isLoading={isLoading}
          error={error}
          onRetry={() => void refreshFileTree()}
          files={scopedFiles}
          selectedPath={selectedFilePath}
          onSelect={handleFileSelect}
          mode="file"
          showSearch
          fileFilter={['.md']}
          placeholder="문서 검색..."
          maxHeight="100%"
        />
      </SsooFormRegion>
      </SsooFormGrid>
    </EditorDialog>
  );
}

/**
 * 절대 위키 경로를 현재 파일 기준 상대 경로로 변환
 * e.g. currentFile="dev/guide.md", target="dev/readme.md" → "./readme.md"
 * e.g. currentFile="dev/guide.md", target="common/faq.md" → "../common/faq.md"
 */
function toRelativePath(targetPath: string, currentFilePath?: string | null): string {
  if (!currentFilePath) return `./${targetPath}`;

  const currentParts = currentFilePath.split('/').filter(Boolean);
  currentParts.pop(); // 현재 파일명 제거 → 디렉토리
  const targetParts = targetPath.split('/').filter(Boolean);

  // 공통 접두사 제거
  let common = 0;
  while (common < currentParts.length && common < targetParts.length && currentParts[common] === targetParts[common]) {
    common++;
  }

  const ups = currentParts.length - common;
  const remainder = targetParts.slice(common);

  if (ups === 0) return `./${remainder.join('/')}`;
  return `${'../'.repeat(ups)}${remainder.join('/')}`;
}
