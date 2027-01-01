import { vi } from "vitest";
import { memoryBackend } from "@/engine/workspace/backends";
import { ChangedElsewhere, type Backend } from "@/engine/workspace/contract";
import { createWorkspace } from "@/engine/workspace/store";

/** One browser's storage, which can be made to refuse writes or to hold them back. */
export function makeStorage() {
  const memory = memoryBackend();
  const storage = {
    refuse: false,
    /** Refuses reads of this file's content. */
    unreadable: "",
    /** While set, reads of this file's content wait for it. */
    slow: null as { id: string; until: Promise<void> } | null,
    /** Runs once, just before the next write lands. */
    before: null as (() => Promise<unknown>) | null,
    backend: {
      ...memory,
      get: async (table, key) => {
        if (table === "content" && key === storage.unreadable) throw new Error("This could not be read");
        if (table === "content" && key === storage.slow?.id) await storage.slow.until;
        return memory.get(table, key);
      },
      write: async (...given) => {
        const first = storage.before;
        storage.before = null;
        await first?.();
        if (storage.refuse) throw new DOMException("No room", "QuotaExceededError");
        return memory.write(...given);
      },
    } as Backend,
  };
  /** Reads what is stored, without going through a tab. */
  return Object.assign(storage, { disk: createWorkspace(memory) });
}
export type Storage = ReturnType<typeof makeStorage>;

/** Loads the app's modules afresh, as a browser tab does. Tabs on the same storage hear each other. */
export async function openTab(storage: Storage) {
  vi.resetModules();
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
    removeItem: (key: string) => void saved.delete(key),
  });
  const page = new EventTarget();
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", Object.assign(new EventTarget(), { hidden: false, querySelector: () => null, querySelectorAll: () => [] }));
  vi.doMock("@/bridge/workspace", async () => ({
    ...(await vi.importActual<object>("@/bridge/workspace-kinds")),
    // The storage outlives a tab here, so its errors are of the class it was loaded with.
    ChangedElsewhere,
    workspace: createWorkspace(storage.backend),
  }));
  const files = await import("@/visual/workspace/files");
  const { toastMessage } = await import("@/visual/lib/ui");
  return { files, page, said: () => toastMessage.get()?.text ?? "", press: () => toastMessage.get()?.undo?.(), toastMessage };
}

export const settled = (ms = 30) => new Promise((resolve) => setTimeout(resolve, ms));
