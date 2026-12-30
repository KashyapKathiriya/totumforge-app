"use client";
import { useEffect, useSyncExternalStore, type ReactNode } from "react";
import { openFile, slot } from "./files";

/** Holds a screen back until its file has been read. */
export function FileGate({ kind, children }: { kind: string; children: (key: string) => ReactNode }) {
  const store = slot(kind);
  const active = useSyncExternalStore(store.subscribe, store.get, () => null);
  useEffect(() => {
    if (!store.get()) void openFile(kind);
  }, [kind, store]);
  if (!active)
    return (
      <div className="view" aria-busy="true">
        <p className="sr-only" role="status">
          Opening
        </p>
        <div className="bone bone-panel" />
      </div>
    );
  // A new screen for each file, so undo never reaches into another one. A file saved for the first time keeps its screen.
  return children(keyOf(active));
}

const keys = new WeakMap<object, string>();
let next = 0;
function keyOf(active: object) {
  let key = keys.get(active);
  if (!key) keys.set(active, (key = `file-${++next}`));
  return key;
}
