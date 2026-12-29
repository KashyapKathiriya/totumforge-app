/** Opening a deck: our own JSON, a PowerPoint file or Markdown. */
import { marked } from "marked";
import type { EngineFile } from "../core/contract";
import { htmlToBlocks } from "../core/html-blocks";
import { readPptx } from "../core/read-pptx";
import { cleanDeck, fromBlocks, type Deck } from "./deck";

export async function readDeck(file: EngineFile): Promise<Deck | null> {
  const name = file.name.replace(/\.[^.]+$/, "") || "Untitled";
  try {
    if (/\.pptx$/i.test(file.name)) return fromBlocks(await readPptx(file, { notes: false }), name);
    const text = (await file.blob.text()).replace(/^\uFEFF/, "").trim();
    if (!text) return null;
    if (text.startsWith("{")) return cleanDeck(JSON.parse(text));
    // In Markdown, a line of dashes starts a new slide.
    const blocks = text.split(/^\s*---\s*$/m).flatMap((part, i) => [...(i ? [{ type: "page" } as const] : []), ...htmlToBlocks(marked.parse(part, { async: false, gfm: true }))]);
    return fromBlocks(blocks, name);
  } catch {
    return null;
  }
}
