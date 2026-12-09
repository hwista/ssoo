'use client';

import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAccessStore, useAssistantPanelStore, useAuthStore, useTabStore } from '@/stores';

export function SettingsAssistantAction() {
  const isOpen = useAssistantPanelStore((state) => state.isOpen);
  const togglePanel = useAssistantPanelStore((state) => state.togglePanel);

  return (
    <Button
      type="button"
      variant="outline"
      size="pageAction"
      className="gap-1"
      data-settings-assistant-toggle
      aria-label={isOpen ? 'AI 대화 닫기' : 'AI 대화 열기'}
      aria-expanded={isOpen}
      onClick={(event) => {
        const opener = event.currentTarget;
        const ownerUserId = useAuthStore.getState().user?.userId;
        const ownerTabId = useTabStore.getState().activeTabId;
        togglePanel(() => {
          const auth = useAuthStore.getState();
          if (!ownerUserId || !ownerTabId || !auth.isAuthenticated
            || auth.user?.userId !== ownerUserId
            || useTabStore.getState().activeTabId !== ownerTabId
            || useAccessStore.getState().snapshot?.features.canUseAssistant !== true
            || !opener.isConnected || opener.disabled
            || opener.closest('[inert], [aria-hidden="true"]')
            || !opener.getClientRects().length
            || getComputedStyle(opener).visibility === 'hidden') return;
          opener.focus({ preventScroll: true });
        });
      }}
    >
      <MessageCircle className="h-4 w-4" />
      AI 대화
    </Button>
  );
}
