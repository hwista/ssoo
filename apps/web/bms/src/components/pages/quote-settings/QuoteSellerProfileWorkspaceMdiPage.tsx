'use client';

import { QuoteSellerProfileWorkspaceClient } from './QuoteSellerProfileWorkspaceClient';
import { quoteSellerProfileFallback } from './quoteSellerProfileFallback';

export function QuoteSellerProfileWorkspaceMdiPage({ active = true }: { active?: boolean } = {}) {
  return <QuoteSellerProfileWorkspaceClient active={active} initialProfile={quoteSellerProfileFallback} />;
}
