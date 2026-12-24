import { useSyncExternalStore } from "react";
import type { Store } from "./store";

/** `onServer` is the value used for the prerendered page and the first client render. */
export const useStore = <T>(store: Store<T>, onServer: T = store.get()): T => useSyncExternalStore(store.subscribe, store.get, () => onServer);
