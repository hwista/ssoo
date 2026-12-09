import { LOGIN_PATH } from './constants/routes';

export interface FloatingAssistantVisibilityInput {
  pathname: string | null;
  hasHydrated: boolean;
  isAuthenticated: boolean;
  canUseAssistant: boolean;
  activePath: string;
}

export function resolveFloatingAssistantVisibility({
  pathname,
  hasHydrated,
  isAuthenticated,
  canUseAssistant,
  activePath,
}: FloatingAssistantVisibilityInput) {
  const showAssistantUi = pathname !== LOGIN_PATH && hasHydrated && isAuthenticated && canUseAssistant;
  const isChatPageActive = activePath === '/ai/chat';
  const isSettingsActive = activePath === '/settings' || activePath.startsWith('/settings/');
  return {
    showAssistantUi,
    showButton: showAssistantUi && !isChatPageActive && !isSettingsActive,
    isChatPageActive,
    isSettingsActive,
    isDocumentActive: activePath.startsWith('/doc/') || activePath === '/doc/new',
  };
}
