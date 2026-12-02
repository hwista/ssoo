import { useTabStore } from '@/stores';

/** Compatibility hook; every entry point uses the shared admission/confirmation policy. */
export function useOpenTabWithConfirm() {
  return useTabStore(state => state.requestOpenTab);
}
