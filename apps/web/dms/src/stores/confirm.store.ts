import { create } from 'zustand';
import { isUserScopeTransition, registerUserScopedReset } from '@/lib/user-scope';

/**
 * 전역 Confirm Dialog Store
 *
 * 사용법:
 * const { confirm } = useConfirmStore();
 * const result = await confirm({
 *   title: '탭 초과',
 *   description: '탭이 최대 개수에 도달했습니다. 가장 오래된 탭을 닫을까요?',
 * });
 * if (result) { ... }
 */

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  /** Optional caller lifetime; abort cancels only this pending confirmation. */
  signal?: AbortSignal;
}

interface ConfirmState {
  isOpen: boolean;
  options: ConfirmOptions | null;
  resolve: ((value: boolean) => void) | null;
  returnFocus: (() => HTMLElement | null) | null;
}

interface ConfirmActions {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  handleConfirm: () => void;
  handleCancel: () => void;
  reset: () => void;
}

export type ConfirmStore = ConfirmState & ConfirmActions;

export const useConfirmStore = create<ConfirmStore>((set, get) => {
  let latestFocusOwner: { origin: HTMLElement | null; valid: boolean } | null = null;
  return ({
  // State
  isOpen: false,
  options: null,
  resolve: null,
  returnFocus: null,

  // Actions
  confirm: (options) => {
    if (get().resolve || options.signal?.aborted) return Promise.resolve(false);
    if (latestFocusOwner) latestFocusOwner.valid = false;
    const focusOwner = {
      origin: typeof document !== 'undefined' && typeof HTMLElement !== 'undefined'
        && document.activeElement instanceof HTMLElement ? document.activeElement : null,
      valid: true,
    };
    latestFocusOwner = focusOwner;
    const returnFocus = () => latestFocusOwner === focusOwner && focusOwner.valid && !options.signal?.aborted
      ? focusOwner.origin : null;
    return new Promise<boolean>((resolve) => {
      const settle = (value: boolean) => {
        options.signal?.removeEventListener('abort', cancel);
        resolve(value);
      };
      const cancel = () => {
        focusOwner.valid = false;
        if (get().resolve === settle) get().handleCancel();
      };
      options.signal?.addEventListener('abort', cancel, { once: true });
      set({ isOpen: true, options, resolve: settle, returnFocus });
    });
  },

  handleConfirm: () => {
    const { resolve } = get();
    if (resolve) {
      resolve(true);
    }
    set({
      isOpen: false,
      options: null,
      resolve: null,
      returnFocus: null,
    });
  },

  handleCancel: () => {
    const { resolve } = get();
    if (resolve) {
      resolve(false);
    }
    set({
      isOpen: false,
      options: null,
      resolve: null,
      returnFocus: null,
    });
  },

  reset: () => {
    if (latestFocusOwner) latestFocusOwner.valid = false;
    latestFocusOwner = null;
    const { resolve } = get();
    if (resolve) {
      resolve(false);
    }
    set({
      isOpen: false,
      options: null,
      resolve: null,
      returnFocus: null,
    });
  },
  });
});

registerUserScopedReset((next, prev) => {
  if (isUserScopeTransition(next, prev)) {
    useConfirmStore.getState().reset();
  }
});
