'use client';

import { useEffect, useMemo, useRef, useState, type CSSProperties, type RefObject } from 'react';
import { SSOO_SHELL_METRICS } from '@ssoo/web-shell';
import { ASSISTANT_FOCUS_INPUT_EVENT } from '@/lib/constants/assistant';

const FLOATING_ASSISTANT_PANEL_STYLE: CSSProperties = {
  top: `min(${SSOO_SHELL_METRICS.header.height + SSOO_SHELL_METRICS.tabBar.containerHeight + 12}px, max(${SSOO_SHELL_METRICS.overlay.inset}px, calc(100dvh - 32rem)))`,
  right: SSOO_SHELL_METRICS.overlay.inset,
  width: `min(${SSOO_SHELL_METRICS.overlay.panelWidth}px, calc(100vw - ${SSOO_SHELL_METRICS.overlay.inset * 2}px))`,
};

interface UseFloatingAssistantPanelBehaviorOptions {
  isOpen: boolean;
  messagesLength: number;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  historyRef: RefObject<HTMLDivElement | null>;
  regenerateSuggestions: (count?: number) => void;
  setSuggestionsCollapsed: (collapsed: boolean) => void;
  setInputDraft: (value: string) => void;
}

export function useFloatingAssistantPanelBehavior({
  isOpen,
  messagesLength,
  inputRef,
  historyRef,
  regenerateSuggestions,
  setSuggestionsCollapsed,
  setInputDraft,
}: UseFloatingAssistantPanelBehaviorOptions) {
  const wasOpenRef = useRef(false);
  const hadMessagesRef = useRef(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const hasMessages = messagesLength > 0;

  useEffect(() => {
    const justOpened = isOpen && !wasOpenRef.current;
    if (justOpened) {
      regenerateSuggestions(6);
      if (messagesLength === 0) {
        setSuggestionsCollapsed(false);
      }
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, messagesLength, regenerateSuggestions, setSuggestionsCollapsed]);

  useEffect(() => {
    const justStartedConversation = hasMessages && !hadMessagesRef.current;
    if (justStartedConversation) {
      setSuggestionsCollapsed(true);
    }
    hadMessagesRef.current = hasMessages;
  }, [hasMessages, setSuggestionsCollapsed]);

  useEffect(() => {
    if (!isOpen) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('[role="dialog"][data-assistant-dropdown="true"]')) {
        setInputDraft('');
      }
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [isOpen, setInputDraft]);

  useEffect(() => {
    if (!historyOpen) return;
    const handleOutside = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!historyRef.current?.contains(target) && !(target instanceof Element && target.closest('[data-assistant-history]'))) {
        setHistoryOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setHistoryOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside, true);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('pointerdown', handleOutside, true);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [historyOpen, historyRef]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
      const value = inputRef.current?.value ?? '';
      inputRef.current?.setSelectionRange(value.length, value.length);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [inputRef, isOpen]);

  useEffect(() => {
    const handleFocusInput = () => {
      window.setTimeout(() => {
        inputRef.current?.focus();
        const value = inputRef.current?.value ?? '';
        inputRef.current?.setSelectionRange(value.length, value.length);
      }, 0);
    };
    window.addEventListener(ASSISTANT_FOCUS_INPUT_EVENT, handleFocusInput);
    return () => window.removeEventListener(ASSISTANT_FOCUS_INPUT_EVENT, handleFocusInput);
  }, [inputRef]);

  const panelClassName = useMemo(() => (
    [
      'fixed bottom-[92px] z-40',
      'rounded-xl border border-ssoo-content-border bg-background shadow-2xl',
      'flex flex-col',
      'transition-all duration-200',
      isOpen ? 'pointer-events-auto translate-y-0 opacity-100' : 'pointer-events-none translate-y-4 opacity-0',
    ].join(' ')
  ), [isOpen]);

  return {
    hasMessages,
    historyOpen,
    setHistoryOpen,
    panelClassName,
    panelStyle: FLOATING_ASSISTANT_PANEL_STYLE,
  };
}
