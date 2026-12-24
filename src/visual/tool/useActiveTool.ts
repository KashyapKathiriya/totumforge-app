import { useEffect, useRef } from "react";
import { activeTool, type ActiveTool } from "@/visual/lib/ui";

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
    activeTool.set(active);
    return () => activeTool.set((current) => (current === active ? null : current));
  }, [slug]);
}
