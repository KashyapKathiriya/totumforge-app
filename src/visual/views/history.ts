import { useState, useSyncExternalStore } from "react";
import type { Store } from "@/visual/lib/store";

/** A saved thing with undo and redo. */
export function useHistory<T>(store: Store<T>) {
  const value = useSyncExternalStore(store.subscribe, store.get, store.get);
  const [steps, setSteps] = useState<{ past: T[]; future: T[]; group: string }>({ past: [], future: [], group: "" });
  return {
    value,
    canUndo: steps.past.length > 0,
    canRedo: steps.future.length > 0,
    /** `group` joins a run of typing into one thing to undo. */
    change(next: T, group = "") {
      // Read now: React runs an updater later, after the new value is already stored.
      const before = store.get();
      if (next === before) return;
      setSteps((now) => ({ past: group && now.group === group ? now.past : [...now.past.slice(-99), before], future: [], group }));
      store.set(next);
    },
    undo() {
      const before = steps.past.at(-1);
      if (before === undefined) return;
      setSteps({ past: steps.past.slice(0, -1), future: [value, ...steps.future], group: "" });
      store.set(before);
    },
    redo() {
      const [next, ...future] = steps.future;
      if (next === undefined) return;
      setSteps({ past: [...steps.past, value], future, group: "" });
      store.set(next);
    },
  };
}
