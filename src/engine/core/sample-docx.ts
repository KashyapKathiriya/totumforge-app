import { writeDocx } from "./docx-write";
import type { Block, Span } from "./html-blocks";
import type { EngineFile } from "./contract";

/** A small Word file from lines of text. A line that starts with "# " is a heading. */
export function makeDocx(name: string, lines: string[]): EngineFile {
  const blocks = lines.map((line): Block => {
    const spans: Span[] = [{ text: line.replace(/^# /, "") }];
    return line.startsWith("# ") ? { type: "heading", level: 1, spans } : { type: "paragraph", quote: 0, spans };
  });
  return { name, type: "application/zip", blob: new Blob([writeDocx(blocks)]) };
}
