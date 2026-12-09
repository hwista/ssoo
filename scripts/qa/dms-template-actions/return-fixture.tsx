import * as React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Button } from '@ssoo/web-ui';
import { TemplatePickerDialog } from '../../../apps/web/dms/src/components/pages/markdown/_components/document-panel/TemplatePickerDialog';
import { TemplatePreviewDialog } from '../../../apps/web/dms/src/components/pages/markdown/_components/document-panel/TemplatePreviewDialog';
import { useViewerTemplatePicker } from '../../../apps/web/dms/src/components/pages/markdown/useViewerTemplatePicker';
import { templateKeys } from '../../../apps/web/dms/src/hooks/queries/useTemplates';
import type { TemplateItem } from '../../../apps/web/dms/src/types/template';

const filePath = 'isolated-readonly.md';
const templates: TemplateItem[] = ['A', 'B'].map(letter => ({
  id: `isolated-return-${letter}`, scope: 'global', kind: 'document',
  name: `검수 템플릿 ${letter}`, ownerId: '격리 검수',
  content: `# 읽기 전용 ${letter}`, updatedAt: '2026-12-07T00:00:00Z',
}));
const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
client.setQueryData(templateKeys.byReferenceDocument(filePath), { success: true, data: templates });

function ReturnFlow() {
  const [effects, setEffects] = React.useState<string[]>([]);
  const picker = useViewerTemplatePicker({
    filePath, content: '# 원문 보존', documentTitle: '원문',
    openTab: options => { setEffects(values => [...values, `tab:${options.path}`]); return options.id ?? ''; },
    setTemplateConversionPending: (_id, data) => setEffects(values => [...values, `pending:${data.sourceContent}`]),
    clearTemplateConversionPending: () => setEffects(values => [...values, 'clear']),
  });
  return <>
    <h1>템플릿 미리보기 복귀 격리 검증</h1>
    <Button onClick={picker.startViewerTemplateFlow}>뷰어 연결 템플릿 열기</Button>
    <output data-return-state>{JSON.stringify({ open: picker.isViewerTemplatePickerOpen, preview: picker.previewTemplate?.id ?? null, effects })}</output>
    <TemplatePickerDialog open={picker.isViewerTemplatePickerOpen}
      coveredByPreview={picker.previewTemplate !== null}
      onOpenChange={open => { if (!open) picker.closeViewerTemplatePicker(); }}
      templates={picker.viewerReferenceTemplates} confirmLabel="새 템플릿 생성"
      onSelectTemplate={picker.openViewerTemplatePreview} onConfirm={picker.createReferencedTemplate}
      onCancel={picker.closeViewerTemplatePicker} />
    <TemplatePreviewDialog template={picker.previewTemplate} onClose={picker.returnFromPreviewToPicker} />
  </>;
}

export function ViewerReturnFixture() {
  return <QueryClientProvider client={client}><ReturnFlow /></QueryClientProvider>;
}
