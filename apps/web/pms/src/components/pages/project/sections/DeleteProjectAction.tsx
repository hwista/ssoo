'use client';
import { useDeleteProject } from '@/hooks/queries/useProjects';
import { useConfirmStore, useTabStore } from '@/stores';
import { useOpenTabWithConfirm } from '@/hooks/useOpenTabWithConfirm';
import { Button } from '@ssoo/web-ui';
import { SsooErrorNotice } from '@ssoo/web-shell';

export function DeleteProjectAction({ projectId, projectName }: { projectId: number; projectName: string }) {
  const remove = useDeleteProject();
  const confirm = useConfirmStore(state => state.confirm);
  const openTab = useOpenTabWithConfirm();
  return <div>
    <Button variant="outline" size="sm" disabled={remove.isPending} onClick={async () => {
      if (!await confirm({ title: '프로젝트 삭제', description: `${projectName} (PRJ-${projectId})을 삭제하면 업무 목록에서 제외됩니다. 이 프로젝트의 열린 화면도 닫힙니다. 삭제할까요?`, confirmText: '프로젝트 삭제', cancelText: '취소' })) return;
      try {
        await remove.mutateAsync(projectId);
        const store = useTabStore.getState();
        store.tabs.filter(tab => tab.params?.id === String(projectId)).forEach(tab => store.closeTab(tab.id));
        await openTab({ menuCode: 'my-projects', menuId: 'my-projects', title: '내 프로젝트', path: '/my-projects' });
      } catch { /* Keep the action and failure available for retry. */ }
    }}>프로젝트 삭제</Button>
    {remove.isError && <SsooErrorNotice error={remove.error} />}
  </div>;
}
