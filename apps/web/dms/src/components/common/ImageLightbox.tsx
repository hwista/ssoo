'use client';

import * as React from 'react';
import Image from 'next/image';
import { Maximize2, Minus, Plus, X } from 'lucide-react';
import { TransformWrapper, TransformComponent, useControls } from 'react-zoom-pan-pinch';
import { resolveImageSrc } from '@/lib/utils/linkUtils';
import { Button, Dialog, DialogTitle } from '@ssoo/web-ui';
import { SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody, SsooWorkspaceDialogFooter } from '@ssoo/web-shell';

function LightboxControls({ scale, onClose }: { scale: number; onClose: () => void }) {
  const { zoomIn, zoomOut, resetTransform } = useControls();
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-2 rounded-md bg-foreground/80 px-3 py-2"
      onClick={(e) => e.stopPropagation()}
    >
      <Button variant="plain" size="plain" onClick={() => zoomOut(0.5)} className="rounded-full p-1.5 text-primary-foreground/80 hover:bg-primary-foreground/20 hover:text-primary-foreground transition-colors" title="축소">
        <Minus className="h-4 w-4" />
      </Button>
      <span className="min-w-[3.5rem] text-center text-label-sm text-primary-foreground/90 select-none">
        {Math.round(scale * 100)}%
      </span>
      <Button variant="plain" size="plain" onClick={() => zoomIn(0.5)} className="rounded-full p-1.5 text-primary-foreground/80 hover:bg-primary-foreground/20 hover:text-primary-foreground transition-colors" title="확대">
        <Plus className="h-4 w-4" />
      </Button>
      <div className="mx-1 h-4 w-px bg-primary-foreground/30" />
      <Button variant="plain" size="plain" onClick={() => resetTransform()} className="rounded-full p-1.5 text-primary-foreground/80 hover:bg-primary-foreground/20 hover:text-primary-foreground transition-colors" title="원래 크기">
        <Maximize2 className="h-4 w-4" />
      </Button>
      <Button variant="plain" size="plain" onClick={onClose} className="rounded-full p-1.5 text-primary-foreground/80 hover:bg-primary-foreground/20 hover:text-primary-foreground transition-colors" title="닫기">
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}

export interface ImageLightboxProps {
  open: boolean;
  onClose: () => void;
  /** 이미지 URL (blob, 내부 경로, 외부 URL 모두 가능) */
  src: string;
  alt?: string;
  returnFocus?: () => HTMLElement | null;
}

/**
 * 전체 화면 이미지 라이트박스.
 * 줌/팬/핀치 + ESC 닫기를 지원한다.
 * 미리보기 모달 없이 바로 전체화면으로 열릴 때 사용.
 */
export function ImageLightbox({ open, onClose, src, alt = '이미지', returnFocus }: ImageLightboxProps) {
  const [scale, setScale] = React.useState(1);

  React.useEffect(() => {
    if (!open) {
      setScale(1);
    }
  }, [open]);

  const resolvedSrc = React.useMemo(() => {
    if (!src) return null;
    return resolveImageSrc(src);
  }, [src]);

  if (!open || !resolvedSrc) return null;

  return (
    <Dialog open={open} onOpenChange={next => { if (!next) onClose(); }}>
      <SsooWorkspaceDialogContent size="media" returnFocus={returnFocus} aria-describedby={undefined}>
      <TransformWrapper
        initialScale={1}
        minScale={0.5}
        maxScale={5}
        centerOnInit
        wheel={{ step: 0.1 }}
        doubleClick={{ mode: 'reset' }}
        onTransformed={(_, state) => setScale(state.scale)}
      >
        <SsooWorkspaceDialogHeader><DialogTitle>{alt} 확대 보기</DialogTitle></SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody layout="media">
        <TransformComponent
          wrapperStyle={{ width: '100%', height: '100%' }}
          contentStyle={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <div className="relative h-[min(60dvh,42rem)] w-full min-w-[min(70vw,60rem)]">
            <Image
              src={resolvedSrc}
              alt={alt}
              fill
              unoptimized
              className="object-contain rounded-lg shadow-2xl select-none"
              draggable={false}
              sizes="90vw"
            />
          </div>
        </TransformComponent>

        </SsooWorkspaceDialogBody>
        <SsooWorkspaceDialogFooter><LightboxControls scale={scale} onClose={onClose} /></SsooWorkspaceDialogFooter>
      </TransformWrapper>

      </SsooWorkspaceDialogContent>
    </Dialog>
  );
}
