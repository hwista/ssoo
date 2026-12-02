import { useQuery } from '@tanstack/react-query';
import { onboardingApi } from '@/lib/api/endpoints/onboarding';
import { useAuthStore } from '@/stores';

export function useBusinessOrganizations(service: 'pms' | 'bms' = 'pms') {
  const userId = useAuthStore((state) => state.user?.userId);
  return useQuery({
    queryKey: ['onboarding', 'business-organizations', service, userId],
    queryFn: () => onboardingApi.businessOrganizations(service),
    enabled: Boolean(userId),
    staleTime: 0,
  });
}
