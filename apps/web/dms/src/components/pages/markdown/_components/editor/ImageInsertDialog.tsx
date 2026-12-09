'use client';

import { SsooField } from '@ssoo/web-shell';

import { SsooErrorNotice } from '@ssoo/web-shell';
import * as React from 'react';
import Image from 'next/image';
import { ImageIcon, Upload, Link2 } from 'lucide-react';
import { EditorDialog } from '@/components/common/editor-dialog';
import { armProtectedAppLifecycleCheckSkip } from '@/lib/protectedAppLifecycleCheck';
import { Button, Input } from '@ssoo/web-ui';

export interface ImageInsertDialogProps {
  open: boolean;
  onConfirm: (url: string, pendingFile?: File) => void;
  onCancel: () => void;
}

type TabId = 'url' | 'upload';

export function ImageInsertDialog({ open, onConfirm, onCancel }: ImageInsertDialogProps) {
  const [activeTab, setActiveTab] = React.useState<TabId>('url');
  const [urlValue, setUrlValue] = React.useState('');
  const [selectedFile, setSelectedFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (open) {
      setActiveTab('url');
      setUrlValue('');
      setSelectedFile(null);
      setPreviewUrl(null);
      setError(null);
    }
  }, [open]);

  React.useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setSelectedFile(file);
    setError(null);
  };

  const handleConfirm = () => {
    if (activeTab === 'url') {
      const trimmed = urlValue.trim();
      if (trimmed) onConfirm(trimmed);
      return;
    }

    if (!selectedFile) return;

    const blobUrl = URL.createObjectURL(selectedFile);
    onConfirm(blobUrl, selectedFile);
  };

  const canConfirm = activeTab === 'url' ? urlValue.trim().length > 0 : selectedFile !== null;

  const dialogTitle = (
    <span className="flex items-center gap-2">
      <ImageIcon className="h-4 w-4" />
      이미지 삽입
    </span>
  );

  return (
    <EditorDialog
      open={open}
      onOpenChange={(nextOpen) => { if (!nextOpen) onCancel(); }}
      title={dialogTitle}
      description="외부 URL 또는 로컬 파일을 업로드하여 이미지를 삽입합니다."
      confirmLabel="삽입"
      onConfirm={handleConfirm}
      isValid={canConfirm}
    >
      {/* 탭 */}
      <div className="flex gap-1 rounded-lg border border-ssoo-content-border p-1">
        <Button variant="plain" size="plain"
          type="button"
          onClick={() => setActiveTab('url')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-label-sm transition-colors ${
            activeTab === 'url'
              ? 'bg-ssoo-primary text-primary-foreground'
              : 'text-ssoo-primary/70 hover:bg-ssoo-content-bg/60'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          URL 입력
        </Button>
        <Button variant="plain" size="plain"
          type="button"
          onClick={() => setActiveTab('upload')}
          className={`flex flex-1 items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-label-sm transition-colors ${
            activeTab === 'upload'
              ? 'bg-ssoo-primary text-primary-foreground'
              : 'text-ssoo-primary/70 hover:bg-ssoo-content-bg/60'
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          파일 업로드
        </Button>
      </div>

      {/* 탭 콘텐츠 영역 */}
      <div className="flex-1 min-h-0">
        {activeTab === 'url' && (
          <SsooField label="이미지 URL" htmlFor="image-url-input" span="full">
            <Input
              id="image-url-input"
              type="text"
              value={urlValue}
              onChange={(e) => setUrlValue(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleConfirm(); } }}
              placeholder="https://example.com/image.png"
              className="h-control-h rounded-md border border-ssoo-content-border px-3 text-body-sm outline-none focus:border-ssoo-primary"
              autoFocus
            />
          </SsooField>
        )}

        {activeTab === 'upload' && (
          <div className="flex flex-col gap-3">
            <Button variant="plain" size="plain" type="button" aria-label="업로드할 이미지 선택"
              onClick={() => {
                armProtectedAppLifecycleCheckSkip();
                fileInputRef.current?.click();
              }}
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-ssoo-content-border p-6 transition-colors hover:border-ssoo-primary/50 hover:bg-ssoo-content-bg/30 h-[180px]"
            >
              {previewUrl ? (
                <div className="relative h-28 w-full">
                  <Image
                    src={previewUrl}
                    alt="업로드 미리보기"
                    fill
                    unoptimized
                    className="rounded-md object-contain"
                    sizes="(max-width: 768px) 100vw, 28rem"
                  />
                </div>
              ) : (
                <Upload className="h-8 w-8 text-muted-foreground" />
              )}
              <p className="text-caption text-muted-foreground">
                {selectedFile ? selectedFile.name : '클릭하여 이미지 선택'}
              </p>
              {selectedFile && (
                <p className="text-caption text-muted-foreground">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              )}
            </Button>
            <Input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/gif,image/webp"
              onClick={armProtectedAppLifecycleCheckSkip}
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
        )}

        {error && (
          <SsooErrorNotice as="p" compact error={error} />
        )}
      </div>
    </EditorDialog>
  );
}
