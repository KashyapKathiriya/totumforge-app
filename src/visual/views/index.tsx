"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import type { ToolBodyProps } from "@/visual/tool/ToolPage";

export interface ViewProps {
  /** True in the panel on the home page, which has less room and takes pastes and drops itself. */
  onBench?: boolean;
}

const loading = () => (
  <p className="view caption" role="status">
    Loading
  </p>
);
// Each screen loads when first shown, and only in the browser, because it reads what is saved on this device.
const VIEWS: Record<string, ComponentType<ViewProps>> = {
  "keycode-viewer": dynamic(() => import("./keycode-viewer"), { ssr: false, loading }),
  "markdown-editor": dynamic(() => import("./markdown-editor"), { ssr: false, loading }),
  "markdown-table-editor": dynamic(() => import("./markdown-table-editor"), { ssr: false, loading }),
  notes: dynamic(() => import("./notes"), { ssr: false, loading }),
  timer: dynamic(() => import("./timer"), { ssr: false, loading }),
  "focus-timer": dynamic(() => import("./focus-timer"), { ssr: false, loading }),
  "world-clock": dynamic(() => import("./world-clock"), { ssr: false, loading }),
};

/** The body of a tool that is a screen of its own. */
export function ViewTool({ tool, onBench }: ToolBodyProps) {
  const View = VIEWS[tool.slug];
  return View ? <View onBench={onBench} /> : null;
}
