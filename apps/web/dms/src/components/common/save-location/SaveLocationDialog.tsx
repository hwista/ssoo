'use client';

import { SsooFormGrid, SsooField, SsooFormRegion } from '@ssoo/web-shell';

import * as React from 'react';
import { EditorDialog } from '@/components/common/editor-dialog';
import { PickerTree } from '@/components/common/picker-tree';
import { normalizeDocumentPath } from '@/lib/utils/linkUtils';
import { useAuthStore, useFileStore } from '@/stores';
import { Input } from '@ssoo/web-ui';

export interface SaveLocationResult {
  title: string;
  directory: string;
  fileName: string;
}

export interface SaveLocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 문서명 초기값 (AI 추천 or 기존 제목) */
  initialTitle: string;
  /** 저장 디렉토리 초기값 */
  initialDirectory: string;
  /** 자동 생성 파일명 (read-only) */
  fileName: string;
  /** 신규 문서 여부 (true면 경로 확인 강조) */
  isNewDocument: boolean;
  /** 콘텐츠 타입 — 라벨/제목을 템플릿용으로 전환 */
  contentType?: 'document' | 'template';
  onConfirm: (result: SaveLocationResult) => void;
}

export function SaveLocationDialog({
  open,
  onOpenChange,
  initialTitle,
  initialDirectory,
  fileName,
  isNewDocument,
  contentType = 'document',
  onConfirm,
}: SaveLocationDialogProps) {
  const currentUserId = useAuthStore((s) => s.user?.userId ?? null);
  const isLoadingFiles = useFileStore(s => s.isLoading);
  const filesError = useFileStore(s => s.error);
  const refreshFiles = useFileStore(s => s.refreshFileTree);
  const files = useFileStore((s) => s.files);
  const filesOwnerUserId = useFileStore((s) => s.filesOwnerUserId);
  const scopedFiles = currentUserId && filesOwnerUserId === currentUserId ? files : [];
  const [title, setTitle] = React.useState(initialTitle);
  const [directory, setDirectory] = React.useState(initialDirectory);
  // 사용자가 직접 타이핑했는지 추적 (트리 선택이나 초기값은 필터링하지 않음)
  const [dirtyInput, setDirtyInput] = React.useState(false);

  // 다이얼로그 열릴 때 props → state 즉시 동기화 (paint 전 실행)
  React.useLayoutEffect(() => {
    if (open) {
      setTitle(initialTitle);
      const normalizedDirectory = normalizeDocumentPath(initialDirectory);
      setDirectory(normalizedDirectory ? `/${normalizedDirectory}` : '/');
      setDirtyInput(false);
    }
  }, [open, initialTitle, initialDirectory]);

  // 입력 표시용 → 트리 selectedPath 변환 (선행 / 제거)
  const treePath = normalizeDocumentPath(directory);

  const handleConfirm = () => {
    onConfirm({ title: title.trim(), directory: treePath, fileName });
    onOpenChange(false);
  };

  const isTemplate = contentType === 'template';
  const nameLabel = isTemplate ? '템플릿명' : '문서명';

  const dialogTitle = (
    <span className="flex items-center gap-2">
      {isNewDocument
        ? (isTemplate ? '새 템플릿 저장' : '새 문서 저장')
        : (isTemplate ? '템플릿 경로 설정' : '문서 경로 설정')}
    </span>
  );

  return (
    <EditorDialog
      open={open}
      onOpenChange={onOpenChange}
      title={dialogTitle}
      description={isNewDocument
        ? (isTemplate ? '템플릿명을 입력하세요. 저장 위치는 자동으로 결정됩니다.' : '문서명을 입력하고 저장 위치를 선택하세요.')
        : (isTemplate ? '템플릿명을 변경합니다. 저장 위치는 자동으로 결정됩니다.' : '문서명 또는 저장 위치를 변경합니다.')}
      onConfirm={handleConfirm}
      isValid={title.trim().length > 0}
    >
      <SsooFormGrid columns={1}>
      <SsooField label={nameLabel} htmlFor="doc-title">
        <Input
          id="doc-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={isTemplate ? '템플릿 제목을 입력하세요' : '문서 제목을 입력하세요'}
          className="w-full rounded-md border border-ssoo-content-border bg-card px-3 py-2 text-body-sm text-ssoo-primary placeholder:text-ssoo-primary/45 focus:outline-none focus:ring-1 focus:ring-ssoo-primary"
          autoFocus
        />
      </SsooField>

      {/* 저장 위치 선택 — 템플릿은 서버 자동 경로이므로 숨김 */}
      {!isTemplate && (
        <>
          <SsooField label="저장 위치" htmlFor="save-dir-input">
          <Input
            id="save-dir-input"
            type="text"
            value={directory}
            onChange={(e) => {
              setDirectory(e.target.value);
              setDirtyInput(true);
            }}
            placeholder="폴더 경로를 입력하거나 아래에서 선택..."
            className="h-control-h rounded-md border border-ssoo-content-border px-3 text-body-sm outline-none focus:border-ssoo-primary"
          />
          </SsooField>
          <SsooFormRegion>
          <PickerTree
            isLoading={isLoadingFiles}
            error={filesError}
            onRetry={() => void refreshFiles()}
            files={scopedFiles}
            selectedPath={treePath}
            onSelect={(path) => {
              setDirectory(path ? `/${path}` : '/');
              setDirtyInput(false);
            }}
            mode="folder"
            showRoot
            filterValue={dirtyInput ? treePath : undefined}
            filterMode="path"
          />
          </SsooFormRegion>
        </>
      )}
      </SsooFormGrid>
    </EditorDialog>
  );
}
