"use client";
import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { FILE_TOOLS } from "@/visual/workspace/fileTools";
import type { ToolBodyProps } from "@/visual/tool/ToolPage";

export interface ViewProps {
  /** True in the panel on the home page, which has less room and takes pastes and drops itself. */
  onBench?: boolean;
}

const loading = () => (
  <div className="view" aria-busy="true">
    <p className="sr-only" role="status">
      Loading
    </p>
    <div className="bone bone-panel" />
  </div>
);
// Each screen loads when first shown, and only in the browser, because it reads what is saved on this device.
const VIEWS: Record<string, ComponentType<ViewProps>> = {
  "mind-map": dynamic(() => import("./mind-map"), { ssr: false, loading }),
  flowchart: dynamic(() => import("./flowchart"), { ssr: false, loading }),
  spreadsheet: dynamic(() => import("./spreadsheet"), { ssr: false, loading }),
  presentation: dynamic(() => import("./presentation"), { ssr: false, loading }),
  "gantt-chart": dynamic(() => import("./gantt-chart"), { ssr: false, loading }),
  "kanban-board": dynamic(() => import("./kanban-board"), { ssr: false, loading }),
  roadmap: dynamic(() => import("./roadmap"), { ssr: false, loading }),
  "org-chart": dynamic(() => import("./org-chart"), { ssr: false, loading }),
  "swot-analysis": dynamic(() => import("./swot-analysis"), { ssr: false, loading }),
  "eisenhower-matrix": dynamic(() => import("./eisenhower-matrix"), { ssr: false, loading }),
  "retrospective-board": dynamic(() => import("./retrospective-board"), { ssr: false, loading }),
  "convert-anything": dynamic(() => import("./convert-anything"), { ssr: false, loading }),
  "document-editor": dynamic(() => import("./document-editor"), { ssr: false, loading }),
  "geojson-tools": dynamic(() => import("./geojson-tools"), { ssr: false, loading }),
  "log-viewer": dynamic(() => import("./log-viewer"), { ssr: false, loading }),
  "epub-reader": dynamic(() => import("./epub-reader"), { ssr: false, loading }),
  "find-duplicates": dynamic(() => import("./find-duplicates"), { ssr: false, loading }),
  "folder-size": dynamic(() => import("./folder-size"), { ssr: false, loading }),
  "hex-viewer": dynamic(() => import("./hex-viewer"), { ssr: false, loading }),
  "compare-folders": dynamic(() => import("./compare-folders"), { ssr: false, loading }),
  "folder-organizer": dynamic(() => import("./folder-organizer"), { ssr: false, loading }),
  "pdf-redact": dynamic(() => import("./pdf-redact"), { ssr: false, loading }),
  "pdf-annotate": dynamic(() => import("./pdf-annotate"), { ssr: false, loading }),
  "pdf-bookmarks": dynamic(() => import("./pdf-bookmarks"), { ssr: false, loading }),
  "pdf-compare": dynamic(() => import("./pdf-compare"), { ssr: false, loading }),
  "flex-grid-builder": dynamic(() => import("./flex-grid-builder"), { ssr: false, loading }),
  "collaborative-whiteboard": dynamic(() => import("./collaborative-whiteboard"), { ssr: false, loading }),
  "css-filters": dynamic(() => import("./css-filters"), { ssr: false, loading }),
  "icon-browser": dynamic(() => import("./icon-browser"), { ssr: false, loading }),
  whiteboard: dynamic(() => import("./whiteboard"), { ssr: false, loading }),
  "meta-tags": dynamic(() => import("./meta-tags"), { ssr: false, loading }),
  "robots-sitemap": dynamic(() => import("./robots-sitemap"), { ssr: false, loading }),
  "openapi-viewer": dynamic(() => import("./openapi-viewer"), { ssr: false, loading }),
  "har-viewer": dynamic(() => import("./har-viewer"), { ssr: false, loading }),
  "code-playground": dynamic(() => import("./code-playground"), { ssr: false, loading }),
  "mermaid-editor": dynamic(() => import("./mermaid-editor"), { ssr: false, loading }),
  "habit-tracker": dynamic(() => import("./habit-tracker"), { ssr: false, loading }),
  "code-sandbox": dynamic(() => import("./code-sandbox"), { ssr: false, loading }),
  "password-vault": dynamic(() => import("./password-vault"), { ssr: false, loading }),
  "form-builder": dynamic(() => import("./form-builder"), { ssr: false, loading }),
  "sql-playground": dynamic(() => import("./sql-playground"), { ssr: false, loading }),
  "api-client": dynamic(() => import("./api-client"), { ssr: false, loading }),
  "latex-document": dynamic(() => import("./latex-document"), { ssr: false, loading }),
  "latex-editor": dynamic(() => import("./latex-editor"), { ssr: false, loading }),
  "text-to-speech": dynamic(() => import("./text-to-speech"), { ssr: false, loading }),
  "photo-editor": dynamic(() => import("./photo-editor"), { ssr: false, loading }),
  "email-signature": dynamic(() => import("./email-signature"), { ssr: false, loading }),
  flashcards: dynamic(() => import("./flashcards"), { ssr: false, loading }),
  "typing-test": dynamic(() => import("./typing-test"), { ssr: false, loading }),
  "device-check": dynamic(() => import("./device-check"), { ssr: false, loading }),
  "keycode-viewer": dynamic(() => import("./keycode-viewer"), { ssr: false, loading }),
  "markdown-editor": dynamic(() => import("./markdown-editor"), { ssr: false, loading }),
  "markdown-table-editor": dynamic(() => import("./markdown-table-editor"), { ssr: false, loading }),
  notes: dynamic(() => import("./notes"), { ssr: false, loading }),
  timer: dynamic(() => import("./timer"), { ssr: false, loading }),
  "focus-timer": dynamic(() => import("./focus-timer"), { ssr: false, loading }),
  "video-trim": dynamic(() => import("./video-trim"), { ssr: false, loading }),
  "video-compressor": dynamic(() => import("./video-compressor"), { ssr: false, loading }),
  "video-resize": dynamic(() => import("./video-resize"), { ssr: false, loading }),
  "video-audio": dynamic(() => import("./video-audio"), { ssr: false, loading }),
  "extract-audio": dynamic(() => import("./extract-audio"), { ssr: false, loading }),
  "video-to-gif": dynamic(() => import("./video-to-gif"), { ssr: false, loading }),
  "video-frames": dynamic(() => import("./video-frames"), { ssr: false, loading }),
  "video-joiner": dynamic(() => import("./video-joiner"), { ssr: false, loading }),
  "video-speed": dynamic(() => import("./video-speed"), { ssr: false, loading }),
  "subtitle-burner": dynamic(() => import("./subtitle-burner"), { ssr: false, loading }),
  "audio-converter": dynamic(() => import("./audio-converter"), { ssr: false, loading }),
  "audio-editor": dynamic(() => import("./audio-editor"), { ssr: false, loading }),
  "audio-joiner": dynamic(() => import("./audio-joiner"), { ssr: false, loading }),
  "audio-normalizer": dynamic(() => import("./audio-normalizer"), { ssr: false, loading }),
  spectrogram: dynamic(() => import("./spectrogram"), { ssr: false, loading }),
  "media-info": dynamic(() => import("./media-info"), { ssr: false, loading }),
  "tag-editor": dynamic(() => import("./tag-editor"), { ssr: false, loading }),
  "screen-recorder": dynamic(() => import("./screen-recorder"), { ssr: false, loading }),
  "media-recorder": dynamic(() => import("./media-recorder"), { ssr: false, loading }),
  "tone-generator": dynamic(() => import("./tone-generator"), { ssr: false, loading }),
  metronome: dynamic(() => import("./metronome"), { ssr: false, loading }),
  "pitch-shifter": dynamic(() => import("./pitch-shifter"), { ssr: false, loading }),
  "silence-remover": dynamic(() => import("./silence-remover"), { ssr: false, loading }),
  "world-clock": dynamic(() => import("./world-clock"), { ssr: false, loading }),
  "csv-editor": dynamic(() => import("./csv-editor"), { ssr: false, loading }),
  "chart-maker": dynamic(() => import("./chart-maker"), { ssr: false, loading }),
  "model-chat": dynamic(() => import("./model-chat"), { ssr: false, loading }),
  "summarize-text": dynamic(() => import("./summarize-text"), { ssr: false, loading }),
  "translate-text": dynamic(() => import("./translate-text"), { ssr: false, loading }),
};

// The workspace engine loads with the first screen that keeps files.
const FileGate = dynamic(() => import("@/visual/workspace/FileGate").then((module) => module.FileGate), { ssr: false, loading });

/** The body of a tool that is a screen of its own. */
export function ViewTool({ tool, onBench }: ToolBodyProps) {
  const View = VIEWS[tool.slug];
  if (!View) return null;
  const kind = FILE_TOOLS[tool.slug];
  return kind ? <FileGate kind={kind}>{(file) => <View key={file} onBench={onBench} />}</FileGate> : <View onBench={onBench} />;
}
