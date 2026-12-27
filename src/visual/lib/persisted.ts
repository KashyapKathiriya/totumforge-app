import { createStore } from "./store";

/**
 * A small value kept in localStorage and shared between tabs.
 * Every change reads the saved copy first, so one tab never writes over another's work.
 */
export function persisted<T>(key: string, clean: (input: unknown) => T) {
  /** Null on the server, and until `start` has read it. */
  const store = createStore<T | null>(null);
  const read = (): T => {
    try {
      return clean(JSON.parse(localStorage.getItem(key) ?? "null"));
    } catch {
      // Some private windows have no storage. The value then lasts until the tab closes.
      return store.get() ?? clean(null);
    }
  };
  return {
    store,
    read,
    update(change: (current: T) => T) {
      const next = change(read());
      let kept = true;
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Kept in memory only.
        kept = false;
      }
      store.set(() => next);
      return kept;
    },
    /** Call from an effect. Returns the cleanup. */
    start() {
      store.set(() => read());
      const fromOtherTab = (event: StorageEvent) => {
        if (event.key === key || event.key === null) store.set(() => read());
      };
      window.addEventListener("storage", fromOtherTab);
      return () => window.removeEventListener("storage", fromOtherTab);
    },
  };
}
