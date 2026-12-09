'use client';

import { SsooWorkspaceDialogContent, SsooWorkspaceDialogHeader, SsooWorkspaceDialogBody } from '@ssoo/web-shell';

import * as React from 'react';
import {
  Dialog,
  DialogTitle,
} from '@/components/ui/dialog';
import { Content } from '@/components/common/viewer/Content';
import { markdownToHtmlSync } from '@/lib/utils/markdown';
import type { TemplateItem } from '@/types/template';

interface TemplatePreviewDialogProps {
  template: TemplateItem | null;
  onClose: () => void;
}

export function TemplatePreviewDialog({ template, onClose }: TemplatePreviewDialogProps) {
  const previewHtml = React.useMemo(() => {
    if (!template?.content) return '';
    return markdownToHtmlSync(template.content);
  }, [template?.content]);

  return (
    <Dialog open={template !== null} onOpenChange={(open) => { if (!open) onClose(); }}>
      <SsooWorkspaceDialogContent aria-describedby={undefined} size="workspace">
        <SsooWorkspaceDialogHeader>
          <DialogTitle>{template?.name ?? '템플릿 미리보기'}</DialogTitle>
        </SsooWorkspaceDialogHeader>
        <SsooWorkspaceDialogBody>
          <Content
            content={previewHtml}
            zoomLevel={100}
            variant="embedded"
            showSurface={false}
          />
        </SsooWorkspaceDialogBody>
      </SsooWorkspaceDialogContent>
    </Dialog>
  );
}
