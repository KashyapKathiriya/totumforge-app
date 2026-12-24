import { useEffect } from "react";

/**
 * The page can be typed into before React takes over its fields, and Safari then loses that text.
 * EARLY_INPUT_SCRIPT, in the page head, notes which fields changed, and the page repeats those changes once React listens.
 */
type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
interface Early {
  fields: Map<Field, string>;
  stop: () => void;
}
declare global {
  interface Window {
    earlyInput?: Early;
  }
}

/** Call this in every page. Only the first one after a full page load has anything to do. */
export function useEarlyInput() {
  useEffect(() => {
    const early = window.earlyInput;
    if (!early) return;
    delete window.earlyInput;
    early.stop();
    for (const [field, value] of early.fields) {
      if (!field.isConnected || field.type === "checkbox" || field.type === "radio") continue;
      // React ignores an event that brings no new value. It already read the typed text without telling the page,
      // so first empty the field in a way that React sees, then put the text back in a way that it does not.
      if (!(field instanceof HTMLSelectElement)) field.value = "";
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), "value")!.set!.call(field, value);
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
  }, []);
}
