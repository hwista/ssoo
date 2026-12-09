'use client';

import { useEffect, useRef } from 'react';
import { SSOO_SHELL_METRICS } from '@ssoo/web-shell';
import { useAssistantPanelStore } from '@/stores';
import { useFloatingButtonDrag } from '@/hooks/useFloatingButtonDrag';
import { useFloatingAssistantVisibility } from '@/hooks/useFloatingAssistantVisibility';
import { PopupBackdrop } from '@/components/ui/popup-backdrop';
import { FloatingAssistantButton } from './FloatingAssistantButton';
import { FloatingAssistantPanel } from './panel/FloatingAssistantPanel';

export function FloatingAssistant() {
  const isOpen = useAssistantPanelStore((state) => state.isOpen);
  const closePanel = useAssistantPanelStore((state) => state.closePanel);
  const dismissPanel = useAssistantPanelStore((state) => state.dismissPanel);
  const togglePanel = useAssistantPanelStore((state) => state.togglePanel);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { showButton, isDocumentActive, isChatPageActive, isSettingsActive } = useFloatingAssistantVisibility();

  const { style: dragStyle, isDragging, onPointerDown, consumeDrag } = useFloatingButtonDrag({
    homeRight: SSOO_SHELL_METRICS.floatingAction.edgeInset,
    homeBottom: SSOO_SHELL_METRICS.floatingAction.edgeInset,
    buttonSize: SSOO_SHELL_METRICS.floatingAction.buttonSize,
  });

  useEffect(() => {
    if (isChatPageActive && isOpen) {
      closePanel();
    }
  }, [closePanel, isChatPageActive, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      const elementTarget = target as Element | null;
      if (document.querySelector('[role="dialog"][data-assistant-dropdown="true"]') || elementTarget?.closest('[data-assistant-dropdown="true"], [data-settings-assistant-toggle]')) {
        return;
      }
      if (!wrapperRef.current?.contains(target)) {
        closePanel();
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [closePanel, isOpen]);

  return (
    <div ref={wrapperRef}>
      {isOpen ? <PopupBackdrop className="z-[35]" onMouseDown={closePanel} /> : null}
      <FloatingAssistantPanel isOpen={isOpen} onClose={isSettingsActive ? dismissPanel : undefined} />
      {showButton && (
        <FloatingAssistantButton
          isOpen={isOpen}
          isDocumentActive={isDocumentActive}
          onClick={togglePanel}
          dragStyle={dragStyle}
          isDragging={isDragging}
          onPointerDown={onPointerDown}
          consumeDrag={consumeDrag}
        />
      )}
    </div>
  );
}
