"use client";
import { useEffect } from "react";

/**
 * When the control that has focus is taken away or switched off, the browser drops focus to the top of
 * the page. Someone on a keyboard or a screen reader then starts again from the beginning. This moves
 * focus to what is left in the same place instead: the next row, the new button, the other arrow.
 */
export function KeepFocus() {
  useEffect(() => {
    /** The focused control and what holds it, inside the main part of the page. */
    let chain: HTMLElement[] = [];
    let frame = 0;
    /** Focus is in the passing message, whose Undo goes away with it. */
    let inToast = false;

    const remember = ({ target }: FocusEvent) => {
      inToast = Boolean((target as HTMLElement).closest(".toast"));
      if (inToast) return;
      chain = [];
      for (let at = target as HTMLElement | null; at && at.tagName !== "MAIN"; at = at.parentElement) chain.push(at);
      // Controls outside the main part, such as menus and dialogs, look after their own focus.
      if (!(target as HTMLElement).closest("main")) chain = [];
    };
    const usable = (element: HTMLElement) =>
      !element.matches(":disabled") &&
      element.checkVisibility({ visibilityProperty: true }) &&
      // A text box would open the keyboard on a phone.
      !(element.matches("input, textarea") && window.matchMedia("(pointer: coarse)").matches);
    const restore = () => {
      const [last, ...holders] = chain;
      const lost = !document.activeElement || document.activeElement === document.body || document.activeElement === last;
      if (!last || !lost) return;
      if (last.isConnected && !last.matches(":disabled")) {
        // Back to where the person was before going to the message.
        if (inToast) last.focus({ preventScroll: true });
        return;
      }
      for (const holder of holders) {
        if (!holder.isConnected) continue;
        const next = [...holder.querySelectorAll<HTMLElement>("button, a[href], input, textarea, select, summary, [tabindex='0']")].find(usable);
        if (next) return next.focus({ preventScroll: true });
      }
    };

    const observer = new MutationObserver(() => {
      if (!chain.length) return;
      // A frame later, so that anything that moves focus on purpose goes first.
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(restore);
    });
    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["disabled"] });
    document.addEventListener("focusin", remember);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", remember);
    };
  }, []);
  return null;
}
