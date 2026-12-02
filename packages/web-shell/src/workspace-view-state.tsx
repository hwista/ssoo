'use client';

import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { useSsooWorkspaceConfirm } from './workspace-confirm';

interface ViewRoute { path: string; changePath: (path: string, preservesDraft: boolean) => Promise<void> }
const ViewRouteContext = createContext<ViewRoute | null>(null);

/** Read the owning pane's context, including when another pane is active. */
export function useSsooWorkspaceQueryValue(parameter: string) {
  const route = useContext(ViewRouteContext);
  return route ? new URLSearchParams(route.path.split('?')[1]).get(parameter) ?? undefined : undefined;
}

/** Read-only search/filter changes keep the same pane and its draft-owning children. */
export function useSsooWorkspaceQueryUpdate() {
  const route = useContext(ViewRouteContext);
  return useCallback((values: Record<string, string | undefined>) => {
    if (!route) return;
    const [path, query = ''] = route.path.split('?');
    const params = new URLSearchParams(query);
    for (const [key, value] of Object.entries(values)) {
      if (value) params.set(key, value); else params.delete(key);
    }
    const nextQuery = params.toString();
    void route.changePath(`${path}${nextQuery ? `?${nextQuery}` : ''}`, true);
  }, [route]);
}

export function SsooWorkspaceViewScope({ path, active, onPathChange, isModified, isBusy, children }: {
  path: string; active: boolean; onPathChange: (path: string) => void; isModified?: () => boolean; isBusy?: () => boolean; children: ReactNode;
}) {
  const { confirm, dialog } = useSsooWorkspaceConfirm();
  const blockBusyChange = () => {
    if (!isBusy?.()) return false;
    void confirm({ title: '처리 중인 작업', description: '작업이 완료된 후 다시 전환해 주세요.', cancelLabel: '확인' });
    return true;
  };
  return <ViewRouteContext.Provider value={{ path, changePath: async (next, preservesDraft) => {
    if (next === path) return;
    if (!preservesDraft && blockBusyChange()) return;
    if (!preservesDraft && isModified?.() && !await confirm({
      title: '저장하지 않은 변경', description: '보기를 전환하면 현재 입력한 변경을 잃습니다.',
      confirmLabel: '변경 버리고 전환', cancelLabel: '계속 편집', destructive: true,
    })) return;
    if (!preservesDraft && blockBusyChange()) return;
    onPathChange(next);
    if (active) window.history.replaceState(window.history.state, '', next);
  } }}>{children}{dialog}</ViewRouteContext.Provider>;
}

/** The registry supplies the current pane path, so inactive panes never read another pane's URL. */
export function useSsooWorkspaceView<T extends string>(parameter: string, initial: T, allowed: readonly T[], options?: { preservesDraft?: boolean; resetParameters?: readonly string[] }) {
  const route = useContext(ViewRouteContext);
  const [local, setLocal] = useState(initial);
  const requested = route ? new URLSearchParams(route.path.split('?')[1]).get(parameter) : local;
  const current = allowed.includes(requested as T) ? requested as T : initial;
  const select = (value: T) => {
    if (!allowed.includes(value)) return;
    if (!route) { setLocal(value); return; }
    const [path, query = ''] = route.path.split('?');
    const params = new URLSearchParams(query);
    params.set(parameter, value);
    for (const key of options?.resetParameters ?? []) params.delete(key);
    void route.changePath(`${path}?${params.toString()}`, options?.preservesDraft ?? false);
  };
  return [current, select] as const;
}
