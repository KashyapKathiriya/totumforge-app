import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { identify, type EngineFile } from "@/bridge";
import { toEngineFiles } from "@/visual/lib/output";
import { activeTool, smartInput } from "@/visual/lib/ui";

/** Sends files to the open tool, or to the smart box on the home page when no tool is open. */
export function useOpenFiles() {
  const router = useRouter();
  return useCallback(
    async (files: EngineFile[], at?: string) => {
      if (!files.length || activeTool.get()?.addFiles?.(files)) return;
      const known = await identify(files);
      const [first] = known;
      const isText = known.length === 1 && first.type === "text/plain" && first.blob.size < 2_000_000;
      smartInput.set(isText ? { text: await first.blob.text(), files: [], at } : { text: "", files: known, at });
      router.push("/");
    },
    [router],
  );
}

/** Dropping and pasting work anywhere on the page. Returns true while files are dragged over it. */
export function useIncoming(): boolean {
  const router = useRouter();
  const openFiles = useOpenFiles();
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    let depth = 0;
    const hasFiles = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;
    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth++;
      setDragging(true);
    };
    const onLeave = (event: DragEvent) => {
      if (hasFiles(event) && --depth <= 0) {
        depth = 0;
        setDragging(false);
      }
    };
    // Editors and boards take what is pasted or dropped on them themselves.
    const ownsInput = (target: EventTarget | null) => target instanceof Element && Boolean(target.closest("[data-own-input]"));
    const onOver = (event: DragEvent) => hasFiles(event) && event.preventDefault();
    const onDrop = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = 0;
      setDragging(false);
      if (ownsInput(event.target)) return;
      event.preventDefault();
      const panel = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-tool]") : null;
      void openFiles(toEngineFiles(event.dataTransfer!.files), panel?.dataset.tool);
    };
    const onPaste = (event: ClipboardEvent) => {
      if (document.querySelector("[data-slot=dialog-content]") || event.defaultPrevented || ownsInput(event.target)) return;
      const files = toEngineFiles(event.clipboardData?.files ?? []);
      if (files.length) {
        event.preventDefault();
        return void openFiles(files);
      }
      if (event.target instanceof Element && event.target.closest("input, textarea")) return;
      const text = event.clipboardData?.getData("text");
      if (!text) return;
      const tool = activeTool.get();
      if (tool?.setText) return tool.setText(text);
      smartInput.set({ text, files: [] });
      router.push("/");
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
      window.removeEventListener("paste", onPaste);
    };
  }, [openFiles, router]);
  return dragging;
}
