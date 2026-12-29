'use client';

import { usePathname } from 'next/navigation';

import { useState, type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SsooToaster } from '@ssoo/web-shell';
import { SharedAuthStateSync, SharedPlatformAccessBoundary } from '@ssoo/web-auth';
import { useBmsUserScopeQueryCacheReset } from '@/lib/user-scope';
import { useAuthStore } from '@/stores/auth.store';

// Admin·PMS·SNS·DMS와 같은 기본값. 공용화는 P4 웹 공통화 과제다.
function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000,
        gcTime: 5 * 60 * 1000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: false,
      },
    },
  });
}

let browserQueryClient: QueryClient | undefined = undefined;

function getQueryClient() {
  if (typeof window === 'undefined') {
    return makeQueryClient();
  }
  if (!browserQueryClient) browserQueryClient = makeQueryClient();
  return browserQueryClient;
}

export function Providers({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [queryClient] = useState(() => getQueryClient());
  useBmsUserScopeQueryCacheReset(queryClient);

  return (
    <QueryClientProvider client={queryClient}>
      <SharedAuthStateSync authStore={useAuthStore} />
      <SharedPlatformAccessBoundary authStore={useAuthStore} app="bms" pathname={pathname ?? '/'}>{children}</SharedPlatformAccessBoundary>
      <SsooToaster position="top-right" richColors closeButton duration={4000} />
    </QueryClientProvider>
  );
}
