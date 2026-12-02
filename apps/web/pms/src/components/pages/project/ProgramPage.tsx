'use client';

import { useCurrentTab } from '@/hooks/useCurrentTab';
import { getProjectProgram, projectProgramEntry } from '@/lib/project-programs';
import { useTabStore } from '@/stores';
import { SsooErrorPanel } from '@ssoo/web-shell';
import { MyProjectsPage } from '../work-queues/WorkQueuePages';
import { ProjectDetailPage } from './DetailPage';

/** Project selection and entry context only. All editing stays in the existing owner. */
export function ProjectProgramPage() {
  const tab = useCurrentTab();
  const program = getProjectProgram(tab?.path);
  if (!tab || !program) return <SsooErrorPanel kind="not-found" title="등록되지 않은 프로젝트 업무입니다" />;
  if (!tab.params?.id) return <MyProjectsPage program={program} onSelectProject={project => {
    useTabStore.getState().updateTabParams(tab.id, {
      ...projectProgramEntry(program, String(project.id)).params,
      id: String(project.id),
    });
  }} />;
  return <ProjectDetailPage key={tab.params.id} program={program} />;
}
