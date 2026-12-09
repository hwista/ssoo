'use client';

import { SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogFooter, SsooWorkspaceDialogBody } from '@ssoo/web-shell';

import * as React from 'react';
import Image from 'next/image';
import {
  Dialog,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { resolveImageSrc } from '@/lib/utils/linkUtils';
import { ImageLightbox } from './ImageLightbox';

export interface ImagePreviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** 이미지 URL (blob, 내부 경로, 외부 URL 모두 가능) */
  src: string;
  alt?: string;
}

export function ImagePreviewDialog({ open, onOpenChange, src, alt = '이미지 미리보기' }: ImagePreviewDialogProps) {
  const entryFocus = React.useRef<HTMLElement | null>(null);
  const previewSession = React.useRef(false);
  const movingToLightbox = React.useRef(false);
  const zoomTrigger = React.useRef<HTMLButtonElement>(null);
  const [lightboxOpen, setLightboxOpen] = React.useState(false);

  // 모달 닫힐 때 상태 초기화
  React.useEffect(() => {
    if (!open) {
      setLightboxOpen(false);
    }
  }, [open]);

  // 내부 이미지 경로를 API URL로 변환
  const resolvedSrc = React.useMemo(() => {
    if (!src) return null;
    return resolveImageSrc(src);
  }, [src]);

  const handleOpenLightbox = () => {
    movingToLightbox.current = true;
    setLightboxOpen(true);
  };

  const handleCloseLightbox = () => {
    setLightboxOpen(false);
  };

  if (!resolvedSrc) return null;

  return (
    <>
      {/* 확대 보기를 닫으면 미리보기의 확대 버튼으로 돌아갑니다. */}
      {!lightboxOpen && (
        <Dialog open={open} onOpenChange={onOpenChange}>
        <SsooWorkspaceDialogContent size="detail" aria-describedby={undefined}
          onOpenAutoFocus={() => {
            movingToLightbox.current = false;
            if (!previewSession.current) {
              entryFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
              previewSession.current = true;
            }
          }}
          onCloseAutoFocus={event => { if (movingToLightbox.current) event.preventDefault(); }}
          returnFocus={() => {
            const target = entryFocus.current;
            previewSession.current = false;
            entryFocus.current = null;
            return target;
          }}>

          <SsooWorkspaceDialogHeader>
            <DialogTitle className="text-body-sm break-words">{alt}</DialogTitle>
          </SsooWorkspaceDialogHeader>

          <SsooWorkspaceDialogBody layout="media">
            <Button variant="plain" size="plain"
              ref={zoomTrigger}
              type="button"
              className="relative h-[min(50dvh,28rem)] w-full cursor-pointer rounded-md transition-opacity hover:opacity-80"
              onClick={handleOpenLightbox}
              title="클릭하여 확대 보기"
            >
              <Image
                src={resolvedSrc}
                alt={alt}
                fill
                unoptimized
                className="object-contain rounded-md"
                sizes="(max-width: 768px) 100vw, 32rem"
              />
            </Button>
          </SsooWorkspaceDialogBody>

          <SsooWorkspaceDialogFooter>
            <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
              닫기
            </Button>
          </SsooWorkspaceDialogFooter>
        </SsooWorkspaceDialogContent>
      </Dialog>
      )}

      {/* Fullscreen Lightbox (공용 컴포넌트 재사용) */}
      <ImageLightbox
        open={lightboxOpen}
        onClose={handleCloseLightbox}
        returnFocus={() => zoomTrigger.current}
        src={src}
        alt={alt}
      />
    </>
  );
}
