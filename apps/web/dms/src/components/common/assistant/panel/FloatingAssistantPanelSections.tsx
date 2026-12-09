'use client';

import type { RefObject } from 'react';
import { Bot, ExternalLink, History, Maximize2, X } from 'lucide-react';
import { AssistantComposer } from '../Composer';
import { AssistantSessionHistoryList } from '../session/HistoryList';
import type { AssistantSession } from '@/stores';
import { Button, DropdownMenu, DropdownMenuTrigger, DropdownMenuContent } from '@ssoo/web-ui';

interface FloatingAssistantHeaderProps {
  onExpand: () => void | Promise<void>;
  onClose?: () => void;
}

export function FloatingAssistantHeader({ onExpand, onClose }: FloatingAssistantHeaderProps) {
  return (
    <header className="flex shrink-0 items-center justify-between gap-2 border-b border-ssoo-content-border px-4 py-3">
      <div className="flex items-center gap-2">
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-ssoo-content-bg">
          <Bot className="h-4 w-4 text-ssoo-primary" />
        </div>
        <div>
          <p className="text-label-strong text-ssoo-primary">AI 대화</p>
          <p className="text-caption text-ssoo-primary/60">질문, 문서 검색, 기능 안내를 한 번에 처리합니다.</p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="outline"
          size="xs"
          type="button"
          onClick={() => {
            void onExpand();
          }}
          className="h-8 gap-1 px-2 text-caption hover:border-ssoo-primary/40"
          title="크게보기"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </Button>
        {onClose && (
          <Button type="button" variant="outline" size="icon" aria-label="AI 대화 닫기" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </header>
  );
}

interface FloatingAssistantHistoryProps {
  historyRef: RefObject<HTMLDivElement | null>;
  historyOpen: boolean;
  isOpen: boolean;
  sessions: AssistantSession[];
  activeSessionId: string | null;
  onStartNewSession: () => void;
  onToggleHistory: () => void;
  onSelectSession: (id: string) => void;
}

export function FloatingAssistantHistory({
  historyRef,
  historyOpen,
  isOpen,
  sessions,
  activeSessionId,
  onStartNewSession,
  onToggleHistory,
  onSelectSession,
}: FloatingAssistantHistoryProps) {
  return (
    <div ref={historyRef} className="relative z-20 shrink-0 border-b border-ssoo-content-border px-4 py-2 sm:absolute sm:top-14 sm:-left-12 sm:border-0 sm:p-0 [@media(max-height:640px)]:static [@media(max-height:640px)]:border-b [@media(max-height:640px)]:px-4 [@media(max-height:640px)]:py-2">
      <div className={`${isOpen ? 'pointer-events-auto' : 'pointer-events-none'} w-full sm:w-fit sm:space-y-2 [@media(max-height:640px)]:w-full`}>
        <div className="flex items-start gap-2 sm:flex-col [@media(max-height:640px)]:flex-row">
          <Button variant="plain" size="plain"
            type="button"
            onClick={onStartNewSession}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ssoo-content-border bg-ssoo-content-bg text-ssoo-primary/75 shadow-sm transition-all hover:border-ssoo-primary/40 hover:bg-ssoo-content-border hover:text-ssoo-primary"
            title="새 채팅 세션"
            aria-label="새 채팅 세션"
          >
            <ExternalLink className="h-4 w-4" />
          </Button>
          <DropdownMenu open={historyOpen} onOpenChange={next => { if (next !== historyOpen) onToggleHistory(); }}>
          <DropdownMenuTrigger asChild>
          <Button variant="plain" size="plain"
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-ssoo-content-border bg-ssoo-content-bg text-ssoo-primary/75 shadow-sm transition-all hover:border-ssoo-primary/40 hover:bg-ssoo-content-border hover:text-ssoo-primary"
            title="채팅 세션 히스토리"
            aria-label="채팅 세션 히스토리"
            aria-expanded={historyOpen}
          >
            <History className="h-4 w-4" />
          </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" data-assistant-dropdown="true" data-assistant-history="true">
            <AssistantSessionHistoryList items={sessions.slice(0, 20)} isActive={item => item.id === activeSessionId} onSelect={item => onSelectSession(item.id)} variant="panel" menu />
          </DropdownMenuContent>
          </DropdownMenu>
        </div>

      </div>
    </div>
  );
}

interface FloatingAssistantFooterProps {
  inputRef: RefObject<HTMLTextAreaElement | null>;
  inputDraft: string;
  isProcessing: boolean;
  setInputDraft: (value: string) => void;
  submitUserMessage: (text: string) => Promise<void>;
  onAbort?: () => void;
  suggestions: string[];
  suggestionsCollapsed: boolean;
  onToggleSuggestions: () => void;
}

export function FloatingAssistantFooter({
  inputRef,
  inputDraft,
  isProcessing,
  setInputDraft,
  submitUserMessage,
  onAbort,
  suggestions,
  suggestionsCollapsed,
  onToggleSuggestions,
}: FloatingAssistantFooterProps) {
  return (
    <div className="max-h-[60%] shrink-0 overflow-y-auto border-t border-ssoo-content-border p-3 [@media(max-height:640px)]:max-h-none [@media(max-height:640px)]:overflow-visible">
      <AssistantComposer
        inputRef={inputRef}
        inputDraft={inputDraft}
        isProcessing={isProcessing}
        setInputDraft={setInputDraft}
        submitUserMessage={submitUserMessage}
        placeholder="질문하거나, 파일을 찾아달라고 요청하세요."
        submitVariant="icon"
        onAbort={onAbort}
        suggestionsLayout="scroll"
        suggestions={suggestions}
        suggestionsCollapsed={suggestionsCollapsed}
        onToggleSuggestions={onToggleSuggestions}
      />
    </div>
  );
}
