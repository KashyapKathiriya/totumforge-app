import { useEffect, useRef } from "react";
import { activeTool, type ActiveTool } from "@/visual/lib/ui";

const onScreen = new Map<string, ActiveTool>();
/** The home page can show several tools. Shortcuts go to the one used last. */
export const activate = (slug: string) => {
  const tool = onScreen.get(slug);
  if (tool) activeTool.set(tool);
};

/** Tells shortcuts, drops and pastes which tool is on screen. Hidden pages drop out by themselves. */
export function useActiveTool(tool: ActiveTool) {
  const latest = useRef(tool);
  useEffect(() => {
    latest.current = tool;
  });
  const { slug } = tool;
  useEffect(() => {
    const active: ActiveTool = {
      slug,
      run: () => latest.current.run?.(),
      copy: () => latest.current.copy?.(),
      download: () => latest.current.download?.(),
      addFiles: (files) => latest.current.addFiles?.(files) ?? false,
      setText: latest.current.setText && ((text) => latest.current.setText?.(text)),
    };
    onScreen.set(slug, active);
    activeTool.set((current) => current ?? active);
    return () => {
      if (onScreen.get(slug) === active) onScreen.delete(slug);
      activeTool.set((current) => (current === active ? null : current));
    };
  }, [slug]);
}
