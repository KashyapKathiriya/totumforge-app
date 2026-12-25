import { createStore, type Store } from "@/visual/lib/store";
import { toast } from "@/visual/lib/ui";

/**
 * A store kept in localStorage. One store serves every copy of a screen, including hidden ones,
 * so an old copy can never write over newer data.
 */
export function savedStore<T>(key: string, clean: (value: unknown) => T): Store<T> {
  const parse = (text: string | null) => {
    try {
      return clean(text ? JSON.parse(text) : null);
    } catch {
      return clean(null);
    }
  };
  const read = () => {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  };
  const inner = createStore<T>(parse(read()));
  let warned = false;
  // Another tab changed it.
  if (typeof window !== "undefined") window.addEventListener("storage", (event) => event.key === key && inner.set(parse(event.newValue)));
  return {
    ...inner,
    set(next) {
      inner.set(next);
      try {
        localStorage.setItem(key, JSON.stringify(inner.get()));
        warned = false;
      } catch {
        if (!warned) toast("This browser could not save. Its storage may be full or turned off.");
        warned = true;
      }
    },
  };
}

export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
