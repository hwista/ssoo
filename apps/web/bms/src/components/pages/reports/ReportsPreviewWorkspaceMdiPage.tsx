'use client';

import { ReportsPreviewWorkspaceClient } from './ReportsPreviewWorkspaceClient';
import { normalizeReportsPreviewQuery } from './reportsPreviewQuery';
import { reportsPreviewFallback } from './reportsPreviewFallback';

export function ReportsPreviewWorkspaceMdiPage({ path, active = true }: { path: string; active?: boolean }) {
  return <ReportsPreviewWorkspaceClient active={active} data={reportsPreviewFallback} query={normalizeReportsPreviewQuery(path)} />;
}
