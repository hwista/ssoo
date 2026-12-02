'use client';

import { CostPlanPreviewWorkspaceClient } from './CostPlanPreviewWorkspaceClient';
import { normalizeCostPlanPreviewQuery } from './costPlanPreviewQuery';
import { costPlanPreviewFallback } from './costPlanPreviewFallback';

export function CostPlanPreviewWorkspaceMdiPage({ path, active = true }: { path: string; active?: boolean }) {
  return <CostPlanPreviewWorkspaceClient active={active} data={costPlanPreviewFallback} query={normalizeCostPlanPreviewQuery(path)} />;
}
