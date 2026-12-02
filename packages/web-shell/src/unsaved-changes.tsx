'use client';

import { createContext, useContext, useEffect, useRef, type ReactNode } from 'react';

interface DraftScope {
  tabId: string;
  registerModifiedTabs: (read: (id: string) => boolean) => () => void;
  registerBusyTabs?: (read: (id: string) => boolean) => () => void;
}
const DraftContext = createContext<DraftScope | null>(null);

export function SsooDraftScope({ children, ...scope }: DraftScope & { children: ReactNode }) {
  return <DraftContext.Provider value={scope}>{children}</DraftContext.Provider>;
}

/** Browser unload and MDI close protection share the same domain-owned dirty state. */
export function useSsooUnsavedChanges(dirty: boolean, busy = false) {
  const scope = useContext(DraftContext);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const busyRef = useRef(busy);
  busyRef.current = busy;
  const register = scope?.registerModifiedTabs;
  const registerBusy = scope?.registerBusyTabs;
  const tabId = scope?.tabId;
  useEffect(() => {
    if (!register || !tabId || !dirty) return;
    return register(id => id === tabId && dirtyRef.current);
  }, [register, tabId, dirty]);
  useEffect(() => {
    if (!registerBusy || !tabId || !busy) return;
    return registerBusy(id => id === tabId && busyRef.current);
  }, [registerBusy, tabId, busy]);
  useEffect(() => {
    if (!dirty && !busy) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [dirty, busy]);
}
