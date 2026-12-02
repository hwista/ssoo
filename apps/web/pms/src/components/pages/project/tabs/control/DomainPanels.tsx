'use client';
import { SsooWorkspaceSection } from '@ssoo/web-shell';

import { useEffect, useState } from 'react';
import { useTabValue } from '@/hooks/useTabValue';
import { WorkSectionTabs } from '../../WorkSectionTabs';
import { IssuePanel } from './IssuePanel';
import { RequirementPanel } from './RequirementPanel';
import { RiskPanel } from './RiskPanel';
import { ChangePanel } from './ChangePanel';
import { EventPanel } from './EventPanel';
export function ControlDomainPanels({ projectId, canManage }: { projectId: number; canManage: boolean }) {
  const [requested, setSection] = useTabValue('controlSection', 'issue');
  const section = ['issue', 'requirement', 'risk', 'change', 'event'].includes(requested) ? requested : 'issue';
  const [visited, setVisited] = useState(() => new Set([section]));
  useEffect(() => { setVisited(previous => previous.has(section) ? previous : new Set([...previous, section])); }, [section]);
  const shown = new Set([...visited, section]);
  return <SsooWorkspaceSection layout="workspace"><WorkSectionTabs label="통제 종류" value={section} onChange={setSection} options={[
    { value: 'issue', label: '이슈' }, { value: 'requirement', label: '요구사항' }, { value: 'risk', label: '리스크' }, { value: 'change', label: '변경요청' }, { value: 'event', label: '이벤트' },
  ]} />
    {shown.has('issue') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'issue'}><IssuePanel projectId={projectId} canManage={canManage} /></SsooWorkspaceSection>}
    {shown.has('requirement') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'requirement'}><RequirementPanel projectId={projectId} canManage={canManage} /></SsooWorkspaceSection>}
    {shown.has('risk') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'risk'}><RiskPanel projectId={projectId} canManage={canManage} /></SsooWorkspaceSection>}
    {shown.has('change') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'change'}><ChangePanel projectId={projectId} canManage={canManage} /></SsooWorkspaceSection>}
    {shown.has('event') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'event'}><EventPanel projectId={projectId} canManage={canManage} /></SsooWorkspaceSection>}
  </SsooWorkspaceSection>;
}
