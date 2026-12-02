'use client';

import { useCallback, useEffect, useState } from 'react';
import { useSsooUnsavedChanges } from './unsaved-changes';

/** A JSON-value editor owns its baseline and draft independently of query refreshes.
 * Call accept only after a successful save, and reset only after an explicit discard. */
export function useSsooEditorDraft<T>(serverValue: T) {
  const serverKey = JSON.stringify(serverValue);
  const [state, setState] = useState(() => ({ baseline: serverValue, value: serverValue, incomingKey: serverKey }));
  useEffect(() => {
    setState(previous => {
      if (previous.incomingKey === serverKey) return previous;
      const edited = JSON.stringify(previous.value) !== JSON.stringify(previous.baseline);
      return edited ? { ...previous, incomingKey: serverKey } : { baseline: serverValue, value: serverValue, incomingKey: serverKey };
    });
  }, [serverKey, serverValue]);
  const dirty = JSON.stringify(state.value) !== JSON.stringify(state.baseline);
  useSsooUnsavedChanges(dirty);
  const setField = useCallback(<K extends keyof T>(key: K, value: T[K] | ((previous: T[K]) => T[K])) => {
    setState(previous => ({ ...previous, value: { ...previous.value, [key]: typeof value === 'function' ? (value as (previous: T[K]) => T[K])(previous.value[key]) : value } }));
  }, []);
  const accept = (value: T) => setState({ baseline: value, value, incomingKey: serverKey });
  return { value: state.value, baseline: state.baseline, dirty, setField, accept,
    reset: () => accept(serverValue),
    remoteChanged: JSON.stringify(state.baseline) !== serverKey,
  };
}
