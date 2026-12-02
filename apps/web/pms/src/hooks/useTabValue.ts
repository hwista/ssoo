'use client';
import { useState, useRef, useCallback, useEffect, type Dispatch, type SetStateAction } from 'react';
import { useCurrentTab } from './useCurrentTab';
import { useTabStore } from '@/stores';

/** Persist view conditions with their MDI tab, independently from business data. */
export function useTabValue<T>(key: string, initial: T): [T, Dispatch<SetStateAction<T>>] {
  const tab = useCurrentTab();
  const [value, setValue] = useState<T>(() => {
    try { return tab?.params?.[key] ? JSON.parse(tab.params[key]) as T : initial; } catch { return initial; }
  });
  const valueRef = useRef(value);
  valueRef.current = value;
  const tabId = tab?.id;
  const serialized = tab?.params?.[key];
  useEffect(() => {
    if (serialized === undefined) return;
    try {
      const restored = JSON.parse(serialized) as T;
      if (JSON.stringify(valueRef.current) !== serialized) {
        valueRef.current = restored;
        setValue(restored);
      }
    } catch { /* Ignore invalid saved view conditions. */ }
  }, [serialized]);
  const update = useCallback<Dispatch<SetStateAction<T>>>(next => {
    const resolved = typeof next === 'function' ? (next as (previous: T) => T)(valueRef.current) : next;
    valueRef.current = resolved;
    setValue(resolved);
    if (tabId) useTabStore.getState().updateTabParams(tabId, { [key]: JSON.stringify(resolved),
      ...(['overviewSection', 'taskSection', 'milestoneSection', 'controlSection', 'reviewSection'].includes(key) ? { targetItemCode: '' } : {}),
    });
  }, [key, tabId]);
  return [value, update];
}
