import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { readCombo, type KeyAction } from "@/visual/lib/keys";
import { currentLibrary } from "@/visual/lib/library";
import { toggleTheme } from "@/visual/lib/prefs";
import { activeTool, customizeOpen, palette, shortcutsOpen } from "@/visual/lib/ui";

const SEQUENCE_TIME = 900;
const isTyping = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest("input:not([type=checkbox], [type=radio], [type=range]), textarea, select"));

export function useShortcuts() {
  const router = useRouter();
  useEffect(() => {
    let first = "";
    let timer: ReturnType<typeof setTimeout>;
    const actions: Record<KeyAction, () => void> = {
      palette: () => palette.set((open) => !open),
      run: () => activeTool.get()?.run?.(),
      copy: () => activeTool.get()?.copy?.(),
      download: () => activeTool.get()?.download?.(),
      home: () => router.push("/"),
      tools: () => router.push("/tools"),
      customize: () => customizeOpen.set((open) => !open),
      theme: toggleTheme,
      help: () => shortcutsOpen.set(true),
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat) return;
      const combo = readCombo(event);
      const { keys, bench } = currentLibrary();
      if (document.querySelector("dialog[open]")) {
        if (palette.get() && combo === keys.palette) {
          event.preventDefault();
          palette.set(false);
        }
        return;
      }
      if (event.key === "Escape") return customizeOpen.set(false);
      if (isTyping(event.target) && !/mod|alt/.test(combo)) return;

      const tile = /^alt\+([1-9])$/.exec(combo);
      const pinned = tile && bench[Number(tile[1]) - 1];
      if (pinned) {
        event.preventDefault();
        return router.push(`/tools/${pinned}`);
      }
      const names = Object.keys(keys) as KeyAction[];
      const match = names.find((name) => first && keys[name] === `${first} ${combo}`) ?? names.find((name) => keys[name] === combo);
      clearTimeout(timer);
      first = "";
      if (match) {
        event.preventDefault();
        actions[match]();
      } else if (names.some((name) => keys[name].startsWith(`${combo} `))) {
        first = combo;
        timer = setTimeout(() => (first = ""), SEQUENCE_TIME);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [router]);
}
