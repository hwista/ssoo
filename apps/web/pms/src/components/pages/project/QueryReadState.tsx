'use client';

import type { ReactNode, Ref } from 'react';
import { SsooErrorPanel, SsooWorkspaceSection } from '@ssoo/web-shell';

interface ReadQuery {
  isError: boolean;
  isPending: boolean;
  data?: { success?: boolean };
  refetch: () => Promise<unknown>;
}

/** Keep local drafts mounted while failed or incomplete reads cannot inform decisions. */
export function QueryReadState({ queries, children, className, label, layout = 'flow', contentRef }: { queries: ReadQuery[]; children: ReactNode; className?: string; label?: string; layout?: 'flow' | 'workspace'; contentRef?: Ref<HTMLDivElement> }) {
  const failed = queries.some(query => query.isError || query.data?.success === false);
  const pending = queries.some(query => query.isPending);
  return <>
    {failed ? <SsooErrorPanel title={label ? `${label} 상태를 확인하지 못했습니다` : '업무 상태를 확인하지 못했습니다'}
      description="업무 데이터를 다시 불러와 상태를 확인해 주세요. 입력 내용은 유지됩니다."
      onRetry={() => Promise.all(queries.map(query => query.refetch()))} />
      : pending ? <p role="status" className="p-4 text-sm text-muted-foreground">업무 상태를 확인하는 중...</p> : null}
    {layout === 'workspace'
      ? <div ref={contentRef} className="contents"><SsooWorkspaceSection layout="workspace" hidden={failed || pending}>{children}</SsooWorkspaceSection></div>
      : <div ref={contentRef} hidden={failed || pending} aria-busy={pending} className={className}>{children}</div>}
  </>;
}
