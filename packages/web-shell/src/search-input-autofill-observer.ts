type Reconcile = () => void;

const observers = new WeakMap<EventTarget, {
  callbacks: Set<Reconcile>;
  stop: () => void;
}>();

/** One passive interaction observer per document, shared by all search inputs. */
export function subscribeSsooSearchAutofillInteraction(target: EventTarget, reconcile: Reconcile): () => void {
  let observer = observers.get(target);
  if (!observer) {
    const callbacks = new Set<Reconcile>();
    let lastPointerMoveAt = Number.NEGATIVE_INFINITY;
    const notify = () => {
      for (const callback of callbacks) callback();
    };
    const handlePointerMove = () => {
      const now = Date.now();
      if (now - lastPointerMoveAt < 1_000) return;
      lastPointerMoveAt = now;
      notify();
    };
    target.addEventListener('pointerdown', notify, { capture: true, passive: true });
    target.addEventListener('pointermove', handlePointerMove, { capture: true, passive: true });
    observer = {
      callbacks,
      stop: () => {
        target.removeEventListener('pointerdown', notify, true);
        target.removeEventListener('pointermove', handlePointerMove, true);
      },
    };
    observers.set(target, observer);
  }
  observer.callbacks.add(reconcile);
  const subscription = observer;
  return () => {
    if (!subscription.callbacks.delete(reconcile)) return;
    if (subscription.callbacks.size === 0) {
      subscription.stop();
      observers.delete(target);
    }
  };
}
