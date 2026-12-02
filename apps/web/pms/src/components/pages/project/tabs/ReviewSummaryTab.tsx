'use client';
import { SsooWorkspaceSection } from '@ssoo/web-shell';

import { useEffect, useState } from 'react';
import { useTabValue } from '@/hooks/useTabValue';
import { WorkSectionTabs } from '../WorkSectionTabs';
import { FeedbackPanel } from './review/FeedbackPanel';
import { ReportPanel } from './review/ReportPanel';
import { SchedulePanel } from './review/SchedulePanel';
import { ReviewContext } from './review/Context';

export function ReviewSummaryTab({ projectId }: { projectId: number }) {
  const [requestedSection, setSection] = useTabValue('reviewSection', 'feedback');
  const section = ['feedback', 'reports', 'events'].includes(requestedSection) ? requestedSection : 'feedback';
  const [visited, setVisited] = useState(() => new Set([section]));
  useEffect(() => { setVisited(previous => previous.has(section) ? previous : new Set([...previous, section])); }, [section]);
  const shown = new Set([...visited, section]);
  return <SsooWorkspaceSection layout="workspace" data-testid="pms-review-summary-tab">
    <WorkSectionTabs label="리뷰 업무 선택" value={section} onChange={setSection} options={[
      { value: 'feedback', label: '피드백 처리' }, { value: 'reports', label: '보고 발행·승인' }, { value: 'events', label: '리뷰 일정·결과' },
    ]} />
    {shown.has('feedback') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'feedback'}><FeedbackPanel projectId={projectId} /></SsooWorkspaceSection>}
    {shown.has('reports') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'reports'}><ReportPanel projectId={projectId} /></SsooWorkspaceSection>}
    {shown.has('events') && <SsooWorkspaceSection layout="workspace" hidden={section !== 'events'}><SchedulePanel projectId={projectId} /></SsooWorkspaceSection>}
    <ReviewContext projectId={projectId} />
  </SsooWorkspaceSection>;
}
