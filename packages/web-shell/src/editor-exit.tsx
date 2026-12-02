'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useSsooWorkspaceConfirm, type SsooWorkspaceConfirmation } from './workspace-confirm';

export interface SsooEditorExitOptions {
  /** Stable editor/target identity; null when closed. Include the revision/period when it owns a separate draft. */
  scopeKey: string | null;
  dirty: boolean;
  busy: boolean;
  confirmation?: SsooWorkspaceConfirmation;
}

interface EditorExitState extends SsooEditorExitOptions {
  active: boolean;
  generation: number;
}

/** Serializes local exit requests without owning or resetting business drafts. */
function createEditorExitGuard(
  read: () => EditorExitState,
  confirm: (options: SsooWorkspaceConfirmation) => Promise<boolean>,
) {
  let pending = false;
  return async (onExit: () => void | boolean | Promise<void | boolean>, confirmation?: SsooWorkspaceConfirmation): Promise<boolean> => {
    const initial = { ...read() };
    if (pending || !initial.active || initial.scopeKey === null) return false;
    pending = true;
    const sameEditor = () => {
      const current = read();
      return current.active && current.generation === initial.generation && current.scopeKey === initial.scopeKey;
    };
    const explainBusy = () => confirm({
      title: '처리 중인 작업',
      description: '작업이 완료된 후 다시 닫거나 이동해 주세요.',
      cancelLabel: '확인',
    });
    try {
      if (initial.busy) { await explainBusy(); return false; }
      if (initial.dirty && !await confirm(confirmation ?? initial.confirmation ?? {
        title: '저장하지 않은 변경',
        description: '입력한 변경을 버리고 닫을까요?',
        confirmLabel: '변경 버리고 닫기',
        cancelLabel: '계속 편집',
        destructive: true,
      })) return false;
      if (!sameEditor()) return false;
      if (read().busy) { await explainBusy(); return false; }
      return await onExit() !== false;
    } finally { pending = false; }
  };
}

/** Local dialog/back/target exits only. Register the same dirty/busy with useSsooUnsavedChanges for MDI/unload. */
export function useSsooEditorExit(options: SsooEditorExitOptions) {
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const mounted = useRef(true);
  const latest = useRef({ ...options, generation: 0 });
  latest.current = {
    ...options,
    generation: latest.current.generation + (latest.current.scopeKey === options.scopeKey ? 0 : 1),
  };
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const requestExit = useMemo(() => createEditorExitGuard(
    () => ({ ...latest.current, active: mounted.current }), confirm,
  ), [confirm]);
  return { requestExit, dialog };
}
