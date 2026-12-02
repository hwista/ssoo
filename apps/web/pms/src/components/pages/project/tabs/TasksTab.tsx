'use client';
import { SsooWorkspaceSection } from '@ssoo/web-shell';

import { useEffect, useState } from 'react';
import { useTabValue } from '@/hooks/useTabValue';
import { useProjectAccess } from '@/hooks/queries/useProjects';
import { QueryReadState } from '../QueryReadState';
import { WorkSectionTabs } from '../WorkSectionTabs';
import { TaskPanel } from './planning/TaskPanel';
import { EffortPanel } from './planning/EffortPanel';
import { WbsPanel } from './planning/WbsPanel';
export function TasksTab({ projectId }: { projectId: number }) {
  const [requested, setSection] = useTabValue('taskSection', 'tasks');
  const section = ['tasks', 'wbs', 'effort'].includes(requested) ? requested : 'tasks';
  const access = useProjectAccess(projectId);
  const [visited, setVisited] = useState(() => new Set([section]));
  useEffect(() => { setVisited(previous => previous.has(section) ? previous : new Set([...previous, section])); }, [section]);
  const shown = new Set([...visited, section]);
  return <SsooWorkspaceSection layout="workspace"><WorkSectionTabs label="작업 업무 선택" value={section} onChange={setSection} options={[
    { value: 'tasks', label: '작업' }, { value: 'wbs', label: 'WBS 계획' }, { value: 'effort', label: '공수 기록' },
  ]} />
    {shown.has('tasks') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'tasks'}><TaskPanel projectId={projectId} /></SsooWorkspaceSection>}
    {shown.has('wbs') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'wbs'}><QueryReadState layout="workspace" queries={[access]}><WbsPanel projectId={projectId} canManageWbs={!access.isError && (access.data?.data?.features.canManageTasks ?? false)} /></QueryReadState></SsooWorkspaceSection>}
    {shown.has('effort') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'effort'}><EffortPanel projectId={projectId} /></SsooWorkspaceSection>}
  </SsooWorkspaceSection>;
}
