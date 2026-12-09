import { create } from 'zustand';
import { generateAssistantSuggestions } from '@/lib/assistant/assistantSuggestions';
import { isUserScopeTransition, registerUserScopedReset } from '@/lib/user-scope';

interface AssistantPanelState {
  isOpen: boolean;
  returnFocusOnExplicitClose: (() => void) | null;
  inputDraft: string;
  isProcessing: boolean;
  suggestions: string[];
  suggestionsCollapsed: boolean;
}

interface AssistantPanelActions {
  openPanel: (returnFocus?: () => void) => void;
  closePanel: () => void;
  dismissPanel: () => void;
  togglePanel: (returnFocus?: () => void) => void;
  setInputDraft: (value: string) => void;
  setIsProcessing: (value: boolean) => void;
  regenerateSuggestions: (count?: number) => void;
  setSuggestionsCollapsed: (value: boolean) => void;
  resetDraftState: () => void;
}

type AssistantPanelStore = AssistantPanelState & AssistantPanelActions;

const INITIAL_STATE: AssistantPanelState = {
  isOpen: false,
  returnFocusOnExplicitClose: null,
  inputDraft: '',
  isProcessing: false,
  suggestions: [],
  suggestionsCollapsed: false,
};

export const useAssistantPanelStore = create<AssistantPanelStore>()((set, get) => ({
  ...INITIAL_STATE,

  openPanel: (returnFocus) => set({ isOpen: true, returnFocusOnExplicitClose: returnFocus ?? null }),
  closePanel: () => set({ isOpen: false, returnFocusOnExplicitClose: null }),
  dismissPanel: () => {
    const { isOpen, returnFocusOnExplicitClose } = get();
    set({ isOpen: false, returnFocusOnExplicitClose: null });
    if (isOpen) returnFocusOnExplicitClose?.();
  },
  togglePanel: (returnFocus) => set((state) => ({
    isOpen: !state.isOpen,
    returnFocusOnExplicitClose: state.isOpen ? null : returnFocus ?? null,
  })),
  setInputDraft: (value) => set({ inputDraft: value }),
  setIsProcessing: (value) => set({ isProcessing: value }),
  regenerateSuggestions: (count = 6) => set({ suggestions: generateAssistantSuggestions(count) }),
  setSuggestionsCollapsed: (value) => set({ suggestionsCollapsed: value }),
  resetDraftState: () => set((state) => ({
    ...state,
    inputDraft: '',
    isProcessing: false,
  })),
}));

// 사용자 변경 시 어시스턴트 패널 닫고 draft 비움
registerUserScopedReset((next, prev) => {
  if (isUserScopeTransition(next, prev)) {
    const { closePanel, resetDraftState } = useAssistantPanelStore.getState();
    closePanel();
    resetDraftState();
  }
});
