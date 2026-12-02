'use client';

import { BusinessPlanPreviewWorkspaceClient, normalizeBusinessPlanPreviewQuery } from './BusinessPlanPreviewWorkspaceClient';
import { businessPlanPreviewFallback } from './businessPlanPreviewFallback';

export function BusinessPlanPreviewWorkspaceMdiPage({ path, active = true }: { path: string; active?: boolean }) {
  return <BusinessPlanPreviewWorkspaceClient active={active} data={businessPlanPreviewFallback} query={normalizeBusinessPlanPreviewQuery(path)} />;
}
